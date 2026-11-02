import http from "k6/http";
import { check, sleep } from "k6";

const BASE = __ENV.BASE_URL || "http://127.0.0.1:13000/api/v1";
const PASSWORD = __ENV.SEED_PASSWORD || "NexusLoadTest2026!Local";
const RID = "11111111-1111-4111-8111-111111111111";
const SMOKE = __ENV.SMOKE === "1";

const stages = [];

for (let n = 100; n <= 1000; n += 100) {
  stages.push({ duration: "30s", target: n });
  stages.push({ duration: "45s", target: n });
}

stages.push({ duration: "15s", target: 0 });

export const options = SMOKE
  ? {
      vus: 1,
      iterations: 1,
      thresholds: {
        http_req_failed: ["rate<0.01"],
        checks: ["rate>0.98"],
      },
    }
  : {
      scenarios: {
        stress: {
          executor: "ramping-vus",
          startVUs: 0,
          preAllocatedVUs: 100,
          maxVUs: 1000,
          stages,
          gracefulRampDown: "15s",
        },
      },
      thresholds: {
        http_req_failed: [{
          threshold: "rate<0.02",
          abortOnFail: true,
          delayAbortEval: "20s",
        }],
        http_req_duration: [{
          threshold: "p(95)<3000",
          abortOnFail: true,
          delayAbortEval: "30s",
        }],
        checks: [{
          threshold: "rate>0.98",
          abortOnFail: true,
          delayAbortEval: "20s",
        }],
      },
    };

let token = "";

function verify(response, description) {
  check(response, {
    [description]: (r) => r.status >= 200 && r.status < 300,
  });
}

function get(path, description, authenticated = true) {
  const headers = authenticated
    ? { Authorization: `Bearer ${token}` }
    : {};

  const response = http.get(`${BASE}${path}`, {
    headers,
    tags: { endpoint: path },
  });

  verify(response, `${description}: HTTP 2xx`);
  return response;
}

function authenticate() {
  const role = (__VU - 1) % 10;

  let path = "/auth/login";
  let body = {
    email: "ana@exemplo.com",
    senha: PASSWORD,
    tipo: "CUSTOMER",
  };

  if (role >= 6 && role < 8) {
    path = `/restaurants/${RID}/login`;
    body = {
      email: "financeiro@cantina.com",
      senha: PASSWORD,
    };
  } else if (role >= 8) {
    body = {
      email: "joao@entregador.com",
      senha: PASSWORD,
      tipo: "COURIER",
    };
  }

  const response = http.post(
    `${BASE}${path}`,
    JSON.stringify(body),
    {
      headers: { "Content-Type": "application/json" },
      tags: { endpoint: path },
    }
  );

  verify(response, "Autenticação");

  if (response.status < 200 || response.status >= 300) return;

  try {
    token = response.json().accessToken || "";
  } catch (_) {
    token = "";
  }

  check(token, {
    "Token de acesso recebido": (value) => value.length > 0,
  });
}

export default function () {
  if (!token) {
    authenticate();
  }

  if (!token) {
    sleep(2);
    return;
  }

  const role = (__VU - 1) % 10;

  if (__ITER === 0) {
    const health = get("/health", "Saúde da API", false);

    check(health, {
      "Banco conectado": (r) => {
        try {
          return r.json().database === "up" &&
                 r.json().status === "ok";
        } catch (_) {
          return false;
        }
      },
    });

    get("/restaurants?page=1&pageSize=20", "Restaurantes", false);
    get(`/restaurants/${RID}`, "Detalhes da loja", false);
    get(`/restaurants/${RID}/menu`, "Cardápio", false);
  }

  if (role < 6) {
    get("/customers/me", "Perfil do cliente");
    get("/customers/me/addresses", "Endereços");
    get("/orders", "Pedidos");
  } else if (role < 8) {
    get("/restaurants/me", "Perfil do restaurante");
    get("/restaurants/me/plans", "Planos");
    get("/restaurants/me/members", "Equipe");
    get("/restaurants/me/products", "Produtos");
  } else {
    get("/couriers/me", "Perfil do entregador");
    get("/deliveries/available", "Entregas disponíveis");
    get("/deliveries/me", "Histórico de entregas");
  }

  get("/health", "Health check", false);

  sleep(SMOKE ? 0.2 : 2 + Math.random() * 3);
}
