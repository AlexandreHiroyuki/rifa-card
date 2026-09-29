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
4. Login `/dashboard` com GitHub OAuth (allowlist)
5. Confirmar pedido e abrir QR da carteira no celular (URL HTTPS)

## Vercel (Services — web + api)

Arquivo: [`vercel.json`](../../vercel.json) na raiz do monorepo.

Um único projeto Vercel com **dois services**:

| Service | Root | Público | Papel |
| --- | --- | --- |
| `web` | `apps/web` | `/(.*)` | SPA SvelteKit (adapter-static) |
| `api` | `apps/api` | `/api/(.*)` | Hono + Drizzle (Vercel Function) |

O front continua chamando `/api/...` no mesmo domínio (como o proxy Vite em dev). **Não há binding service→service**: o browser fala com a API pela rewrite pública; nenhum código server-side chama o outro service hoje.

O front é SPA (`adapter-static` + `fallback: index.html`). A service `web` inclui rewrite `/(.*) → /index.html` para rotas como `/dashboard` e `/carteira/...` (arquivos estáticos existentes continuam sendo servidos primeiro).

### Postgres: Neon

Use [Neon](https://neon.tech) (ou a integração Neon no Marketplace da Vercel).

1. Crie um projeto no Neon (ou “Neon Postgres” no Vercel Marketplace)
2. No Neon Console → **Connect**, copie **as duas** strings:
   - **Pooled** (`…-pooler.…`) → `DATABASE_URL` (runtime / Functions)
   - **Direct** (sem `-pooler`) → `DATABASE_URL_UNPOOLED` (migrations)
3. Cole as duas no projeto Vercel (**Production** + **Preview** + **Build**)
4. Rode o deploy — o `buildCommand` da service `api` executa `pnpm db:migrate` com a URL unpooled

Localmente com Neon (sem Docker):

```bash
# .env
DATABASE_URL=postgresql://…-pooler.…/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://….neon.tech/neondb?sslmode=require
pnpm db:migrate
pnpm dev
```

A app já trata Neon: TLS automático, `prepare: false` no pooler, pool pequeno em serverless.

### Setup Vercel

1. Postgres Neon (acima)
2. [Vercel Dashboard](https://vercel.com) → **Add New… → Project** → importe o repo (root = monorepo)
3. Confirme que o projeto usa o `vercel.json` (Services)
4. Env vars no projeto (Production + Preview + Build onde indicado):

| Variável | Notas |
| --- | --- |
| `DATABASE_URL` | Neon **pooled** (`-pooler`); também no **Build** |
| `DATABASE_URL_UNPOOLED` | Neon **direct**; obrigatória no **Build** (migrate) |
| `ORGANIZATION_NAME`, `EVENT_TITLE` | |
| `PIX_KEY`, `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY`, `PIX_MESSAGE` | |
| `RAFFLE_PREFIX` | default `10` |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_ALLOWED_LOGINS` | |
| `SESSION_SECRET` | string longa aleatória |
| `PUBLIC_APP_URL` | Domínio customizado; se omitir, usa `https://$VERCEL_URL` |
| `COOKIE_SECURE` | opcional; default `true` quando `VERCEL=1` |

5. GitHub OAuth App callback: `https://SEU-DOMINIO/api/auth/github/callback` (e o de cada preview se testar OAuth em preview)

### Local com Vercel CLI

```bash
pnpm --filter @rifa-card/shared build
vercel dev
# ou offline: vercel dev -L
```

### Diff vs Render

| | Render | Vercel |
| --- | --- | --- |
| Processo | 1 web Node serve API + estáticos | 2 services + rewrites |
| Entry API | `apps/api/src/standalone.ts` | `apps/api/dist/index.js` (esbuild bundle de `src/index.ts`) |
| Migrate | `pnpm start` | `buildCommand` da service `api` |
| Postgres | Blueprint free | **Neon** (pooled + unpooled) |

> **Entrypoint Vercel:** `@vercel/hono` só aceita arquivos cujo conteúdo importa `"hono"` e cujo nome está na lista (`index` / `server` / `app`). O build da service `api` gera `dist/index.js` via esbuild (`build:vercel`) com `outputDirectory: dist`, embebendo `@rifa-card/shared`. O processo Node longo fica em `standalone.ts` (fora dessa lista) — `serve()` em entry detectável quebra com `FUNCTION_INVOCATION_FAILED`.
> Se a Function bootar sem env, responde JSON `503 { "error": "boot_failed", "message": "…" }` em vez do erro genérico da Vercel.
## TLS / Postgres hospedado

`apps/api/src/db/options.ts` ativa `ssl: "require"` automaticamente para URLs Render/Neon/Supabase ou `sslmode=require`. Override: `DATABASE_SSL=true|false`.

Em Neon, migrations usam `DATABASE_URL_UNPOOLED` quando definida; o runtime usa `DATABASE_URL` (idealmente pooled).
