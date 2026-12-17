# Etapa 1 — Plano

## Objetivo

Entregar um MVP mobile-first para **venda de rifas com pagamento PIX manual**, em que:

- Cada **vendedor** sobe a **própria instância** (cota free de infra).
- O **comprador** escolhe quantidade, gera PIX, e acompanha números na **carteira**.
- O **vendedor** confirma ou cancela pagamentos no **dashboard**.

Não há gateway PIX automático nesta etapa: a confirmação é humana.

## Personas e jornadas

### Comprador

1. Abre `/` e preenche nome + telefone e/ou Instagram + quantidade.
2. Vê preço unitário e total (com desconto a partir de 2 rifas).
3. É redirecionado para `/pagamento/:orderId` com QR + copia-e-cola PIX.
4. Acessa `/carteira/:userId` (link/QR) para ver pendentes e números confirmados.

### Vendedor

1. Abre `/dashboard` e autentica com `DASHBOARD_SECRET`.
2. Lista pedidos **pending** / **confirmed**.
3. Confirma (libera números na carteira) ou cancela (libera números para reuso).
4. Copia ou mostra QR do link da carteira do comprador.

## Escopo da Etapa 1

| Incluído | Descrição |
| --- | --- |
| Formulário de compra | Validação Zod; preço reativo |
| PIX estático EMV | Copia-e-cola + QR gerados na API |
| Carteira por UUID | Reuso de usuário por telefone/Instagram |
| Dashboard | Confirmar / cancelar + link da carteira |
| Auth simples | Cookie httpOnly com segredo compartilhado |
| Monorepo deployável | Vercel Services (web + api) + Neon |
| Brand Hiro Techlab | Tokens de cor/fonte do manual |

## Fora de escopo (Etapa 1)

- Login OAuth (GitHub) na dashboard
- Cobrança PIX dinâmica / webhook de PSP
- Cartas colecionáveis / sorteio visual
- Multi-vendedor na mesma instância
- App nativo ou PWA completa
- Backups e HA (limites do free tier / Neon)

## Premissas de produto

- **1 rifa = R$ 3,00**; **2+ = R$ 2,50** cada.
- Números no formato `{códigoDoVendedor}-{NNN}` (padrão `10-001`; código com 3+ dígitos a partir de 100 vendedores).
- Números são **atribuídos só na confirmação** do pagamento (sequência contínua, sem buracos).
- Pedidos pendentes/cancelados **não** consomem números da sequência.
- `PUBLIC_APP_URL` define links/QR da carteira (localhost, LAN ou HTTPS de produção).

## Roadmap

| Etapa | Foco |
| --- | --- |
| **1 (atual)** | MVP venda + PIX manual + dashboard por senha |
| **2 (atual)** | Login GitHub (OAuth 2.0) na dashboard; código do vendedor nos números via env |
| **3** | Cartas colecionáveis sorteadas por número confirmado |

> Etapa 2 remove `DASHBOARD_SECRET` e usa OAuth + `SESSION_SECRET` / allowlist.

## Critérios de pronto (Etapa 1)

- [x] Comprar rifas e obter PIX válido (EMV)
- [x] Carteira estável por usuário (UUID) com reuso por contato
- [x] Dashboard confirma/cancela com auth por cookie
- [x] Build: `pnpm build` (local/CI typecheck); produção via Vercel
- [x] Deploy documentado: Vercel Services + Neon (`vercel.json`; Render removido)
- [x] Identidade visual Hiro Techlab no front
