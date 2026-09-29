# Etapa 1 — Implementação

Referência do que está no código hoje.

## Funcionalidades

1. **Formulário de compra** (`/`) — nome, telefone e/ou Instagram, quantidade; preço e desconto reativos.
2. **Pagamento PIX** (`/pagamento/[orderId]`) — QR + copia-e-cola; link para carteira.
3. **Carteira** (`/carteira/[userId]`) — pedidos pendentes (com PIX) + números confirmados.
4. **Dashboard** (`/dashboard`) — login por senha; listar; confirmar; cancelar; modal de link/QR da carteira.

## Front (`apps/web`)

### Rotas

| Rota | Arquivo | API usada |
| --- | --- | --- |
| `/` | `routes/+page.svelte` | `POST /api/orders` |
| `/pagamento/[orderId]` | `routes/pagamento/[orderId]/+page.svelte` | `GET /api/orders/:id` |
| `/carteira/[userId]` | `routes/carteira/[userId]/+page.svelte` | `GET /api/wallet/:userId` |
| `/dashboard` | `routes/dashboard/+page.svelte` | auth + dashboard endpoints |

Layout: SPA (`ssr=false`, `prerender=false` em `+layout.ts`).

### Componentes

| Componente | Função |
| --- | --- |
| `AppShell.svelte` | Shell mobile (~480px), header de marca |
| `CopyBar.svelte` | Copiar texto (PIX / link) |
| `QrImage.svelte` | QR client-side (`qrcode`) |
| `NumberList.svelte` | Lista de números (chunks de 10) |

### Brand (tokens)

Arquivo: `apps/web/src/app.css`.

- Cores: deep `#062406`, emerald `#009541`, signal `#d20733`, mist `#c7d9cd`, etc.
- Fontes: Orbitron (display), Syne (subtítulo), Pixelify Sans, Roboto.

## API (`apps/api`)

Base path: `/api` (`apps/api/src/app.ts`).

| Método | Path | Auth | Comportamento |
| --- | --- | --- | --- |
| `GET` | `/health` | — | Healthcheck |
| `GET` | `/config` | — | Org, evento, `publicAppUrl` |
| `POST` | `/orders` | — | Cria pedido + reserva números + PIX |
| `GET` | `/orders/:orderId` | — | Detalhe; PIX só se `pending` |
| `GET` | `/wallet/:userId` | — | Pendentes + números confirmados |
| `GET` | `/auth/dashboard` | cookie | `{ authenticated }` |
| `POST` | `/auth/dashboard` | — | Define cookie se secret ok |
| `POST` | `/auth/dashboard/logout` | — | Limpa cookie |
| `GET` | `/dashboard/orders` | cookie | Pendentes e confirmados |
| `POST` | `/dashboard/orders/:id/confirm` | cookie | Confirma pedido |
| `POST` | `/dashboard/orders/:id/cancel` | cookie | Cancela e libera números |

Serviços: `apps/api/src/services/orders.ts`.

Produção: `apps/api/src/index.ts` monta API + static de `apps/web/build`.

## Shared (`packages/shared`)

### Pricing (`src/pricing.ts`)

| Regra | Valor |
| --- | --- |
| 1 rifa | R$ 3,00 |
| 2+ rifas | R$ 2,50 cada |
| Desconto destacado | `qty * (3.0 - 2.5)` se qty ≥ 2 |

Helpers: `getUnitPrice`, `getTotalPrice`, `getDiscount`, `formatBRL`, `formatRaffleNumber`, `normalizePhone`, `normalizeInstagram`.

### Validação (`src/schemas.ts`)

- Nome 2–120 chars
- Quantidade inteira 1–200
- Pelo menos telefone **ou** Instagram (após normalizar)

## Banco de dados

Schema: `apps/api/src/db/schema.ts`  
Migration inicial: `apps/api/drizzle/0000_init.sql`

### `order_status`

`pending` | `confirmed` | `cancelled`

### `users`

| Coluna | Notas |
| --- | --- |
| `id` | UUID PK |
| `name` | text |
| `instagram` | unique, nullable |
| `phone` | unique, nullable |
| `created_at` | timestamptz |

### `orders`

| Coluna | Notas |
| --- | --- |
| `id` | UUID PK |
| `user_id` | FK → users |
| `quantity` | numeric |
| `unit_price` / `total_amount` | numeric(10,2) |
| `status` | enum |
| `created_at` / `confirmed_at` | timestamptz |

Índice: `(status, created_at)`.

### `raffles`

