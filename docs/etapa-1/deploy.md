# Etapa 1 — Deploy

## Local

Pré-requisitos: Node 20+, pnpm 11+, Docker (Postgres) ou Neon/`DATABASE_URL`.

```bash
pnpm install
cp .env.example .env   # editar PIX_KEY, GITHUB_*, SESSION_SECRET, etc.
docker compose up -d   # ou use Neon no .env
pnpm db:migrate
pnpm --filter @rifa-card/shared build
pnpm dev
```

- App: http://localhost:5173  
- API direta: http://127.0.0.1:3001/api/health  
- Dashboard: http://localhost:5173/dashboard  

Dev: Vite (web) + `apps/api/src/local.ts` (Node) com proxy `/api` → `:3001`. Produção é **só Vercel** (não há processo único servindo SPA+API).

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
- Firewall: permitir TCP **5173** e **3001**.
- Links/QR da carteira usam o IP da LAN enquanto `dev:lan` estiver ativo.

Alternativa manual: setar `PUBLIC_APP_URL=http://192.168.x.x:5173` no `.env` e reiniciar a API.

## Produção — Vercel Services + Neon

**Deploy canônico.** Render foi abandonado (sem `render.yaml`).

Arquivo: [`vercel.json`](../../vercel.json) na raiz do monorepo.

Um projeto Vercel com **dois services**:

| Service | Root | Público | Papel |
| --- | --- | --- |
| `web` | `apps/web` | `/(.*)` | SPA SvelteKit (adapter-static) |
| `api` | `apps/api` | `/api/(.*)` | Hono + Drizzle (Vercel Function) |

O front chama `/api/...` no mesmo domínio (como o proxy Vite em dev). **Sem binding** service→service.

SPA: rewrite `/(.*) → /index.html` na service `web` (rotas `/dashboard`, `/carteira/...`).

### Entry API (importante)

| | Arquivo | Papel |
| --- | --- | --- |
| Vercel | `src/index.ts` → esbuild `dist/index.mjs` (deps embutidas) + `dist/package.json` (`"type":"module"`) | `export default` Hono; `outputDirectory: dist` |
| Local | `src/local.ts` | `serve()` Node; **fora** dos nomes detectados por `@vercel/hono` |

`@vercel/hono` só aceita entry cujo conteúdo importa `"hono"` e cujo nome é `index` / `server` / `app`. O bundle é **self-contained** (sem `node_modules` no `/var/task`); um `false && import("hono")` no banner satisfaz a detecção sem carregar o pacote em runtime.

Se a Function bootar sem env, responde `503 { "error": "boot_failed", "message": "…" }`.

### Postgres: Neon

1. Crie um projeto no [Neon](https://neon.tech) (ou “Neon Postgres” no Marketplace Vercel)
2. Console → **Connect**, copie **as duas** strings:
   - **Pooled** (`…-pooler.…`) → `DATABASE_URL` (runtime / Functions)
   - **Direct** (sem `-pooler`) → `DATABASE_URL_UNPOOLED` (migrations)
3. Cole no projeto Vercel (**Production** + **Preview** + **Build**)
4. Deploy — `buildCommand` da `api` roda `pnpm db:migrate` com a URL unpooled

Local com Neon:

```bash
# .env
DATABASE_URL=postgresql://…-pooler.…/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://….neon.tech/neondb?sslmode=require
pnpm db:migrate
pnpm dev
```

TLS automático, `prepare: false` no pooler, pool pequeno em serverless.

### Setup Vercel

1. Neon (acima)
2. [Vercel](https://vercel.com) → **Add New… → Project** → repo (root = monorepo)
3. Confirme `vercel.json` (Services)
4. Env vars (**Production** + **Preview**; **Build** para as de banco):

| Variável | Escopo | Notas |
| --- | --- | --- |
| `DATABASE_URL` | Runtime + Build | Neon **pooled** (`-pooler`) |
| `DATABASE_URL_UNPOOLED` | Build (obrigatória) | Neon **direct** (migrate) |
| `ORGANIZATION_NAME`, `EVENT_TITLE` | Runtime + **Build** | Build alimenta `og:title` / descrição no HTML estático |
| `PIX_KEY`, `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY`, `PIX_MESSAGE` | Runtime | |
| `RAFFLE_PREFIX` | Runtime | default `10` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_ALLOWED_LOGINS` | Runtime | allowlist csv |
| `SESSION_SECRET` | Runtime | string longa aleatória |
| `PUBLIC_APP_URL` | Runtime + **Build** | domínio canônico; Build → `og:url` / `og:image` absolutos; se omitir → `https://$VERCEL_URL` |
| `PUBLIC_OG_DESCRIPTION` | Build (opcional) | override do texto do preview; senão gera a partir do título |
| `COOKIE_SECURE` | Runtime | opcional; default `true` quando `VERCEL=1` |
| `GITHUB_REDIRECT_URI` | Runtime | opcional; default `{PUBLIC_APP_URL}/api/auth/github/callback` |

5. GitHub OAuth App callback: `https://SEU-DOMINIO/api/auth/github/callback`

### Link preview (WhatsApp / Open Graph)

O front é SPA (`adapter-static`, `ssr=false`). O WhatsApp só lê o HTML inicial — as tags OG ficam em `apps/web/src/app.html` (substituídas no **build** via `PUBLIC_*`).

1. Garanta `PUBLIC_APP_URL` (domínio HTTPS canônico) e `ORGANIZATION_NAME` / `EVENT_TITLE` no escopo **Build** do projeto Vercel (não só Runtime).
2. Asset: `https://<dominio>/og-image.png` (1200×630 em `apps/web/static/og-image.png`).
3. Após o deploy, force o recache no [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) (“Scrape Again”) e/ou cole a URL num chat WhatsApp.

### Checklist pós-deploy

1. `GET https://<dominio>/api/health` → `{ ok: true }` (ou `boot_failed` com o nome da env faltando)
2. `GET /api/auth/github` → 302 para GitHub
3. Abrir `/` e criar um pedido de teste
4. Login `/dashboard` com usuário na allowlist
5. Confirmar pedido e abrir QR da carteira (URL HTTPS)
6. `curl -sL https://<dominio>/ | grep og:title` — título/descrição/imagem absolutos; validar preview no Sharing Debugger / WhatsApp

### Local com Vercel CLI

```bash
pnpm --filter @rifa-card/shared build
pnpm --filter @rifa-card/api build:vercel
vercel dev
```

## TLS / Postgres

`apps/api/src/db/options.ts` ativa `ssl: "require"` para URLs Neon/Supabase ou `sslmode=require`. Override: `DATABASE_SSL=true|false`.

Migrations: `DATABASE_URL_UNPOOLED` quando definida; runtime: `DATABASE_URL` (pooled).
