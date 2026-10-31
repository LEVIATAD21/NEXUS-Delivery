import { Inject, Injectable } from '@nestjs/common';
import { PaymentStatus, Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';
import { LedgerService } from '../ledger/ledger.service';
import { AuthUser } from '../../auth/auth.types';
import { ProviderAccountsService } from './provider-accounts.service';
import {
  PAYMENT_PROVIDER_PORT,
  PaymentProviderPort,
} from './payment-provider.interface';
import { CreatePaymentIntentDto, RefundDto } from './dto/payment.dto';

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly providerAccounts: ProviderAccountsService,
    @Inject(PAYMENT_PROVIDER_PORT)
    private readonly provider: PaymentProviderPort,
  ) {}

  async createIntent(user: AuthUser, dto: CreatePaymentIntentDto) {
    const order = await this.prisma.order.findUnique({
      where: { id: dto.pedidoId },
      include: { cliente: true, restaurante: true, pagamento: true },
    });

    if (!order) {
      throw DomainError.notFound('ORDER_NOT_FOUND', 'Pedido não encontrado');
    }
    if (order.clienteId !== user.sub) {
      throw DomainError.forbidden(
        'ORDER_FORBIDDEN',
        'Pedido pertence a outro cliente',
      );
    }
    if (
      ['CANCELADO_PELO_CLIENTE', 'CANCELADO_PELO_RESTAURANTE', 'NAO_ACEITO', 'CONCLUIDO'].includes(
        order.status,
      )
    ) {
      throw DomainError.unprocessable(
        'ORDER_NOT_PAYABLE',
        'Pedido não está em estado pagável',
      );
    }
    if (order.pagamento) {
      return this.view(order.pagamento.id);
    }

    // A cobrança dos alimentos é direcionada à subconta do restaurante.
    await this.providerAccounts.requireWallet('RESTAURANT', order.restauranteId);

    const method = dto.formaPagamento ?? order.formaPagamento;

    const intent = await this.prisma.paymentIntent.create({
      data: {
        pedidoId: order.id,
        valorAlimentosCents: order.valorProdutosCents,
        valorEntregaCents: order.valorEntregaCents,
        totalCents: order.valorTotalCents + (order.pagadorEntrega === 'RESTAURANT' ? order.valorEntregaCents : 0),
        pagadorEntrega: order.pagadorEntrega,
        formaPagamento: method,
        provider: this.provider.name,
        status: 'CREATED',
      },
    });

    try {
      await this.ensureCharges(intent.id);
    } catch (error) {
      await this.prisma.paymentIntent.update({
        where: { id: intent.id },
        data: { status: 'FAILED' },
      });
      throw error;
    }

    return this.view(intent.id);
  }

  async viewForUser(user: AuthUser, intentId: string) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: { pedido: true },
    });
    if (!intent) {
      throw DomainError.notFound(
        'PAYMENT_INTENT_NOT_FOUND',
        'Intenção de pagamento não encontrada',
      );
    }

    const canView =
      user.role === 'ADMIN' ||
      (user.role === 'CUSTOMER' && intent.pedido.clienteId === user.sub) ||
      (user.role === 'RESTAURANT' &&
        intent.pedido.restauranteId === user.restaurantId);
    if (!canView) {
      throw DomainError.forbidden(
        'PAYMENT_INTENT_FORBIDDEN',
        'Você não tem acesso a esta intenção de pagamento',
      );
    }

    return this.view(intentId);
  }

  async view(intentId: string) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: {
        pedido: {
          select: {
            id: true,
            status: true,
            valorProdutosCents: true,
            valorEntregaCents: true,
            valorTotalCents: true,
            pagadorEntrega: true,
          },
        },
        transacoes: {
          select: {
            id: true,
            tipo: true,
            estado: true,
            valorCents: true,
            providerTransactionId: true,
          },
        },
        estornos: true,
      },
    });

    if (!intent) {
      throw DomainError.notFound(
        'PAYMENT_INTENT_NOT_FOUND',
        'Intenção de pagamento não encontrada',
      );
    }

    return {
      id: intent.id,
      pedidoId: intent.pedidoId,
      status: intent.status,
      formaPagamento: intent.formaPagamento,
      valorAlimentosCents: intent.valorAlimentosCents,
      valorEntregaCents: intent.valorEntregaCents,
      totalCents: intent.totalCents,
      pagadorEntrega: intent.pagadorEntrega,
      provider: intent.provider,
      dataPagamento: intent.dataPagamento,
      transacoes: intent.transacoes,
      estornos: intent.estornos,
      pedido: intent.pedido,
    };
  }

  /**
   * Cria as cobranças que ainda não existem (idempotente por pedido).
   * Fluxo D do documento: a entrega é cobrada na conta que paga e o repasse
   * ao entregador é feito via payout depois da entrega (a carteira do
   * entregador só é conhecida após a alocação).
   */
  private async ensureCharges(intentId: string): Promise<void> {
    const intent = await this.prisma.paymentIntent.findUniqueOrThrow({
      where: { id: intentId },
      include: {
        pedido: { include: { cliente: true, restaurante: true } },
        transacoes: true,
      },
    });

    const order = intent.pedido;
    const payer = {
      name: order.cliente.nome,
      email: order.cliente.email,
      cpfCnpj: order.cliente.cpf ?? undefined,
    };

    if (!intent.providerPaymentIdAlimentos) {
      const charge = await this.provider.createCharge({
        amountCents: order.valorProdutosCents,
        method: intent.formaPagamento,
        description: `Pedido ${order.id} — alimentos`,
        externalReference: `order:${order.id}:alimentos`,
        payer,
      });

      await this.prisma.$transaction([
        this.prisma.paymentIntent.update({
          where: { id: intent.id },
          data: {
            providerPaymentIdAlimentos: charge.providerPaymentId,
            status: 'PENDING',
          },
        }),
        this.prisma.financialTransaction.create({
          data: {
            paymentIntentId: intent.id,
            pedidoId: order.id,
            restauranteId: order.restauranteId,
            tipo: 'COBRANCA_ALIMENTO',
            valorCents: order.valorProdutosCents,
            valorLiquidoCents: order.valorProdutosCents,
            estado: 'PENDENTE',
            provider: this.provider.name,
            providerTransactionId: charge.providerPaymentId,
            descricao: `Cobrança de alimentos do pedido ${order.id}`,
          },
        }),
      ]);
    }

    const deliveryChargeable =
      order.valorEntregaCents > 0 &&
      (order.pagadorEntrega === 'CUSTOMER' || order.pagadorEntrega === 'RESTAURANT');

    if (deliveryChargeable && !intent.providerPaymentIdEntrega) {
      const charge = await this.provider.createCharge({
        amountCents: order.valorEntregaCents,
        method: intent.formaPagamento,
        description:
          order.pagadorEntrega === 'CUSTOMER'
            ? `Pedido ${order.id} — entrega`
            : `Pedido ${order.id} — entrega custeada pelo restaurante`,
        externalReference: `order:${order.id}:entrega`,
        payer:
          order.pagadorEntrega === 'CUSTOMER'
            ? payer
            : {
                name: order.restaurante.nomeFantasia,
                email: order.restaurante.emailFinanceiro,
                cpfCnpj: order.restaurante.cnpj,
              },
      });

      await this.prisma.$transaction([
        this.prisma.paymentIntent.update({
          where: { id: intent.id },
          data: { providerPaymentIdEntrega: charge.providerPaymentId },
        }),
        this.prisma.financialTransaction.create({
          data: {
            paymentIntentId: intent.id,
            pedidoId: order.id,
            restauranteId: order.restauranteId,
            tipo: 'COBRANCA_ENTREGA',
            valorCents: order.valorEntregaCents,
            valorLiquidoCents: order.valorEntregaCents,
            estado: 'PENDENTE',
            provider: this.provider.name,
            providerTransactionId: charge.providerPaymentId,
            descricao: `Cobrança de entrega do pedido ${order.id}`,
          },
        }),
      ]);
    }
  }

  /** Webhook PAYMENT_RECEIVED/CONFIRMED: só aqui o dinheiro é considerado pago. */
  async markPaidByProviderPayment(
    providerPaymentId: string,
    paidAt: Date,
  ): Promise<{ intentId: string; settled: boolean } | null> {
    let intent = await this.prisma.paymentIntent.findFirst({
      where: { providerPaymentIdAlimentos: providerPaymentId },
    });
    if (!intent) {
      intent = await this.prisma.paymentIntent.findFirst({
        where: { providerPaymentIdEntrega: providerPaymentId },
      });
    }
    if (!intent) return null;

    await this.prisma.$transaction(async (tx) => {
      const current = await tx.paymentIntent.findUniqueOrThrow({
        where: { id: intent!.id },
        include: { transacoes: true },
      });

      if (current.status === 'PAID' || current.status === 'SETTLED') return;

      await tx.paymentIntent.update({
        where: { id: current.id },
        data: { status: 'PAID', dataPagamento: paidAt },
      });

      for (const transaction of current.transacoes) {
        if (transaction.estado !== 'PENDENTE') continue;

        const alreadyPosted = await tx.ledgerEntry.count({
          where: { transactionId: transaction.id },
        });

        if (alreadyPosted === 0) {
          const lines =
            transaction.tipo === 'COBRANCA_ALIMENTO'
              ? [
                  {
                    conta: 'CASH_RESTAURANT' as const,
                    debitoCents: transaction.valorCents,
                  },
                  {
                    conta: 'REVENUE_RESTAURANT' as const,
                    creditoCents: transaction.valorCents,
                  },
                ]
              : transaction.tipo === 'COBRANCA_ENTREGA'
                ? [
                    {
                      conta: 'CASH_NEXUS' as const,
                      debitoCents: transaction.valorCents,
                    },
                    {
                      conta: 'OBLIGATION_COURIER' as const,
                      creditoCents: transaction.valorCents,
                    },
                  ]
                : [];

          if (lines.length) {
            await this.ledger.post(tx, {
              transactionId: transaction.id,
              tipoLancamento: `pagamento:${transaction.tipo.toLowerCase()}`,
              lines,
            });
          }
        }

        await tx.financialTransaction.update({
          where: { id: transaction.id },
          data: { estado: 'CONCLUIDO', dataLiquidacao: paidAt },
        });
      }

      await this.settleDelivery(tx, current.pedidoId);
    });

    return { intentId: intent.id, settled: true };
  }

  /**
   * Reconhece a receita do entregador e da plataforma (split interno).
   * Idempotente por pedido. Só ocorre com a cobrança de entrega CONCLUÍDA (RN-009).
   */
  async settleDeliveryForOrder(orderId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.settleDelivery(tx, orderId);
    });
  }

  private async settleDelivery(
    tx: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { entrega: true },
    });
    if (!order?.entrega || !order.entrega.entregadorId) return;

    const paidDelivery = await tx.financialTransaction.findFirst({
      where: {
        pedidoId: orderId,
        tipo: 'COBRANCA_ENTREGA',
        estado: 'CONCLUIDO',
      },
    });
    if (!paidDelivery) return;

    const alreadySettled = await tx.financialTransaction.findFirst({
      where: { providerTransactionId: `nexus:settle:${orderId}` },
    });
    if (alreadySettled) return;

    const courierCents = order.valorRemuneracaoCents;
    const platformCents = order.taxaPlataformaCents;

    const settlement = await tx.financialTransaction.create({
      data: {
        pedidoId: orderId,
        restauranteId: order.restauranteId,
        entregadorId: order.entrega.entregadorId,
        tipo: 'SPLIT',
        valorCents: courierCents + platformCents,
        valorLiquidoCents: courierCents,
        estado: 'CONCLUIDO',
        providerTransactionId: `nexus:settle:${orderId}`,
        descricao: `Split interno da entrega do pedido ${orderId}`,
      },
    });

    if (courierCents > 0) {
      await this.ledger.post(tx, {
        transactionId: settlement.id,
        tipoLancamento: 'split:entregador',
        lines: [
          { conta: 'OBLIGATION_COURIER', debitoCents: courierCents },
          { conta: 'REVENUE_COURIER', creditoCents: courierCents },
        ],
      });
    }
    if (platformCents > 0) {
      await this.ledger.post(tx, {
        transactionId: settlement.id,
        tipoLancamento: 'split:nexus',
        lines: [
          { conta: 'OBLIGATION_COURIER', debitoCents: platformCents },
          { conta: 'REVENUE_NEXUS', creditoCents: platformCents },
        ],
      });
    }
  }

  /**
   * Chargeback (contestação) confirmado pelo provedor.
   * Reverte a receita reconhecida com lançamentos compensatórios — nunca
   * apaga lançamentos — e marca o intent como CHARGEBACK. Idempotente por
   * evento do provedor (providerTransactionId `nexus:chargeback:<eventId>`).
   */
  async confirmChargeback(
    providerPaymentId: string,
    requestedCents: number,
    eventId: string,
    confirmedAt: Date,
  ): Promise<boolean> {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { providerPaymentIdAlimentos: providerPaymentId },
      include: { pedido: { include: { entrega: true } }, transacoes: true },
    });
    const byDelivery = intent
      ? null
      : await this.prisma.paymentIntent.findUnique({
          where: { providerPaymentIdEntrega: providerPaymentId },
          include: { pedido: { include: { entrega: true } }, transacoes: true },
        });
    const found = intent ?? byDelivery;
    if (!found) return false;

    const scope =
      found.providerPaymentIdAlimentos === providerPaymentId
        ? 'ALIMENTOS'
        : 'ENTREGA';
    const maxCents =
      scope === 'ALIMENTOS'
        ? found.valorAlimentosCents
        : found.valorEntregaCents;
    const amount = Math.min(
      requestedCents > 0 ? requestedCents : maxCents,
      maxCents,
    );
    if (amount <= 0) return false;

    const alreadyPosted = await this.prisma.financialTransaction.findUnique({
      where: { providerTransactionId: `nexus:chargeback:${eventId}` },
    });
    if (alreadyPosted) return true;

    await this.prisma.$transaction(async (tx) => {
      const transaction = await tx.financialTransaction.create({
        data: {
          paymentIntentId: found.id,
          pedidoId: found.pedidoId,
          restauranteId: found.pedido.restauranteId,
          entregadorId: found.pedido.entrega?.entregadorId,
          tipo: 'CHARGEBACK',
          valorCents: amount,
          valorLiquidoCents: amount,
          estado: 'CONCLUIDO',
          provider: found.provider,
          providerTransactionId: `nexus:chargeback:${eventId}`,
          descricao: `Chargeback (${scope}) do pedido ${found.pedidoId} — evento ${eventId}`,
          dataLiquidacao: confirmedAt,
        },
      });

      if (scope === 'ALIMENTOS') {
        await this.ledger.post(tx, {
          transactionId: transaction.id,
          tipoLancamento: 'chargeback:alimentos',
          lines: [
            { conta: 'REVENUE_RESTAURANT', debitoCents: amount },
            { conta: 'CASH_RESTAURANT', creditoCents: amount },
          ],
        });
      } else {
        const settled = found.transacoes.some(
          (t) => t.providerTransactionId === `nexus:settle:${found.pedidoId}`,
        );
        const deliveryTotal = found.valorEntregaCents || 1;
        const courierCents = Math.round(
          (found.pedido.valorRemuneracaoCents * amount) / deliveryTotal,
        );
        const platformCents = amount - courierCents;

        const lines = settled
          ? [
              ...(courierCents > 0
                ? [
                    {
                      conta: 'REVENUE_COURIER' as const,
                      debitoCents: courierCents,
                    },
                  ]
                : []),
              ...(platformCents > 0
                ? [
                    {
                      conta: 'REVENUE_NEXUS' as const,
                      debitoCents: platformCents,
                    },
                  ]
                : []),
              { conta: 'CASH_NEXUS' as const, creditoCents: amount },
            ]
          : [
              { conta: 'OBLIGATION_COURIER' as const, debitoCents: amount },
              { conta: 'CASH_NEXUS' as const, creditoCents: amount },
            ];

        await this.ledger.post(tx, {
          transactionId: transaction.id,
          tipoLancamento: 'chargeback:entrega',
          lines,
        });
      }

      await tx.paymentIntent.update({
        where: { id: found.id },
        data: { status: 'CHARGEBACK' },
      });
    });

    return true;
  }

  /**
   * Estorno automático em cancelamento de pedido (antes da coleta).
   * Executado em nome do restaurante, conforme RN-007.
   */
  async refundByOrderCancellation(orderId: string, motivo: string) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { pedidoId: orderId },
    });
    if (!intent || !['PAID', 'SETTLED'].includes(intent.status)) return null;

    return this.executeRefund(intent.id, { motivo }, {
      sub: intent.pedidoId,
      subjectType: 'RESTAURANT',
      role: 'RESTAURANT',
      name: 'Sistema NEXUS',
      email: 'system@nexus.local',
    });
  }

  async requestRefund(user: AuthUser, intentId: string, dto: RefundDto) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: { pedido: true, estornos: true },
    });
    if (!intent) {
      throw DomainError.notFound(
        'PAYMENT_INTENT_NOT_FOUND',
        'Intenção de pagamento não encontrada',
      );
    }

    const isAdmin = user.role === 'ADMIN';
    const isRestaurant =
      user.role === 'RESTAURANT' &&
      user.restaurantId === intent.pedido.restauranteId;
    if (!isAdmin && !isRestaurant) {
      throw DomainError.forbidden(
        'REFUND_FORBIDDEN',
        'Somente administrador ou o restaurante podem solicitar estorno',
      );
    }
    if (intent.status !== 'PAID' && intent.status !== 'SETTLED') {
      throw DomainError.unprocessable(
        'REFUND_NOT_ALLOWED',
        'Só é possível estornar pagamentos confirmados',
      );
    }

    return this.executeRefund(intent.id, dto, user);
  }

  private async executeRefund(
    intentId: string,
    dto: RefundDto,
    solicitante: AuthUser,
  ) {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: { pedido: true, estornos: true },
    });
    if (!intent) {
      throw DomainError.notFound(
        'PAYMENT_INTENT_NOT_FOUND',
        'Intenção de pagamento não encontrada',
      );
    }

    const totalCharged =
      intent.valorAlimentosCents +
      (intent.providerPaymentIdEntrega ? intent.valorEntregaCents : 0);

    const alreadyRefunded = intent.estornos
      .filter((refund) => refund.status !== 'FAILED')
      .reduce((sum, refund) => sum + refund.valorCents, 0);

    const available = totalCharged - alreadyRefunded;
    const amount = dto.valorCents ?? available;

    if (amount <= 0 || amount > available) {
      throw DomainError.unprocessable(
        'REFUND_INVALID_AMOUNT',
        'Valor de estorno inválido',
        { available, requested: amount },
      );
    }

    const allocations: Array<{
      escopo: 'ALIMENTOS' | 'ENTREGA';
      amountCents: number;
      providerPaymentId: string;
    }> = [];

    let remaining = amount;
    const foodRefunded = intent.estornos
      .filter((r) => r.escopo === 'ALIMENTOS')
      .reduce((sum, r) => sum + r.valorCents, 0);
    const foodAvailable = intent.valorAlimentosCents - foodRefunded;

    if (remaining > 0 && foodAvailable > 0) {
      const foodAmount = Math.min(remaining, foodAvailable);
      allocations.push({
        escopo: 'ALIMENTOS',
        amountCents: foodAmount,
        providerPaymentId: intent.providerPaymentIdAlimentos as string,
      });
      remaining -= foodAmount;
    }

    if (remaining > 0 && intent.providerPaymentIdEntrega) {
      allocations.push({
        escopo: 'ENTREGA',
        amountCents: remaining,
        providerPaymentId: intent.providerPaymentIdEntrega,
      });
      remaining = 0;
    }

    if (remaining > 0 || allocations.length === 0) {
      throw DomainError.unprocessable(
        'REFUND_UNAVAILABLE_SCOPE',
        'Não há cobrança disponível para o valor solicitado',
      );
    }

    const results = [];
    for (const allocation of allocations) {
      const refund = await this.prisma.refund.create({
        data: {
          paymentIntentId: intent.id,
          valorCents: allocation.amountCents,
          escopo: allocation.escopo,
          motivo: dto.motivo,
          status: 'PENDING',
          solicitadoPor: solicitante.subjectType,
          solicitadoPorId: solicitante.sub,
        },
      });

      try {
        const providerRefund = await this.provider.createRefund({
          providerPaymentId: allocation.providerPaymentId,
          amountCents: allocation.amountCents,
          reason: dto.motivo,
        });
        results.push(
          await this.prisma.refund.update({
            where: { id: refund.id },
            data: {
              providerRefundId: providerRefund.providerRefundId,
              status: providerRefund.status === 'FAILED' ? 'FAILED' : 'PENDING',
            },
          }),
        );
      } catch (error) {
        await this.prisma.refund.update({
          where: { id: refund.id },
          data: { status: 'FAILED' },
        });
        throw error;
      }
    }

    return results;
  }

  /**
   * Confirmação de estorno via webhook. Cria lançamento reverso e marca o
   * estorno como concluído. Nunca apaga lançamentos anteriores.
   */
  async confirmRefund(
    intentId: string,
    refundedCents: number,
    confirmedAt: Date,
  ): Promise<boolean> {
    const intent = await this.prisma.paymentIntent.findUnique({
      where: { id: intentId },
      include: { pedido: { include: { entrega: true } }, estornos: true, transacoes: true },
    });
    if (!intent) return false;

    await this.prisma.$transaction(async (tx) => {
      const pending = intent.estornos.filter((r) => r.status === 'PENDING');
      let remaining = refundedCents;

      for (const refund of pending) {
        if (remaining <= 0) break;
        const amount = Math.min(remaining, refund.valorCents);

        const transaction = await tx.financialTransaction.create({
          data: {
            paymentIntentId: intent.id,
            pedidoId: intent.pedidoId,
            restauranteId: intent.pedido.restauranteId,
            entregadorId: intent.pedido.entrega?.entregadorId,
            tipo: 'ESTORNO',
            valorCents: amount,
            valorLiquidoCents: amount,
            estado: 'CONCLUIDO',
            provider: intent.provider,
            providerTransactionId: `nexus:refund:${refund.id}`,
            descricao: `Estorno (${refund.escopo}) do pedido ${intent.pedidoId}`,
            dataLiquidacao: confirmedAt,
          },
        });

        if (refund.escopo === 'ALIMENTOS') {
          await this.ledger.post(tx, {
            transactionId: transaction.id,
            tipoLancamento: 'estorno:alimentos',
            lines: [
              { conta: 'REVENUE_RESTAURANT', debitoCents: amount },
              { conta: 'CASH_RESTAURANT', creditoCents: amount },
            ],
          });
        } else {
          const settled = intent.transacoes.some(
            (t) => t.providerTransactionId === `nexus:settle:${intent.pedidoId}`,
          );
          const deliveryTotal = intent.valorEntregaCents || 1;
          const courierCents = Math.round(
            (intent.pedido.valorRemuneracaoCents * amount) / deliveryTotal,
          );
          const platformCents = amount - courierCents;

          const lines = settled
            ? [
                ...(courierCents > 0
                  ? [
                      {
                        conta: 'REVENUE_COURIER' as const,
                        debitoCents: courierCents,
                      },
                    ]
                  : []),
                ...(platformCents > 0
                  ? [
                      {
                        conta: 'REVENUE_NEXUS' as const,
                        debitoCents: platformCents,
                      },
                    ]
                  : []),
                { conta: 'CASH_NEXUS' as const, creditoCents: amount },
              ]
            : [
                { conta: 'OBLIGATION_COURIER' as const, debitoCents: amount },
                { conta: 'CASH_NEXUS' as const, creditoCents: amount },
              ];

          await this.ledger.post(tx, {
            transactionId: transaction.id,
            tipoLancamento: 'estorno:entrega',
            lines,
          });
        }

        await tx.refund.update({
          where: { id: refund.id },
          data: { status: 'DONE' },
        });

        remaining -= amount;
      }

      const refundedTotal = await tx.refund.aggregate({
        where: { paymentIntentId: intent.id, status: 'DONE' },
        _sum: { valorCents: true },
      });
      const totalCharged =
        intent.valorAlimentosCents +
        (intent.providerPaymentIdEntrega ? intent.valorEntregaCents : 0);
      const status: PaymentStatus =
        (refundedTotal._sum.valorCents ?? 0) >= totalCharged
          ? 'REFUNDED'
          : 'PARTIALLY_REFUNDED';

      await tx.paymentIntent.update({
        where: { id: intent.id },
        data: { status },
      });
    });

    return true;
  }

  async findIntentByPaymentId(providerPaymentId: string) {
    return this.prisma.paymentIntent.findFirst({
      where: {
        OR: [
          { providerPaymentIdAlimentos: providerPaymentId },
          { providerPaymentIdEntrega: providerPaymentId },
        ],
      },
    });
  }

  /** Marca intent como SETTLED quando o provedor confirma a liquidação. */
  async markSettled(providerPaymentId: string): Promise<void> {
    const intent = await this.findIntentByPaymentId(providerPaymentId);
    if (!intent) return;
    if (intent.status === 'PAID') {
      await this.prisma.paymentIntent.update({
        where: { id: intent.id },
        data: { status: 'SETTLED' },
      });
    }
  }

  /** Usado pelo módulo de entregas para saber se a entrega já foi paga. */
  async isDeliveryPaid(orderId: string): Promise<boolean> {
    const payment = await this.prisma.financialTransaction.findFirst({
      where: {
        pedidoId: orderId,
        tipo: 'COBRANCA_ENTREGA',
        estado: 'CONCLUIDO',
      },
    });
    return Boolean(payment);
  }

  /** Repasse manual (Fluxo D) — mantido aqui para reutilizar o adapter. */
  async createTransfer(input: {
    amountCents: number;
    destinationId: string;
    externalReference: string;
    description?: string;
  }) {
    return this.provider.createPayout(input);
  }
}
