<script lang="ts">
  import { goto } from "$app/navigation";
  import {
    formatBRL,
    getDiscount,
    getTotalPrice,
    getUnitPrice,
  } from "@rifa-card/shared";
  import { onMount } from "svelte";
  import { api, fetchConfig, ApiError } from "$lib/api";
  import AppShell from "$lib/components/AppShell.svelte";

  let organizationName = $state("Hiro Techlab");
  let eventTitle = $state("TamanduRifa");

  let name = $state("");
  let instagram = $state("");
  let phone = $state("");
  let quantity = $state(1);
  let error = $state("");
  let submitting = $state(false);

  const unitPrice = $derived(getUnitPrice(quantity));
  const total = $derived(getTotalPrice(quantity));
  const discount = $derived(getDiscount(quantity));

  onMount(async () => {
    try {
      const cfg = await fetchConfig();
      organizationName = cfg.organizationName;
      eventTitle = cfg.eventTitle;
    } catch {
      /* defaults */
    }
  });

  async function onSubmit(e: Event) {
    e.preventDefault();
    error = "";
    submitting = true;
    try {
      const result = await api<{ orderId: string }>("/api/orders", {
        method: "POST",
        body: JSON.stringify({ name, instagram, phone, quantity }),
      });
      await goto(`/pagamento/${result.orderId}`);
    } catch (err) {
      error =
        err instanceof ApiError
          ? err.message
          : "Não foi possível enviar. Tente novamente.";
    } finally {
      submitting = false;
    }
  }
</script>

<AppShell title={eventTitle} subtitle={organizationName}>
  <p class="font-pixel mb-6 text-center text-sm text-mist/85">
    Escolha quantas rifas quer e deixe um contato para avisarmos se você ganhar.
  </p>

  <form class="space-y-4" onsubmit={onSubmit}>
    <label class="block space-y-1.5">
      <span class="text-sm font-medium uppercase tracking-wide text-mist/90"
        >Nome</span
      >
      <input
        class="brand-input min-h-12 w-full rounded-xl px-4 text-base"
        type="text"
        name="name"
        autocomplete="name"
        required
        maxlength="120"
        bind:value={name}
        placeholder="Seu nome completo"
      />
    </label>

    <label class="block space-y-1.5">
      <span class="text-sm font-medium uppercase tracking-wide text-mist/90"
        >Instagram</span
      >
      <input
        class="brand-input min-h-12 w-full rounded-xl px-4 text-base"
        type="text"
        name="instagram"
        autocomplete="username"
        maxlength="60"
        bind:value={instagram}
        placeholder="@seuusuario"
      />
    </label>

    <label class="block space-y-1.5">
      <span class="text-sm font-medium uppercase tracking-wide text-mist/90"
        >Celular</span
      >
      <input
        class="brand-input min-h-12 w-full rounded-xl px-4 text-base"
        type="tel"
        name="phone"
        autocomplete="tel"
        inputmode="tel"
        maxlength="20"
        bind:value={phone}
        placeholder="(11) 90000-0000"
      />
    </label>

    <p class="text-xs text-stone">Informe Instagram e/ou celular.</p>

    <label class="block space-y-1.5">
      <span class="text-sm font-medium uppercase tracking-wide text-mist/90"
        >Quantidade de rifas</span
      >
      <div class="flex items-center gap-3">
        <button
          type="button"
          class="brand-panel flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-bold text-white active:bg-forest"
          onclick={() => (quantity = Math.max(1, quantity - 1))}
          aria-label="Diminuir"
        >
          −
        </button>
        <input
          class="brand-input min-h-12 w-full rounded-xl px-4 text-center text-lg font-semibold"
          type="number"
          name="quantity"
          inputmode="numeric"
          min="1"
          max="200"
          required
          bind:value={quantity}
        />
        <button
          type="button"
          class="brand-panel flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-xl font-bold text-white active:bg-forest"
          onclick={() => (quantity = Math.min(200, quantity + 1))}
          aria-label="Aumentar"
        >
          +
        </button>
      </div>
      <p class="font-pixel text-xs text-stone">
        1 rifa = {formatBRL(3)} · 2 ou mais = {formatBRL(2.5)} cada
      </p>
    </label>

    <div
      class="rounded-2xl border border-emerald/45 bg-gradient-to-br from-emerald/25 via-forest/40 to-deep/80 px-4 py-5 text-center"
    >
      <p
        class="font-subtitle text-[11px] font-semibold uppercase tracking-[0.22em] text-mint"
      >
        Total
      </p>
      <p class="font-display mt-2 text-3xl font-extrabold text-white sm:text-4xl">
        {formatBRL(total)}
      </p>
      <p class="mt-1 text-xs text-mist/70">
        {quantity} × {formatBRL(unitPrice)}
      </p>
      {#if discount > 0}
        <p class="mt-2 text-sm font-medium text-mint">
          Você está economizando {formatBRL(discount)} na compra em quantidade
        </p>
      {/if}
    </div>

    {#if error}
      <p
        class="rounded-xl border border-signal/40 bg-signal/15 px-3 py-2 text-sm text-mist"
        role="alert"
      >
        {error}
      </p>
    {/if}

    <button
      type="submit"
      disabled={submitting}
      class="brand-cta flex min-h-14 w-full items-center justify-center rounded-2xl text-base font-bold transition disabled:opacity-60"
    >
      {submitting ? "Enviando…" : "Continuar para o pagamento"}
    </button>
  </form>
</AppShell>
