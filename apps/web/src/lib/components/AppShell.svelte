<script lang="ts">
  import type { Snippet } from "svelte";

  interface Props {
    title?: string;
    subtitle?: string;
    children: Snippet;
  }

  let { title, subtitle, children }: Props = $props();
</script>

<div class="mx-auto w-full max-w-[480px] px-4 pb-10 pt-6 sm:px-5">
  <div
    class="pointer-events-none mb-5 flex items-center justify-center gap-3 opacity-80"
    aria-hidden="true"
  >
    <span
      class="h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent border-b-mint/70"
    ></span>
    <span class="h-px w-16 bg-gradient-to-r from-transparent via-mint/50 to-transparent"
    ></span>
    <span
      class="h-0 w-0 border-x-[6px] border-b-[10px] border-x-transparent border-b-emerald/80"
    ></span>
  </div>

  {#if title}
    <header class="mb-6 text-center">
      {#if subtitle}
        <p
          class="font-subtitle mb-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-mint"
        >
          {subtitle}
        </p>
      {/if}
      <h1 class="font-display text-2xl font-bold text-white sm:text-3xl">
        {title}
      </h1>
    </header>
  {/if}
  {@render children()}
</div>
