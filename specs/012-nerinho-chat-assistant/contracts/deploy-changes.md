# Contract: changes needed outside this repository

The chat gateway ships in the existing `entrepataseturnos/site` image, but production needs these changes in
`deployEntrePatasETurnos` (a separate PR there; this feature is not live until it merges).

| # | File (deploy repo) | Change |
|---|---|---|
| D1 | `k8s/base/web-site/deployment.yaml` | Second container `chat-gateway`: same image and tag, `command: ["node","chat-gateway.mjs"]`, port `chat` 3001, env `API_BASE_URL`, `AGENT_CHAT_URL`, `CHAT_ALLOWED_ORIGINS`, `CHAT_PORT=3001`, `CHAT_HOST=0.0.0.0`; non-root `node` user; read-only root FS; readiness/liveness `httpGet: { path: /healthz, port: chat }`; small requests (≈ 50m CPU / 64 Mi). |
| D2 | `k8s/base/web-site/service.yaml` | Port `chat`: 3001 → `targetPort: chat`. |
| D3 | `k8s/base/web-nginx/configmap.yaml` | `location = /chat/ws` proxying to the site Service's `chat` port with `proxy_http_version 1.1`, `proxy_set_header Upgrade $http_upgrade`, `proxy_set_header Connection "upgrade"`, `Host`/`X-Forwarded-*` as in `location /`, `proxy_read_timeout 180s`, `proxy_send_timeout 180s`. |
| D4 | `k8s/base/agent/networkpolicy.yaml` | Also admit pods `app.kubernetes.io/name: web-site` on port 8000. `AGENT_CHAT_URL` must be the in-cluster `http://eptu-agent/api/chat`: through the public URL every user shares the gateway's address, and with it the agent Ingress's `limit-rpm: 30` and `limit-connections: 4`. |
| D5 | overlays (staging/production) | `CHAT_ALLOWED_ORIGINS` per host (`https://www.entrepataseturnos.com`; staging host). |
| D6 | `k8s/base/kustomization.yaml` | Agent image `0.4.0`+ (WebSocket `/api/chat`), **before or with** the site image that has this gateway: there is no fallback to `POST`. |
| D7 | `k8s/base/agent/deployment.yaml`, overlays | `AGENT_WS_ALLOWED_ORIGINS` = the same origins as D5 (production's is the agent's default). |

The ingress (`proxy-read-timeout: 60`) needs no change: ingress-nginx passes upgrades, and the gateway's 25 s pings
keep the connection active.

## In this repository

| # | File | Change |
|---|---|---|
| W1 | `.github/workflows/ci.yaml` | Production build also runs `npm run build:chat` and copies `dist/chat-gateway.mjs` to the standalone root before `tar`; the verify step also requires `./chat-gateway.mjs`. |
| W2 | `Dockerfile` | No change (same `ADD`; the gateway is started by the pod's `command`). Comment updated to mention the second entry point. |
| W3 | `specs/002-ci-docker-publish/contracts/container-image-contract.md` | Note the optional second entry point `node chat-gateway.mjs`. |
| W4 | `.env.example`, `README.md` | New variables and the `npm run dev:chat` step. |
