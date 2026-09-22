<script lang="ts">
  import { copyToClipboard } from "$lib/utils";

  interface Props {
    value: string;
    label?: string;
  }

  let { value, label = "Copiar" }: Props = $props();
  let copied = $state(false);
  let busy = $state(false);

  async function handleCopy() {
    if (busy) return;
    busy = true;
    const ok = await copyToClipboard(value);
    busy = false;
    if (ok) {
      copied = true;
      setTimeout(() => (copied = false), 2000);
    }
  }
</script>

<div class="w-full">
  <button
    type="button"
    class="brand-panel flex min-h-12 w-full items-center gap-2 rounded-xl px-3 py-3 text-left transition active:scale-[0.99]"
    onclick={handleCopy}
    aria-label={label}
  >
    <span
      class="flex-1 break-all font-mono text-xs leading-relaxed text-mist/90 sm:text-sm"
    >
      {value}
    </span>
    <span
      class="shrink-0 rounded-lg bg-emerald px-3 py-2 text-sm font-semibold text-white"
    >
      {copied ? "Copiado!" : label}
    </span>
  </button>
</div>
