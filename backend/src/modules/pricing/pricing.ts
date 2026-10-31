import { DomainError } from '../../common/errors/domain-error';

export interface DeliveryPricingConfig {
  taxaBaseCents: number;
  taxaPorKmCents: number;
  taxaMinimaCents: number;
  remuneracaoBaseCents: number;
  remuneracaoPorKmCents: number;
  remuneracaoMinimaCents: number;
}

export interface DeliveryPricingResult {
  valorEntregaCents: number;
  valorRemuneracaoCents: number;
  taxaPlataformaCents: number;
}

export interface SplitRecipient {
  walletId: string;
  amountCents: number;
}

/**
 * Preço da entrega: P = max(P_min, B + K * d) + T
 * Remuneração:     R = max(R_min, B_r + K_r * d)
 * Regra: R <= P (RN-004/RN-008), plataforma fica com P - R.
 */
export function calculateDeliveryPricing(
  config: DeliveryPricingConfig,
  distanceKm: number,
  extrasCents = 0,
): DeliveryPricingResult {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) {
    throw new DomainError(
      'PRICING_INVALID_DISTANCE',
      'Distância inválida para cálculo da entrega',
    );
  }
  if (!Number.isInteger(extrasCents) || extrasCents < 0) {
    throw new DomainError(
      'PRICING_INVALID_EXTRAS',
      'Extras da entrega inválidos',
    );
  }

  const distanceCents = Math.round(config.taxaPorKmCents * distanceKm);
  const valorEntregaCents =
    Math.max(config.taxaMinimaCents, config.taxaBaseCents + distanceCents) +
    extrasCents;

  const remuneracaoDistanceCents = Math.round(
    config.remuneracaoPorKmCents * distanceKm,
  );
  const valorRemuneracaoCents = Math.max(
    config.remuneracaoMinimaCents,
    config.remuneracaoBaseCents + remuneracaoDistanceCents,
  );

  if (valorRemuneracaoCents > valorEntregaCents) {
    throw new DomainError(
      'PRICING_REMUNERATION_EXCEEDS_DELIVERY',
      'A remuneração do entregador não pode exceder o valor da entrega',
      422,
    );
  }

  return {
    valorEntregaCents,
    valorRemuneracaoCents,
    taxaPlataformaCents: valorEntregaCents - valorRemuneracaoCents,
  };
}

/** RN-008: rejeitar split que excede o líquido antes de chamar o provedor. */
export function assertSplitWithinNet(
  recipients: SplitRecipient[],
  netCents: number,
): void {
  const total = recipients.reduce((sum, r) => sum + r.amountCents, 0);
  if (total > netCents) {
    throw new DomainError(
      'SPLIT_EXCEEDS_NET_VALUE',
      'A soma do split excede o valor líquido disponível',
      422,
      { total, netCents },
    );
  }
  if (recipients.some((r) => r.amountCents <= 0)) {
    throw new DomainError(
      'SPLIT_INVALID_AMOUNT',
      'Cada recebedor do split deve ter valor positivo',
      422,
    );
  }
}

export function buildDeliverySplit(
  valorRemuneracaoCents: number,
  taxaPlataformaCents: number,
  courierWalletId: string,
  nexusWalletId: string,
): SplitRecipient[] {
  return [
    { walletId: courierWalletId, amountCents: valorRemuneracaoCents },
    { walletId: nexusWalletId, amountCents: taxaPlataformaCents },
  ];
}

export function sumItemsCents(
  items: Array<{ precoUnitCents: number; quantidade: number }>,
): number {
  return items.reduce(
    (total, item) => total + item.precoUnitCents * item.quantidade,
    0,
  );
}
