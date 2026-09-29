# Etapa 2 — Plano

## Objetivo

Substituir o gate por senha da dashboard por **login GitHub (OAuth)** e formalizar o prefixo de números no formato **`{códigoDoVendedor}-{NNN}`** (ex.: `10-001`).

No roadmap isso aparece como `YY-XXX`: **YY é o código do vendedor**, não o ano. Começa com 2 dígitos (`10`…`99`); a partir de 100 vendedores o código passa a ter 3+ dígitos (`100-001`).

## Escopo

| Incluído | Descrição |
| --- | --- |
| OAuth GitHub | Fluxo OAuth 2.0 vanilla (`GET /api/auth/github` + callback) |
| Allowlist | Só usernames em `GITHUB_ALLOWED_LOGINS` entram no dashboard |
| Sessão assinada | Cookie httpOnly HMAC com `SESSION_SECRET` (sem tabela de sessões) |
| Prefixo do vendedor | `RAFFLE_PREFIX` (default `10` → `10-001`) |
| UI dashboard | Botão “Entrar com GitHub”; remove formulário de senha |

## Fora de escopo

- Multi-vendedor / orgs GitHub Teams
- Refresh tokens / armazenamento do access token

## Configuração GitHub OAuth App

1. https://github.com/settings/developers → **New OAuth App**
2. Homepage URL: valor de `PUBLIC_APP_URL`
3. Authorization callback URL: `{PUBLIC_APP_URL}/api/auth/github/callback`  
   - Local: `http://localhost:5173/api/auth/github/callback` (proxy Vite)  
   - Render: `https://SEU-SERVICO.onrender.com/api/auth/github/callback`
   - Vercel: `https://SEU-DOMINIO.vercel.app/api/auth/github/callback` (ou domínio custom)
4. Copiar Client ID e gerar Client Secret → `.env` / Render / Vercel

## Variáveis novas

| Variável | Obrigatória | Uso |
| --- | --- | --- |
| `GITHUB_CLIENT_ID` | sim | OAuth App |
| `GITHUB_CLIENT_SECRET` | sim | OAuth App |
| `GITHUB_ALLOWED_LOGINS` | sim* | Usernames permitidos (csv). Vazio = ninguém entra |
| `SESSION_SECRET` | sim | Assina o cookie de sessão |
| `GITHUB_REDIRECT_URI` | não | Override do callback (default = `PUBLIC_APP_URL` + path) |
| `RAFFLE_PREFIX` | não | Código do vendedor (default `10`) |

\* Tecnicamente a env pode existir vazia, mas o login GitHub responde 500 se a allowlist estiver vazia.

## Removido (Etapa 1)

- `DASHBOARD_SECRET`
- `POST /api/auth/dashboard` (login por senha)
- `dashboardLoginSchema`

## Critérios de pronto

- [x] Login dashboard só via GitHub allowlisted
- [x] Logout limpa sessão
- [x] Pedidos protegidos por cookie de sessão (não mais secret em texto)
- [x] Números `{código}-{NNN}` com prefixo configurável (default `10`)
- [x] Docs + `.env.example` + `render.yaml` atualizados
