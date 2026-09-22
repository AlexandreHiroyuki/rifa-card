<script lang="ts">
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import { formatBRL } from "@rifa-card/shared";
  import { api, ApiError } from "$lib/api";
  import AppShell from "$lib/components/AppShell.svelte";
  import CopyBar from "$lib/components/CopyBar.svelte";
  import QrImage from "$lib/components/QrImage.svelte";

  type OrderPayload = {
    orderId: string;
    userId: string;
    userName: string;
    totalAmount: number;
    pixCopyPaste: string | null;
    status: string;
    organizationName: string;
    eventTitle: string;
  };

  let loading = $state(true);
  let error = $state("");
  let order = $state<OrderPayload | null>(null);

  onMount(async () => {
    const orderId = page.params.orderId;
    try {
      order = await api<OrderPayload>(`/api/orders/${orderId}`);
    } catch (err) {
      error =
        err instanceof ApiError ? err.message : "Pedido não encontrado";
    } finally {
      loading = false;
    }
  });
</script>

{#if loading}
  <AppShell>
    <p class="font-pixel text-center text-mist/70">Carregando pagamento…</p>
  </AppShell>
{:else if error || !order}
  <AppShell title="Ops">
    <p class="text-center text-signal">{error || "Pedido não encontrado"}</p>
    <a
      href="/"
      class="brand-panel mt-6 flex min-h-12 items-center justify-center rounded-xl text-mist"
    >
      Voltar ao início
    </a>
  </AppShell>
{:else}
  <AppShell title="Pagamento PIX" subtitle={order.organizationName}>
    <div class="space-y-5 text-center">
      <p class="font-pixel text-sm leading-relaxed text-mist/85">
        Obrigado por participar da
        <strong class="text-white">{order.eventTitle}</strong>
        da {order.organizationName}!
      </p>
      <p class="text-sm leading-relaxed text-mist/85">
        Faça o PIX de
        <strong class="font-display text-emerald">{formatBRL(order.totalAmount)}</strong>
        usando o QR Code ou o código copia e cola abaixo.
      </p>

      {#if order.status !== "pending"}
        <p
          class="rounded-xl border border-mint/30 bg-emerald/15 px-3 py-2 text-sm text-mint"
        >
          Este pedido já foi {order.status === "confirmed"
            ? "confirmado"
            : "cancelado"}.
        </p>
      {:else if order.pixCopyPaste}
        <QrImage value={order.pixCopyPaste} label="QR Code PIX" />
        <CopyBar value={order.pixCopyPaste} label="Copiar PIX" />
      {/if}

      <a
        href={`/carteira/${order.userId}`}
        class="brand-cta flex min-h-14 w-full items-center justify-center rounded-2xl text-base font-bold"
      >
        Ir para minha carteira
      </a>
    </div>
  </AppShell>
{/if}
