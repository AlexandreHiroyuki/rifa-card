# rifa-card

Aplicação mobile-first para venda de rifas (Etapas 1–3). Cada vendedor sobe a própria instância com a cota gratuita de infraestrutura.

Stack: **SvelteKit + TypeScript + Zod** (front), **Hono + Drizzle + Postgres** (API), **pnpm** workspaces.

## Funcionalidades

- Formulário de compra com preço reativo (1 rifa = R$ 3,00; 2+ = R$ 2,50 cada) e desconto destacado
- Página de pagamento PIX (copia e cola + QR Code)
- Carteira do comprador por UUID (reutiliza o mesmo usuário se telefone ou Instagram coincidirem)
- Números da rifa atribuídos **somente na confirmação** do pagamento (sequência contínua)
- **Cartas colecionáveis**: após confirmação, o comprador sorteia uma carta por número na carteira (visão Números / Cartas)
- Dashboard do vendedor: pendentes, confirmar/cancelar, link/QR da carteira
- Acesso ao dashboard via **GitHub OAuth** (allowlist de usernames)
- Prefixo de números `{códigoDoVendedor}-{NNN}` configurável (`RAFFLE_PREFIX`, default `10`)

## Pré-requisitos

- Node.js 20+
- pnpm 11+
- Docker (Postgres local) **ou** qualquer Postgres acessível via `DATABASE_URL`

## Setup

```bash
# 1. Dependências
pnpm install

# 2. Variáveis de ambiente
cp .env.example .env
# Edite .env: PIX_KEY, GITHUB_*, SESSION_SECRET, etc.

# 3. Banco de dados
docker compose up -d
pnpm db:migrate

# 4. Desenvolvimento (API :3001 + Web :5173 com proxy /api)
#    sobe também o watch do @rifa-card/shared (catálogo de cartas)
pnpm --filter @rifa-card/shared build
pnpm dev
```

