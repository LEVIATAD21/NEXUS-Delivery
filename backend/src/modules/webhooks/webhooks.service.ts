import { Inject, Injectable, Logger } from '@nestjs/common';
import { PaymentProvider, Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentsService } from '../payments/payments.service';
import { FinancialService } from '../financial/financial.service';
import {
  PAYMENT_PROVIDER_PORT,
  PaymentProviderPort,
  ProviderWebhookPayload,
} from '../payments/payment-provider.interface';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly financial: FinancialService,
    @Inject(PAYMENT_PROVIDER_PORT)
    private readonly provider: PaymentProviderPort,
  ) {}

  async handle(
    providerParam: string,
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | undefined,
    payload: ProviderWebhookPayload,
  ): Promise<{ received: boolean; duplicate: boolean; eventId: string }> {
    const expected = this.provider.name.toLowerCase();
    if (providerParam.toLowerCase() !== expected) {
      throw DomainError.notFound(
        'WEBHOOK_PROVIDER_UNKNOWN',
        'Provedor de webhook desconhecido',
      );
    }

    const verification = this.provider.verifyWebhook(headers, rawBody, payload);
    if (!verification.valid) {
      throw DomainError.unauthorized(
        'WEBHOOK_INVALID_SIGNATURE',
        'Assinatura/token do webhook inválido',
      );
    }

    const eventId = verification.eventId || String(payload.id ?? '');
    const eventType = verification.eventType || String(payload.event ?? '');

    if (!eventId || !eventType) {
      throw DomainError.unprocessable(
        'WEBHOOK_INVALID_PAYLOAD',
        'Evento sem id ou tipo',
      );
    }

    const existing = await this.prisma.webhookEvent.findUnique({
      where: {
        provider_eventId: {
          provider: this.provider.name as PaymentProvider,
          eventId,
        },
      },
    });

    if (existing?.status === 'PROCESSED' || existing?.status === 'IGNORED') {
      return { received: true, duplicate: true, eventId };
    }
    if (existing?.status === 'RECEIVED') {
      // Requisição anterior ainda em processamento: provedor pode reenviar.
      return { received: true, duplicate: true, eventId };
    }

    const event =
      existing ??
      (await this.prisma.webhookEvent.create({
        data: {
          provider: this.provider.name as PaymentProvider,
          eventId,
          eventType,
          payload: this.toJson(payload),
          // Nunca persistir o segredo do webhook; apenas registrar presença.
          assinatura: headers['asaas-access-token'] ? 'present' : null,
        },
      }));

    try {
      const outcome = await this.process(eventType, payload, eventId);
      await this.prisma.webhookEvent.update({
        where: { id: event.id },
        data: {
          status: outcome === 'ignored' ? 'IGNORED' : 'PROCESSED',
          processadoEm: new Date(),
          erro: null,
        },
      });
      return { received: true, duplicate: false, eventId };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      await this.prisma.webhookEvent.update({
        where: { id: event.id },
        data: { status: 'FAILED', erro: message, processadoEm: new Date() },
      });
      this.logger.error(
        JSON.stringify({ event: 'webhook.failed', eventId, eventType, message }),
      );
      throw error;
    }
  }

  private async process(
    eventType: string,
    payload: ProviderWebhookPayload,
    eventId: string,
  ): Promise<'processed' | 'ignored'> {
    const providerPaymentId = payload.payment?.id ?? '';

    switch (eventType) {
      case 'PAYMENT_RECEIVED':
      case 'PAYMENT_CONFIRMED': {
        if (!providerPaymentId) return 'ignored';
        const result = await this.payments.markPaidByProviderPayment(
          providerPaymentId,
          new Date(),
        );
        return result ? 'processed' : 'ignored';
      }

      case 'PAYMENT_SPLIT_DONE':
      case 'PAYMENT_SPLIT_RECEIVED': {
        // Cobranças criadas pela NEXUS não usam split no provedor (Fluxo D):
        // a divisão é interna e registrada no ledger. Eventos são auditados.
        await this.audit('SPLIT_EVENT_RECEIVED', providerPaymentId, payload);
        return 'processed';
      }

      case 'PAYMENT_SPLIT_DIVERGENCE_BLOCK': {
        await this.audit('SPLIT_DIVERGENCE_BLOCK', providerPaymentId, payload);
        const intent = await this.payments.findIntentByPaymentId(
          providerPaymentId,
        );
        if (intent) {
          await this.prisma.financialTransaction.create({
            data: {
              paymentIntentId: intent.id,
              pedidoId: intent.pedidoId,
              tipo: 'AJUSTE',
              valorCents: 0,
              valorLiquidoCents: 0,
              estado: 'PENDENTE',
              descricao: 'Divergência de split sinalizada pelo provedor',
            },
          });
        }
        return 'processed';
      }

      case 'PAYMENT_CHARGEBACK':
      case 'PAYMENT_CHARGEBACK_REQUESTED':
      case 'PAYMENT_CHARGEBACK_DISPUTE': {
        if (!providerPaymentId) return 'ignored';
        const chargeback = (payload as Record<string, unknown>).chargeback as
          | { value?: number; amountCents?: number }
          | undefined;
        const requested =
          Number(chargeback?.amountCents ?? chargeback?.value ?? 0) || 0;
        await this.audit('CHARGEBACK_RECEIVED', providerPaymentId, payload);
        const handled = await this.payments.confirmChargeback(
          providerPaymentId,
          requested,
          eventId,
          new Date(),
        );
        return handled ? 'processed' : 'ignored';
      }

      case 'PAYMENT_REFUNDED':
      case 'PAYMENT_PARTIALLY_REFUNDED': {
        if (!providerPaymentId) return 'ignored';
        const intent = await this.payments.findIntentByPaymentId(
          providerPaymentId,
        );
        if (!intent) return 'ignored';

        const refunded =
          Number(
            (payload as Record<string, unknown>).refundedValue ??
              payload.payment?.refundedValue ??
              0,
          ) || intent.totalCents;

        await this.payments.confirmRefund(intent.id, refunded, new Date());
        return 'processed';
      }

      case 'TRANSFER_CONFIRMED':
      case 'TRANSFER_DONE': {
        const transferId = payload.transfer?.id ?? '';
        if (!transferId) return 'ignored';
        const confirmed = await this.financial.confirmPayout(transferId);
        return confirmed ? 'processed' : 'ignored';
      }

      case 'TRANSFER_FAILED': {
        const transferId = payload.transfer?.id ?? '';
        if (!transferId) return 'ignored';
        const failed = await this.financial.failPayout(transferId);
        return failed ? 'processed' : 'ignored';
      }

      case 'ACCOUNT_APPROVED':
      case 'ACCOUNT_CREATED': {
        const accountId = payload.account?.id ?? '';
        if (!accountId) return 'ignored';
        await this.prisma.providerAccount.updateMany({
          where: { providerAccountId: accountId },
          data:
            eventType === 'ACCOUNT_APPROVED'
              ? { status: 'APPROVED', canReceive: true }
              : { status: 'PENDING' },
        });
        return 'processed';
      }

      case 'ACCOUNT_DECLINED': {
        const accountId = payload.account?.id ?? '';
        if (!accountId) return 'ignored';
        await this.prisma.providerAccount.updateMany({
          where: { providerAccountId: accountId },
          data: { status: 'REJECTED', canReceive: false },
        });
        return 'processed';
      }

      case 'PAYMENT_OVERDUE': {
        await this.audit('PAYMENT_OVERDUE', providerPaymentId, payload);
        return 'processed';
      }

      default:
        this.logger.log(
          JSON.stringify({ event: 'webhook.ignored', eventType }),
        );
        return 'ignored';
    }
  }

  private async audit(
    action: string,
    providerPaymentId: string,
    payload: ProviderWebhookPayload,
  ): Promise<void> {
    await this.prisma.auditLog.create({
      data: {
        atorTipo: 'ADMIN',
        atorId: '00000000-0000-0000-0000-000000000000',
        acao: action,
        entidade: 'webhook',
        entidadeId: providerPaymentId || null,
        metadata: this.toJson(payload),
      },
    });
  }

  private toJson(value: unknown): Prisma.InputJsonValue {
    return JSON.parse(JSON.stringify(value ?? {})) as Prisma.InputJsonValue;
  }
}
