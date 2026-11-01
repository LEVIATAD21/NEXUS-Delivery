import { loadConfig } from './app.config';

/**
 * O Swagger (/api/docs) expõe o mapa completo da API e por isso é
 * montado apenas fora de produção. Estes testes fixam essa política.
 */
describe('loadConfig (habilitação do Swagger)', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    process.env.DATABASE_URL =
      'postgresql://user:pass@localhost:5432/nexus?schema=public';
    process.env.JWT_SECRET = 'segredo-de-teste-com-mais-de-32-caracteres';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('mantém /api/docs indisponível em produção', () => {
    process.env.NODE_ENV = 'production';
    expect(loadConfig().swaggerEnabled).toBe(false);
  });

  it('mantém /api/docs disponível em desenvolvimento', () => {
    process.env.NODE_ENV = 'development';
    expect(loadConfig().swaggerEnabled).toBe(true);
  });

  it('mantém /api/docs disponível em teste', () => {
    process.env.NODE_ENV = 'test';
    expect(loadConfig().swaggerEnabled).toBe(true);
  });

  it('falha em produção mesmo com NODE_ENV digitado errado (fail-closed)', () => {
    // Um typo como 'prod' não pode cair no default e liberar o Swagger.
    process.env.NODE_ENV = 'prod';
    expect(() => loadConfig()).toThrow(/NODE_ENV ausente ou inválido/);
  });

  it('falha com ambientes fora da lista permitida', () => {
    process.env.NODE_ENV = 'staging';
    expect(() => loadConfig()).toThrow(/NODE_ENV ausente ou inválido/);
  });

  it('falha quando NODE_ENV não está definida', () => {
    delete process.env.NODE_ENV;
    expect(() => loadConfig()).toThrow(/NODE_ENV ausente ou inválido/);
  });
});
