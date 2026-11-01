export interface AppConfig {
  nodeEnv: 'development' | 'test' | 'production';
  port: number;
  apiPrefix: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  refreshTokenTtlDays: number;
  paymentProvider: 'MOCK' | 'ASAAS' | 'PAGARME' | 'MERCADO_PAGO';
  asaasBaseUrl: string;
  asaasApiKey: string;
  asaasWebhookToken: string;
  adminEmail: string;
  adminPassword: string;
  orderAcceptTimeoutMinutes: number;
  corsOrigins: string[];
  rateLimitWindowMs: number;
  rateLimitMax: number;
  /** Habilita /api/docs (Swagger) apenas fora de produção. */
  swaggerEnabled: boolean;
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variável de ambiente obrigatória ausente: ${name}`);
  }
  return value;
}

function int(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (Number.isNaN(parsed)) {
    throw new Error(`Variável de ambiente ${name} deve ser um número inteiro`);
  }
  return parsed;
}

const NODE_ENVS = ['development', 'test', 'production'] as const;

export function loadConfig(): AppConfig {
  // Fail-closed: qualquer NODE_ENV ausente ou inesperado (ex.: 'prod',
  // 'staging') interrompe a inicialização em vez de assumir um padrão
  // que poderia, por exemplo, liberar o Swagger por engano.
  const rawNodeEnv = process.env.NODE_ENV;
  if (!rawNodeEnv || !(NODE_ENVS as readonly string[]).includes(rawNodeEnv)) {
    throw new Error(
      `NODE_ENV ausente ou inválido (${rawNodeEnv || 'vazio'}): use explicitamente development, test ou production.`,
    );
  }
  const nodeEnv = rawNodeEnv as AppConfig['nodeEnv'];
  const jwtSecret = process.env.JWT_SECRET ?? '';

  if (nodeEnv === 'production' && jwtSecret.length < 32) {
    throw new Error('JWT_SECRET deve ter ao menos 32 caracteres em produção');
  }

  const paymentProvider =
    (process.env.PAYMENT_PROVIDER as AppConfig['paymentProvider']) ?? 'MOCK';
  if (!['MOCK', 'ASAAS', 'PAGARME', 'MERCADO_PAGO'].includes(paymentProvider)) {
    throw new Error('PAYMENT_PROVIDER inválido');
  }

  return {
    nodeEnv,
    port: int('PORT', 3000),
    apiPrefix: process.env.API_PREFIX ?? 'api/v1',
    databaseUrl: required('DATABASE_URL'),
    jwtSecret: jwtSecret || 'dev-only-insecure-secret-change-me-please',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '1h',
    refreshTokenTtlDays: int('REFRESH_TOKEN_TTL_DAYS', 30),
    paymentProvider,
    asaasBaseUrl: process.env.ASAAS_BASE_URL ?? 'https://sandbox.asaas.com/api/v3',
    asaasApiKey: process.env.ASAAS_API_KEY ?? '',
    asaasWebhookToken: process.env.ASAAS_WEBHOOK_TOKEN ?? '',
    adminEmail: process.env.ADMIN_EMAIL ?? 'admin@nexus.local',
    adminPassword: process.env.ADMIN_PASSWORD ?? '',
    orderAcceptTimeoutMinutes: int('ORDER_ACCEPT_TIMEOUT_MINUTES', 10),
    corsOrigins: (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
    rateLimitWindowMs: int('RATE_LIMIT_WINDOW_MS', 60_000),
    rateLimitMax: int('RATE_LIMIT_MAX', 120),
    // Fail-closed: habilitado somente em development/test explícitos.
    swaggerEnabled: nodeEnv === 'development' || nodeEnv === 'test',
  };
}
