<script lang="ts">
  import { page } from "$app/state";
  import { goto } from "$app/navigation";
  import { onMount } from "svelte";
  import { formatBRL } from "@rifa-card/shared";
  import { api, ApiError } from "$lib/api";
  import { formatDate } from "$lib/utils";
  import AppShell from "$lib/components/AppShell.svelte";
  import CopyBar from "$lib/components/CopyBar.svelte";
  import QrImage from "$lib/components/QrImage.svelte";

  type DashOrder = {
    orderId: string;
    status: string;
    quantity: number;
    totalAmount: number;
    createdAt: string;
    confirmedAt: string | null;
    numbers: string[];
    user: {
      id: string;
      name: string;
      instagram: string | null;
      phone: string | null;
      walletUrl: string;
    };
  };

  type DashboardData = {
    pending: DashOrder[];
    confirmed: DashOrder[];
  };

  type AuthUser = { id: string; login: string };

  const AUTH_ERRORS: Record<string, string> = {
    invalid_state: "Login expirado ou inválido. Tente novamente.",
    not_allowed: "Esta conta GitHub não tem permissão no dashboard.",
    oauth_failed: "Falha ao autenticar com o GitHub. Tente novamente.",
  };

  let checkingAuth = $state(true);
  let authenticated = $state(false);
  let authUser = $state<AuthUser | null>(null);
  let loginError = $state("");

  let loading = $state(false);
  let error = $state("");
  let data = $state<DashboardData | null>(null);
  let openDrawers = $state<Record<string, boolean>>({});
  let walletModal = $state<DashOrder | null>(null);
  let actionBusy = $state<string | null>(null);

  async function checkAuth() {
    const authError = page.url.searchParams.get("auth_error");
    if (authError) {
      loginError = AUTH_ERRORS[authError] ?? "Não foi possível entrar.";
      void goto("/dashboard", { replaceState: true, noScroll: true });
    }

    try {
      const res = await api<{
        authenticated: boolean;
        user?: AuthUser;
      }>("/api/auth/dashboard");
      authenticated = res.authenticated;
      authUser = res.user ?? null;
      if (authenticated) await loadOrders();
    } catch {
      authenticated = false;
      authUser = null;
    } finally {
      checkingAuth = false;
    }
  }

  async function loadOrders() {
    loading = true;
    error = "";
    try {
      data = await api<DashboardData>("/api/dashboard/orders");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        authenticated = false;
        authUser = null;
      } else {
        error =
          err instanceof ApiError
            ? err.message
            : "Falha ao carregar vendas";
      }
    } finally {
      loading = false;
    }
  }

  async function logout() {
    await api("/api/auth/dashboard/logout", { method: "POST" });
    authenticated = false;
    authUser = null;
    data = null;
  }

  async function confirmOrder(orderId: string) {
    actionBusy = orderId;
    try {
      await api(`/api/dashboard/orders/${orderId}/confirm`, {
        method: "POST",
      });
      await loadOrders();
    } catch (err) {
      error =
        err instanceof ApiError ? err.message : "Falha ao confirmar";
    } finally {
      actionBusy = null;
    }
  }

  async function cancelOrder(orderId: string) {
    if (!window.confirm("Cancelar este pedido?")) return;
    actionBusy = orderId;
    try {
      await api(`/api/dashboard/orders/${orderId}/cancel`, {
        method: "POST",
      });
      await loadOrders();
    } catch (err) {
      error =
        err instanceof ApiError ? err.message : "Falha ao cancelar";
    } finally {
      actionBusy = null;
    }
  }

  function toggleDrawer(id: string) {
    openDrawers = { ...openDrawers, [id]: !openDrawers[id] };
  }

  onMount(checkAuth);
</script>

