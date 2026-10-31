import { Injectable } from '@nestjs/common';
import {
  FinancialTransactionType,
  LedgerAccount,
  Prisma,
} from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';

export interface LedgerLine {
  conta: LedgerAccount;
  debitoCents?: number;
  creditoCents?: number;
  metadata?: Prisma.InputJsonValue;
}

export interface PostLedgerInput {
  transactionId: string;
  tipoLancamento: string;
  lines: LedgerLine[];
  metadata?: Prisma.InputJsonValue;
}

export interface FinancialTransactionInput {
  paymentIntentId?: string;
  pedidoId?: string;
  restauranteId?: string;
  entregadorId?: string;
  tipo: FinancialTransactionType;
  valorCents: number;
  taxasCents?: number;
  valorLiquidoCents?: number;
  estado?: 'PENDENTE' | 'CONCLUIDO' | 'FALHOU' | 'ESTORNADO';
  provider?: 'MOCK' | 'ASAAS' | 'PAGARME' | 'MERCADO_PAGO';
  providerTransactionId?: string;
  descricao?: string;
  dataLiquidacao?: Date;
}

@Injectable()
export class LedgerService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Partida dobrada: a soma dos débitos precisa ser igual à soma dos créditos.
   * Lançamentos são imutáveis — correções usam lançamento compensatório.
   */
  async post(
    tx: Prisma.TransactionClient,
    input: PostLedgerInput,
  ): Promise<void> {
    if (!input.lines.length) {
      throw new DomainError(
        'LEDGER_EMPTY',
        'Lançamento contábil exige ao menos uma linha',
      );
    }

    let debits = 0;
    let credits = 0;

    for (const line of input.lines) {
      const debit = line.debitoCents ?? 0;
      const credit = line.creditoCents ?? 0;
      const hasDebit = debit > 0;
      const hasCredit = credit > 0;

      if (hasDebit === hasCredit) {
        throw new DomainError(
          'LEDGER_INVALID_LINE',
          'Cada linha deve ter débito OU crédito (não ambos, não zero)',
        );
      }
      if (!Number.isInteger(debit) || !Number.isInteger(credit)) {
        throw new DomainError(
          'LEDGER_INVALID_AMOUNT',
          'Valores contábeis devem ser inteiros em centavos',
        );
      }
      debits += debit;
      credits += credit;
    }

    if (debits !== credits) {
      throw new DomainError(
        'LEDGER_UNBALANCED',
        'Lançamento desbalanceado: débitos diferentes de créditos',
        500,
        { debits, credits },
      );
    }

    await tx.ledgerEntry.createMany({
      data: input.lines.map((line) => ({
        transactionId: input.transactionId,
        tipoLancamento: input.tipoLancamento,
        conta: line.conta,
        debitoCents: line.debitoCents ?? 0,
        creditoCents: line.creditoCents ?? 0,
        metadata: line.metadata,
      })),
    });
  }

  /** Cria a transação financeira e seus lançamentos no mesmo commit. */
  async record(
    tx: Prisma.TransactionClient,
    transaction: FinancialTransactionInput,
    lines: Omit<LedgerLine, 'metadata'>[],
    tipoLancamento: string = transaction.tipo,
  ): Promise<{ id: string }> {
    const created = await tx.financialTransaction.create({
      data: {
        paymentIntentId: transaction.paymentIntentId,
        pedidoId: transaction.pedidoId,
        restauranteId: transaction.restauranteId,
        entregadorId: transaction.entregadorId,
        tipo: transaction.tipo,
        valorCents: transaction.valorCents,
        taxasCents: transaction.taxasCents ?? 0,
        valorLiquidoCents:
          transaction.valorLiquidoCents ??
          transaction.valorCents - (transaction.taxasCents ?? 0),
        estado: transaction.estado ?? 'PENDENTE',
        provider: transaction.provider,
        providerTransactionId: transaction.providerTransactionId,
        descricao: transaction.descricao,
        dataLiquidacao: transaction.dataLiquidacao,
      },
    });

    await this.post(tx, {
      transactionId: created.id,
      tipoLancamento,
      lines,
    });

    return created;
  }

  async courierBalanceCents(courierId: string): Promise<number> {
    const result = await this.prisma.ledgerEntry.aggregate({
      where: {
        conta: 'REVENUE_COURIER',
        transaction: { entregadorId: courierId, estado: 'CONCLUIDO' },
      },
      _sum: { creditoCents: true, debitoCents: true },
    });
    return (
      (result._sum.creditoCents ?? 0) - (result._sum.debitoCents ?? 0)
    );
  }

  async restaurantBalanceCents(restaurantId: string): Promise<number> {
    const result = await this.prisma.ledgerEntry.aggregate({
      where: {
        conta: 'REVENUE_RESTAURANT',
        transaction: { restauranteId: restaurantId, estado: 'CONCLUIDO' },
      },
      _sum: { creditoCents: true, debitoCents: true },
    });
    return (
      (result._sum.creditoCents ?? 0) - (result._sum.debitoCents ?? 0)
    );
  }

  async nexusBalanceCents(): Promise<number> {
    const result = await this.prisma.ledgerEntry.aggregate({
      where: { conta: 'REVENUE_NEXUS' },
      _sum: { creditoCents: true, debitoCents: true },
    });
    return (
      (result._sum.creditoCents ?? 0) - (result._sum.debitoCents ?? 0)
    );
  }
}