Abra [http://localhost:5173](http://localhost:5173).

- Compra: `/`
- Dashboard: `/dashboard` (GitHub OAuth)

### Testar no celular (mesma Wi‑Fi)

```bash
pnpm --filter @rifa-card/shared build   # se ainda não buildou o shared
pnpm dev:lan
```

O script detecta o IP da LAN, sobe API + web em `0.0.0.0` e imprime a URL (ex.: `http://192.168.x.x:5173`). Abra essa URL no navegador do celular.

- PC e celular na **mesma rede** (evite Wi‑Fi “convidado” / client isolation)
- Se não carregar: no Windows, permita entrada TCP nas portas **5173** e **3001** (Firewall do Windows)
- Links/QR da carteira usam o IP da LAN enquanto `dev:lan` estiver rodando

## Deploy no Render (plano free)

O arquivo [`render.yaml`](render.yaml) define um **Web Service** + **Postgres** free.

1. Suba o repositório no GitHub/GitLab
2. No [Render Dashboard](https://dashboard.render.com): **New → Blueprint** → selecione o repo
3. Informe `PIX_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` e `GITHUB_ALLOWED_LOGINS` quando o Blueprint pedir (e configure o callback da OAuth App)
4. Aguarde o primeiro deploy (`pnpm build` + `pnpm start`, que roda migrations e sobe a API servindo o front)

Ou manualmente:

| Campo             | Valor                                                             |
| ----------------- | ----------------------------------------------------------------- |
| Root Directory    | *(vazio — raiz do monorepo)*                                      |
| Build Command     | `corepack enable && pnpm install --frozen-lockfile && pnpm build` |
| Start Command     | `pnpm start`                                                      |
| Health Check Path | `/api/health`                                                     |

Env obrigatórias no Web Service: `ORGANIZATION_NAME`, `EVENT_TITLE`, `PUBLIC_APP_URL` (`https://…onrender.com`), `DATABASE_URL` (do Postgres Render), `PIX_*`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_ALLOWED_LOGINS`, `SESSION_SECRET`, `COOKIE_SECURE=true`.

### Limites do free (importante)

- Web **dorme após 15 min** sem tráfego → ~1 min de cold start
- Postgres free: **1 GB**, **1 por workspace**, **expira em 30 dias**, sem backup
- Pre-deploy **não existe no free** — por isso `pnpm start` já roda `db:migrate`

## Deploy na Vercel (Services)

Arquivo: [`vercel.json`](vercel.json) — um projeto com services `web` + `api`.

1. Crie um banco no [Neon](https://neon.tech) (ou integração Neon no Marketplace da Vercel)
2. Copie **pooled** → `DATABASE_URL` e **direct** → `DATABASE_URL_UNPOOLED` (ambas no Build)
3. Importe o repo no [Vercel](https://vercel.com) (root = monorepo; usa `vercel.json`)
4. Configure as demais env da tabela abaixo
5. Callback OAuth: `https://SEU-DOMINIO/api/auth/github/callback`
6. Opcional: `PUBLIC_APP_URL` no domínio customizado (senão usa `https://$VERCEL_URL`)

Rewrites: `/api/*` → service `api`, resto → `web`. Detalhes: [`docs/etapa-1/deploy.md`](docs/etapa-1/deploy.md).

## Variáveis de ambiente

| Variável                | Descrição                                                            |
| ----------------------- | -------------------------------------------------------------------- |
| `ORGANIZATION_NAME`     | Nome da organização (ex.: Tamandutech)                               |
| `EVENT_TITLE`           | Título da rifa (ex.: TamanduRifa)                                    |
| `PUBLIC_APP_URL`        | URL pública (links/QR); na Vercel pode omitir e usar `$VERCEL_URL`   |
| `DATABASE_URL`          | Postgres runtime (Neon: use a URL **pooled** `-pooler`)              |
| `DATABASE_URL_UNPOOLED` | Neon: URL **direct** para migrations / drizzle-kit (opcional local)  |
| `DATABASE_SSL`          | Opcional: `true`/`false` para forçar TLS (auto em hosts Render/Neon) |
| `PIX_KEY`               | Chave PIX (e-mail, CPF, telefone ou EVP)                             |
| `PIX_MERCHANT_NAME`     | Nome no BR Code (máx. 25 chars)                                      |
| `PIX_MERCHANT_CITY`     | Cidade no BR Code (máx. 15 chars)                                    |
| `PIX_MESSAGE`           | Mensagem no BR Code (infoAdicional; opcional, até ~72 chars)         |
| `RAFFLE_PREFIX` | Código do vendedor nos números (default `10`; 3+ dígitos após 99 vendedores) |
| `GITHUB_CLIENT_ID`      | OAuth App GitHub                                                     |
| `GITHUB_CLIENT_SECRET`  | OAuth App GitHub                                                     |
| `GITHUB_ALLOWED_LOGINS` | Usernames GitHub permitidos no dashboard (csv)                       |
| `SESSION_SECRET`        | Segredo HMAC do cookie de sessão                                     |
| `GITHUB_REDIRECT_URI`   | Opcional; default `{PUBLIC_APP_URL}/api/auth/github/callback`        |
| `PORT`                  | Porta da API (padrão `3001`; Render define automaticamente)          |
| `COOKIE_SECURE`         | `true` em HTTPS; na Vercel default `true` se omitido                 |

## Scripts

| Comando            | Descrição                                                         |
| ------------------ | ----------------------------------------------------------------- |
| `pnpm dev`         | Shared (watch) + API + front                                      |
| `pnpm dev:web`     | Shared (watch) + front                                            |
| `pnpm dev:api`     | Shared (watch) + API                                              |
| `pnpm dev:lan`     | Igual ao `dev`, mas acessível pelo celular na Wi‑Fi               |
| `pnpm build`       | Build de shared, web e api                                        |
| `pnpm start`       | Migra o banco e sobe a API (serve `/api` + build estático do web) |
| `pnpm db:generate` | Gera migration Drizzle                                            |
| `pnpm db:migrate`  | Aplica migrations                                                 |

## Produção (um processo por vendedor)

1. Provisionar Postgres e preencher env (ou use o Blueprint do Render)
2. `pnpm build && pnpm start`
3. A API escuta em `PORT` e serve os arquivos estáticos do web

Defina `PUBLIC_APP_URL` (HTTPS) e `COOKIE_SECURE=true`.

## Estrutura

```
apps/web          SvelteKit (form, PIX, carteira, dashboard)
apps/api          Hono + Drizzle
packages/shared   Zod + preço + catálogo de cartas
docs/             Planos e implementações por etapa
render.yaml       Blueprint Render (free)
vercel.json       Vercel Services (web + api)
```

## Adicionar uma carta nova

O catálogo é **hardcoded** — novas cartas entram via PR. Não há admin nem upload dinâmico.

### 1. Escolha o próximo índice

Em [`packages/shared/src/cards.ts`](packages/shared/src/cards.ts), use o **maior `index` existente + 1**.

- Índices começam em `1` (`0` = rifa ainda sem carta)
- **Nunca** renumerar ou reutilizar índices já usados em produção (rifas no banco guardam esse número)

### 2. Adicione a arte

Coloque o arquivo em `apps/web/static/cards/` (ex.: `09-minha-carta.svg`).

- Preferível SVG (leve) ou PNG
- Nome sugerido: `{índice com 2 dígitos}-{slug}.{ext}` → `09-servo.svg`
- O front serve em `/cards/...` (ex.: `/cards/09-servo.svg`)

### 3. Registre no catálogo

Em `COLLECTIBLE_CARDS`, acrescente um objeto:

```ts
{
  index: 9, // único e estável
  title: "Servo Nervoso",
  description: "Treme de emoção a cada PWM. Às vezes acerta o ângulo.",
  image: "/cards/09-servo.svg",
  rarity: "uncommon", // common | uncommon | rare | epic | legendary
},
```

| Campo | Regras |
| --- | --- |
| `index` | Inteiro ≥ 1, único, nunca reutilizado |
| `title` | Nome curto da carta |
| `description` | 1–2 frases (flavor text) |
| `image` | Caminho público começando com `/cards/` |
| `rarity` | Define borda/fundo na carteira |

### 4. Confira no front

Com `pnpm dev` ou `pnpm dev:web`, o shared já roda em watch — salve `cards.ts` e recarregue a carteira. (Na primeira vez, ou se o `dist` estiver velho: `pnpm --filter @rifa-card/shared build`.)

### 5. Abra o PR

Descreva título, raridade e motivação. Detalhes técnicos: [`docs/etapa-3/implementacao.md`](docs/etapa-3/implementacao.md).

## Documentação

Índice por etapa: [`docs/README.md`](docs/README.md).

## Roadmap

- **Etapa 1:** MVP venda + PIX manual + dashboard ✅
- **Etapa 2:** login GitHub (OAuth) + código do vendedor nos números ✅
- **Etapa 3:** cartas colecionáveis por número confirmado ✅
