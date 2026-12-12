import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Banknote,
  Beef,
  Cake,
  ChevronLeft,
  Clock,
  CreditCard,
  Fish,
  Flame,
  Heart,
  IceCreamCone,
  MapPin,
  Minus,
  Pizza,
  Plus,
  QrCode,
  Search,
  Utensils,
  X,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { categories, categoryName, getRestaurant, restaurants } from "@/lib/nexus/catalog";
import { brl, PAY_LABEL, priceQuote, STATUS_LABEL } from "@/lib/nexus/money";
import { cartSubtotal, useNexus } from "@/lib/nexus/store";
import type { PayMethod, Restaurant } from "@/lib/nexus/types";
import { Age, BackBar, Empty, fieldClass, Price, PrimaryButton, Stars, StatusPill } from "./bits";

const categoryIcon = {
  burger: Beef,
  acai: IceCreamCone,
  japones: Fish,
  pizza: Pizza,
  brasileiro: Utensils,
  doce: Cake,
  churrasco: Flame,
} as const;

type SortKey = "nota" | "tempo" | "taxa";

export function CustomerApp() {
  const screen = useNexus((s) => s.screen);
  const [cat, setCat] = useState("tudo");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("nota");

  if (screen.name === "search") {
    return <SearchScreen query={query} setQuery={setQuery} cat={cat} setCat={setCat} sort={sort} setSort={setSort} />;
  }
  if (screen.name === "restaurant") return <RestaurantScreen id={screen.id} from={screen.from} />;
  if (screen.name === "cart") return <CartScreen />;
  if (screen.name === "checkout") return <CheckoutScreen />;
  if (screen.name === "track") return <TrackScreen id={screen.id} />;
  if (screen.name === "orders") return <OrdersScreen />;
  if (screen.name === "account") return <AccountPanel />;
  return <Home cat={cat} setCat={setCat} />;
}

function helloWord() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

