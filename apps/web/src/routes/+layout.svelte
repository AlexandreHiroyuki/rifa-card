<script lang="ts">
  import "../app.css";
  import { onMount } from "svelte";
  import { fetchConfig } from "$lib/api";
  import type { PublicConfig } from "@rifa-card/shared";

  let { children } = $props();
  let config = $state<PublicConfig | null>(null);

  onMount(async () => {
    try {
      config = await fetchConfig();
    } catch {
      // pages can still work with defaults
    }
  });
</script>

<svelte:head>
  {#if config}
    <title>{config.eventTitle} · {config.organizationName}</title>
  {/if}
</svelte:head>

{@render children()}
