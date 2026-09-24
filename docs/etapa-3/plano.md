# Etapa 3 — Plano

Cartas colecionáveis sorteadas por número confirmado, para embelezar a carteira do comprador.

## Escopo

- Catálogo **hardcoded** de cartas (índice, título, descrição, imagem, raridade)
- Novas cartas via PR (índices estáveis; não renumerar em produção)
- Coluna `raffles.card_index` — `0` = ainda não sorteada; `1+` = índice do catálogo
- Rifas podem repetir a mesma carta
- Na carteira: interruptor **Números** / **Cartas**
- Carta misteriosa (`?`) → clique → animação → sorteio no servidor → revelação
- Borda/fundo por raridade; número da rifa como “série” no canto inferior direito

## Fora de escopo

- Probabilidades ponderadas por raridade (sorteio uniforme)
- Marketplace, troca ou ranking de coleção
- Upload dinâmico de arte (só arquivos estáticos + PR)