| Coluna | Notas |
| --- | --- |
| `number` | text PK (`10-001`) |
| `user_id` | FK → users |
| `order_id` | FK → orders, `ON DELETE CASCADE` |
| `ordered_at` / `confirmed_at` | timestamptz |

### Reserva de números

1. Prefixo: código do vendedor (`RAFFLE_PREFIX` ou `"10"`).
2. **Atribuição só na confirmação** (`confirmOrder`): próximos `quantity` números após o maior seq existente (sequência contínua).
3. Formato: `` `${prefix}-${seq.padStart(3,"0")}` `` (ex.: `10-001`, `100-042`).
4. Pedido pendente/cancelado não cria linhas em `raffles`.

## Reuso de carteira

`upsertBuyer` em `orders.ts`:

1. Busca por `phone`, senão por `instagram`.
2. Se não achar → insert.
3. Se achar → atualiza `name`; preenche `phone`/`instagram` vazios se não conflitar com outro user.
4. URL: `{PUBLIC_APP_URL}/carteira/{user.id}`.

## PIX (EMV)

Arquivo: `apps/api/src/lib/pix.ts`.

| Campo EMV | Conteúdo |
| --- | --- |
| `00` | Payload `01` |
| `26` | GUI `BR.GOV.BCB.PIX` + chave (`01`) + mensagem opcional (`02`) |
| `52` | MCC `0000` |
| `53` | `986` (BRL) |
| `54` | valor `toFixed(2)` |
| `58` | `BR` |
| `59` / `60` | merchant name / city |
| `62` / `05` | txid do pedido (UUID sem `-`, máx. 25) |
| `63` | CRC16 |

Env: `PIX_KEY`, `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY`, `PIX_MESSAGE` (opcional).

## Auth dashboard

- Cookie: `rifa_dashboard`
- Valor: igual a `DASHBOARD_SECRET`
- Flags: `httpOnly`, `sameSite=Lax`, `secure` se `COOKIE_SECURE=true`, max-age 30 dias
- Middleware: `apps/api/src/middleware/auth.ts`

## Variáveis de ambiente

| Variável | Obrigatória | Uso |
| --- | --- | --- |
| `ORGANIZATION_NAME` | sim | UI / config |
| `EVENT_TITLE` | sim | UI / config |
| `PUBLIC_APP_URL` | sim | Links/QR carteira |
| `DATABASE_URL` | sim | Postgres runtime (Neon: pooled) |
| `DATABASE_URL_UNPOOLED` | não* | Neon direct para migrate/drizzle-kit (*recomendado com Neon) |
| `DATABASE_SSL` | não | Forçar TLS (`true`/`false`); auto em Neon/`sslmode=require` |
| `PIX_KEY` | sim | Chave PIX |
| `PIX_MERCHANT_NAME` | sim | EMV 59 |
| `PIX_MERCHANT_CITY` | sim | EMV 60 |
| `PIX_MESSAGE` | não | EMV 26-02 infoAdicional |
| `DASHBOARD_SECRET` | sim | Gate dashboard |
| `PORT` | não | Default `3001` |
| `HOST` | não | Default `0.0.0.0` |
| `COOKIE_SECURE` | não | `true` em HTTPS |
| `RAFFLE_PREFIX` | não | Código do vendedor (default `10`) |

Modelo: `.env.example`.

## Scripts (raiz)

| Script | Efeito |
| --- | --- |
| `pnpm dev` | API + web em paralelo |
| `pnpm dev:lan` | Dev com IP da Wi‑Fi em `PUBLIC_APP_URL` |
| `pnpm dev:api` / `dev:web` | Isolados |
| `pnpm build` | shared → web → api |
| `pnpm build` | shared + web + api (tsc) |
| `pnpm db:migrate` | aplica migrations |
| `pnpm db:generate` | Nova migration |
| `pnpm db:migrate` | Aplica migrations |
| `pnpm db:studio` | Drizzle Studio (lê `.env` no config) |

## Arquivos-chave

| Área | Path |
| --- | --- |
| Schema DB | `apps/api/src/db/schema.ts` |
| PIX | `apps/api/src/lib/pix.ts` |
| Pedidos | `apps/api/src/services/orders.ts` |
| Env API | `apps/api/src/env.ts` |
| Rotas HTTP | `apps/api/src/app.ts` |
| Pricing | `packages/shared/src/pricing.ts` |
| Schemas Zod | `packages/shared/src/schemas.ts` |
| Vite proxy | `apps/web/vite.config.ts` |
| LAN | `scripts/dev-lan.mjs` |
| Vercel | `vercel.json` (Services + Neon) |
