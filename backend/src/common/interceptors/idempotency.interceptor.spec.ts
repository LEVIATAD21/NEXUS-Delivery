import { Prisma } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { DomainError } from '../errors/domain-error';
import { PrismaService } from '../../prisma/prisma.service';
import { IdempotencyInterceptor } from './idempotency.interceptor';

type StoredKey = {
  id: string;
  escopo: string;
  chave: string;
  hashRequisicao: string;
  status: string;
  respostaCode: number | null;
  respostaBody: Prisma.JsonValue | null;
  criadoEm: Date;
};

type TakeoverArgs = {
  where: {
    id: string;
    status: string;
    criadoEm: { lte: Date };
  };
  data: {
    status: string;
    hashRequisicao: string;
    criadoEm: Date;
  };
};

function uniqueConstraintError(): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError(
    'Unique constraint failed on the fields: (escopo, chave)',
    {
      code: 'P2002',
      clientVersion: '6.19.3',
    },
  );
}

function createHarness() {
  const staleRow: StoredKey = {
    id: '11111111-1111-4111-8111-111111111111',
    escopo: 'customer-1:POST:/orders',
    chave: 'nexus-concurrent-key-123',
    hashRequisicao: 'same-request-hash',
    status: 'PENDING',
    respostaCode: null,
    respostaBody: null,
    criadoEm: new Date(Date.now() - 10 * 60_000),
  };
  let storedRow: StoredKey = { ...staleRow };

  const idempotencyKey = {
    create: jest.fn().mockRejectedValue(uniqueConstraintError()),
    findUniqueOrThrow: jest.fn(async () => ({ ...storedRow })),
    updateMany: jest.fn(async (args: TakeoverArgs) => {
      const rowMatches =
        storedRow.id === args.where.id &&
        storedRow.status === args.where.status &&
        storedRow.criadoEm.getTime() <= args.where.criadoEm.lte.getTime();

      if (!rowMatches) return { count: 0 };

      storedRow = { ...storedRow, ...args.data };
      return { count: 1 };
    }),
  };

  const prisma = { idempotencyKey };
  const interceptor = new IdempotencyInterceptor(
    prisma as unknown as PrismaService,
    {} as Reflector,
  );
  const claim = (
    interceptor as unknown as {
      claim(
        scope: string,
        key: string,
        requestHash: string,
      ): Promise<unknown>;
    }
  ).claim.bind(interceptor);

  return { claim, idempotencyKey, getStoredRow: () => storedRow };
}

describe('IdempotencyInterceptor stale PENDING takeover', () => {
  it('allows exactly one concurrent worker to reclaim an expired key', async () => {
    const { claim, idempotencyKey, getStoredRow } = createHarness();

    const outcomes = await Promise.allSettled([
      claim('customer-1:POST:/orders', 'nexus-concurrent-key-123', 'same-request-hash'),
      claim('customer-1:POST:/orders', 'nexus-concurrent-key-123', 'same-request-hash'),
    ]);

    const successfulClaims = outcomes.filter(
      (outcome) => outcome.status === 'fulfilled' && outcome.value === null,
    );
    const rejectedClaims = outcomes.filter(
      (outcome): outcome is PromiseRejectedResult => outcome.status === 'rejected',
    );

    expect(idempotencyKey.updateMany).toHaveBeenCalledTimes(2);
    expect(successfulClaims).toHaveLength(1);
    expect(rejectedClaims).toHaveLength(1);
    expect(rejectedClaims[0].reason).toBeInstanceOf(DomainError);
    expect(rejectedClaims[0].reason).toMatchObject({
      code: 'IDEMPOTENCY_IN_PROGRESS',
      status: 409,
    });
    expect(getStoredRow().status).toBe('PENDING');
    expect(getStoredRow().criadoEm.getTime()).toBeGreaterThan(
      staleRowTimestamp(),
    );
  });

  it('does not let a different request body take over an existing key', async () => {
    const { claim, idempotencyKey } = createHarness();

    await expect(
      claim('customer-1:POST:/orders', 'nexus-concurrent-key-123', 'different-request-hash'),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED',
      status: 409,
    });

    expect(idempotencyKey.updateMany).not.toHaveBeenCalled();
  });
});

function staleRowTimestamp(): number {
  return Date.now() - 9 * 60_000;
}
