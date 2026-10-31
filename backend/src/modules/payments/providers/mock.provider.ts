import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  CreateChargeInput,
  CreateChargeResult,
  CreatePayoutInput,
  CreatePayoutResult,
  CreateRefundInput,
  CreateRefundResult,
  CreateSubAccountInput,
  CreateSubAccountResult,
  PaymentProviderPort,
  ProviderWebhookPayload,
  WebhookVerification,
} from '../payment-provider.interface';

/**
 * Provedor de desenvolvimento/homologação.
 * Nunca confirma pagamento sozinho: o pagamento só é marcado como PAID
 * após um webhook válido (simulável em POST /api/v1/webhooks/mock).
 */
@Injectable()
export class MockPaymentProvider implements PaymentProviderPort {
  readonly name = 'MOCK' as const;
  private readonly logger = new Logger(MockPaymentProvider.name);

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const providerPaymentId = `mock_pay_${randomUUID()}`;
    this.logger.log(
      JSON.stringify({
        event: 'mock.charge.created',
        providerPaymentId,
        amountCents: input.amountCents,
        externalReference: input.externalReference,
        split: input.split,
      }),
    );
    return { providerPaymentId, status: 'PENDING' };
  }

  async createPayout(input: CreatePayoutInput): Promise<CreatePayoutResult> {
    return {
      providerTransferId: `mock_tr_${randomUUID()}`,
      status: 'PROCESSING',
      raw: input,
    };
  }

  async createRefund(input: CreateRefundInput): Promise<CreateRefundResult> {
    return {
      providerRefundId: `mock_refund_${randomUUID()}`,
      status: 'PENDING',
      raw: input,
    };
  }

  async createSubAccount(
    input: CreateSubAccountInput,
  ): Promise<CreateSubAccountResult> {
    return {
      providerAccountId: `mock_acc_${randomUUID()}`,
      walletId: `mock_wallet_${randomUUID()}`,
      status: 'APPROVED',
      raw: input,
    };
  }

  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    _rawBody: Buffer | undefined,
    payload: ProviderWebhookPayload,
  ): WebhookVerification {
    const token = headers['x-mock-webhook-token'];
    const expected = process.env.MOCK_WEBHOOK_TOKEN ?? 'mock-webhook-token';
    const provided = Array.isArray(token) ? token[0] : token;

    return {
      valid: provided === expected,
      eventId: String(payload.id ?? ''),
      eventType: String(payload.event ?? ''),
    };
  }
}
