import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import {
  normalizePagination,
  pageOf,
} from '../../common/utils/pagination.util';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { AuthUser } from '../../auth/auth.types';
import { ProviderAccountsService } from '../payments/provider-accounts.service';
import {
  PAYMENT_PROVIDER_PORT,
  PaymentProviderPort,
} from '../payments/payment-provider.interface';
import { CreatePayoutDto, StatementQuery } from './dto/financial.dto';

@Injectable()
export class FinancialService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly providerAccounts: ProviderAccountsService,
    @Inject(PAYMENT_PROVIDER_PORT)
    private readonly provider: PaymentProviderPort,
  ) {}

  async restaurantTransactions(user: AuthUser, query: StatementQuery) {
    const { page, pageSize, skip } = normalizePagination(query);
    const where = this.dateWhere(
      { restauranteId: user.restaurantId },
      query,
    );

    const [items, total, balance] = await Promise.all([
      this.prisma.financialTransaction.findMany({
        where,
        orderBy: { criadoEm: 'desc' },
        skip,
        take: pageSize,
        include: {
          lancamentos: {
            select: {
              conta: true,
              debitoCents: true,
              creditoCents: true,
              tipoLancamento: true,
            },
          },
        },
      }),
      this.prisma.financialTransaction.count({ where }),
      this.ledger.restaurantBalanceCents(user.restaurantId as string),
    ]);

    return {
      ...pageOf(items, total, page, pageSize),
      saldoCents: balance,
    };
  }

  async courierStatement(user: AuthUser, query: StatementQuery) {
    const { page, pageSize, skip } = normalizePagination(query);
    const where = this.dateWhere({ entregadorId: user.courierId }, query);

    const [items, total, balance, payouts, processing] = await Promise.all([
      this.prisma.financialTransaction.findMany({
        where,
        orderBy: { criadoEm: 'desc' },
        skip,
        take: pageSize,
      }),
      this.prisma.financialTransaction.count({ where }),
      this.ledger.courierBalanceCents(user.courierId as string),
      this.prisma.payout.findMany({
        where: { entregadorId: user.courierId },
        orderBy: { criadoEm: 'desc' },
        take: 50,
      }),
      this.prisma.payout.aggregate({
        where: { entregadorId: user.courierId, status: 'PROCESSING' },
        _sum: { valorCents: true },
      }),
    ]);

    const pendingPayouts = processing._sum.valorCents ?? 0;

    return {
      ...pageOf(items, total, page, pageSize),
      saldoCents: balance,
      saldoDisponivelCents: Math.max(0, balance - pendingPayouts),
      repasses: payouts,
    };
  }

  async requestPayout(user: AuthUser, dto: CreatePayoutDto) {
    const courier = await this.prisma.courier.findUnique({
      where: { id: user.courierId },
    });
    if (!courier) {
      throw DomainError.notFound(
        'COURIER_NOT_FOUND',
        'Entregador não encontrado',
      );
    }
    // RN-011: só repassa para conta validada e habilitada.
    if (courier.statusCadastro !== 'ACTIVE') {
      throw DomainError.forbidden(
        'COURIER_NOT_ACTIVE',
        'Cadastro do entregador não está ativo',
      );
    }

    const account = await this.providerAccounts.requireWallet(
      'COURIER',
      courier.id,
    );

    const balance = await this.ledger.courierBalanceCents(courier.id);
    const processing = await this.prisma.payout.aggregate({
      where: { entregadorId: courier.id, status: 'PROCESSING' },
      _sum: { valorCents: true },
    });
    const available = balance - (processing._sum.valorCents ?? 0);

    if (dto.amountCents > available) {
      throw DomainError.unprocessable(
        'PAYOUT_INSUFFICIENT_BALANCE',
        'Saldo insuficiente para o repasse solicitado',
        { availableCents: available },
      );
    }

    const payout = await this.prisma.payout.create({
      data: {
        entregadorId: courier.id,
        valorCents: dto.amountCents,
        status: 'PROCESSING',
        destinoId: dto.destinationId ?? account.walletId,
      },
    });

    try {
      const transfer = await this.provider.createPayout({
        amountCents: dto.amountCents,
        destinationId: dto.destinationId ?? (account.walletId as string),
        externalReference: `payout:${payout.id}`,
        description: `Repasse NEXUS — ${courier.nome}`,
      });

      return this.prisma.payout.update({
        where: { id: payout.id },
        data: {
          providerTransferId: transfer.providerTransferId,
          status: transfer.status === 'PAID' ? 'PAID' : 'PROCESSING',
        },
      });
    } catch (error) {
      await this.prisma.payout.update({
        where: { id: payout.id },
        data: {
          status: 'FAILED',
          erro: error instanceof Error ? error.message : 'Falha no repasse',
        },
      });
      throw error;
    }
  }

  async listPayouts(user: AuthUser) {
    return this.prisma.payout.findMany({
      where: { entregadorId: user.courierId },
      orderBy: { criadoEm: 'desc' },
      take: 100,
    });
  }

  /** Webhook TRANSFER_CONFIRMED: quita a obrigação e reduz o saldo do entregador. */
  async confirmPayout(providerTransferId: string): Promise<boolean> {
    const payout = await this.prisma.payout.findUnique({
      where: { providerTransferId },
    });
    if (!payout || payout.status !== 'PROCESSING') return false;

    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.payout.updateMany({
        where: { id: payout.id, status: 'PROCESSING' },
        data: { status: 'PAID' },
      });
      if (updated.count === 0) return;

      await this.ledger.record(
        tx,
        {
          entregadorId: payout.entregadorId,
          tipo: 'REPASSE',
          valorCents: payout.valorCents,
          valorLiquidoCents: payout.valorCents,
          estado: 'CONCLUIDO',
          provider: this.provider.name,
          providerTransactionId: `nexus:payout:${payout.id}`,
          descricao: `Repasse ao entregador ${payout.entregadorId}`,
          dataLiquidacao: new Date(),
        },
        [
          { conta: 'REVENUE_COURIER', debitoCents: payout.valorCents },
          { conta: 'CASH_COURIER', creditoCents: payout.valorCents },
        ],
        'repasse:entregador',
      );
    });

    return true;
  }

  async failPayout(providerTransferId: string): Promise<boolean> {
    const updated = await this.prisma.payout.updateMany({
      where: { providerTransferId, status: 'PROCESSING' },
      data: { status: 'FAILED', erro: 'Transferência falhou no provedor' },
    });
    return updated.count > 0;
  }

  /** Conciliação: transações financeiras sem lançamento contábil = divergência. */
  async reconciliation() {
    const [transactions, withoutEntries, nexusBalance, byStatus] =
      await Promise.all([
        this.prisma.financialTransaction.count(),
        this.prisma.financialTransaction.count({
          where: { lancamentos: { none: {} } },
        }),
        this.ledger.nexusBalanceCents(),
        this.prisma.financialTransaction.groupBy({
          by: ['estado'],
          _count: { _all: true },
          _sum: { valorCents: true },
        }),
      ]);

    return {
      transacoesTotal: transactions,
      transacoesSemLancamento: withoutEntries,
      status: byStatus,
      saldoNexusCents: nexusBalance,
      divergencia: withoutEntries > 0,
    };
  }

  private dateWhere(
    base: Prisma.FinancialTransactionWhereInput,
    query: StatementQuery,
  ): Prisma.FinancialTransactionWhereInput {
    if (!query.from && !query.to) return base;

    return {
      ...base,
      criadoEm: {
        ...(query.from ? { gte: new Date(query.from) } : {}),
        ...(query.to ? { lte: new Date(query.to) } : {}),
      },
    };
  }
}
