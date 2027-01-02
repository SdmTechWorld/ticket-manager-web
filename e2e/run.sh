#!/usr/bin/env bash
set -euo pipefail

jar=${E2E_API_JAR:-../codex-api-demo/target/ticket-manager-0.0.1-SNAPSHOT.jar}
if [[ ! -f "$jar" ]]; then
  echo 'Définissez E2E_API_JAR avec le chemin du JAR Spring Boot.' >&2
  exit 1
fi

export VITE_SESSION_RENEWAL=true VITE_API_BASE_PATH=/api/v1
vite build --outDir .e2e-dist
log=$(mktemp)
E2E_TLS=$(mktemp -d)
export E2E_TLS
db=
pid=
cleanup() {
  if [[ -n ${pid:-} ]]; then
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  fi
  if [[ -n ${db:-} ]]; then docker stop "$db" >/dev/null; fi
  rm -f "$log" "$E2E_TLS/key.pem" "$E2E_TLS/cert.pem"
  rmdir "$E2E_TLS"
}
trap cleanup EXIT
trap 'exit 130' INT TERM

openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj /CN=127.0.0.1 -addext subjectAltName=IP:127.0.0.1 \
  -keyout "$E2E_TLS/key.pem" -out "$E2E_TLS/cert.pem" 2>"$log"
export SESSION_ORIGIN=https://127.0.0.1:4182
password=$(openssl rand -hex 24)
db=$(POSTGRES_PASSWORD="$password" docker run --rm -d -p 127.0.0.1::5432 \
  -e POSTGRES_PASSWORD postgres:17.12-alpine)
port=$(docker port "$db" 5432/tcp)
for _ in {1..60}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep 1
done

SPRING_DATASOURCE_URL="jdbc:postgresql://127.0.0.1:${port##*:}/postgres" \
POSTGRES_USER=postgres POSTGRES_PASSWORD="$password" POSTGRES_DB=postgres \
JWT_SIGNING_KEY="$(openssl rand -base64 32)" \
java -XX:TieredStopAtLevel=1 -jar "$jar" --spring.profiles.active=local --server.address=127.0.0.1 --server.port=18082 >"$log" 2>&1 &
pid=$!
# Attendre le démarrage de ce processus avant toute création de compte.
for _ in {1..120}; do
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  if grep -q 'Started .* in .* seconds' "$log" &&
     curl -fsS http://127.0.0.1:18082/actuator/health/readiness >/dev/null; then
    E2E_DB_CONTAINER="$db" playwright test "$@"
    exit 0
  fi
  sleep 1
done
echo 'API de test indisponible. Vérifiez le JAR, Java 21 et le port 18082.' >&2
exit 1