function Home({ cat, setCat }: { cat: string; setCat: (id: string) => void }) {
  const profileName = useNexus((s) => s.profileName);
  const address = useNexus((s) => s.address);
  const favorites = useNexus((s) => s.favorites);
  const setScreen = useNexus((s) => s.setScreen);
  const setCoupon = useNexus((s) => s.setCoupon);
  const flash = useNexus((s) => s.flash);
  const [hello, setHello] = useState("Boa noite");
  useEffect(() => setHello(helloWord()), []);
  const who = profileName.trim();
  const list = restaurants.filter((place) => {
    if (cat === "fav") return favorites.includes(place.id);
    if (cat === "tudo") return true;
    return place.category === cat;
  });

  return (
    <div className="pt-4">
      <p className="text-sm text-muted">{hello}</p>
      <h1 className="font-display text-3xl font-extrabold tracking-tight">
        {who ? who.split(" ")[0] : "Queimados"}
        <span className="block text-xl font-bold text-muted">o que vai ser hoje?</span>
      </h1>
      <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
        <MapPin className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span className="truncate">{address}</span>
      </p>

      <button
        type="button"
        onClick={() => setScreen({ name: "search" })}
        className="mt-4 flex h-12 w-full items-center gap-2 rounded-xl border border-line bg-surface px-3 text-left text-muted"
      >
        <Search className="size-4" aria-hidden="true" />
        Buscar loja ou prato
      </button>

      <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4">
        <Chip on={cat === "tudo"} onClick={() => setCat("tudo")}>
          Tudo
        </Chip>
        <Chip on={cat === "fav"} onClick={() => setCat("fav")}>
          Salvos
        </Chip>
        {categories.map((category) => {
          const Icon = categoryIcon[category.id];
          return (
            <Chip key={category.id} on={cat === category.id} onClick={() => setCat(category.id)}>
              <Icon className="size-4" aria-hidden="true" />
              {category.label}
            </Chip>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => {
          setCoupon("NEXUS10");
          flash("NEXUS10 entrou na sacola");
        }}
        className="mt-4 flex w-full items-center gap-3 overflow-hidden rounded-2xl border border-line bg-surface text-left"
      >
        <span className="grid h-full min-h-16 w-16 shrink-0 place-items-center bg-primary font-display text-sm font-extrabold text-ink">
          10%
        </span>
        <span className="min-w-0 py-3 pr-3">
          <span className="block font-display text-lg font-bold">NEXUS10</span>
          <span className="block text-sm text-muted">10% acima de R$ 25. Toque pra guardar.</span>
        </span>
      </button>

      <h2 className="mt-6 mb-3 font-display text-lg font-bold">Abertos agora</h2>
      {list.length === 0 ? (
        <Empty title="Nada salvo ainda" body="O coração na capa guarda a loja aqui." />
      ) : (
        <div className="flex flex-col gap-4">
          {list.map((place) => (
            <PlaceCard key={place.id} place={place} from="home" />
          ))}
        </div>
      )}
    </div>
  );
}

function SearchScreen({
  query,
  setQuery,
  cat,
  setCat,
  sort,
  setSort,
}: {
  query: string;
  setQuery: (value: string) => void;
  cat: string;
  setCat: (id: string) => void;
  sort: SortKey;
  setSort: (value: SortKey) => void;
}) {
  const favorites = useNexus((s) => s.favorites);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = restaurants.filter((place) => {
      if (cat === "fav" && !favorites.includes(place.id)) return false;
      if (cat !== "tudo" && cat !== "fav" && place.category !== cat) return false;
      if (!q) return true;
      const blob = `${place.name} ${place.kitchen} ${place.items.map((item) => item.name).join(" ")}`.toLowerCase();
      return blob.includes(q);
    });
    const ranked = [...filtered];
    if (sort === "nota") ranked.sort((a, b) => b.rating - a.rating);
    if (sort === "tempo") ranked.sort((a, b) => a.etaMin - b.etaMin);
    if (sort === "taxa") ranked.sort((a, b) => a.fee - b.fee);
    return ranked;
  }, [query, cat, sort, favorites]);

  return (
    <div className="pt-4">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-3.5 left-3 size-4 text-muted" aria-hidden="true" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Lámen, feijoada, brownie…"
          className={cn(fieldClass, "pl-10")}
          autoFocus
        />
      </label>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
        <Chip on={cat === "tudo"} onClick={() => setCat("tudo")}>
          Tudo
        </Chip>
        {categories.map((category) => (
          <Chip key={category.id} on={cat === category.id} onClick={() => setCat(category.id)}>
            {category.label}
          </Chip>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        {(
          [
            ["nota", "Nota"],
            ["tempo", "Tempo"],
            ["taxa", "Taxa"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSort(id)}
            className={cn(
              "h-9 rounded-full px-3 text-sm font-semibold",
              sort === id ? "bg-fg text-ink" : "bg-surface text-muted",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="mt-4 flex flex-col gap-4">
        {list.length === 0 ? (
          <Empty title="Nenhuma loja" body="Tenta outro prato ou tira o filtro." />
        ) : (
          list.map((place) => <PlaceCard key={place.id} place={place} from="search" />)
        )}
      </div>
    </div>
  );
}

function PlaceCard({ place, from }: { place: Restaurant; from: "home" | "search" }) {
  const favorites = useNexus((s) => s.favorites);
  const toggleFavorite = useNexus((s) => s.toggleFavorite);
  const setScreen = useNexus((s) => s.setScreen);
  const loved = favorites.includes(place.id);
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="relative">
        <button
          type="button"
          onClick={() => setScreen({ name: "restaurant", id: place.id, from })}
          className="block w-full text-left"
        >
          <div className="relative">
            <img src={place.image} alt="" className="h-44 w-full object-cover" />
            <span className="absolute bottom-3 left-3 rounded-full bg-ink/90 px-3 py-1 text-xs font-semibold text-fg">
              {place.etaMin}–{place.etaMax} min
            </span>
          </div>
          <div className="space-y-1 p-4">
            <h3 className="font-display text-xl font-bold">{place.name}</h3>
            <p className="text-sm text-muted">{place.kitchen}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <Stars rating={place.rating} />
              <span className="text-muted">{place.km}</span>
              <span className="text-muted">{brl(place.fee)}</span>
            </div>
          </div>
        </button>
        <button
          type="button"
          aria-label={loved ? "Tirar dos salvos" : "Salvar loja"}
          aria-pressed={loved}
          onClick={() => toggleFavorite(place.id)}
          className="absolute top-3 right-3 grid size-11 place-items-center rounded-full bg-bg/80 text-fg"
        >
          <Heart className={cn("size-5", loved && "fill-primary text-primary")} />
        </button>
      </div>
    </article>
  );
}

function RestaurantScreen({ id, from }: { id: string; from: "home" | "search" }) {
  const place = getRestaurant(id);
  const setScreen = useNexus((s) => s.setScreen);
  const unavailable = useNexus((s) => s.unavailable);
  const favorites = useNexus((s) => s.favorites);
  const toggleFavorite = useNexus((s) => s.toggleFavorite);
  const [draft, setDraft] = useState<string | null>(null);
  if (!place) return <Empty title="Loja sumiu" body="Volta pro início e escolhe outra." />;
  const loved = favorites.includes(place.id);
  const item = place.items.find((entry) => entry.id === draft) ?? null;

  return (
    <div className="pt-4">
      <div className="mb-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setScreen(from === "search" ? { name: "search" } : { name: "home" })}
          className="grid size-11 place-items-center rounded-full bg-surface"
          aria-label="Voltar"
        >
          <ChevronLeft className="size-5" />
        </button>
        <button
          type="button"
          aria-label={loved ? "Tirar dos salvos" : "Salvar loja"}
          aria-pressed={loved}
          onClick={() => toggleFavorite(place.id)}
          className="ml-auto grid size-11 place-items-center rounded-full bg-surface"
        >
          <Heart className={cn("size-5", loved && "fill-primary text-primary")} />
        </button>
      </div>
      <img src={place.image} alt="" className="-mt-4 h-52 w-full rounded-2xl object-cover" />
      <div className="mt-4">
        <p className="text-sm text-primary">{categoryName(place.category)}</p>
        <h1 className="font-display text-3xl font-extrabold">{place.name}</h1>
        <p className="mt-2 text-sm text-muted">{place.blurb}</p>
        <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted">
          <Stars rating={place.rating} reviews={place.reviews} />
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" aria-hidden="true" />
            {place.etaMin}–{place.etaMax} min
          </span>
          <span>{place.km}</span>
          <span>Taxa {brl(place.fee)}</span>
          <span>Fecha {place.closes}</span>
        </div>
      </div>
      <h2 className="mt-6 mb-2 font-display text-lg font-bold">Cardápio</h2>
      <ul className="flex flex-col gap-2">
        {place.items.map((dish) => {
          const off = unavailable.includes(dish.id);
          return (
            <li key={dish.id}>
              <button
                type="button"
                disabled={off}
                onClick={() => setDraft(dish.id)}
                className="flex w-full items-start gap-3 rounded-2xl border border-line bg-surface p-4 text-left disabled:opacity-50"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{dish.name}</span>
                    {dish.popular && !off && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-bold text-ink">Mais pedido</span>
                    )}
                    {off && <span className="text-xs font-semibold text-muted">Esgotado</span>}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{dish.detail}</span>
                  <Price cents={dish.price} className="mt-2 block font-semibold" />
                </span>
                {!off && (
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-ink">
                    <Plus className="size-5" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {item && <ItemSheet place={place} itemId={item.id} onClose={() => setDraft(null)} />}
    </div>
  );
}

function ItemSheet({ place, itemId, onClose }: { place: Restaurant; itemId: string; onClose: () => void }) {
  const item = place.items.find((entry) => entry.id === itemId);
  const requestAdd = useNexus((s) => s.requestAdd);
  const [qty, setQty] = useState(1);
  const [note, setNote] = useState("");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  if (!item) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/75" role="dialog" aria-modal="true">
      <button type="button" className="absolute inset-0" aria-label="Fechar" onClick={onClose} />
      <div className="relative max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-surface p-4">
        <img src={place.image} alt="" className="h-40 w-full rounded-2xl object-cover" />
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-6 right-6 grid size-10 place-items-center rounded-full bg-bg/80"
        >
          <X className="size-4" />
        </button>
        <h2 className="mt-4 font-display text-2xl font-bold">{item.name}</h2>
        <p className="mt-1 text-sm text-muted">{item.detail}</p>
        <label className="mt-4 block text-sm font-medium" htmlFor="note">
          Observação
        </label>
        <textarea
          id="note"
          value={note}
          maxLength={140}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Sem cebola, molho à parte, ponto da carne…"
          className="mt-2 h-24 w-full resize-none rounded-xl border border-line bg-raised px-3 py-3 text-base outline-none focus:border-primary"
        />
        <div className="mt-4 flex items-center gap-3">
          <div className="flex h-12 items-center rounded-xl bg-raised">
            <button type="button" className="grid size-12 place-items-center" onClick={() => setQty((n) => Math.max(1, n - 1))} aria-label="Diminuir">
              <Minus className="size-4" />
            </button>
            <span className="w-6 text-center font-semibold tabular-nums">{qty}</span>
            <button type="button" className="grid size-12 place-items-center" onClick={() => setQty((n) => Math.min(10, n + 1))} aria-label="Aumentar">
              <Plus className="size-4" />
            </button>
          </div>
          <button
            type="button"
            className="h-12 flex-1 rounded-xl bg-primary font-bold text-ink"
            onClick={() => {
              requestAdd(place.id, item.id, qty, note);
              onClose();
            }}
          >
            Adicionar · {brl(item.price * qty)}
          </button>
        </div>
      </div>
    </div>
  );
}

function CartScreen() {
  const cart = useNexus((s) => s.cart);
  const setQty = useNexus((s) => s.setQty);
  const setCoupon = useNexus((s) => s.setCoupon);
  const setScreen = useNexus((s) => s.setScreen);
  const place = cart.restaurantId ? getRestaurant(cart.restaurantId) : undefined;
  const subtotal = cartSubtotal(cart);
  const quote = priceQuote(subtotal, place?.fee ?? 0, cart.coupon);

  return (
    <div className="pt-4">
      <BackBar title="Sacola" onBack={() => setScreen(place ? { name: "restaurant", id: place.id, from: "home" } : { name: "home" })} />
      {cart.lines.length === 0 || !place ? (
        <Empty title="Sacola vazia" body="Escolhe uma loja e monta o pedido." />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted">{place.name}</p>
          <ul className="flex flex-col gap-2">
            {cart.lines.map((line) => (
              <li key={line.lineId} className="rounded-2xl border border-line bg-surface p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{line.name}</p>
                    {line.note && <p className="text-sm text-muted">{line.note}</p>}
                    <Price cents={line.price * line.qty} className="mt-1 block text-sm" />
                  </div>
                  <div className="flex h-11 items-center rounded-full bg-raised">
                    <button type="button" className="grid size-11 place-items-center" aria-label="Diminuir" onClick={() => setQty(line.lineId, line.qty - 1)}>
                      <Minus className="size-4" />
                    </button>
                    <span className="w-5 text-center text-sm font-semibold tabular-nums">{line.qty}</span>
                    <button type="button" className="grid size-11 place-items-center" aria-label="Aumentar" onClick={() => setQty(line.lineId, line.qty + 1)}>
                      <Plus className="size-4" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
          <label className="mt-4 block text-sm font-medium" htmlFor="coupon">
            Cupom
          </label>
          <input
            id="coupon"
            value={cart.coupon}
            onChange={(event) => setCoupon(event.target.value.toUpperCase())}
            placeholder="NEXUS10, QUEIMA, FRETE0"
            className={cn(fieldClass, "mt-2 uppercase")}
          />
          {quote.error && <p className="mt-2 text-sm text-primary">{quote.error}</p>}
          <Bill subtotal={subtotal} discount={quote.discount} fee={quote.feeDue} total={quote.total} />
          <div className="mt-4">
            <PrimaryButton onClick={() => setScreen({ name: "checkout" })}>Fechar pedido</PrimaryButton>
          </div>
        </>
      )}
    </div>
  );
}

function CheckoutScreen() {
  const cart = useNexus((s) => s.cart);
  const address = useNexus((s) => s.address);
  const setProfile = useNexus((s) => s.setProfile);
  const placeOrder = useNexus((s) => s.placeOrder);
  const setScreen = useNexus((s) => s.setScreen);
  const [pay, setPay] = useState<PayMethod>("pix");
  const [sending, setSending] = useState(false);
  const place = cart.restaurantId ? getRestaurant(cart.restaurantId) : undefined;
  const subtotal = cartSubtotal(cart);
  const quote = priceQuote(subtotal, place?.fee ?? 0, cart.coupon);
  if (!place || cart.lines.length === 0) {
    return (
      <div className="pt-4">
        <BackBar title="Checkout" onBack={() => setScreen({ name: "home" })} />
        <Empty title="Sacola vazia" body="Não tem o que cobrar." />
      </div>
    );
  }
  const pays: { id: PayMethod; icon: typeof QrCode }[] = [
    { id: "pix", icon: QrCode },
    { id: "cartao", icon: CreditCard },
    { id: "dinheiro", icon: Banknote },
  ];
  return (
    <div className="pt-4">
      <BackBar title="Checkout" onBack={() => setScreen({ name: "cart" })} />
      <p className="text-sm text-muted">{place.name}</p>
      <label className="mt-4 block text-sm font-medium" htmlFor="address">
        Entregar em
      </label>
      <textarea
        id="address"
        value={address}
        onChange={(event) => setProfile({ address: event.target.value })}
        className="mt-2 h-20 w-full resize-none rounded-xl border border-line bg-raised px-3 py-3 text-base outline-none focus:border-primary"
      />
      <p className="mt-4 text-sm font-medium">Pagamento</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {pays.map((option) => {
          const Icon = option.icon;
          const on = pay === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => setPay(option.id)}
              className={cn(
                "flex h-20 flex-col items-center justify-center gap-1 rounded-xl border text-sm font-semibold",
                on ? "border-primary bg-primary text-ink" : "border-line bg-surface text-fg",
              )}
            >
              <Icon className="size-5" aria-hidden="true" />
              {PAY_LABEL[option.id]}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-muted">Simulação. Nada é cobrado de verdade.</p>
      <Bill subtotal={subtotal} discount={quote.discount} fee={quote.feeDue} total={quote.total} />
      <div className="mt-4">
        <PrimaryButton
          disabled={sending}
          onClick={() => {
            setSending(true);
            const id = placeOrder(pay);
            if (!id) setSending(false);
          }}
        >
          Pedir · {brl(quote.total)}
        </PrimaryButton>
      </div>
    </div>
  );
}

function Bill({
  subtotal,
  discount,
  fee,
  total,
}: {
  subtotal: number;
  discount: number;
  fee: number;
  total: number;
}) {
  return (
    <dl className="mt-4 space-y-2 text-sm">
      <Row k="Subtotal" v={brl(subtotal)} />
      <Row k="Entrega" v={fee === 0 ? "Grátis" : brl(fee)} />
      {discount > 0 && <Row k="Desconto" v={`− ${brl(discount)}`} />}
      <div className="flex items-center justify-between border-t border-line pt-2 text-base font-bold">
        <dt>Total</dt>
        <dd className="tabular-nums">{brl(total)}</dd>
      </div>
    </dl>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between text-muted">
      <dt>{k}</dt>
      <dd className="tabular-nums text-fg">{v}</dd>
    </div>
  );
}

const STEPS = ["novo", "preparando", "pronto", "coletado", "entregue"] as const;

function TrackScreen({ id }: { id: string }) {
  const orders = useNexus((s) => s.orders);
  const order = orders.find((entry) => entry.id === id);
  const setScreen = useNexus((s) => s.setScreen);
  const setRole = useNexus((s) => s.setRole);
  const setActiveStore = useNexus((s) => s.setActiveStore);
  const cancel = useNexus((s) => s.setOrderStatus);
  if (!order) {
    return (
      <div className="pt-4">
        <BackBar title="Pedido" onBack={() => setScreen({ name: "orders" })} />
        <Empty title="Pedido não encontrado" body="Pode ter sido limpo com a demonstração." />
      </div>
    );
  }
  const place = getRestaurant(order.restaurantId);
  const step = STEPS.indexOf(order.status as (typeof STEPS)[number]);
  return (
    <div className="pt-4">
      <BackBar title={order.code} onBack={() => setScreen({ name: "orders" })} />
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted">{place?.name}</p>
          <p className="text-sm text-muted">
            <Age at={order.createdAt} /> · {PAY_LABEL[order.payment]}
          </p>
        </div>
        <StatusPill status={order.status} />
      </div>
      {order.status === "cancelado" ? (
        <p className="mt-6 text-sm text-muted">Esse pedido foi cancelado antes de sair da cozinha.</p>
      ) : (
        <ol className="mt-6 space-y-0">
          {STEPS.map((status, index) => {
            const done = step >= index;
            return (
              <li key={status} className="flex gap-3">
                <div className="flex flex-col items-center">
                  <span className={cn("size-3 rounded-full", done ? "bg-primary" : "bg-line")} />
                  {index < STEPS.length - 1 && (
                    <span className={cn("h-7 w-px", done && step > index ? "bg-primary" : "bg-line")} />
                  )}
                </div>
                <p className={cn("pb-4 text-sm", done ? "font-semibold text-fg" : "text-muted")}>{STATUS_LABEL[status]}</p>
              </li>
            );
          })}
        </ol>
      )}
      <p className="text-sm text-muted">{order.address}</p>
      {order.courierLabel && order.status !== "cancelado" && (
        <p className="mt-2 text-sm">Com {order.courierLabel}</p>
      )}
      <ul className="mt-4 space-y-1 text-sm">
        {order.items.map((item) => (
          <li key={item.itemId + item.note} className="flex justify-between gap-3">
            <span>
              {item.qty}× {item.name}
              {item.note ? <span className="block text-muted">{item.note}</span> : null}
            </span>
            <span className="tabular-nums">{brl(item.price * item.qty)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-right font-bold tabular-nums">{brl(order.total)}</p>
      {order.status === "novo" && (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted">A cozinha ainda não viu. Aceita esse pedido no modo Loja.</p>
          <PrimaryButton
            onClick={() => {
              setActiveStore(order.restaurantId);
              setRole("loja");
            }}
          >
            Abrir na loja
          </PrimaryButton>
          {order.mine && (
            <button type="button" className="h-12 w-full rounded-xl bg-surface font-semibold" onClick={() => cancel(order.id, "cancelado")}>
              Cancelar pedido
            </button>
          )}
        </div>
      )}
      {order.status === "preparando" && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">Tá na chapa. Quando ficar pronto, marca na loja.</p>
          <PrimaryButton
            onClick={() => {
              setActiveStore(order.restaurantId);
              setRole("loja");
            }}
          >
            Ir pra cozinha
          </PrimaryButton>
        </div>
      )}
      {(order.status === "pronto" || order.status === "coletado") && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">
            {order.status === "pronto" ? "Pronto pra retirada. Alguém precisa pegar a corrida." : "Saiu. Confirma a entrega no modo Entrega."}
          </p>
          <PrimaryButton onClick={() => setRole("entregador")}>Abrir entregas</PrimaryButton>
        </div>
      )}
    </div>
  );
}

function OrdersScreen() {
  const orders = useNexus((s) => s.orders);
  const mine = orders.filter((order) => order.mine);
  const setScreen = useNexus((s) => s.setScreen);
  const reorder = useNexus((s) => s.reorder);
  return (
    <div className="pt-4">
      <h1 className="font-display text-3xl font-extrabold">Pedidos</h1>
      {mine.length === 0 ? (
        <div className="mt-4">
          <Empty title="Nenhum pedido seu" body="O primeiro atravessa a loja e o entregador." />
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-3">
          {mine.map((order) => {
            const place = getRestaurant(order.restaurantId);
            return (
              <li key={order.id} className="rounded-2xl border border-line bg-surface p-4">
                <button type="button" className="w-full text-left" onClick={() => setScreen({ name: "track", id: order.id })}>
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-lg font-bold">{order.code}</span>
                    <StatusPill status={order.status} />
                  </span>
                  <span className="mt-1 block text-sm text-muted">
                    {place?.name} · <Age at={order.createdAt} />
                  </span>
                  <span className="mt-2 block text-sm">{order.items.map((item) => `${item.qty}× ${item.name}`).join(", ")}</span>
                  <span className="mt-2 block font-semibold tabular-nums">{brl(order.total)}</span>
                </button>
                {order.status === "entregue" && (
                  <button type="button" className="mt-3 h-11 w-full rounded-xl bg-raised text-sm font-semibold" onClick={() => reorder(order.id)}>
                    Pedir de novo
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function AccountPanel() {
  const profileName = useNexus((s) => s.profileName);
  const address = useNexus((s) => s.address);
  const courierName = useNexus((s) => s.courierName);
  const setProfile = useNexus((s) => s.setProfile);
  const favorites = useNexus((s) => s.favorites);
  const setScreen = useNexus((s) => s.setScreen);
  const setCoupon = useNexus((s) => s.setCoupon);
  const flash = useNexus((s) => s.flash);
  const resetDemo = useNexus((s) => s.resetDemo);
  const setRole = useNexus((s) => s.setRole);

  return (
    <div className="pt-4">
      <h1 className="font-display text-3xl font-extrabold">Conta</h1>
      <p className="mt-1 text-sm text-muted">Tudo fica neste aparelho. Sem login, sem cobrança real.</p>
      <label className="mt-4 block text-sm font-medium" htmlFor="name">
        Seu nome
      </label>
      <input
        id="name"
        value={profileName}
        onChange={(event) => setProfile({ profileName: event.target.value })}
        placeholder="Como a loja te chama"
        className={cn(fieldClass, "mt-2")}
      />
      <label className="mt-4 block text-sm font-medium" htmlFor="addr">
        Endereço
      </label>
      <textarea
        id="addr"
        value={address}
        onChange={(event) => setProfile({ address: event.target.value })}
        className="mt-2 h-20 w-full resize-none rounded-xl border border-line bg-raised px-3 py-3 text-base outline-none focus:border-primary"
      />
      <label className="mt-4 block text-sm font-medium" htmlFor="courier">
        Nome na entrega
      </label>
      <input
        id="courier"
        value={courierName}
        onChange={(event) => setProfile({ courierName: event.target.value })}
        className={cn(fieldClass, "mt-2")}
      />
      <h2 className="mt-6 font-display text-lg font-bold">Cupons</h2>
      <div className="mt-2 flex flex-col gap-2">
        {[
          ["NEXUS10", "10% acima de R$ 25"],
          ["QUEIMA", "R$ 8 acima de R$ 40"],
          ["FRETE0", "Frete grátis acima de R$ 50"],
        ].map(([code, detail]) => (
          <button
            key={code}
            type="button"
            onClick={() => {
              setCoupon(code);
              flash(`${code} guardado na sacola`);
            }}
            className="flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-3 text-left"
          >
            <span>
              <span className="block font-semibold">{code}</span>
              <span className="text-sm text-muted">{detail}</span>
            </span>
            <span className="text-sm font-semibold text-primary">Usar</span>
          </button>
        ))}
      </div>
      {favorites.length > 0 && (
        <>
          <h2 className="mt-6 font-display text-lg font-bold">Salvos</h2>
          <ul className="mt-2 flex flex-col gap-2">
            {favorites.map((id) => {
              const place = getRestaurant(id);
              if (!place) return null;
              return (
                <li key={id}>
                  <button
                    type="button"
                    className="h-12 w-full rounded-xl bg-surface px-3 text-left font-semibold"
                    onClick={() => {
                      setRole("cliente");
                      setScreen({ name: "restaurant", id, from: "home" });
                    }}
                  >
                    {place.name}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <div className="mt-6 rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
        <p className="font-semibold text-fg">Como os 3 lados se falam</p>
        <p className="mt-2">1. Pede como cliente.</p>
        <p>2. Aceita na loja e marca pronto.</p>
        <p>3. Pega a corrida como entregador.</p>
        <p className="mt-2">O mesmo código atravessa os três.</p>
      </div>
      <button type="button" onClick={resetDemo} className="mt-4 h-12 w-full rounded-xl bg-raised font-semibold">
        Zerar demonstração
      </button>
    </div>
  );
}

function Chip({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold",
        on ? "bg-primary text-ink" : "bg-surface text-fg",
      )}
    >
      {children}
    </button>
  );
}
