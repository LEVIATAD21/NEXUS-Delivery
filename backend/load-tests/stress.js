import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";
import { Trend } from "k6/metrics";

const BASE = (__ENV.BASE_URL || "http://127.0.0.1:13001/api/v1").replace(/\/+$/, "");
// k6 runtime não implementa a classe global URL; valide a origem sem depender dela.
const schemeEnd = BASE.indexOf("://");
const scheme = schemeEnd > 0 ? BASE.slice(0, schemeEnd).toLowerCase() : "";
if (scheme !== "http" && scheme !== "https") {
  throw new Error("BASE_URL inválida. Informe uma URL HTTP(S) completa.");
}
const authority = BASE.slice(schemeEnd + 3).split(/[/?#]/, 1)[0];
if (!authority || authority.includes("@")) {
  throw new Error("BASE_URL inválida. Credenciais embutidas na URL não são permitidas.");
}
const hostname = (authority.startsWith("[")
  ? authority.slice(1, authority.indexOf("]"))
  : authority.split(":")[0]).toLowerCase();
if (!hostname) {
  throw new Error("BASE_URL inválida. Host ausente.");
}
const isLocalTarget = ["localhost", "127.0.0.1", "::1"].includes(hostname);
if (!isLocalTarget && __ENV.ALLOW_REMOTE_TARGET !== "STAGING_ONLY") {
  throw new Error("Alvo remoto bloqueado. Use somente staging e defina ALLOW_REMOTE_TARGET=STAGING_ONLY explicitamente.");
}
const PASSWORD = __ENV.SEED_PASSWORD || "NexusLoadTest2026!Local";
const RESTAURANT_ID = "11111111-1111-4111-8111-111111111111";
const loginDuration = new Trend("login_duration", true);
const readDuration = new Trend("read_duration", true);
const createOrderDuration = new Trend("create_order_duration", true);
const idempotencyReplayDuration = new Trend("idempotency_replay_duration", true);
const routeReadDurations = {
  restaurantsList: new Trend("route_restaurants_list_duration", true),
  restaurantDetail: new Trend("route_restaurant_detail_duration", true),
  restaurantMenu: new Trend("route_restaurant_menu_duration", true),
  customerProfile: new Trend("route_customer_profile_duration", true),
  customerAddresses: new Trend("route_customer_addresses_duration", true),
  customerOrders: new Trend("route_customer_orders_duration", true),
};
const SMOKE = __ENV.SMOKE === "1";
const CREATE_ORDERS = __ENV.CREATE_ORDERS === "1";
const USE_PREISSUED_TOKENS = __ENV.LOAD_TEST_PREISSUED_TOKENS === "1";
const AUTH_TOKENS_FILE = __ENV.AUTH_TOKENS_FILE || "";

function loadPreissuedTokens() {
  if (!USE_PREISSUED_TOKENS) return [];
  if (!AUTH_TOKENS_FILE) {
    throw new Error("LOAD_TEST_PREISSUED_TOKENS exige AUTH_TOKENS_FILE.");
  }

  let parsed;
  try {
    parsed = JSON.parse(open(AUTH_TOKENS_FILE));
  } catch (_) {
    throw new Error("AUTH_TOKENS_FILE não pôde ser lido como JSON válido.");
  }

  if (!Array.isArray(parsed)) {
    throw new Error("AUTH_TOKENS_FILE deve conter uma lista JSON de JWTs.");
  }
  if (parsed.some((item) => typeof item !== "string" || item.split(".").length !== 3)) {
    throw new Error("AUTH_TOKENS_FILE contém um ou mais JWTs inválidos.");
  }
  return parsed;
}

const PREISSUED_TOKENS = USE_PREISSUED_TOKENS
  ? new SharedArray("nexus-preissued-auth-tokens", loadPreissuedTokens)
  : [];
const LOAD_TEST_DIAGNOSTIC = __ENV.LOAD_TEST_DIAGNOSTIC === "1";
const LOGIN_P95_LIMIT = LOAD_TEST_DIAGNOSTIC ? "p(95)<30000" : "p(95)<5000";
const READ_P95_LIMIT = LOAD_TEST_DIAGNOSTIC ? "p(95)<2000" : "p(95)<1000";
const CREATE_ORDER_P95_LIMIT = LOAD_TEST_DIAGNOSTIC ? "p(95)<15000" : "p(95)<4000";
const HTTP_FAILURE_RATE_LIMIT = "rate<0.02";
const CHECKS_RATE_LIMIT = "rate>0.98";
const RUN_ID = (__ENV.RUN_ID || "manual").replace(/[^a-zA-Z0-9_-]/g, "-");
const CUSTOMER_USER_COUNT = Number(__ENV.LOAD_TEST_USER_COUNT || "10000");
const CUSTOMER_USER_OFFSET = Number(__ENV.LOAD_TEST_USER_OFFSET || "0");
if (!Number.isInteger(CUSTOMER_USER_COUNT) || CUSTOMER_USER_COUNT < 1 || CUSTOMER_USER_COUNT > 10000) {
  throw new Error("LOAD_TEST_USER_COUNT deve ser um inteiro entre 1 e 10000.");
}
if (!Number.isInteger(CUSTOMER_USER_OFFSET) || CUSTOMER_USER_OFFSET < 0 || CUSTOMER_USER_OFFSET >= CUSTOMER_USER_COUNT) {
  throw new Error("LOAD_TEST_USER_OFFSET deve estar entre 0 e LOAD_TEST_USER_COUNT - 1.");
}
if (USE_PREISSUED_TOKENS && PREISSUED_TOKENS.length < CUSTOMER_USER_COUNT) {
  throw new Error("Arquivo de JWTs contém menos tokens que LOAD_TEST_USER_COUNT.");
}

function customerEmailForVu(vu) {
  const index = CUSTOMER_USER_OFFSET + Math.max(1, vu);
  if (index > CUSTOMER_USER_COUNT) {
    throw new Error("Não há conta exclusiva para VU " + vu + " neste segmento.");
  }
  return "load-user-" + String(index).padStart(5, "0") + "@example.test";
}

function clientIp() {
  if (__VU <= 0) return "198.51.100.10";
  const id = __VU - 1;
  return "10." + Math.floor(id / 65536) % 256 + "." +
    Math.floor(id / 256) % 256 + "." + (id % 256);
}

const requestedMaxVUs = Number(__ENV.MAX_VUS || "1000");
if (!Number.isInteger(requestedMaxVUs) || requestedMaxVUs < 1 || requestedMaxVUs > 10000) {
  throw new Error("MAX_VUS deve ser um inteiro entre 1 e 10000.");
}
const MAX_VUS = requestedMaxVUs;
const REQUIRED_USER_COUNT = SMOKE ? 1 : MAX_VUS;
if (CUSTOMER_USER_OFFSET + REQUIRED_USER_COUNT > CUSTOMER_USER_COUNT) {
  throw new Error("A faixa de VUs excede LOAD_TEST_USER_COUNT; ajuste o offset ou o total de contas.");
}

const targetSteps = [100, 250, 500, 1000, 2500, 5000, 7500, 10000]
  .filter((target) => target < MAX_VUS);
targetSteps.push(MAX_VUS);

const stages = [];
for (const target of targetSteps) {
  const highLoad = target >= 2500;
  stages.push({ duration: highLoad ? "60s" : "30s", target });
  stages.push({ duration: highLoad ? "60s" : "45s", target });
}
stages.push({ duration: "30s", target: 0 });

export const options = SMOKE
  ? {
      vus: 1,
      iterations: 1,
      thresholds: {
        http_req_failed: ["rate<0.01"],
        checks: ["rate>0.98"],
        read_duration: ["p(95)<1000"],
        create_order_duration: ["p(95)<4000"],
        idempotency_replay_duration: ["p(95)<1000"],
      },
    }
  : {
      scenarios: {
        stress: {
          executor: "ramping-vus",
          startVUs: 0,
          stages,
          gracefulRampDown: "30s",
        },
      },
      thresholds: {
        http_req_failed: [{
          threshold: HTTP_FAILURE_RATE_LIMIT,
          abortOnFail: true,
          delayAbortEval: "20s",
        }],
        ...(!USE_PREISSUED_TOKENS ? {
          login_duration: [{
            threshold: LOGIN_P95_LIMIT,
            abortOnFail: true,
            delayAbortEval: "20s",
          }],
        } : {}),
        ...(LOAD_TEST_DIAGNOSTIC ? {
          read_duration: [{
            threshold: READ_P95_LIMIT,
            abortOnFail: true,
            delayAbortEval: "20s",
          }],
        } : {
          read_duration: [{
            threshold: READ_P95_LIMIT,
            abortOnFail: true,
            delayAbortEval: "20s",
          }],
          create_order_duration: [{
            threshold: CREATE_ORDER_P95_LIMIT,
            abortOnFail: true,
            delayAbortEval: "20s",
          }],
        }),
        checks: [{
          threshold: CHECKS_RATE_LIMIT,
          abortOnFail: true,
          delayAbortEval: "20s",
        }],
      },
    };

function responseError(response) {
  try {
    const payload = response.json();
    const code = payload.code || payload.error || "API_ERROR";
    const message = Array.isArray(payload.message) ? payload.message.join("; ") : (payload.message || "sem mensagem");
    return String(code) + ": " + String(message);
  } catch (_) {
    return String(response.body || "resposta sem corpo").slice(0, 180);
  }
}

function login(path, payload, label) {
  const response = http.post(BASE + path, JSON.stringify(payload), {
    headers: { "Content-Type": "application/json", "X-Forwarded-For": clientIp() },
    tags: { endpoint: path, operation: "login" },
    timeout: "10s",
  });
  loginDuration.add(response.timings.duration);

  if (response.status < 200 || response.status >= 300) {
    throw new Error("[NEXUS] Login de " + label + " falhou: HTTP " + response.status + "; " + responseError(response));
  }

  let accessToken = "";
  try {
    accessToken = response.json().accessToken || "";
  } catch (_) {
    accessToken = "";
  }

  if (!accessToken) {
    throw new Error("[NEXUS] Login de " + label + " respondeu HTTP " + response.status + ", mas não retornou accessToken.");
  }
  return accessToken;
}

export function setup() {
  const health = http.get(BASE + "/health", {
    timeout: "10s",
    headers: { "X-Forwarded-For": clientIp() },
    tags: { endpoint: "/health", phase: "preflight" },
  });

  if (health.status !== 200) {
    throw new Error("[NEXUS] Health check falhou: HTTP " + health.status + "; " + responseError(health));
  }

  let healthBody;
  try {
    healthBody = health.json();
  } catch (_) {
    throw new Error("[NEXUS] Health check não retornou JSON válido.");
  }

  if (healthBody.status !== "ok" || healthBody.database !== "up") {
    throw new Error("[NEXUS] Banco não está pronto: status=" + healthBody.status + "; database=" + healthBody.database);
  }

  const customerToken = login("/auth/login", {
    email: "ana@exemplo.com",
    senha: PASSWORD,
    tipo: "CUSTOMER",
  }, "cliente");

  const restaurantToken = login("/restaurants/" + RESTAURANT_ID + "/login", {
    email: "financeiro@cantina.com",
    senha: PASSWORD,
  }, "restaurante");

  const courierToken = login("/auth/login", {
    email: "joao@entregador.com",
    senha: PASSWORD,
    tipo: "COURIER",
  }, "entregador");

  const loadCustomerToken = USE_PREISSUED_TOKENS
    ? null
    : login("/auth/login", {
        email: customerEmailForVu(1),
        senha: PASSWORD,
        tipo: "CUSTOMER",
      }, "cliente de carga");

  console.log("[NEXUS] Preflight aprovado: API, PostgreSQL, cliente, restaurante, entregador e cliente de carga autenticaram.");
  return { ready: true, customerToken, restaurantToken, courierToken, loadCustomerToken };
}
let token = "";

function verify(response, description) {
  const checks = {};
  checks[description + ": HTTP 2xx"] = (r) => r.status >= 200 && r.status < 300;
  const ok = check(response, checks);
  if (!ok) console.error("[NEXUS] " + description + ": HTTP " + response.status + "; " + responseError(response));
  return ok;
}

function addRouteReadDuration(path, duration) {
  if (path === "/restaurants?page=1&pageSize=20") {
    routeReadDurations.restaurantsList.add(duration);
  } else if (path === "/restaurants/" + RESTAURANT_ID) {
    routeReadDurations.restaurantDetail.add(duration);
  } else if (path === "/restaurants/" + RESTAURANT_ID + "/menu") {
    routeReadDurations.restaurantMenu.add(duration);
  } else if (path === "/customers/me") {
    routeReadDurations.customerProfile.add(duration);
  } else if (path === "/customers/me/addresses") {
    routeReadDurations.customerAddresses.add(duration);
  } else if (path === "/orders" || path.startsWith("/orders?")) {
    routeReadDurations.customerOrders.add(duration);
  }
}

function get(path, description, authenticated = true, bearerToken = null) {
  const effectiveToken = bearerToken || token;
  const headers = authenticated
    ? { Authorization: "Bearer " + effectiveToken, "X-Forwarded-For": clientIp() }
    : { "X-Forwarded-For": clientIp() };
  const response = http.get(BASE + path, {
    headers,
    tags: { endpoint: path },
    timeout: "10s",
  });
  readDuration.add(response.timings.duration);
  addRouteReadDuration(path, response.timings.duration);
  verify(response, description);
  return response;
}

function authenticate() {
  if (USE_PREISSUED_TOKENS) {
    const tokenIndex = CUSTOMER_USER_OFFSET + __VU - 1;
    const preissued = PREISSUED_TOKENS[tokenIndex];
    if (typeof preissued !== "string" || !preissued.length) {
      throw new Error("JWT pré-emitido não encontrado para VU " + __VU + ".");
    }
    return preissued;
  }

  const email = customerEmailForVu(__VU);
  token = login("/auth/login", {
    email,
    senha: PASSWORD,
    tipo: "CUSTOMER",
  }, "cliente VU " + __VU);
  return token;
}

function createOrderOnce(addressResponse) {
  let addresses;
  try {
    addresses = addressResponse.json();
  } catch (_) {
    throw new Error("[NEXUS] Lista de endereços não retornou JSON válido.");
  }

  if (!Array.isArray(addresses) || !addresses.length || !addresses[0].id) {
    throw new Error("[NEXUS] Cliente VU " + __VU + " não possui endereço de teste.");
  }

  const payload = {
    restauranteId: RESTAURANT_ID,
    itens: [{ produtoId: "33333333-3333-4333-8333-333333333304", quantidade: 1 }],
    enderecoId: addresses[0].id,
    formaPagamento: "PIX",
  };
  const idempotencyKey = "nexus-" + RUN_ID + "-vu-" + __VU;
  const params = {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
      "X-Forwarded-For": clientIp(),
    },
    tags: { endpoint: "/orders", operation: "create-order" },
    timeout: "15s",
  };

  let orderId = "";

  if (SMOKE) {
    const body = JSON.stringify(payload);
    // 409 is expected only for the competing request that observes the
    // same idempotency key as PENDING. The response body is still checked
    // below so unrelated conflicts remain a failed functional check.
    const concurrentParams = {
      ...params,
      responseCallback: http.expectedStatuses({ min: 200, max: 399 }, 409),
    };
    const concurrent = http.batch([
      { method: "POST", url: BASE + "/orders", body, params: concurrentParams },
      { method: "POST", url: BASE + "/orders", body, params: concurrentParams },
    ]);

    const successfulIds = [];
    let safeResponses = concurrent.length === 2;
    let replayHeaderSeen = false;

    concurrent.forEach((response, index) => {
      createOrderDuration.add(response.timings.duration);
      let allowed = false;

      if (response.status >= 200 && response.status < 300) {
        const id = orderIdFromResponse(response);
        if (id) successfulIds.push(id);
        else safeResponses = false;

        const replayHeader =
          response.headers["Idempotent-Replayed"] ||
          response.headers["idempotent-replayed"];
        if (replayHeader === "true") replayHeaderSeen = true;
        allowed = Boolean(id);
      } else if (
        response.status === 409 &&
        responseCodeFromResponse(response) === "IDEMPOTENCY_IN_PROGRESS"
      ) {
        allowed = true;
      }

      check(response, {
        [index === 0
          ? "Concurrent idempotency request A is safely handled"
          : "Concurrent idempotency request B is safely handled"]: () => allowed,
      });
      if (!allowed) {
        safeResponses = false;
        console.error("[NEXUS] Concorrência idempotente: HTTP " + response.status + "; " + responseError(response));
      }
    });

    const uniqueIds = [...new Set(successfulIds)];
    const concurrencyOk =
      safeResponses &&
      successfulIds.length >= 1 &&
      uniqueIds.length === 1 &&
      (successfulIds.length === 1 || replayHeaderSeen);

    check(concurrent[0], {
      "Same Idempotency-Key creates at most one order under concurrency": () => concurrencyOk,
    });
    if (!concurrencyOk) {
      throw new Error("[NEXUS] Requisições simultâneas com a mesma Idempotency-Key não convergiram para um único pedido.");
    }
    orderId = uniqueIds[0];

    const replay = http.post(BASE + "/orders", body, params);
    idempotencyReplayDuration.add(replay.timings.duration);
    const replayId = orderIdFromResponse(replay);
    const replayHeader =
      replay.headers["Idempotent-Replayed"] ||
      replay.headers["idempotent-replayed"];
    const replayOk =
      replay.status >= 200 &&
      replay.status < 300 &&
      replayId === orderId &&
      replayHeader === "true";
    check(replay, {
      "Sequential Idempotency-Key replay returns the original order": () => replayOk,
    });
    if (!replayOk) {
      throw new Error("[NEXUS] Replay sequencial não retornou o pedido original.");
    }

    const listed = get("/orders?page=1&pageSize=100", "Conferência de pedido idempotente");
    let rows = [];
    try {
      const page = listed.json();
      rows = Array.isArray(page.items) ? page.items : [];
    } catch (_) {
      rows = [];
    }
    const persistedOnce = rows.length === 1 && rows[0].id === orderId;
    check(listed, {
      "Only one order persisted for the concurrent idempotency key": () => persistedOnce,
    });
    if (!persistedOnce) {
      throw new Error("[NEXUS] A chave idempotente não resultou em exatamente um pedido persistido.");
    }
    return;
  }

  const created = http.post(BASE + "/orders", JSON.stringify(payload), params);
  createOrderDuration.add(created.timings.duration);
  verify(created, "Criar pedido");
  orderId = orderIdFromResponse(created);
  if (!orderId) {
    throw new Error("[NEXUS] Criação do pedido não retornou pedidoId; HTTP " + created.status + "; " + responseError(created));
  }
}

function orderIdFromResponse(response) {
  try {
    return response.json().pedidoId || "";
  } catch (_) {
    return "";
  }
}

function responseCodeFromResponse(response) {
  try {
    return response.json().code || "";
  } catch (_) {
    return "";
  }
}
export default function (setupData) {
  if (!token) {
    token = !USE_PREISSUED_TOKENS && __VU === 1 && setupData && setupData.loadCustomerToken
      ? setupData.loadCustomerToken
      : authenticate();
  }

  if (__ITER === 0) {
    if (SMOKE && setupData) {
      get("/customers/me", "Perfil do cliente seed", true, setupData.customerToken);
      get("/restaurants/me", "Perfil do restaurante", true, setupData.restaurantToken);
      get("/couriers/me", "Perfil do entregador", true, setupData.courierToken);
    }

    get("/restaurants?page=1&pageSize=20", "Restaurantes", false);
    get("/restaurants/" + RESTAURANT_ID, "Detalhes do restaurante", false);
    get("/restaurants/" + RESTAURANT_ID + "/menu", "Cardápio", false);
  }

  get("/customers/me", "Perfil do cliente");
  const addressResponse = get("/customers/me/addresses", "Endereços");
  if (CREATE_ORDERS && __ITER === 0) {
    createOrderOnce(addressResponse);
  }
  get("/orders", "Pedidos");

  sleep(SMOKE ? 0.2 : 2 + Math.random() * 3);
}
export function handleSummary(data) {
  const path = "backend/load-tests/results/summary-" + RUN_ID + (SMOKE ? "-smoke" : "") + ".json";
  const summary = {
    runId: RUN_ID,
    smoke: SMOKE,
    maxVUsConfigured: SMOKE ? 1 : MAX_VUS,
    authenticationMode: USE_PREISSUED_TOKENS ? "preissued-session-token" : "password-login-per-vu",
    metrics: data.metrics,
  };
  const output = {};
  output.stdout = JSON.stringify(summary, null, 2) + "\n";
  const safeData = { ...data };
  delete safeData.setup_data;
  output[path] = JSON.stringify(safeData, null, 2);
  return output;
}
