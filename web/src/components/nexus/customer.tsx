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
import { brl, dueNow, isLate, isOpen, PAY_LABEL, priceQuote, STATUS_LABEL } from "@/lib/nexus/money";
import { cartSubtotal, useNexus } from "@/lib/nexus/store";
import type { PayMethod, Restaurant } from "@/lib/nexus/types";
import { Age, BackBar, Empty, fieldClass, Price, PrimaryButton, Stars, StatusPill } from "./bits";
import { HelpDesk, OrderTalk } from "./talk";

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

function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  return now;
}

function Home({ cat, setCat }: { cat: string; setCat: (id: string) => void }) {
  const profileName = useNexus((s) => s.profileName);
  const address = useNexus((s) => s.address);
  const favorites = useNexus((s) => s.favorites);
  const setScreen = useNexus((s) => s.setScreen);
  const setCoupon = useNexus((s) => s.setCoupon);
  const flash = useNexus((s) => s.flash);
  const [hello, setHello] = useState("Boa noite");
  const now = useClock();
  useEffect(() => setHello(helloWord()), []);
  const who = profileName.trim();
  const list = restaurants.filter((place) => {
    if (cat === "fav") return favorites.includes(place.id);
    if (cat === "tudo") return true;
    return place.category === cat;
  });
  const open = now ? list.filter((place) => isOpen(place.closes, now)) : list;
  const closed = now ? list.filter((place) => !isOpen(place.closes, now)) : [];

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
      <ul className="mt-4 grid grid-cols-3 gap-2 text-center">
        <li className="rounded-2xl bg-surface px-2 py-3">
          <span className="block text-sm font-bold">R$ 0</span>
          <span className="text-xs text-muted">taxa de serviço</span>
        </li>
        <li className="rounded-2xl bg-surface px-2 py-3">
          <span className="block text-sm font-bold">100%</span>
          <span className="text-xs text-muted">do frete ao entregador</span>
        </li>
        <li className="rounded-2xl bg-surface px-2 py-3">
          <span className="block text-sm font-bold">88%</span>
          <span className="text-xs text-muted">da comida pra loja</span>
        </li>
      </ul>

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
      {open.length === 0 && closed.length === 0 ? (
        <Empty
          title={cat === "fav" ? "Nada salvo ainda" : "Nada aberto nesse filtro"}
          body="O coração na capa guarda a loja em Salvos."
        />
      ) : open.length > 0 ? (
        <div className="flex flex-col gap-4">
          {open.map((place) => (
            <PlaceCard key={place.id} place={place} from="home" />
          ))}
        </div>
      ) : null}
      {closed.length > 0 && (
        <>
          <h2 className="mt-6 mb-3 font-display text-lg font-bold">Fechadas</h2>
          <div className="flex flex-col gap-4">
            {closed.map((place) => (
              <PlaceCard key={place.id} place={place} from="home" closed />
            ))}
          </div>
        </>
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
  const now = useClock();
  const [openOnly, setOpenOnly] = useState(true);
  const [cheap, setCheap] = useState(false);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = restaurants.filter((place) => {
      if (cat === "fav" && !favorites.includes(place.id)) return false;
      if (cat !== "tudo" && cat !== "fav" && place.category !== cat) return false;
      if (openOnly && now && !isOpen(place.closes, now)) return false;
      if (cheap && place.fee > 600) return false;
      if (!q) return true;
      const blob = `${place.name} ${place.kitchen} ${place.items.map((item) => item.name).join(" ")}`.toLowerCase();
      return blob.includes(q);
    });
    const ranked = [...filtered];
    if (sort === "nota") ranked.sort((a, b) => b.rating - a.rating || a.etaMin - b.etaMin);
    if (sort === "tempo") ranked.sort((a, b) => a.etaMin - b.etaMin);
    if (sort === "taxa") ranked.sort((a, b) => a.fee - b.fee);
    return ranked;
  }, [query, cat, sort, favorites, openOnly, cheap, now]);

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
      <div className="mt-3 flex flex-wrap gap-2">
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
        <button
          type="button"
          onClick={() => setOpenOnly((value) => !value)}
          className={cn("h-9 rounded-full px-3 text-sm font-semibold", openOnly ? "bg-fg text-ink" : "bg-surface text-muted")}
        >
          Abertas
        </button>
        <button
          type="button"
          onClick={() => setCheap((value) => !value)}
          className={cn("h-9 rounded-full px-3 text-sm font-semibold", cheap ? "bg-fg text-ink" : "bg-surface text-muted")}
        >
          Frete até R$ 6
        </button>
      </div>
      <p className="mt-2 text-xs text-muted">Sem loja patrocinada. A ordem é a que você escolheu.</p>
      <div className="mt-4 flex flex-col gap-4">
        {list.length === 0 ? (
          <Empty title="Nenhuma loja" body="Tenta outro prato ou tira o filtro." />
        ) : (
          list.map((place) => {
            const q = query.trim().toLowerCase();
            const hits = q
              ? place.items.filter((item) => item.name.toLowerCase().includes(q)).slice(0, 2)
              : [];
            return (
              <div key={place.id}>
                <PlaceCard place={place} from="search" closed={now ? !isOpen(place.closes, now) : false} />
                {hits.length > 0 && (
                  <ul className="mt-2 flex flex-col gap-1 px-1">
                    {hits.map((item) => (
                      <li key={item.id} className="flex justify-between text-sm text-muted">
                        <span>{item.name}</span>
                        <span className="tabular-nums text-fg">{brl(item.price)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function PlaceCard({ place, from, closed = false }: { place: Restaurant; from: "home" | "search"; closed?: boolean }) {
  const favorites = useNexus((s) => s.favorites);
  const toggleFavorite = useNexus((s) => s.toggleFavorite);
  const setScreen = useNexus((s) => s.setScreen);
  const loved = favorites.includes(place.id);
  return (
    <article className={cn("overflow-hidden rounded-2xl border border-line bg-surface", closed && "opacity-60")}>
      <div className="relative">
        <button
          type="button"
          onClick={() => setScreen({ name: "restaurant", id: place.id, from })}
          className="block w-full text-left"
        >
          <div className="relative">
            <img src={place.image} alt="" className="h-44 w-full object-cover" />
            <span className="absolute bottom-3 left-3 rounded-full bg-ink/90 px-3 py-1 text-xs font-semibold text-fg">
              {closed ? `Fechou às ${place.closes}` : `${place.etaMin}–${place.etaMax} min`}
            </span>
          </div>
          <div className="space-y-1 p-4">
            <h3 className="font-display text-xl font-bold">{place.name}</h3>
            <p className="text-sm text-muted">{place.kitchen}</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <Stars rating={place.rating} />
              <span className="text-muted">{place.km}</span>
              <span className="text-muted">{place.fee === 0 ? "Frete grátis" : brl(place.fee)}</span>
              <span className="text-muted">preço de balcão</span>
              <span className="text-muted">sem pedido mínimo</span>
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
  const now = useClock();
  if (!place) return <Empty title="Loja sumiu" body="Volta pro início e escolhe outra." />;
  const loved = favorites.includes(place.id);
  const item = place.items.find((entry) => entry.id === draft) ?? null;
  const closed = now ? !isOpen(place.closes, now) : false;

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
          <span>Preço de balcão</span>
          <span>Sem pedido mínimo</span>
          <span>Sem taxa de serviço</span>
        </div>
        {closed && (
          <p className="mt-3 rounded-xl bg-raised px-3 py-2 text-sm">
            Fechada às {place.closes}. O cardápio fica visível. O pedido, não.
          </p>
        )}
      </div>
      <h2 className="mt-6 mb-2 font-display text-lg font-bold">Cardápio</h2>
      <ul className="flex flex-col gap-2">
        {place.items.map((dish) => {
          const off = unavailable.includes(dish.id);
          return (
            <li key={dish.id}>
              <button
                type="button"
                disabled={off || closed}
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
                    {closed && !off && <span className="text-xs font-semibold text-muted">Fechada</span>}
                  </span>
                  <span className="mt-1 block text-sm text-muted">{dish.detail}</span>
                  <Price cents={dish.price} className="mt-2 block font-semibold" />
                </span>
                {!off && !closed && (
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
  const freeDelivery = useNexus((s) => s.freeDelivery);
  const quote = priceQuote(subtotal, freeDelivery ? 0 : (place?.fee ?? 0), cart.coupon);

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
  const freeDelivery = useNexus((s) => s.freeDelivery);
  const tip = useNexus((s) => s.tip);
  const schedule = useNexus((s) => s.schedule);
  const complement = useNexus((s) => s.complement);
  const dropoff = useNexus((s) => s.dropoff);
  const saldo = useNexus((s) => s.saldo);
  const useSaldo = useNexus((s) => s.useSaldo);
  const fulfillment = useNexus((s) => s.fulfillment);
  const changeFor = useNexus((s) => s.changeFor);
  const setPrefs = useNexus((s) => s.setPrefs);
  const mode = fulfillment ?? "entrega";
  const quote = priceQuote(subtotal, mode === "retirada" || freeDelivery ? 0 : (place?.fee ?? 0), cart.coupon);
  const bill = dueNow(quote.total, mode === "retirada" ? 0 : tip, saldo, useSaldo);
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
      <p className="mt-4 text-sm font-medium">Como recebe</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(
          [
            ["entrega", "Entrega"],
            ["retirada", "Retirar"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setPrefs({ fulfillment: id })}
            className={cn(
              "h-11 rounded-xl text-sm font-semibold",
              mode === id ? "bg-primary text-ink" : "bg-surface text-fg",
            )}
          >
            {label}
          </button>
        ))}
      </div>
      {mode === "retirada" ? (
        <p className="mt-2 text-sm text-muted">No balcão de {place.name}. Frete zero e sem código de porta.</p>
      ) : (
        <>
          <label className="mt-4 block text-sm font-medium" htmlFor="address">
            Entregar em
          </label>
          <textarea
            id="address"
            value={address}
            onChange={(event) => setProfile({ address: event.target.value })}
            className="mt-2 h-20 w-full resize-none rounded-xl border border-line bg-raised px-3 py-3 text-base outline-none focus:border-primary"
          />
          <label className="mt-3 block text-sm font-medium" htmlFor="complement">
            Complemento
          </label>
          <input
            id="complement"
            value={complement}
            onChange={(event) => setPrefs({ complement: event.target.value })}
            placeholder="Apto, bloco, loja"
            className={cn(fieldClass, "mt-2")}
          />
          <label className="mt-3 block text-sm font-medium" htmlFor="dropoff">
            Recado pra entrega
          </label>
          <input
            id="dropoff"
            value={dropoff}
            onChange={(event) => setPrefs({ dropoff: event.target.value })}
            placeholder="Portaria, interfone, ponto de referência"
            className={cn(fieldClass, "mt-2")}
          />
          <p className="mt-4 text-sm font-medium">Quando</p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {[
              ["agora", "Agora"],
              ["45 min", "Em 45 min"],
              ["1h30", "Em 1h30"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPrefs({ schedule: id })}
                className={cn(
                  "h-11 rounded-xl text-sm font-semibold",
                  schedule === id ? "bg-primary text-ink" : "bg-surface text-fg",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-4 text-sm font-medium">Gorjeta</p>
          <p className="text-xs text-muted">Desligada. Se quiser, vai inteira pra quem entrega.</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {[
              [0, "Sem"],
              [200, "R$ 2"],
              [500, "R$ 5"],
              [1000, "R$ 10"],
            ].map(([cents, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setPrefs({ tip: Number(cents) })}
                className={cn(
                  "h-11 rounded-xl text-sm font-semibold",
                  tip === cents ? "bg-primary text-ink" : "bg-surface text-fg",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </>
      )}
      {saldo > 0 && (
        <button
          type="button"
          onClick={() => setPrefs({ useSaldo: !useSaldo })}
          className="mt-4 flex h-12 w-full items-center justify-between rounded-xl bg-surface px-3 text-sm font-semibold"
        >
          <span>Usar saldo {brl(saldo)}</span>
          <span>{useSaldo ? "Ligado" : "Desligado"}</span>
        </button>
      )}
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
      {pay === "dinheiro" && mode === "entrega" && (
        <>
          <p className="mt-4 text-sm font-medium">Troco pra</p>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {[
              [0, "Sem"],
              [5000, "R$ 50"],
              [10000, "R$ 100"],
              [20000, "R$ 200"],
            ].map(([cents, label]) => (
              <button
                key={label}
                type="button"
                onClick={() => setPrefs({ changeFor: Number(cents) })}
                className={cn(
                  "h-11 rounded-xl text-sm font-semibold",
                  changeFor === cents ? "bg-primary text-ink" : "bg-surface text-fg",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {changeFor > 0 && changeFor < bill.pay && (
            <p className="mt-2 text-sm text-primary">Esse valor não cobre o pedido.</p>
          )}
        </>
      )}
      <p className="mt-2 text-xs text-muted">
        Simulação. Sem taxa de serviço e sem entrega turbo. O prazo é o da loja.
        {freeDelivery ? " Este frete já está pago pelo carimbo." : ""}
      </p>
      <Bill
        subtotal={subtotal}
        discount={quote.discount}
        fee={quote.feeDue}
        tip={mode === "retirada" ? 0 : tip}
        saldoUsed={bill.saldoUsed}
        total={bill.pay}
      />
      <div className="mt-4">
        <PrimaryButton
          disabled={sending}
          onClick={() => {
            setSending(true);
            const id = placeOrder(pay);
            if (!id) setSending(false);
          }}
        >
          Pedir · {brl(bill.pay)}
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
  tip = 0,
  saldoUsed = 0,
}: {
  subtotal: number;
  discount: number;
  fee: number;
  total: number;
  tip?: number;
  saldoUsed?: number;
}) {
  return (
    <dl className="mt-4 space-y-2 text-sm">
      <Row k="Subtotal" v={brl(subtotal)} />
      <Row k="Entrega" v={fee === 0 ? "Grátis" : brl(fee)} />
      <Row k="Taxa de serviço" v={brl(0)} />
      {tip > 0 && <Row k="Gorjeta" v={brl(tip)} />}
      {discount > 0 && <Row k="Desconto" v={`− ${brl(discount)}`} />}
      {saldoUsed > 0 && <Row k="Saldo" v={`− ${brl(saldoUsed)}`} />}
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
  const setStatus = useNexus((s) => s.setOrderStatus);
  const requestCancel = useNexus((s) => s.requestCancel);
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
  const pickup = (order.fulfillment ?? "entrega") === "retirada";
  const late =
    !pickup &&
    order.status !== "cancelado" &&
    order.status !== "entregue" &&
    isLate(order.createdAt, place?.etaMax ?? 40, Date.now());
  const change = order.changeFor ?? 0;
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
      {order.status !== "cancelado" && order.status !== "entregue" && place && (
        <p className={cn("text-sm", late ? "font-semibold text-primary" : "text-muted")}>
          {late
            ? `Passou de ${place.etaMax} min. O frete volta inteiro, sem cupom no lugar.`
            : pickup
              ? "Retirada no balcão. Sem entregador."
              : `Prazo da loja: ${place.etaMin}–${place.etaMax} min. Sem taxa turbo.`}
        </p>
      )}
      <p className="mt-2 text-sm text-muted">{order.address}</p>
      {order.complement && <p className="text-sm text-muted">{order.complement}</p>}
      {order.dropoff && <p className="mt-1 text-sm">{order.dropoff}</p>}
      {order.schedule && order.schedule !== "agora" && order.schedule !== "retirada" && (
        <p className="mt-1 text-sm text-muted">Agendado: {order.schedule}</p>
      )}
      {order.payment === "dinheiro" && !pickup && (
        <p className="mt-1 text-sm">{change > 0 ? `Troco para ${brl(change)}` : "Dinheiro sem troco"}</p>
      )}
      {order.status === "coletado" && order.confirmCode && (
        <div className="mt-4 rounded-2xl bg-surface p-4 text-center">
          <p className="text-xs font-semibold tracking-wide text-muted">CÓDIGO DA PORTA</p>
          <p className="mt-1 font-display text-4xl font-extrabold tabular-nums">{order.confirmCode}</p>
          <p className="mt-1 text-sm text-muted">Mostra só com a sacola na mão. Sem o código, a entrega não fecha.</p>
        </div>
      )}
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
      <Bill
        subtotal={order.subtotal}
        discount={order.discount}
        fee={order.fee}
        tip={order.tip ?? 0}
        saldoUsed={order.saldoUsed ?? 0}
        total={order.total}
      />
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
            <button type="button" className="h-12 w-full rounded-xl bg-surface font-semibold" onClick={() => setStatus(order.id, "cancelado")}>
              Cancelar pedido
            </button>
          )}
        </div>
      )}
      {order.status === "preparando" && (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted">
            {pickup ? "Tá na chapa. Quando ficar pronto, retira no balcão." : "Tá na chapa. Quando ficar pronto, marca na loja."}
          </p>
          <PrimaryButton
            onClick={() => {
              setActiveStore(order.restaurantId);
              setRole("loja");
            }}
          >
            Ir pra cozinha
          </PrimaryButton>
          {order.mine && (
            <button type="button" className="h-12 w-full rounded-xl bg-surface font-semibold" onClick={() => requestCancel(order.id)}>
              {order.cancelRequested ? "Cancelamento já na cozinha" : "Pedir cancelamento"}
            </button>
          )}
        </div>
      )}
      {order.status === "pronto" && pickup && (
        <div className="mt-4 space-y-2">
          <p className="text-sm text-muted">Pronto no balcão. Sem código e sem corrida.</p>
          {order.mine && <PrimaryButton onClick={() => setStatus(order.id, "entregue")}>Já retirei</PrimaryButton>}
        </div>
      )}
      {(order.status === "pronto" || order.status === "coletado") && !pickup && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-muted">
            {order.status === "pronto" ? "Pronto pra retirada. Alguém precisa pegar a corrida." : "Saiu. Confirma a entrega no modo Entrega."}
          </p>
          <PrimaryButton onClick={() => setRole("entregador")}>Abrir entregas</PrimaryButton>
        </div>
      )}
      {order.mine && <HelpDesk order={order} etaMax={place?.etaMax ?? 40} />}
      {order.mine && order.status !== "cancelado" && <OrderTalk order={order} from="cliente" />}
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

function SaldoCard() {
  const saldo = useNexus((s) => s.saldo);
  const stamps = useNexus((s) => s.stamps);
  const freeDelivery = useNexus((s) => s.freeDelivery);
  return (
    <div className="mt-4 rounded-2xl border border-line bg-surface p-4">
      <p className="text-xs font-semibold tracking-wide text-muted">SALDO</p>
      <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{brl(saldo)}</p>
      <p className="mt-1 text-sm text-muted">Reembolso cai aqui na hora e abate o próximo pedido. Sem cupom menor.</p>
      <p className="mt-3 text-sm font-semibold">
        {freeDelivery ? "Próximo frete por nossa conta" : `${stamps}/5 carimbos · o 5º libera o frete`}
      </p>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <span
            key={index}
            className={index < stamps ? "h-2 flex-1 rounded-full bg-primary" : "h-2 flex-1 rounded-full bg-raised"}
          />
        ))}
      </div>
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
      <SaldoCard />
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
