#!/usr/bin/env bash
set -euo pipefail

image=${1:-ticket-manager-web:local}
network=$(docker network create "test-web-$$")
cleanup() {
  for id in "${web:-}" "${api:-}"; do
    if [[ -n "$id" ]]; then docker rm -f "$id" >/dev/null; fi
  done
  docker network rm "$network" >/dev/null
}
trap cleanup EXIT

api=$(docker run -d --network "$network" --network-alias api node:24-alpine node -e '
  require("node:http").createServer(async (req, res) => {
    let body = ""
    for await (const chunk of req) body += chunk
    const status = Number(req.url.split("/")[3]?.split("?")[0])
    res.writeHead(status, {"Content-Type": "application/problem+json"})
    res.end(JSON.stringify({method: req.method, url: req.url, body}))
  }).listen(8080)
')
web=$(docker run -d --network "$network" --network-alias web "$image")
docker exec "$web" nginx -t
docker exec -i "$api" node --input-type=module <<'JS'
import assert from 'node:assert/strict'
const get = (path, options) => fetch('http://web:8080' + path, options)
const index = await (await get('/')).text()
assert.match(index, /id="root"/)
assert.equal(await (await get('/tickets/12345678-1234-4123-8123-123456789abc/edit')).text(), index)
const asset = index.match(/src="(\/assets\/[^"]+\.js)"/)[1]
assert.match((await get(asset)).headers.get('content-type'), /javascript/)
assert.equal((await get('/assets/absent.js')).status, 404)
for (const status of [201, 401, 403, 404, 409, 500]) {
  const url = '/api/v1/' + status + '?q=a%2Fb&page=2'
  const request = {method: 'POST', body: 'test'}
  const response = await get(url, request)
  assert.equal(response.status, status)
  assert.equal(response.headers.get('content-type'), 'application/problem+json')
  assert.deepEqual(await response.json(), {url, ...request})
}
JS
