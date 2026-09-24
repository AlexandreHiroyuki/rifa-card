# Etapa 3 — Implementação

## Catálogo

`packages/shared/src/cards.ts`:

- `COLLECTIBLE_CARDS`, `UNDRAWN_CARD_INDEX = 0`
- `getCardByIndex`, `pickRandomCardIndex`, `RARITY_LABELS`
- Imagens em `apps/web/static/cards/*.svg`

## Database

Migration `0001_card_index`:

```sql
ALTER TABLE "raffles" ADD COLUMN "card_index" integer DEFAULT 0 NOT NULL;
```

Schema: `raffles.cardIndex` (Drizzle `integer`, default `0`).

## API

| Método | Path | Comportamento |
| --- | --- | --- |
| `GET` | `/api/wallet/:userId` | Inclui `confirmed: [{ number, cardIndex }]` (+ `confirmedNumbers` legado) |
| `POST` | `/api/wallet/:userId/raffles/:number/draw` | Sorteia se `card_index = 0`; idempotente se já sorteada |

Resposta do draw: `{ number, cardIndex, card, alreadyDrawn }`.

O sorteio é no servidor (uniforme sobre o catálogo). Concorrência: `UPDATE … WHERE card_index = 0`.

## Front

- Toggle Números / Cartas na carteira
- `CardGrid` + `CollectibleCard` (moldura cobre, faixa de título, badge escudo, caixa creme)
- Estilos de raridade em `app.css` (`.tc--{common|uncommon|rare|epic|legendary}`)
