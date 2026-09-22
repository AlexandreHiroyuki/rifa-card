<script lang="ts">
  import { chunkArray } from "@rifa-card/shared";

  interface Props {
    numbers: string[];
  }

  let { numbers }: Props = $props();

  const chunks = $derived(
    numbers.length > 10 ? chunkArray(numbers, 10) : [numbers],
  );
</script>

{#if numbers.length === 0}
  <p class="font-pixel text-sm text-stone">Nenhum número confirmado ainda.</p>
{:else}
  <div class="space-y-4">
    {#each chunks as chunk, i}
      {#if i > 0}
        <hr class="border-0 border-t border-mint/20" />
      {/if}
      <p class="font-mono text-sm leading-relaxed text-mist sm:text-base">
        {chunk.join(", ")}
      </p>
    {/each}
  </div>
{/if}
