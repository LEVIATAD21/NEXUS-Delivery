import {
  assertSplitWithinNet,
  buildDeliverySplit,
  calculateDeliveryPricing,
  sumItemsCents,
} from './pricing';

const config = {
  taxaBaseCents: 300,
  taxaPorKmCents: 200,
  taxaMinimaCents: 800,
  remuneracaoBaseCents: 300,
  remuneracaoPorKmCents: 150,
  remuneracaoMinimaCents: 500,
};

describe('calculateDeliveryPricing', () => {
  it('aplica a fórmula P = max(Pmin, B + K*d) + T', () => {
    const result = calculateDeliveryPricing(config, 4, 100);
    expect(result.valorEntregaCents).toBe(1200); // max(800, 300+800) + 100
  });

  it('aplica a remuneração R = max(Rmin, Br + Kr*d)', () => {
    const result = calculateDeliveryPricing(config, 4, 100);
    expect(result.valorRemuneracaoCents).toBe(900); // 300 + 150*4
    expect(result.taxaPlataformaCents).toBe(300); // 1200 - 900
  });

  it('respeita os mínimos quando a distância é curta', () => {
    const result = calculateDeliveryPricing(config, 0.5);
    expect(result.valorEntregaCents).toBe(800);
    expect(result.valorRemuneracaoCents).toBe(500);
    expect(result.taxaPlataformaCents).toBe(300);
  });

  it('rejeita distância inválida', () => {
    expect(() => calculateDeliveryPricing(config, -1)).toThrow(
      'Distância inválida',
    );
  });

  it('rejeita configuração em que a remuneração excede a entrega', () => {
    expect(() =>
      calculateDeliveryPricing(
        {
          ...config,
          remuneracaoBaseCents: 2000,
          remuneracaoMinimaCents: 2000,
        },
        1,
      ),
    ).toThrow('remuneração do entregador');
  });
});

describe('assertSplitWithinNet (RN-004/RN-008)', () => {
  it('aceita split igual ao líquido', () => {
    expect(() =>
      assertSplitWithinNet(
        [
          { walletId: 'courier', amountCents: 950 },
          { walletId: 'nexus', amountCents: 250 },
        ],
        1200,
      ),
    ).not.toThrow();
  });

  it('rejeita split acima do líquido', () => {
    expect(() =>
      assertSplitWithinNet(
        [
          { walletId: 'courier', amountCents: 1000 },
          { walletId: 'nexus', amountCents: 300 },
        ],
        1200,
      ),
    ).toThrow('excede o valor líquido');
  });

  it('rejeita valores não positivos', () => {
    expect(() =>
      assertSplitWithinNet([{ walletId: 'x', amountCents: 0 }], 100),
    ).toThrow('valor positivo');
  });
});

describe('buildDeliverySplit', () => {
  it('monta o split de R$12,00 conforme o documento', () => {
    expect(
      buildDeliverySplit(950, 250, 'wallet-courier', 'wallet-nexus'),
    ).toEqual([
      { walletId: 'wallet-courier', amountCents: 950 },
      { walletId: 'wallet-nexus', amountCents: 250 },
    ]);
  });
});

describe('sumItemsCents', () => {
  it('soma em centavos sem ponto flutuante', () => {
    expect(
      sumItemsCents([
        { precoUnitCents: 4590, quantidade: 2 },
        { precoUnitCents: 1200, quantidade: 1 },
      ]),
    ).toBe(10380);
  });
});
