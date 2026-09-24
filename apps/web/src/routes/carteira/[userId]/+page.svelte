<script lang="ts">
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import { formatBRL } from "@rifa-card/shared";
  import { api, ApiError } from "$lib/api";
  import AppShell from "$lib/components/AppShell.svelte";
  import CardGrid from "$lib/components/CardGrid.svelte";
  import CopyBar from "$lib/components/CopyBar.svelte";
  import NumberList from "$lib/components/NumberList.svelte";
  import QrImage from "$lib/components/QrImage.svelte";

  type PendingOrder = {
    orderId: string;
    quantity: number;
    totalAmount: number;
    numbers: string[];
    pixCopyPaste: string;
    createdAt: string;
  };

  type ConfirmedRaffle = {
    number: string;
    cardIndex: number;
  };

  type WalletPayload = {
    user: {
      id: string;
      name: string;
      instagram: string | null;
      phone: string | null;
    };
    pending: PendingOrder[];
    confirmed: ConfirmedRaffle[];
    confirmedNumbers: string[];
    organizationName: string;
    eventTitle: string;
  };

  type ViewMode = "numbers" | "cards";

  let loading = $state(true);
  let error = $state("");
  let wallet = $state<WalletPayload | null>(null);
  let viewMode = $state<ViewMode>("cards");

  onMount(async () => {
    const userId = page.params.userId;
    try {
      const data = await api<WalletPayload>(`/api/wallet/${userId}`);
      // Back-compat se a API antiga ainda não enviar `confirmed`
      if (!data.confirmed) {
        data.confirmed = (data.confirmedNumbers ?? []).map((number) => ({
          number,
          cardIndex: 0,
        }));
      }
      wallet = data;
    } catch (err) {
      error =
        err instanceof ApiError ? err.message : "Carteira não encontrada";
    } finally {
      loading = false;
    }
  });

  function onDrawn(number: string, cardIndex: number) {
    if (!wallet) return;
    wallet = {
      ...wallet,
      confirmed: wallet.confirmed.map((r) =>
        r.number === number ? { ...r, cardIndex } : r,
      ),
    };
  }
</script>

{#if loading}
  <AppShell>
    <p class="font-pixel text-center text-mist/70">Abrindo carteira…</p>
  </AppShell>
{:else if error || !wallet}
  <AppShell title="Ops">
    <p class="text-center text-signal">{error}</p>
  </AppShell>
{:else}
  <AppShell subtitle={wallet.organizationName}>
    <div class="mb-6 text-center">
      <h1 class="font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
        Obrigado, {wallet.user.name}!
      </h1>
      <p class="font-subtitle mt-2 text-sm text-mint">
        Sua carteira de números da {wallet.eventTitle}
      </p>
    </div>

    <section class="brand-panel mb-6 rounded-2xl px-4 py-4 text-sm">
      <p class="font-semibold text-white">{wallet.user.name}</p>
      {#if wallet.user.instagram}
        <p class="mt-1 text-mist/80">@{wallet.user.instagram}</p>
      {/if}
      {#if wallet.user.phone}
        <p class="mt-1 text-mist/80">{wallet.user.phone}</p>
      {/if}
    </section>

    {#if wallet.pending.length > 0}
      <section class="mb-6 space-y-4">
        <h2
          class="font-subtitle text-sm font-semibold uppercase tracking-[0.18em] text-emerald"
        >
          Pagamentos pendentes
        </h2>
        {#each wallet.pending as pending}
          <div
            class="space-y-3 rounded-2xl border border-emerald/40 bg-emerald/10 px-4 py-4"
          >
            <div class="flex items-start justify-between gap-3 text-sm">
              <div>
                <p class="font-medium text-white">
                  {pending.quantity}
                  {pending.quantity === 1 ? "rifa" : "rifas"} · {formatBRL(
                    pending.totalAmount,
                  )}
                </p>
                <p class="mt-1 text-xs text-mist/75">
                  {#if pending.numbers.length > 0}
                    <span class="font-mono">{pending.numbers.join(", ")}</span>
                  {:else}
                    Números serão atribuídos após a confirmação do pagamento
                  {/if}
                </p>
              </div>
            </div>
            <QrImage value={pending.pixCopyPaste} size={180} label="QR Code PIX" />
            <CopyBar value={pending.pixCopyPaste} label="Copiar PIX" />
          </div>
        {/each}
      </section>
    {/if}

    <section>
      <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2
          class="font-subtitle text-sm font-semibold uppercase tracking-[0.18em] text-mist/85"
        >
          Números adquiridos
        </h2>
        <div
          class="view-toggle"
          role="group"
          aria-label="Alternar visão da carteira"
        >
          <button
            type="button"
            class="view-toggle__btn"
            class:view-toggle__btn--active={viewMode === "numbers"}
            aria-pressed={viewMode === "numbers"}
            onclick={() => (viewMode = "numbers")}
          >
            Números
          </button>
          <button
            type="button"
            class="view-toggle__btn"
            class:view-toggle__btn--active={viewMode === "cards"}
            aria-pressed={viewMode === "cards"}
            onclick={() => (viewMode = "cards")}
          >
            Cartas
          </button>
        </div>
      </div>

      <div class="brand-panel rounded-2xl px-4 py-4">
        {#if viewMode === "numbers"}
          <NumberList numbers={wallet.confirmedNumbers} />
        {:else}
          <CardGrid
            userId={wallet.user.id}
            raffles={wallet.confirmed}
            organizationName={wallet.organizationName}
            {onDrawn}
          />
        {/if}
      </div>
    </section>

    <a
      href="/"
      class="brand-panel mt-8 flex min-h-12 items-center justify-center rounded-xl text-sm text-mist active:bg-forest/60"
    >
      Comprar mais rifas
    </a>
  </AppShell>
{/if}
