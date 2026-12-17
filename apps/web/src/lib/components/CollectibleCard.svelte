<script lang="ts">
  import {
    RARITY_LABELS,
    UNDRAWN_CARD_INDEX,
    getCardByIndex,
    type CardRarity,
  } from "@rifa-card/shared";

  interface Props {
    raffleNumber: string;
    cardIndex: number;
    organizationName?: string;
    drawing?: boolean;
    justRevealed?: boolean;
    onclick?: () => void;
  }

  let {
    raffleNumber,
    cardIndex,
    organizationName = "Hiro Techlab",
    drawing = false,
    justRevealed = false,
    onclick,
  }: Props = $props();

  const card = $derived(getCardByIndex(cardIndex));
  const isMystery = $derived(cardIndex === UNDRAWN_CARD_INDEX || !card);
  const rarity = $derived<CardRarity>(card?.rarity ?? "common");

  let expanded = $state(false);
  let needsToggle = $state(false);
  let flavorTextEl = $state<HTMLParagraphElement | null>(null);

  function measureOverflow() {
    const el = flavorTextEl;
    if (!el) {
      needsToggle = false;
      return;
    }
    needsToggle = el.scrollHeight > el.clientHeight + 1;
  }

  $effect(() => {
    void card?.description;
    void flavorTextEl;
    expanded = false;
    const id = requestAnimationFrame(() => {
      // After paint with clamp applied (expanded=false)
      measureOverflow();
    });
    return () => cancelAnimationFrame(id);
  });
</script>

{#if isMystery}
  <button
    type="button"
    class="tc tc--mystery"
    class:tc--drawing={drawing}
    {onclick}
    disabled={drawing}
    aria-label="Sortear carta para o número {raffleNumber}"
  >
    <div class="tc__shell">
      <div class="tc__frame">
        <span class="tc__corner-bl" aria-hidden="true"></span>
        <span class="tc__corner-br" aria-hidden="true"></span>
        <div class="tc__title-bar">
          <span class="tc__title">Carta misteriosa</span>
        </div>
        <div class="tc__art">
          <span class="tc__mystery-mark" aria-hidden="true">?</span>
          <span class="tc__badge tc__badge--mystery">???</span>
        </div>
        <div class="tc__flavor">
          <p class="tc__flavor-text">
            {drawing
              ? "Sorteando sua carta…"
              : "Toque para revelar a carta desta rifa."}
          </p>
        </div>
      </div>
      <footer class="tc__footer">
        <span class="tc__brand">{organizationName}</span>
        <span class="tc__serial">{raffleNumber}</span>
      </footer>
    </div>
  </button>
{:else if card}
  <article
    class="tc tc--{rarity}"
    class:tc--reveal={justRevealed}
    aria-label="{card.title}, {RARITY_LABELS[rarity]}, número {raffleNumber}"
  >
    <div class="tc__shell">
      <div class="tc__frame">
        <span class="tc__corner-bl" aria-hidden="true"></span>
        <span class="tc__corner-br" aria-hidden="true"></span>
        <div class="tc__title-bar">
          <span class="tc__title">{card.title}</span>
        </div>
        <div class="tc__art">
          <img src={card.image} alt="" width="200" height="200" />
          <span class="tc__badge">{RARITY_LABELS[rarity]}</span>
        </div>
        <div class="tc__flavor">
          <p
            class="tc__flavor-text"
            class:tc__flavor-text--clamped={!expanded}
            bind:this={flavorTextEl}
          >
            {card.description}
          </p>
          {#if needsToggle}
            <button
              type="button"
              class="tc__read-more"
              aria-expanded={expanded}
              onclick={() => (expanded = !expanded)}
            >
              {expanded ? "Ler menos" : "Ler mais"}
            </button>
          {/if}
        </div>
      </div>
      <footer class="tc__footer">
        <span class="tc__brand">{organizationName}</span>
        <span class="tc__serial">{raffleNumber}</span>
      </footer>
    </div>
  </article>
{/if}
