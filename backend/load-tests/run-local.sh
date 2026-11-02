#!/usr/bin/env bash
# Execute com: bash backend/load-tests/run-local.sh
# Não use "source": este script possui ciclo de vida próprio.
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="$ROOT/backend/docker-compose.loadtest.yml"
STRESS_SCRIPT="$ROOT/backend/load-tests/stress.js"
RESULTS_DIR="$ROOT/backend/load-tests/results"
RUN_ID="$(date -u +%Y%m%dT%H%M%SZ)-$$"
PROJECT="nexus-k6-$RUN_ID"
PORT="$(printenv NEXUS_LOADTEST_PORT || printf '13001')"
MAX_VUS="$(printenv MAX_VUS || printf '1000')"
LOAD_TEST_USER_OFFSET="$(printenv LOAD_TEST_USER_OFFSET || printf '0')"
BASE_URL="http://127.0.0.1:$PORT/api/v1"
MIN_AVAILABLE_KB="$(printenv MIN_AVAILABLE_KB || printf '1258291')"
SEED_PASSWORD="NexusLoadTest2026!Local"
STACK_STARTED=0
K6_PID=""
TAIL_PID=""
COMPOSE=()

cleanup() {
  set +e
  if [[ -n "$K6_PID" ]]; then
    kill -INT "$K6_PID" 2>/dev/null
    wait "$K6_PID" 2>/dev/null
  fi
  if [[ -n "$TAIL_PID" ]]; then
    kill "$TAIL_PID" 2>/dev/null
  fi
  if [[ "$STACK_STARTED" == "1" && ${#COMPOSE[@]} -gt 0 ]]; then
    echo
    echo "[NEXUS] Encerrando somente o ambiente temporário $PROJECT..."
    "${COMPOSE[@]}" -p "$PROJECT" -f "$COMPOSE_FILE" down --volumes --remove-orphans
  fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

cd "$ROOT"
mkdir -p "$RESULTS_DIR"

if ! [[ "$MAX_VUS" =~ ^[1-9][0-9]*$ ]] || (( MAX_VUS > 10000 )); then
  echo "ERRO: MAX_VUS deve ser um inteiro entre 1 e 10000."
  exit 2
fi

if ! [[ "$LOAD_TEST_USER_OFFSET" =~ ^[0-9]+$ ]] || (( LOAD_TEST_USER_OFFSET + MAX_VUS > 10000 )); then
  echo "ERRO: LOAD_TEST_USER_OFFSET + MAX_VUS deve ser no máximo 10000."
  exit 2
fi

if ! [[ "$MIN_AVAILABLE_KB" =~ ^[1-9][0-9]*$ ]]; then
  echo "ERRO: MIN_AVAILABLE_KB deve ser um inteiro positivo em KiB."
  exit 2
fi

if ! command -v k6 >/dev/null 2>&1; then
  echo "ERRO: k6 não está instalado. Instale-o antes de executar este script."
  exit 2
fi

if command -v podman-compose >/dev/null 2>&1; then
  COMPOSE=(podman-compose)
elif command -v podman >/dev/null 2>&1 && podman compose version >/dev/null 2>&1; then
  COMPOSE=(podman compose)
elif command -v docker >/dev/null 2>&1; then
  export DOCKER_HOST="${DOCKER_HOST:-unix://${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/podman/podman.sock}"
  if docker compose version >/dev/null 2>&1; then
    COMPOSE=(docker compose)
  fi
fi

if [[ ${#COMPOSE[@]} -eq 0 ]]; then
  echo "ERRO: não encontrei podman-compose, podman compose ou docker compose funcional."
  exit 2
fi

python3 - "$PORT" <<'PY'
import socket
import sys

port = int(sys.argv[1])
sock = socket.socket()
try:
    sock.bind(("127.0.0.1", port))
except OSError:
    print(f"ERRO: a porta 127.0.0.1:{port} já está ocupada. Nenhum serviço existente foi parado.")
    sys.exit(1)
finally:
    sock.close()
PY

export NEXUS_LOADTEST_PORT="$PORT"

echo "=================================================="
echo " NEXUS DELIVERY | CARGA ISOLADA"
echo " Projeto temporário: $PROJECT"
echo " API de teste:       $BASE_URL"
echo "=================================================="
echo "[1/5] Construindo e iniciando PostgreSQL e backend isolados..."

STACK_STARTED=1
"${COMPOSE[@]}" -p "$PROJECT" -f "$COMPOSE_FILE" up -d --build

echo "[2/5] Aguardando health check..."
READY=0

for attempt in $(seq 1 90); do
  if curl -fsS --connect-timeout 2 --max-time 5 "$BASE_URL/health" 2>/dev/null |
    python3 -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get("status")=="ok" and d.get("database")=="up" else 1)' 2>/dev/null; then
    READY=1
    break
  fi
  sleep 3
done

if [[ "$READY" != "1" ]]; then
  echo "ERRO: backend não ficou saudável no tempo esperado."
  "${COMPOSE[@]}" -p "$PROJECT" -f "$COMPOSE_FILE" logs --tail 100
  exit 1
fi

echo "[3/5] Executando preflight e smoke test..."
SMOKE_LOG="$RESULTS_DIR/smoke-$RUN_ID.log"

if ! k6 run -e SMOKE=1 -e RUN_ID="$RUN_ID" -e BASE_URL="$BASE_URL" -e SEED_PASSWORD="$SEED_PASSWORD" -e LOAD_TEST_USER_COUNT=10000 -e LOAD_TEST_USER_OFFSET="$LOAD_TEST_USER_OFFSET" "$STRESS_SCRIPT" 2>&1 | tee "$SMOKE_LOG"; then
  echo "SMOKE TEST FALHOU. A rampa de carga NÃO será iniciada."
  echo "Log: $SMOKE_LOG"
  "${COMPOSE[@]}" -p "$PROJECT" -f "$COMPOSE_FILE" logs --tail 100
  exit 1
fi

echo "[4/5] Smoke test aprovado. Iniciando rampa progressiva até $MAX_VUS VUs."
STRESS_LOG="$RESULTS_DIR/stress-$RUN_ID.log"
SUMMARY="$RESULTS_DIR/summary-$RUN_ID.json"

k6 run -e RUN_ID="$RUN_ID" -e BASE_URL="$BASE_URL" -e SEED_PASSWORD="$SEED_PASSWORD" -e LOAD_TEST_USER_COUNT=10000 -e LOAD_TEST_USER_OFFSET="$LOAD_TEST_USER_OFFSET" -e MAX_VUS="$MAX_VUS" "$STRESS_SCRIPT" >"$STRESS_LOG" 2>&1 &
K6_PID=$!
tail -n 15 -F "$STRESS_LOG" &
TAIL_PID=$!

MEMORY_GUARD=0
while kill -0 "$K6_PID" 2>/dev/null; do
  AVAILABLE_KB="$(awk '/MemAvailable:/ {print $2}' /proc/meminfo)"
  if [[ -n "$AVAILABLE_KB" ]] && (( AVAILABLE_KB < MIN_AVAILABLE_KB )); then
    echo "[NEXUS] MemAvailable abaixo do limite configurado (${MIN_AVAILABLE_KB} KiB). Interrompendo k6 de forma controlada." | tee -a "$STRESS_LOG"
    MEMORY_GUARD=1
    kill -INT "$K6_PID" 2>/dev/null || true
    break
  fi
  sleep 5
done

set +e
wait "$K6_PID"
K6_STATUS=$?
set -e
K6_PID=""

if [[ -n "$TAIL_PID" ]]; then
  kill "$TAIL_PID" 2>/dev/null || true
  TAIL_PID=""
fi

echo
echo "[5/5] Resultado final"
echo "Stress log: $STRESS_LOG"
echo "Resumo:     $SUMMARY"
echo "Código k6:  $K6_STATUS"

if [[ -f "$SUMMARY" ]]; then
  python3 - "$SUMMARY" <<'PY'
import json
import sys
with open(sys.argv[1], encoding="utf-8") as handle:
    data = json.load(handle)
metrics = data.get("metrics", {})
for key in ("vus_max", "iterations", "http_reqs", "http_req_failed", "http_req_duration", "checks"):
    item = metrics.get(key)
    if item:
        print(f"\n{key}:")
        for name, value in item.get("values", {}).items():
            print(f"  {name}: {value}")
PY
else
  echo "Resumo não foi gerado; confira o log completo."
fi

if [[ "$MEMORY_GUARD" == "1" ]]; then
  echo "O teste foi interrompido pelo limite de segurança de memória."
fi

if [[ "$K6_STATUS" -ne 0 ]]; then
  echo "Teste terminou com falha de threshold ou interrupção. Não é aprovação de capacidade."
else
  echo "Teste terminou sem thresholds violados."
fi

exit "$K6_STATUS"
