# Etapa 2 — Implementação

## Auth (API)

| Método | Path | Comportamento |
| --- | --- | --- |
| `GET` | `/api/auth/dashboard` | `{ authenticated, user? }` a partir do cookie assinado |
| `GET` | `/api/auth/github` | Gera `state`, cookie CSRF, redirect para GitHub |
| `GET` | `/api/auth/github/callback` | Troca `code`, valida allowlist, seta sessão, redirect `/dashboard` |
| `POST` | `/api/auth/dashboard/logout` | Apaga cookie de sessão |

Arquivos:

- `apps/api/src/lib/github.ts` — OAuth 2.0 vanilla (authorize + token + `/user`) + allowlist
- `apps/api/src/lib/session.ts` — HMAC session cookie
- `apps/api/src/middleware/auth.ts` — `requireDashboardAuth` lê sessão

Cookie de sessão: `rifa_dashboard` (payload base64url + HMAC).  
Cookie CSRF OAuth: `rifa_github_oauth_state` (curto, 10 min).

Erros de callback → redirect `/dashboard?auth_error=invalid_state|not_allowed|oauth_failed`.

## Prefixo do vendedor (`{código}-{NNN}`)

- `packages/shared`: `DEFAULT_RAFFLE_PREFIX = "10"`, `formatRaffleNumber(prefix, seq)`
- API: `env.rafflePrefix` ← `RAFFLE_PREFIX` ou `"10"`
- Exemplos: `10-001`, `99-042`, `100-001` (código com 3 dígitos após 99 vendedores)
- **Não** é ano — é o identificador do vendedor desta instância

## Front

`apps/web/src/routes/dashboard/+page.svelte`:

- Link `href="/api/auth/github"` (navegação full-page, não `fetch`)
- Exibe `@{login}` quando autenticado
- Trata `auth_error` na query string
