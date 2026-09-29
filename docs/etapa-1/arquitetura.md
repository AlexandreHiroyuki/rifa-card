# Etapa 1 — Arquitetura

## Visão geral

```
┌─────────────┐     /api/* (proxy em dev / rewrite Vercel)   ┌──────────────────┐
│  SvelteKit  │ ───────────────────────────────────────────► │  Hono            │
│  apps/web   │◄──── JSON / cookies ─────────────────────────│  apps/api        │
└─────────────┘                                              └────────┬─────────┘
                                                                      │
                                                                      ▼
                                                             ┌──────────────────┐
                                                             │  Postgres (Neon) │
                                                             │  (Docker local)  │
                                                             └──────────────────┘

Produção (Vercel Services):
  web → SPA estática   |   api → Function Hono   |   Neon pooled + unpooled
```

Cada vendedor = **uma instância** (um projeto Vercel + um Neon). Não há multi-tenancy na Etapa 1.

## Monorepo (pnpm workspaces)

```
rifa-card/
├── apps/
│   ├── web/          # SvelteKit (adapter-static, SPA)
│   └── api/          # Hono + Drizzle + PIX EMV
├── packages/
│   └── shared/       # Zod + pricing + normalizers
├── scripts/
│   └── dev-lan.mjs   # Dev acessível na Wi‑Fi
├── docs/             # Esta documentação
├── docker-compose.yml
├── vercel.json       # Vercel Services (web + api)
└── package.json
```

| Pacote | Nome npm | Responsabilidade |
| --- | --- | --- |
| `apps/web` | `@rifa-card/web` | UI mobile-first |
| `apps/api` | `@rifa-card/api` | API, auth dashboard, PIX, migrations |
| `packages/shared` | `@rifa-card/shared` | Contratos e regras compartilhadas |

## Stack

| Camada | Tecnologia |
| --- | --- |
| Front | SvelteKit 2, Svelte 5, Tailwind 4, Vite 6 |
| API | Hono, `@hono/node-server` |
| Dados | Postgres 16, Drizzle ORM + drizzle-kit |
| Validação | Zod (shared) |
| PIX | BR Code EMV estático (sem PSP) |
| QR no browser | `qrcode` |
| Pacotes | pnpm 11 workspaces |
| Deploy | **Vercel Services** + **Neon** (Render abandonado) |

## Fluxos principais

### Compra → PIX → carteira

```mermaid
sequenceDiagram
  participant B as Comprador
  participant W as Web
  participant A as API
  participant DB as Postgres

  B->>W: POST formulário (/)
  W->>A: POST /api/orders
  A->>DB: upsertBuyer + insert order (pending, sem números)
  A-->>W: orderId, pixCopyPaste
  W->>B: redirect /pagamento/:orderId
  B->>W: abre /carteira/:userId
  W->>A: GET /api/wallet/:userId
  A-->>W: pending (qty) + confirmedNumbers
```

### Confirmação pelo vendedor

```mermaid
sequenceDiagram
  participant V as Vendedor
  participant W as Dashboard
  participant A as API
  participant DB as Postgres

  V->>W: POST secret → cookie rifa_dashboard
  W->>A: GET /api/dashboard/orders
  V->>W: Confirmar pedido
  W->>A: POST /api/dashboard/orders/:id/confirm
  A->>DB: aloca próximos números + status=confirmed
  Note over DB: Sequência contínua a partir do maior número existente
```

### Cancelamento

- `status → cancelled`
- Nenhum número foi reservado no pendente → a sequência **não avança**
- Pedidos legados (pré-mudança) com linhas em `raffles` têm essas linhas apagadas no cancel

## Modelo de dados (resumo)

```
users 1──* orders 1──* raffles
  │                      │
  └── id (UUID)          └── number (PK texto, ex. 10-001)
  phone UNIQUE
  instagram UNIQUE
```

Status do pedido: `pending` | `confirmed` | `cancelled`.

Detalhes de colunas: [implementacao.md](./implementacao.md#banco-de-dados).

## Fronteiras de confiança

| Superfície | Proteção |
| --- | --- |
| Compra / carteira / pagamento | Públicos; IDs opacos (UUID) |
| Dashboard | Cookie `rifa_dashboard` = `DASHBOARD_SECRET` |
| PIX | Gerado server-side; valor e txid amarrados ao pedido |
| Env | Segredos só no servidor (`.env` / Vercel) |

## Ambientes

| Ambiente | Front | API | `PUBLIC_APP_URL` |
| --- | --- | --- | --- |
| Local | Vite `:5173` | `:3001` (`local.ts`, proxy) | `http://localhost:5173` |
| LAN | Vite `0.0.0.0:5173` | `0.0.0.0:3001` | `http://<IP>:5173` via `dev:lan` |
| Produção | Vercel service `web` | Vercel service `api` (Function) | `https://…` (ou `$VERCEL_URL`) |