{#if checkingAuth}
  <AppShell title="Dashboard">
    <p class="font-pixel text-center text-mist/70">Verificando acesso…</p>
  </AppShell>
{:else if !authenticated}
  <AppShell title="Dashboard" subtitle="Acesso do vendedor">
    <div class="space-y-4">
      <p class="text-center text-sm leading-relaxed text-mist/85">
        Entre com a conta GitHub autorizada para gerenciar as vendas.
      </p>
      {#if loginError}
        <p
          class="rounded-xl border border-signal/40 bg-signal/15 px-3 py-2 text-sm text-mist"
        >
          {loginError}
        </p>
      {/if}
      <a
        href="/api/auth/github"
        class="brand-cta flex min-h-14 w-full items-center justify-center rounded-2xl font-bold"
      >
        Entrar com GitHub
      </a>
    </div>
  </AppShell>
{:else}
  <AppShell title="Dashboard" subtitle="Vendas">
    <div class="mb-4 flex items-center justify-between gap-3">
      <div class="min-w-0">
        {#if authUser}
          <p class="truncate text-xs text-mist/70">@{authUser.login}</p>
        {/if}
      </div>
      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          class="brand-panel min-h-10 rounded-lg px-3 text-sm text-mist"
          onclick={loadOrders}
        >
          Atualizar
        </button>
        <button
          type="button"
          class="brand-panel min-h-10 rounded-lg px-3 text-sm text-stone"
          onclick={logout}
        >
          Sair
        </button>
      </div>
    </div>

    {#if error}
      <p
        class="mb-4 rounded-xl border border-signal/40 bg-signal/15 px-3 py-2 text-sm text-mist"
      >
        {error}
      </p>
    {/if}

    {#if loading && !data}
      <p class="font-pixel text-center text-mist/70">Carregando…</p>
    {:else if data}
      <section class="mb-8 space-y-3">
        <h2
          class="font-subtitle text-sm font-semibold uppercase tracking-[0.18em] text-emerald"
        >
          Pendentes ({data.pending.length})
        </h2>
        {#if data.pending.length === 0}
          <p class="font-pixel text-sm text-stone">Nenhuma venda pendente.</p>
        {:else}
          {#each data.pending as order}
            {@render orderCard(order, true)}
          {/each}
        {/if}
      </section>

      <section class="space-y-3">
        <h2
          class="font-subtitle text-sm font-semibold uppercase tracking-[0.18em] text-mist/75"
        >
          Confirmadas ({data.confirmed.length})
        </h2>
        {#if data.confirmed.length === 0}
          <p class="font-pixel text-sm text-stone">
            Nenhuma venda confirmada ainda.
          </p>
        {:else}
          {#each data.confirmed as order}
            {@render orderCard(order, false)}
          {/each}
        {/if}
      </section>
    {/if}
  </AppShell>
{/if}

{#if walletModal}
  <div
    class="fixed inset-0 z-50 flex items-end justify-center bg-deep/80 p-4 sm:items-center"
    role="dialog"
    aria-modal="true"
    aria-label="Link da carteira"
  >
    <div class="brand-panel w-full max-w-[420px] rounded-2xl p-5 shadow-2xl">
      <div class="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 class="font-display text-sm font-semibold text-white">
            Carteira de {walletModal.user.name}
          </h3>
          <p class="mt-1 text-xs text-stone">
            Envie este link ou QR para o cliente
          </p>
        </div>
        <button
          type="button"
          class="brand-panel min-h-10 min-w-10 rounded-lg text-lg text-mist"
          onclick={() => (walletModal = null)}
          aria-label="Fechar"
        >
          ×
        </button>
      </div>
      <QrImage value={walletModal.user.walletUrl} size={200} label="QR carteira" />
      <div class="mt-4">
        <CopyBar value={walletModal.user.walletUrl} label="Copiar link" />
      </div>
    </div>
  </div>
{/if}

{#snippet orderCard(order: DashOrder, isPending: boolean)}
  <article class="brand-panel rounded-2xl p-4">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="truncate font-semibold text-white">{order.user.name}</p>
        <div class="mt-1 space-y-0.5 text-xs text-mist/70">
          {#if order.user.instagram}
            <p>@{order.user.instagram}</p>
          {/if}
          {#if order.user.phone}
            <p>{order.user.phone}</p>
          {/if}
          <p>{formatDate(order.createdAt)}</p>
          <p class="font-medium text-emerald">{formatBRL(order.totalAmount)}</p>
        </div>
      </div>
      <button
        type="button"
        class="shrink-0 rounded-lg border border-line px-2 py-2 text-xs text-mist"
        onclick={() => (walletModal = order)}
      >
        Carteira
      </button>
    </div>

    <button
      type="button"
      class="mt-3 flex min-h-11 w-full items-center justify-between rounded-xl border border-line bg-deep/50 px-3 text-sm text-mist"
      onclick={() => toggleDrawer(order.orderId)}
      aria-expanded={!!openDrawers[order.orderId]}
    >
      <span>
        {order.quantity}
        {order.quantity === 1 ? "número" : "números"}
      </span>
      <span class="text-stone">{openDrawers[order.orderId] ? "▲" : "▼"}</span>
    </button>

    {#if openDrawers[order.orderId]}
      <div class="mt-2 rounded-xl bg-deep/60 px-3 py-3">
        {#if order.numbers.length > 0}
          <p class="mb-2 text-xs text-stone">
            {order.numbers.length} número(s)
          </p>
          <p class="font-mono text-xs leading-relaxed text-mist">
            {order.numbers.join(", ")}
          </p>
        {:else}
          <p class="text-xs leading-relaxed text-mist/80">
            {order.quantity}
            {order.quantity === 1 ? "rifa" : "rifas"} — os números serão
            atribuídos na sequência ao confirmar o pagamento.
          </p>
        {/if}
      </div>
    {/if}

    {#if isPending}
      <div class="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          class="min-h-12 rounded-xl bg-emerald font-semibold text-white disabled:opacity-50"
          disabled={actionBusy === order.orderId}
          onclick={() => confirmOrder(order.orderId)}
        >
          Confirmar
        </button>
        <button
          type="button"
          class="min-h-12 rounded-xl border border-signal/50 text-mist disabled:opacity-50"
          disabled={actionBusy === order.orderId}
          onclick={() => cancelOrder(order.orderId)}
        >
          Cancelar
        </button>
      </div>
    {/if}
  </article>
{/snippet}
