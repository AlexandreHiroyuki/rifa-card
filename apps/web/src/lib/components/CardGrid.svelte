<script lang="ts">
  import { UNDRAWN_CARD_INDEX } from "@rifa-card/shared";
  import CollectibleCard from "./CollectibleCard.svelte";
  import { api, ApiError } from "$lib/api";

  type ConfirmedRaffle = {
    number: string;
    cardIndex: number;
  };

  type DrawResult = {
    number: string;
    cardIndex: number;
    alreadyDrawn: boolean;
  };

  interface Props {
    userId: string;
    raffles: ConfirmedRaffle[];
    organizationName?: string;
    onDrawn?: (number: string, cardIndex: number) => void;
  }

  let { userId, raffles, organizationName, onDrawn }: Props = $props();

  let drawingNumber = $state<string | null>(null);
  let revealedNumber = $state<string | null>(null);
  let drawError = $state("");

  async function draw(number: string) {
    if (drawingNumber) return;
    drawError = "";
    drawingNumber = number;
    revealedNumber = null;

    // Brief suspense before the network settles
    await new Promise((r) => setTimeout(r, 450));

    try {
      const result = await api<DrawResult>(
        `/api/wallet/${userId}/raffles/${encodeURIComponent(number)}/draw`,
        { method: "POST" },
      );
      onDrawn?.(result.number, result.cardIndex);
      revealedNumber = result.number;
      window.setTimeout(() => {
        if (revealedNumber === result.number) revealedNumber = null;
      }, 900);
    } catch (err) {
      drawError =
        err instanceof ApiError ? err.message : "Não foi possível sortear";
    } finally {
      drawingNumber = null;
    }
  }
</script>

{#if raffles.length === 0}
  <p class="font-pixel text-sm text-stone">Nenhum número confirmado ainda.</p>
{:else}
  {#if drawError}
    <p class="mb-3 text-center text-sm text-signal">{drawError}</p>
  {/if}
  <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
    {#each raffles as raffle (raffle.number)}
      <CollectibleCard
        raffleNumber={raffle.number}
        cardIndex={raffle.cardIndex}
        {organizationName}
        drawing={drawingNumber === raffle.number}
        justRevealed={revealedNumber === raffle.number}
        onclick={() => {
          if (raffle.cardIndex === UNDRAWN_CARD_INDEX) void draw(raffle.number);
        }}
      />
    {/each}
  </div>
{/if}
