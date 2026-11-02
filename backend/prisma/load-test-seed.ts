import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHmac } from 'node:crypto';
import { chmod, writeFile } from 'node:fs/promises';

const prisma = new PrismaClient();
const EMAIL_PREFIX = 'load-user-';
const EMAIL_DOMAIN = '@example.test';
const BATCH_SIZE = 1_000;

function resolveCount(): number {
  const raw = Number(process.env.LOAD_TEST_USER_COUNT ?? '10000');
  if (!Number.isInteger(raw) || raw < 1 || raw > 10_000) {
    throw new Error('LOAD_TEST_USER_COUNT deve ser um inteiro entre 1 e 10000.');
  }
  return raw;
}

function resolvePassword(): string {
  const value = process.env.SEED_PASSWORD;
  if (!value || value.length < 16) {
    throw new Error('SEED_PASSWORD é obrigatória e deve ter ao menos 16 caracteres.');
  }
  return value;
}

function emailFor(index: number): string {
  return EMAIL_PREFIX + String(index).padStart(5, '0') + EMAIL_DOMAIN;
}

function signLoadTestToken(
  customer: { id: string; nome: string; email: string },
  secret: string,
  issuedAt: number,
): string {
  const encode = (value: unknown): string =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'HS256', typ: 'JWT' });
  const payload = encode({
    sub: customer.id,
    subjectType: 'CUSTOMER',
    role: 'CUSTOMER',
    name: customer.nome,
    email: customer.email,
    iat: issuedAt,
    exp: issuedAt + 3_600,
  });
  const unsigned = header + '.' + payload;
  const signature = createHmac('sha256', secret)
    .update(unsigned)
    .digest('base64url');
  return unsigned + '.' + signature;
}

async function main(): Promise<void> {
  const count = resolveCount();
  const passwordHash = await bcrypt.hash(resolvePassword(), 12);

  for (let start = 1; start <= count; start += BATCH_SIZE) {
    const end = Math.min(count, start + BATCH_SIZE - 1);
    const data = Array.from({ length: end - start + 1 }, (_, offset) => {
      const index = start + offset;
      return {
        nome: 'Cliente de carga ' + String(index).padStart(5, '0'),
        email: emailFor(index),
        senhaHash: passwordHash,
      };
    });

    await prisma.customer.createMany({ data, skipDuplicates: true });
  }

  const customers = await prisma.customer.findMany({
    where: { email: { startsWith: EMAIL_PREFIX } },
    select: { id: true, nome: true, email: true },
    orderBy: { email: 'asc' },
    take: count,
  });

  if (customers.length !== count) {
    throw new Error(
      'Seed incompleto: esperados ' + count + ' clientes, encontrados ' + customers.length + '.',
    );
  }

  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error('JWT_SECRET de teste ausente ou menor que 32 caracteres.');
  }
  const issuedAt = Math.floor(Date.now() / 1000);
  const tokens = customers.map((customer) =>
    signLoadTestToken(customer, jwtSecret, issuedAt),
  );
  const tokenFile = '/tmp/nexus-load-test-auth-tokens.json';
  await writeFile(tokenFile, JSON.stringify(tokens), { mode: 0o600 });
  await chmod(tokenFile, 0o600);

  const customerIds = customers.map((customer) => customer.id);
  const existing = await prisma.address.findMany({
    where: { clienteId: { in: customerIds } },
    select: { clienteId: true },
  });
  const withAddress = new Set(existing.map((address) => address.clienteId));
  const missing = customers.filter((customer) => !withAddress.has(customer.id));

  for (let start = 0; start < missing.length; start += BATCH_SIZE) {
    const batch = missing.slice(start, start + BATCH_SIZE).map((customer, offset) => ({
      clienteId: customer.id,
      apelido: 'Casa',
      rua: 'Rua de teste de carga',
      numero: String(100 + start + offset),
      bairro: 'Centro',
      cidade: 'São Paulo',
      uf: 'SP',
      cep: '01001000',
      lat: -23.5505,
      lon: -46.6333,
      principal: true,
    }));

    await prisma.address.createMany({ data: batch });
  }

  const addressCount = await prisma.address.count({
    where: { clienteId: { in: customerIds } },
  });

  if (addressCount < count) {
    throw new Error(
      'Seed incompleto: esperados ao menos ' + count + ' endereços, encontrados ' + addressCount + '.',
    );
  }

  console.log(JSON.stringify({
    loadTestSeed: 'ok',
    customers: count,
    addresses: addressCount,
    uniqueEmails: true,
    passwordHashSharedForTestOnly: true,
    preissuedAuthTokens: tokens.length,
    tokenFile: '/tmp/nexus-load-test-auth-tokens.json',
  }));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
