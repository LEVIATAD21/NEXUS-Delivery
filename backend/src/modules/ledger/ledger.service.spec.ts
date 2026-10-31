import { Prisma } from '@prisma/client';
import { LedgerService } from './ledger.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('LedgerService (partida dobrada)', () => {
  const createMany = jest.fn();
  const tx = {
    ledgerEntry: { createMany },
  } as unknown as Prisma.TransactionClient;

  const service = new LedgerService({} as PrismaService);

  beforeEach(() => createMany.mockReset());

  it('grava lançamentos balanceados', async () => {
    await service.post(tx, {
      transactionId: 'tx-1',
      tipoLancamento: 'pagamento:entrega',
      lines: [
        { conta: 'CASH_NEXUS', debitoCents: 1200 },
        { conta: 'OBLIGATION_COURIER', creditoCents: 1200 },
      ],
    });

    expect(createMany).toHaveBeenCalledTimes(1);
    expect(createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          transactionId: 'tx-1',
          conta: 'CASH_NEXUS',
          debitoCents: 1200,
          creditoCents: 0,
        }),
        expect.objectContaining({
          transactionId: 'tx-1',
          conta: 'OBLIGATION_COURIER',
          debitoCents: 0,
          creditoCents: 1200,
        }),
      ],
    });
  });

  it('rejeita lançamento desbalanceado', async () => {
    await expect(
      service.post(tx, {
        transactionId: 'tx-1',
        tipoLancamento: 'teste',
        lines: [
          { conta: 'CASH_NEXUS', debitoCents: 1200 },
          { conta: 'REVENUE_NEXUS', creditoCents: 1000 },
        ],
      }),
    ).rejects.toThrow('desbalanceado');
    expect(createMany).not.toHaveBeenCalled();
  });

  it('rejeita linha com débito e crédito ao mesmo tempo', async () => {
    await expect(
      service.post(tx, {
        transactionId: 'tx-1',
        tipoLancamento: 'teste',
        lines: [
          { conta: 'CASH_NEXUS', debitoCents: 100, creditoCents: 100 },
        ],
      }),
    ).rejects.toThrow('débito OU crédito');
  });

  it('rejeita lançamento vazio', async () => {
    await expect(
      service.post(tx, {
        transactionId: 'tx-1',
        tipoLancamento: 'teste',
        lines: [],
      }),
    ).rejects.toThrow('ao menos uma linha');
  });

  it('mantém o exemplo do documento: entrega R$12,00 e split 9,50/2,50', async () => {
    await service.post(tx, {
      transactionId: 'tx-entrega',
      tipoLancamento: 'split:entregador',
      lines: [
        { conta: 'OBLIGATION_COURIER', debitoCents: 950 },
        { conta: 'REVENUE_COURIER', creditoCents: 950 },
      ],
    });
    await service.post(tx, {
      transactionId: 'tx-entrega',
      tipoLancamento: 'split:nexus',
      lines: [
        { conta: 'OBLIGATION_COURIER', debitoCents: 250 },
        { conta: 'REVENUE_NEXUS', creditoCents: 250 },
      ],
    });

    expect(createMany).toHaveBeenCalledTimes(2);
  });
});
