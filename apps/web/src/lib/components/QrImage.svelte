<script lang="ts">
  import { toDataURL } from "qrcode";

  interface Props {
    value: string;
    size?: number;
    label?: string;
  }

  let { value, size = 220, label = "QR Code" }: Props = $props();

  let dataUrl = $state("");
  let error = $state("");

  $effect(() => {
    const current = value;
    const w = size;
    let cancelled = false;
    dataUrl = "";
    toDataURL(current, {
      width: w,
      margin: 2,
      color: { dark: "#062406", light: "#C7D9CD" },
    })
      .then((url) => {
        if (!cancelled) {
          dataUrl = url;
          error = "";
        }
      })
      .catch(() => {
        if (!cancelled) error = "Não foi possível gerar o QR Code";
      });
    return () => {
      cancelled = true;
    };
  });
</script>

{#if error}
  <p class="text-sm text-signal">{error}</p>
{:else if dataUrl}
  <img
    src={dataUrl}
    alt={label}
    width={size}
    height={size}
    class="mx-auto rounded-xl border border-mint/30 bg-mist p-2 shadow-lg shadow-deep/40"
  />
{:else}
  <div
    class="mx-auto animate-pulse rounded-xl bg-forest/40"
    style="width:{size}px;height:{size}px"
  ></div>
{/if}
