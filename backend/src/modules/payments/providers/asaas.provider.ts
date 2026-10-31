import { Inject, Injectable, Logger } from '@nestjs/common';
import { PaymentMethod } from '@prisma/client';
import { timingSafeEqual } from 'node:crypto';
import { APP_CONFIG } from '../../../config/app-config.module';
import { AppConfig } from '../../../config/app.config';
import { DomainError } from '../../../common/errors/domain-error';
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

const BILLING_TYPE: Record<PaymentMethod, string> = {
  PIX: 'PIX',
  CARTAO_CREDITO: 'CREDIT_CARD',
  CARTAO_DEBITO: 'DEBIT_CARD',
  BOLETO: 'BOLETO',
};

function toDecimal(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

/**
 * Adapter Asaas (sandbox por padrão).
 * Documentação: https://docs.asaas.com — split por walletId, subcontas via BaaS.
 * Segredos permanecem exclusivamente no backend.
 */
@Injectable()
export class AsaasPaymentProvider implements PaymentProviderPort {
  readonly name = 'ASAAS' as const;
  private readonly logger = new Logger(AsaasPaymentProvider.name);

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  async createCharge(input: CreateChargeInput): Promise<CreateChargeResult> {
    const customerId = await this.createCustomer(input);

    const payload: Record<string, unknown> = {
      customer: customerId,
      billingType: BILLING_TYPE[input.method],
      value: toDecimal(input.amountCents),
      dueDate: new Date().toISOString().slice(0, 10),
      description: input.description,
      externalReference: input.externalReference,
    };

    if (input.split?.length) {
      payload.split = input.split.map((recipient) => ({
        walletId: recipient.walletId,
        fixedValue: toDecimal(recipient.amountCents),
        percentualValue: 0,
      }));
    }

    const response = await this.request<{ id: string; status: string }>(
      'POST',
      '/payments',
      payload,
    );

    return {
      providerPaymentId: response.id,
      status: response.status === 'RECEIVED' || response.status === 'CONFIRMED'
        ? 'PAID'
        : 'PENDING',
      raw: response,
    };
  }

  async createPayout(
    input: CreatePayoutInput,
  ): Promise<CreatePayoutResult> {
    const response = await this.request<{ id: string; status: string }>(
      'POST',
      '/transfers',
      {
        value: toDecimal(input.amountCents),
        walletId: input.destinationId,
        externalReference: input.externalReference,
        description: input.description,
      },
    );
    return {
      providerTransferId: response.id,
      status: response.status === 'DONE' ? 'PAID' : 'PROCESSING',
      raw: response,
    };
  }

  async createRefund(input: CreateRefundInput): Promise<CreateRefundResult> {
    const response = await this.request<{ id: string; status: string }>(
      'POST',
      `/payments/${input.providerPaymentId}/refund`,
      {
        value: toDecimal(input.amountCents),
        description: input.reason,
      },
    );
    const status =
      response.status === 'DONE'
        ? 'DONE'
        : response.status === 'FAILED'
          ? 'FAILED'
          : 'PENDING';
    return { providerRefundId: response.id, status, raw: response };
  }

  async createSubAccount(
    input: CreateSubAccountInput,
  ): Promise<CreateSubAccountResult> {
    const response = await this.request<{
      id: string;
      walletId?: string;
      accountNumber?: { walletId?: string };
    }>('POST', '/accounts', {
      name: input.name,
      email: input.email,
      cpfCnpj: input.cpfCnpj,
      phone: input.phone,
      companyType: input.companyType,
      externalReference: `${input.ownerType}:${input.ownerId}`,
    });

    return {
      providerAccountId: response.id,
      walletId: response.walletId ?? response.accountNumber?.walletId,
      status: 'PENDING',
      raw: response,
    };
  }

  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    _rawBody: Buffer | undefined,
    payload: ProviderWebhookPayload,
  ): WebhookVerification {
    const header = headers['asaas-access-token'];
    const provided = Array.isArray(header) ? header[0] : header;
    const expected = this.config.asaasWebhookToken;

    const valid =
      Boolean(provided) &&
      Boolean(expected) &&
      provided !== undefined &&
      provided.length === expected.length &&
      timingSafeEqual(Buffer.from(provided), Buffer.from(expected));

    return {
      valid,
      eventId: String(payload.id ?? ''),
      eventType: String(payload.event ?? ''),
    };
  }

  private async createCustomer(input: CreateChargeInput): Promise<string> {
    const response = await this.request<{ id: string }>('POST', '/customers', {
      name: input.payer.name,
      email: input.payer.email,
      cpfCnpj: input.payer.cpfCnpj,
      externalReference: input.externalReference,
    });
    return response.id;
  }

  private async request<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: unknown,
  ): Promise<T> {
    if (!this.config.asaasApiKey) {
      throw new DomainError(
        'PAYMENT_PROVIDER_NOT_CONFIGURED',
        'Provedor Asaas não configurado (ASAAS_API_KEY ausente)',
        503,
      );
    }

    const url = `${this.config.asaasBaseUrl}${path}`;
    const maxAttempts = 3;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const response = await fetch(url, {
          method,
          headers: {
            'Content-Type': 'application/json',
            access_token: this.config.asaasApiKey,
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(15_000),
        });

        const text = await response.text();
        const parsed = text ? (JSON.parse(text) as unknown) : {};

        if (!response.ok) {
          const retriable = response.status >= 500 || response.status === 429;
          if (retriable && attempt < maxAttempts) {
            await this.sleep(attempt * 300);
            continue;
          }
          this.logger.error(
            JSON.stringify({
              event: 'asaas.request.failed',
              method,
              path,
              status: response.status,
              response: parsed,
            }),
          );
          throw new DomainError(
            'PAYMENT_PROVIDER_ERROR',
            'Falha ao comunicar com o provedor de pagamentos',
            502,
          );
        }

        return parsed as T;
      } catch (error) {
        if (error instanceof DomainError) throw error;
        if (attempt === maxAttempts) {
          throw new DomainError(
            'PAYMENT_PROVIDER_UNAVAILABLE',
            'Provedor de pagamentos indisponível',
            503,
          );
        }
        await this.sleep(attempt * 300);
      }
    }

    throw new DomainError(
      'PAYMENT_PROVIDER_UNAVAILABLE',
      'Provedor de pagamentos indisponível',
      503,
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
