#!/usr/bin/env bash
# Sample container CPU/RAM and PostgreSQL connections during the isolated load test.
set -u

PROJECT="nexus-k6-ci"
COMPOSE_FILE="backend/docker-compose.loadtest.yml"
STOP_FILE="/tmp/nexus-k6-ci-stop-monitor"
samples=0

while [[ ! -f "$STOP_FILE" ]]; do
  printf 'timestamp=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"

  container_ids="$(docker compose -p "$PROJECT" -f "$COMPOSE_FILE" ps -q)"
  if [[ -n "$container_ids" ]]; then
    # IDs are emitted by docker compose and contain no whitespace inside each ID.
    docker stats --no-stream \
      --format 'name={{.Name}} cpu={{.CPUPerc}} memory={{.MemUsage}} memory_pct={{.MemPerc}} pids={{.PIDs}}' \
      $container_ids || true
  fi

  samples=$((samples + 1))
  if (( samples % 3 == 0 )); then
    docker compose -p "$PROJECT" -f "$COMPOSE_FILE" exec -T postgres \
      psql -U nexus -d nexus -At -c \
      "SELECT count(*) AS connections,
              count(*) FILTER (WHERE state = 'active') AS active,
              count(*) FILTER (WHERE state = 'idle') AS idle,
              (SELECT count(*) FROM pg_locks WHERE NOT granted) AS waiting_locks
       FROM pg_stat_activity
       WHERE datname = current_database();" 2>&1 || true
  fi

  sleep 5
done
