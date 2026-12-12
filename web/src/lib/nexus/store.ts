import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getRestaurant, restaurants } from "./catalog";
import { courierPayout, priceQuote } from "./money";
import type {
  Cart,
  Order,
  OrderStatus,
  PayMethod,
  PendingAdd,
  Role,
  Screen,
} from "./types";

const memoryStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

type Data = {
  role: Role;
  screen: Screen;
  cart: Cart;
  orders: Order[];
  favorites: string[];
  unavailable: string[];
  activeStoreId: string;
  courierOnline: boolean;
  profileName: string;
  address: string;
  courierName: string;
  seq: number;
  pending: PendingAdd | null;
  toast: string | null;
};

type Actions = {
  setRole: (role: Role) => void;
  setScreen: (screen: Screen) => void;
  goHomeForRole: (role?: Role) => void;
  toggleFavorite: (id: string) => void;
  toggleItem: (itemId: string) => void;
  setActiveStore: (id: string) => void;
  setCourierOnline: (on: boolean) => void;
  setProfile: (patch: Partial<Pick<Data, "profileName" | "address" | "courierName">>) => void;
  setCoupon: (coupon: string) => void;
  requestAdd: (restaurantId: string, itemId: string, qty: number, note: string) => void;
  confirmPending: () => void;
  dismissPending: () => void;
  setQty: (lineId: string, qty: number) => void;
  clearCart: () => void;
  placeOrder: (payment: PayMethod) => string | null;
  reorder: (orderId: string) => void;
  setOrderStatus: (orderId: string, status: OrderStatus) => void;
  claimDelivery: (orderId: string) => void;
  flash: (message: string) => void;
  resetDemo: () => void;
};

const emptyCart: Cart = { restaurantId: null, lines: [], coupon: "" };

function homeFor(role: Role): Screen {
  if (role === "loja") return { name: "fila" };
  if (role === "entregador") return { name: "radar" };
  return { name: "home" };
}

function seedOrders(): Order[] {
  const now = Date.now();
  const brasa = restaurants[0];
  const kuro = restaurants[2];
  const smash = brasa.items[0];
  const tonkotsu = kuro.items[0];
  const gyoza = kuro.items[2];
  return [
    {
      id: "seed-brasa",
      code: "NX-2188",
      restaurantId: brasa.id,
      items: [{ itemId: smash.id, name: smash.name, price: smash.price, qty: 1, note: "Sem cebola" }],
      subtotal: smash.price,
      fee: brasa.fee,
      discount: 0,
      total: smash.price + brasa.fee,
      coupon: null,
      address: "Av. Brasil, 450 — Queimados",
      payment: "pix",
      status: "novo",
      createdAt: now - 4 * 60 * 1000,
      mine: false,
      customerLabel: "Ana Souza",
      courierLabel: null,
      payout: courierPayout(brasa.fee),
    },
    {
      id: "seed-kuro",
      code: "NX-2194",
      restaurantId: kuro.id,
      items: [
        { itemId: tonkotsu.id, name: tonkotsu.name, price: tonkotsu.price, qty: 1, note: "" },
        { itemId: gyoza.id, name: gyoza.name, price: gyoza.price, qty: 1, note: "" },
      ],
      subtotal: tonkotsu.price + gyoza.price,
      fee: kuro.fee,
      discount: 0,
      total: tonkotsu.price + gyoza.price + kuro.fee,
      coupon: null,
      address: "Rua do Mercado, 18 — Queimados",
      payment: "dinheiro",
      status: "pronto",
      createdAt: now - 18 * 60 * 1000,
      mine: false,
      customerLabel: "Leo Martins",
      courierLabel: null,
      payout: courierPayout(kuro.fee),
    },
  ];
}

function freshData(): Data {
  return {
    role: "cliente",
    screen: { name: "home" },
    cart: emptyCart,
    orders: seedOrders(),
    favorites: ["kuro"],
    unavailable: [],
    activeStoreId: "brasa",
    courierOnline: true,
    profileName: "",
    address: "Rua das Acácias, 120 — Queimados",
    courierName: "Entregador",
    seq: 2200,
    pending: null,
    toast: null,
  };
}

