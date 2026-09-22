# Etapa 1 — Deploy

## Local

Pré-requisitos: Node 20+, pnpm 11+, Docker (Postgres) ou outro `DATABASE_URL`.

```bash
pnpm install
cp .env.example .env   # editar PIX_KEY, DASHBOARD_SECRET, etc.
docker compose up -d
pnpm db:migrate
pnpm --filter @rifa-card/shared build
pnpm dev
```

- App: http://localhost:5173  
- API direta: http://127.0.0.1:3001/api/health  
- Dashboard: http://localhost:5173/dashboard  

### Drizzle Studio

```bash
pnpm run db:studio
```

Abre https://local.drizzle.studio (porta local padrão `4983`). Se `EADDRINUSE`, feche a instância anterior ou use `--port 4984`.

## Teste no celular (mesma Wi‑Fi)

```bash
pnpm --filter @rifa-card/shared build
pnpm dev:lan
```

O script (`scripts/dev-lan.mjs`):

1. Detecta IP IPv4 da LAN (prioriza `192.168.*`).
2. Define `PUBLIC_APP_URL=http://<IP>:5173` e `HOST=0.0.0.0`.
3. Sobe `pnpm dev`.

Requisitos:

- PC e celular na mesma rede (evitar Wi‑Fi “convidado”).
- Firewall do Windows: permitir TCP **5173** e **3001**.
- Links/QR da carteira usam o IP da LAN enquanto `dev:lan` estiver ativo.

Alternativa manual: setar `PUBLIC_APP_URL=http://192.168.x.x:5173` no `.env` e reiniciar a API.

## Produção genérica (um processo)

```bash
pnpm build
pnpm start   # db:migrate + node apps/api/dist
```

A API escuta em `PORT` e, se existir `apps/web/build`, serve a SPA.

Obrigatório em HTTPS:

- `PUBLIC_APP_URL=https://seu-dominio`
- `COOKIE_SECURE=true`

## Render (plano free)

Arquivo: [`render.yaml`](../../render.yaml).

### Recursos

| Recurso | Plano | Nome Blueprint |
| --- | --- | --- |
| Web Service (Node) | free | `rifa-card` |
| Postgres | free | `rifa-card-db` |

### Comandos

| Campo | Valor |
| --- | --- |
| Root | raiz do monorepo (não `apps/api`) |
| Build | `corepack enable && pnpm install --frozen-lockfile && pnpm build` |
| Start | `pnpm start` |
| Health | `/api/health` |

### Env no Blueprint

- `PUBLIC_APP_URL` ← `RENDER_EXTERNAL_URL`
- `DATABASE_URL` ← connection string do Postgres
- `COOKIE_SECURE=true`
- Defaults: org, evento, merchant PIX, `PIX_MESSAGE`
- Promptados na criação: `PIX_KEY`, `DASHBOARD_SECRET`

### Por que migrate no start

Pre-deploy **não está disponível no free**. `pnpm start` roda `db:migrate` antes de subir o servidor.

### Limites do free (aceitos no MVP)

| Limite | Impacto |
| --- | --- |
| Sleep após 15 min idle | Cold start ~1 min |
| Postgres 1 GB, 1 por workspace | Uma instância por conta free |
| Postgres expira em 30 dias | Sem backup — reiniciar/migrar dados se precisar |
| 512 MB RAM no web | Pool Postgres pequeno (`max` default 5) |

### Checklist pós-deploy

1. `GET https://<service>/api/health` → `{ ok: true }`
2. Abrir `/` e criar um pedido de teste
3. Validar PIX no app do banco
4. Login `/dashboard` com `DASHBOARD_SECRET`
5. Confirmar pedido e abrir QR da carteira no celular (URL HTTPS)

## TLS / Postgres hospedado

`apps/api/src/db/options.ts` ativa `ssl: "require"` automaticamente para URLs Render/Neon/Supabase ou `sslmode=require`. Override: `DATABASE_SSL=true|false`.
