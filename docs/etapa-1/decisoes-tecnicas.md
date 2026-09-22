# Etapa 1 — Decisões técnicas

Registro das escolhas feitas no MVP e o motivo. Não é um ADR formal por arquivo; cada seção é uma decisão.

## 1. Monorepo pnpm com `shared`

**Decisão:** Workspaces `apps/*` + `packages/shared` com Zod e pricing.

**Por quê:** Front e API precisam das mesmas regras de preço e normalização (telefone/Instagram). Evita drift e bugs de arredondamento.

**Trade-off:** Exige `pnpm --filter @rifa-card/shared build` antes do dev na primeira vez / após mudanças no shared.

## 2. SvelteKit como SPA estática + Hono único em produção

**Decisão:** `@sveltejs/adapter-static` com `ssr=false`; em produção a API serve `apps/web/build`.

**Por quê:** Um único processo por vendedor (plano free). Sem Node separado para SSR. Deploy simples no Render.

**Trade-off:** Sem SSR/SEO; aceitável para app de venda privada por link.

## 3. Hono em vez de Express/Fastify

**Decisão:** Hono + `@hono/node-server`.

**Por quê:** Tipagem leve, middleware simples (CORS, cookie auth), basePath `/api` limpo, bom fit com TypeScript moderno.

## 4. Drizzle + Postgres

**Decisão:** Drizzle ORM, migrations SQL versionadas, Postgres 16.

**Por quê:** Schema tipado próximo ao SQL; migrations previsíveis; Postgres disponível no free tier (Docker local / Render).

**Trade-off:** Free Postgres no Render expira em 30 dias e sem backup — ok para MVP por vendedor, não para produção crítica.

## 5. PIX estático EMV (sem PSP)

**Decisão:** Gerar BR Code localmente (`apps/api/src/lib/pix.ts`) com chave + valor + txid + mensagem opcional.

**Por quê:** Zero custo de gateway; vendedor confere o extrato e confirma no dashboard. Alinha com “confirmação manual”.

**Trade-off:** Sem webhook / status automático. Mensagem (`PIX_MESSAGE`) no campo `26-02` (infoAdicional) tem limite de tamanho compartilhado com a chave no template EMV (máx. 99 chars).

## 6. Auth da dashboard por cookie = segredo

**Decisão:** Cookie httpOnly `rifa_dashboard` contendo o próprio `DASHBOARD_SECRET`.

**Por quê:** Implementação mínima para Etapa 1; sem banco de sessões.

**Trade-off:** Rotacionar o segredo invalida cookies. Será substituído por GitHub OAuth na Etapa 2. `COOKIE_SECURE=true` obrigatório em HTTPS.

## 7. Reuso de usuário por telefone **ou** Instagram

**Decisão:** Lookup prioriza telefone; senão Instagram. Mesmo UUID de carteira se o contato bater.

**Por quê:** Comprador volta e mantém histórico; QR da carteira permanece válido.

**Trade-off:** Contatos únicos no banco; dois compradores não podem compartilhar o mesmo telefone/Instagram. Nome é atualizado no reuso; campos vazios são preenchidos se disponíveis.

## 8. Reserva de números com delete no cancelamento

**Decisão:** Números são PKs em `raffles`; cancelamento remove as linhas.

**Por quê:** Libera o espaço numérico sem status “orphaned”. Confirmação usa `confirmed_at` para o que a carteira mostra como adquirido.

**Trade-off:** Histórico de números cancelados não fica na tabela `raffles` (só o pedido `cancelled`).

## 9. Prefixo de número via env (`RAFFLE_PREFIX`)

**Decisão:** Default `"10"`; configurável por env já na API.

**Por quê:** Antecipa Etapa 2 (prefixo por ano/vendedor) sem bloquear o MVP.

## 10. Proxy Vite `/api` → `:3001` em desenvolvimento

**Decisão:** Front chama `/api/...` relativo; cookies same-origin no browser.

**Por quê:** Evita CORS complicado em dev e espelha produção (mesmo host).

## 11. `PUBLIC_APP_URL` explícita

**Decisão:** Links/QR da carteira usam env, não `window.location` no servidor.

**Por quê:** Em LAN o hostname do PC (`localhost`) não funciona no celular. `dev:lan` e Blueprint Render injetam a URL correta.

## 12. Migrate no `pnpm start` (não só pre-deploy)

**Decisão:** `start` = `db:migrate && api start`.

**Por quê:** Pre-deploy do Render **não existe no plano free**. Garantir schema atualizado a cada boot.

**Trade-off:** Migração roda também em restarts/cold start; migrations devem ser idempotentes (Drizzle journal).

## 13. Carregar `.env` sem `--env-file` obrigatório na produção

**Decisão:** `loadDotenv()` opcional na API; `start` sem `--env-file`; drizzle.config lê `.env` da raiz.

**Por quê:** Render injeta env; `--env-file=.env` quebrava o start quando o arquivo não existe.

## 14. Brand Tamandutech no CSS

**Decisão:** Tokens no `app.css` (paleta deep/emerald/signal) + fontes Orbitron / Syne / Pixelify / Roboto.

**Por quê:** Manual de marca; identidade forte em viewport mobile sem card-heavy UI genérica.

## 15. Instância por vendedor

**Decisão:** Sem multi-tenant.

**Por quê:** Isolamento simples, encaixa na cota free “um Postgres por workspace / um serviço”, e reduz complexidade de auth e billing.