function addLine(cart: Cart, restaurantId: string, itemId: string, qty: number, note: string): Cart {
  const place = getRestaurant(restaurantId);
  const item = place?.items.find((entry) => entry.id === itemId);
  if (!place || !item) return cart;
  const base = cart.restaurantId === restaurantId ? cart.lines : [];
  const lines = [...base];
  const trimmed = note.trim();
  const idx = lines.findIndex((line) => line.itemId === itemId && line.note === trimmed);
  if (idx >= 0) {
    lines[idx] = { ...lines[idx], qty: Math.min(10, lines[idx].qty + qty) };
  } else {
    lines.push({
      lineId: crypto.randomUUID(),
      itemId,
      name: item.name,
      price: item.price,
      qty,
      note: trimmed,
    });
  }
  return { restaurantId, lines, coupon: cart.restaurantId === restaurantId ? cart.coupon : "" };
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useNexus = create<Data & Actions>()(
  persist(
    (set, get) => ({
      ...freshData(),
      setRole: (role) => set({ role, screen: homeFor(role) }),
      setScreen: (screen) => set({ screen }),
      goHomeForRole: (role) => {
        const next = role ?? get().role;
        set({ role: next, screen: homeFor(next) });
      },
      toggleFavorite: (id) => {
        const favorites = get().favorites;
        set({
          favorites: favorites.includes(id)
            ? favorites.filter((entry) => entry !== id)
            : [...favorites, id],
        });
      },
      toggleItem: (itemId) => {
        const unavailable = get().unavailable;
        set({
          unavailable: unavailable.includes(itemId)
            ? unavailable.filter((entry) => entry !== itemId)
            : [...unavailable, itemId],
        });
      },
      setActiveStore: (id) => set({ activeStoreId: id }),
      setCourierOnline: (on) => set({ courierOnline: on }),
      setProfile: (patch) => set(patch),
      setCoupon: (coupon) => set({ cart: { ...get().cart, coupon } }),
      requestAdd: (restaurantId, itemId, qty, note) => {
        const cart = get().cart;
        if (cart.lines.length > 0 && cart.restaurantId && cart.restaurantId !== restaurantId) {
          set({ pending: { restaurantId, itemId, qty, note } });
          return;
        }
        set({ cart: addLine(cart, restaurantId, itemId, qty, note) });
        const item = getRestaurant(restaurantId)?.items.find((entry) => entry.id === itemId);
        if (item) get().flash(`${item.name} na sacola`);
      },
      confirmPending: () => {
        const pending = get().pending;
        if (!pending) return;
        const cart = addLine(
          { restaurantId: null, lines: [], coupon: "" },
          pending.restaurantId,
          pending.itemId,
          pending.qty,
          pending.note,
        );
        set({ cart, pending: null });
        get().flash("Sacola trocada");
      },
      dismissPending: () => set({ pending: null }),
      setQty: (lineId, qty) => {
        const cart = get().cart;
        const lines =
          qty <= 0
            ? cart.lines.filter((line) => line.lineId !== lineId)
            : cart.lines.map((line) =>
                line.lineId === lineId ? { ...line, qty: Math.min(10, qty) } : line,
              );
        set({
          cart: {
            ...cart,
            lines,
            restaurantId: lines.length ? cart.restaurantId : null,
          },
        });
      },
      clearCart: () => set({ cart: emptyCart }),
      placeOrder: (payment) => {
        const { cart, address, unavailable, profileName, seq } = get();
        if (!cart.restaurantId || cart.lines.length === 0) return null;
        const place = getRestaurant(cart.restaurantId);
        if (!place) return null;
        if (!address.trim()) {
          get().flash("Coloca um endereço");
          return null;
        }
        const blocked = cart.lines.filter((line) => unavailable.includes(line.itemId));
        if (blocked.length) {
          get().flash("Tem item esgotado na sacola");
          return null;
        }
        const subtotal = cart.lines.reduce((sum, line) => sum + line.price * line.qty, 0);
        const quote = priceQuote(subtotal, place.fee, cart.coupon);
        if (cart.coupon.trim() && quote.error) {
          get().flash(quote.error);
          return null;
        }
        const code = `NX-${seq}`;
        const order: Order = {
          id: crypto.randomUUID(),
          code,
          restaurantId: place.id,
          items: cart.lines.map((line) => ({
            itemId: line.itemId,
            name: line.name,
            price: line.price,
            qty: line.qty,
            note: line.note,
          })),
          subtotal,
          fee: quote.feeDue,
          discount: quote.discount,
          total: quote.total,
          coupon: quote.code || null,
          address: address.trim(),
          payment,
          status: "novo",
          createdAt: Date.now(),
          mine: true,
          customerLabel: profileName.trim() || "Você",
          courierLabel: null,
          payout: courierPayout(place.fee),
        };
        set({
          orders: [order, ...get().orders],
          cart: emptyCart,
          seq: seq + 1,
          activeStoreId: place.id,
          screen: { name: "track", id: order.id },
        });
        get().flash(`${code} caiu na ${place.name}`);
        return order.id;
      },
      reorder: (orderId) => {
        const order = get().orders.find((entry) => entry.id === orderId);
        if (!order) return;
        set({
          cart: {
            restaurantId: order.restaurantId,
            coupon: "",
            lines: order.items.map((item) => ({
              lineId: crypto.randomUUID(),
              itemId: item.itemId,
              name: item.name,
              price: item.price,
              qty: item.qty,
              note: item.note,
            })),
          },
          screen: { name: "cart" },
        });
      },
      setOrderStatus: (orderId, status) => {
        set({
          orders: get().orders.map((order) =>
            order.id === orderId ? { ...order, status } : order,
          ),
        });
      },
      claimDelivery: (orderId) => {
        const name = get().courierName.trim() || "Entregador";
        const order = get().orders.find((entry) => entry.id === orderId);
        if (!order || order.status !== "pronto" || order.courierLabel) return;
        set({
          orders: get().orders.map((entry) =>
            entry.id === orderId ? { ...entry, status: "coletado", courierLabel: name } : entry,
          ),
        });
        get().flash(`${order.code} é sua`);
      },
      flash: (message) => {
        if (toastTimer) clearTimeout(toastTimer);
        set({ toast: message });
        toastTimer = setTimeout(() => {
          if (get().toast === message) set({ toast: null });
        }, 2600);
      },
      resetDemo: () => {
        set(freshData());
        get().flash("Demonstração zerada");
      },
    }),
    {
      name: "nexus-delivery-v1",
      skipHydration: true,
      storage: createJSONStorage(() =>
        typeof window === "undefined" ? memoryStorage : window.localStorage,
      ),
      partialize: (state) => ({
        role: state.role,
        screen: state.screen,
        cart: state.cart,
        orders: state.orders,
        favorites: state.favorites,
        unavailable: state.unavailable,
        activeStoreId: state.activeStoreId,
        courierOnline: state.courierOnline,
        profileName: state.profileName,
        address: state.address,
        courierName: state.courierName,
        seq: state.seq,
      }),
    },
  ),
);

export function cartCount(cart: Cart) {
  return cart.lines.reduce((sum, line) => sum + line.qty, 0);
}

export function cartSubtotal(cart: Cart) {
  return cart.lines.reduce((sum, line) => sum + line.price * line.qty, 0);
}
