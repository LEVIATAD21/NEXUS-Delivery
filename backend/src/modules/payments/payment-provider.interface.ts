import { PaymentMethod, PaymentProvider } from '@prisma/client';

export interface ProviderSplitRecipient {
  walletId: string;
  amountCents: number;
}

export interface CreateChargeInput {
  amountCents: number;
  method: PaymentMethod;
  description: string;
  externalReference: string;
  payer: {
    name: string;
    email: string;
    cpfCnpj?: string;
  };
  /** Split calculado sobre o valor líquido (RN-004). */
  split?: ProviderSplitRecipient[];
  /** Conta que recebe integralmente a cobrança (subconta do restaurante). */
  walletId?: string;
}

export interface CreateChargeResult {
  providerPaymentId: string;
  status: 'PENDING' | 'PAID';
  raw?: unknown;
}

export interface CreatePayoutInput {
  amountCents: number;
  destinationId: string;
  externalReference: string;
  description?: string;
}

export interface CreatePayoutResult {
  providerTransferId: string;
  status: 'PROCESSING' | 'PAID';
  raw?: unknown;
}

export interface CreateRefundInput {
  providerPaymentId: string;
  amountCents: number;
  reason?: string;
}

export interface CreateRefundResult {
  providerRefundId: string;
  status: 'PENDING' | 'DONE' | 'FAILED';
  raw?: unknown;
}

export interface WebhookVerification {
  valid: boolean;
  eventId: string;
  eventType: string;
}

export interface CreateSubAccountInput {
  ownerType: 'RESTAURANT' | 'COURIER';
  ownerId: string;
  name: string;
  email: string;
  cpfCnpj: string;
  phone?: string;
  companyType?: 'MEI' | 'LIMITED' | 'INDIVIDUAL' | 'ASSOCIATION';
}

export interface CreateSubAccountResult {
  providerAccountId: string;
  walletId?: string;
  status: 'PENDING' | 'APPROVED';
  raw?: unknown;
}

export interface ProviderWebhookPayload {
  id?: string;
  event?: string;
  payment?: {
    id?: string;
    status?: string;
    externalReference?: string;
    value?: number;
    split?: Array<{ walletId?: string; fixedValue?: number; status?: string }>;
    refundedValue?: number;
  };
  refundedValue?: number;
  chargeback?: { id?: string; value?: number; amountCents?: number; status?: string };
  transfer?: { id?: string; status?: string; externalReference?: string };
  account?: { id?: string; status?: string };
  [key: string]: unknown;
}

/**
 * Porta comum de pagamentos. Trocar de gateway = nova implementação,
 * sem alterar a lógica financeira (adapter pattern).
 */
export interface PaymentProviderPort {
  readonly name: PaymentProvider;
  createCharge(input: CreateChargeInput): Promise<CreateChargeResult>;
  createPayout(input: CreatePayoutInput): Promise<CreatePayoutResult>;
  createRefund(input: CreateRefundInput): Promise<CreateRefundResult>;
  createSubAccount(
    input: CreateSubAccountInput,
  ): Promise<CreateSubAccountResult>;
  verifyWebhook(
    headers: Record<string, string | string[] | undefined>,
    rawBody: Buffer | undefined,
    payload: ProviderWebhookPayload,
  ): WebhookVerification;
}

export const PAYMENT_PROVIDER_PORT = 'PAYMENT_PROVIDER_PORT';
