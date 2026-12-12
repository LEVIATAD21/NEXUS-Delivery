import { useEffect } from "react";
import {
  Bike,
  ChefHat,
  House,
  ReceiptText,
  Search,
  Store,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { getRestaurant } from "@/lib/nexus/catalog";
import { brl } from "@/lib/nexus/money";
import { cartCount, cartSubtotal, useNexus } from "@/lib/nexus/store";
import type { Role, Screen } from "@/lib/nexus/types";
import { CustomerApp } from "./customer";
import { StoreApp } from "./store-app";
import { CourierApp } from "./courier";
import { LiveBoard } from "./board";

const roles: { id: Role; label: string }[] = [
  { id: "cliente", label: "Cliente" },
  { id: "loja", label: "Loja" },
  { id: "entregador", label: "Entrega" },
];

export function NexusApp() {
  const role = useNexus((s) => s.role);
  useEffect(() => {
    void useNexus.persist.rehydrate();
  }, []);

  return (
    <div className="h-dvh overflow-hidden bg-bg text-fg">
      <div className="mx-auto flex h-full w-full max-w-5xl">
        <section className="relative mx-auto flex h-full min-w-0 w-full max-w-md flex-col lg:mx-0">
          <TopBar />
          <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
            {role === "cliente" ? <CustomerApp /> : role === "loja" ? <StoreApp /> : <CourierApp />}
          </main>
          <CartDock />
          <BottomNav />
          <Toast />
          <CartConflict />
        </section>
        <LiveBoard />
      </div>
    </div>
  );
}

function TopBar() {
  const role = useNexus((s) => s.role);
  const orders = useNexus((s) => s.orders);
  const setRole = useNexus((s) => s.setRole);
  const badges: Record<Role, number> = {
    cliente: orders.filter((order) => order.mine && order.status !== "entregue" && order.status !== "cancelado")
      .length,
    loja: orders.filter((order) => order.status === "novo").length,
    entregador: orders.filter((order) => order.status === "pronto" && !order.courierLabel).length,
  };

  return (
    <header className="z-20 shrink-0 border-b border-line bg-bg px-4 pt-4 pb-3">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-9 place-items-center rounded-lg bg-primary font-display text-lg font-extrabold text-ink">
          N
        </span>
        <div className="min-w-0 leading-none">
          <p className="font-display text-base font-extrabold tracking-tight">NEXUS</p>
          <p className="mt-1 text-xs tracking-widest text-muted">DELIVERY</p>
        </div>
        <p className="ml-auto text-right text-xs text-muted">
          Queimados
          <span className="block text-fg">3 apps, 1 pedido</span>
        </p>
      </div>
      <div className="grid grid-cols-3 gap-1 rounded-full bg-surface p-1" role="tablist" aria-label="Lado do app">
        {roles.map((item) => {
          const on = role === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setRole(item.id)}
              className={cn(
                "flex h-11 items-center justify-center gap-1 rounded-full px-1 text-sm font-semibold",
                on ? "bg-primary text-ink" : "text-muted",
              )}
            >
              {item.label}
              {badges[item.id] > 0 && (
                <span
                  className={cn(
                    "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold tabular-nums",
                    on ? "bg-ink text-primary" : "bg-primary text-ink",
                  )}
                >
                  {badges[item.id]}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </header>
  );
}

function BottomNav() {
  const role = useNexus((s) => s.role);
  const screen = useNexus((s) => s.screen);
  const setScreen = useNexus((s) => s.setScreen);
  const items = navFor(role, screen);
  return (
    <nav
      className={cn(
        "pb-safe z-20 grid shrink-0 border-t border-line bg-bg",
        items.length === 4 ? "grid-cols-4" : "grid-cols-3",
      )}
      aria-label="Seções"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setScreen(item.screen)}
            className={cn(
              "flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium",
              item.on ? "text-primary" : "text-muted",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {item.label}
          </button>
        );
      })}
    </nav>
  );
}

function navFor(role: Role, screen: Screen) {
  if (role === "loja") {
    return [
      { id: "fila", label: "Fila", icon: ChefHat, screen: { name: "fila" } as Screen, on: screen.name === "fila" },
      {
        id: "cardapio",
        label: "Cardápio",
        icon: Store,
        screen: { name: "cardapio" } as Screen,
        on: screen.name === "cardapio",
      },
      { id: "caixa", label: "Caixa", icon: Wallet, screen: { name: "caixa" } as Screen, on: screen.name === "caixa" },
    ];
  }
  if (role === "entregador") {
    return [
      {
        id: "radar",
        label: "Corridas",
        icon: Bike,
        screen: { name: "radar" } as Screen,
        on: screen.name === "radar",
      },
      {
        id: "ganhos",
        label: "Ganhos",
        icon: Wallet,
        screen: { name: "ganhos" } as Screen,
        on: screen.name === "ganhos",
      },
      {
        id: "conta",
        label: "Perfil",
        icon: UserRound,
        screen: { name: "account" } as Screen,
        on: screen.name === "account",
      },
    ];
  }
  const homeOn = screen.name === "home" || screen.name === "restaurant" || screen.name === "cart" || screen.name === "checkout";
  return [
    { id: "home", label: "Início", icon: House, screen: { name: "home" } as Screen, on: homeOn },
    { id: "search", label: "Busca", icon: Search, screen: { name: "search" } as Screen, on: screen.name === "search" },
    {
      id: "orders",
      label: "Pedidos",
      icon: ReceiptText,
      screen: { name: "orders" } as Screen,
      on: screen.name === "orders" || screen.name === "track",
    },
    {
      id: "account",
      label: "Conta",
      icon: UserRound,
      screen: { name: "account" } as Screen,
      on: screen.name === "account",
    },
  ];
}

function CartDock() {
  const role = useNexus((s) => s.role);
  const screen = useNexus((s) => s.screen);
  const cart = useNexus((s) => s.cart);
  const setScreen = useNexus((s) => s.setScreen);
  const count = cartCount(cart);
  const hide =
    role !== "cliente" ||
    count === 0 ||
    screen.name === "cart" ||
    screen.name === "checkout" ||
    screen.name === "account";
  if (hide) return null;
  const place = cart.restaurantId ? getRestaurant(cart.restaurantId) : undefined;
  return (
    <div className="shrink-0 px-4 pb-2">
      <button
        type="button"
        onClick={() => setScreen({ name: "cart" })}
        className="flex h-12 w-full items-center justify-between rounded-xl bg-primary px-4 text-sm font-bold text-ink"
      >
        <span>
          Sacola · {count}
        </span>
        <span className="truncate px-3 font-semibold">{place?.name}</span>
        <span className="tabular-nums">{brl(cartSubtotal(cart))}</span>
      </button>
    </div>
  );
}

function Toast() {
  const toast = useNexus((s) => s.toast);
  if (!toast) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-24 z-40 flex justify-center px-6">
      <p className="rounded-full bg-fg px-4 py-2 text-sm font-semibold text-ink shadow-lg">{toast}</p>
    </div>
  );
}

function CartConflict() {
  const pending = useNexus((s) => s.pending);
  const cart = useNexus((s) => s.cart);
  const confirmPending = useNexus((s) => s.confirmPending);
  const dismissPending = useNexus((s) => s.dismissPending);
  if (!pending) return null;
  const current = cart.restaurantId ? getRestaurant(cart.restaurantId) : undefined;
  const next = getRestaurant(pending.restaurantId);
  return (
    <div className="absolute inset-0 z-50 flex items-end bg-ink/70 p-4" role="dialog" aria-modal="true">
      <div className="w-full rounded-2xl border border-line bg-surface p-4">
        <div className="mb-2 flex items-start justify-between gap-3">
          <h2 className="font-display text-xl font-bold">Trocar a sacola?</h2>
          <button type="button" onClick={dismissPending} aria-label="Fechar" className="grid size-10 place-items-center rounded-full bg-raised">
            <X className="size-4" />
          </button>
        </div>
        <p className="text-sm text-muted">
          A sacola é da {current?.name}. Entrar na {next?.name} esvazia o que já está lá.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={dismissPending} className="h-12 rounded-xl bg-raised font-semibold">
            Manter
          </button>
          <button type="button" onClick={confirmPending} className="h-12 rounded-xl bg-primary font-bold text-ink">
            Trocar
          </button>
        </div>
      </div>
    </div>
  );
}
