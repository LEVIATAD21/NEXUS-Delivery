import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { setupApp } from '../app.setup';
import { AuthUser } from '../auth/auth.types';
import { APP_CONFIG } from '../config/app-config.module';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Testes HTTP de integração: sobem a aplicação real (AppModule inteiro,
 * guards, filtros e o mesmo wiring do main.ts via setupApp) com o
 * PrismaService substituído por um mock — nenhuma dependência de banco.
 * Comprovam as políticas de ocultação no nível HTTP, não só de serviço.
 */

jest.setTimeout(60_000);

const REQUEST_ID = 'http-gating-test';

// Isolamento de ambiente (Ajuste A): valores originais preservados e
// restaurados ao final da suíte. Com `jest --runInBand` os arquivos de
// teste compartilham o mesmo process.env, então nada pode vazar para
// fora desta suíte.
const originalEnv = {
  NODE_ENV: process.env.NODE_ENV,
  DATABASE_URL: process.env.DATABASE_URL,
  JWT_SECRET: process.env.JWT_SECRET,
};

// Definidos explicitamente em cada app de teste (nunca via ??=): um
// JWT_SECRET curto ou malformado já presente na máquina/CI não pode
// derrubar a inicialização nem contaminar os resultados.
const TEST_JWT_SECRET = 'segredo-jwt-de-teste-com-mais-de-32-caracteres';
const TEST_DATABASE_URL =
  'postgresql://test:test@127.0.0.1:5432/test?schema=public';

function restoreOriginalEnv(): void {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

interface HttpApp {
  app: INestApplication;
  base: string;
  prismaMock: {
    order: { findUnique: jest.Mock };
  };
}

async function createHttpApp(
  nodeEnv: 'development' | 'test' | 'production',
): Promise<HttpApp> {
  process.env.NODE_ENV = nodeEnv;
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  process.env.JWT_SECRET = TEST_JWT_SECRET;

  const prismaMock = {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    order: { findUnique: jest.fn() },
  };

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(PrismaService)
    .useValue(prismaMock)
    .compile();

  const app = moduleRef.createNestApplication();
  setupApp(app, app.get(APP_CONFIG));
  await app.init();
  await app.listen(0);

  const port = (app.getHttpServer().address() as { port: number }).port;
  return { app, base: `http://127.0.0.1:${port}`, prismaMock };
}

afterAll(() => {
  restoreOriginalEnv();
});

describe('gate HTTP do Swagger', () => {
  describe('em produção (NODE_ENV=production)', () => {
    let http: HttpApp;

    beforeAll(async () => {
      http = await createHttpApp('production');
    });
    afterAll(async () => {
      await http.app.close();
    });

    it('responde 404 em /api/docs', async () => {
      const response = await fetch(`${http.base}/api/docs`);
      expect(response.status).toBe(404);
    });

    it('também responde 404 no JSON do documento', async () => {
      const response = await fetch(`${http.base}/api/docs-json`);
      expect(response.status).toBe(404);
    });
  });

  describe('em desenvolvimento (NODE_ENV=development)', () => {
    let http: HttpApp;

    beforeAll(async () => {
      http = await createHttpApp('development');
    });
    afterAll(async () => {
      await http.app.close();
    });

    it('mantém /api/docs disponível', async () => {
      const response = await fetch(`${http.base}/api/docs`);
      expect(response.status).toBe(200);
    });
  });
});

describe('isolamento de pedidos via HTTP (BOLA/IDOR)', () => {
  const ORDER_ID = '10101010-1010-4101-8101-101010101010';

  const orderFixture = {
    id: ORDER_ID,
    clienteId: 'customer-a',
    restauranteId: 'restaurant-1',
    entrega: null,
    pagamento: null,
    status: 'PENDENTE',
    valorProdutosCents: 4590,
    valorEntregaCents: 800,
    valorTotalCents: 5390,
    valorRemuneracaoCents: 300,
    taxaPlataformaCents: 300,
    pagadorEntrega: 'CUSTOMER',
    formaPagamento: 'PIX',
    distanciaKm: 3.5,
    expiraEm: new Date('2026-11-01T12:00:00Z'),
    criadoEm: new Date('2026-11-01T11:00:00Z'),
    itens: [],
  };

  const owner: AuthUser = {
    sub: 'customer-a',
    subjectType: 'CUSTOMER',
    role: 'CUSTOMER',
    name: 'Ana',
    email: 'ana@exemplo.com',
  };

  const intruder: AuthUser = {
    sub: 'customer-b',
    subjectType: 'CUSTOMER',
    role: 'CUSTOMER',
    name: 'Intruso',
    email: 'intruso@exemplo.com',
  };

  let http: HttpApp;
  let ownerToken: string;
  let intruderToken: string;

  beforeAll(async () => {
    http = await createHttpApp('test');
    const jwt = http.app.get(JwtService, { strict: false });
    ownerToken = await jwt.signAsync(owner);
    intruderToken = await jwt.signAsync(intruder);
  });
  afterAll(async () => {
    await http.app.close();
  });

  beforeEach(() => {
    http.prismaMock.order.findUnique.mockReset();
  });

  function getOrder(token: string | undefined) {
    return fetch(`${http.base}/api/v1/orders/${ORDER_ID}`, {
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        // Mesmo requestId nas duas requisições: sem isso o campo
        // requestId (UUID por request) seria único em cada resposta e
        // quebraria a comparação byte a byte do corpo bruto.
        'x-request-id': REQUEST_ID,
      },
    });
  }

  it('sem token responde 401', async () => {
    const response = await getOrder(undefined);
    expect(response.status).toBe(401);
  });

  it('pedido inexistente e pedido alheio produzem status E corpo idênticos', async () => {
    // Caso 1: pedido não existe.
    http.prismaMock.order.findUnique.mockResolvedValueOnce(null);
    const missing = await getOrder(intruderToken);
    const missingText = await missing.text();

    // Caso 2: pedido existe, mas pertence a outro cliente.
    http.prismaMock.order.findUnique.mockResolvedValueOnce(orderFixture);
    const foreign = await getOrder(intruderToken);
    const foreignText = await foreign.text();

    expect(missing.status).toBe(404);
    expect(foreign.status).toBe(404);

    // Comparação byte a byte do corpo HTTP bruto (texto serializado,
    // não o objeto JSON já interpretado pelo parser).
    expect(foreignText).toBe(missingText);

    const foreignBody = JSON.parse(foreignText) as {
      code?: string;
      message?: string;
    };
    expect(foreignBody.code).toBe('ORDER_NOT_FOUND');
    expect(foreignBody.message).toBe('Pedido não encontrado');
    // Garante que nada do corpo antigo de 403 sobreviveu.
    expect(foreignBody.code).not.toBe('ORDER_FORBIDDEN');
  });

  it('o dono recebe o próprio pedido com status 200', async () => {
    http.prismaMock.order.findUnique.mockResolvedValueOnce(orderFixture);
    const response = await getOrder(ownerToken);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ pedidoId: ORDER_ID });
  });
});
