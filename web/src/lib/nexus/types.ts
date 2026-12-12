export type Role = "cliente" | "loja" | "entregador";

export type PayMethod = "pix" | "cartao" | "dinheiro";

export type OrderStatus =
  | "novo"
  | "preparando"
  | "pronto"
  | "coletado"
  | "entregue"
  | "cancelado";

export type Screen =
  | { name: "home" }
  | { name: "search" }
  | { name: "restaurant"; id: string; from: "home" | "search" }
  | { name: "cart" }
  | { name: "checkout" }
  | { name: "track"; id: string }
  | { name: "orders" }
  | { name: "account" }
  | { name: "fila" }
  | { name: "cardapio" }
  | { name: "caixa" }
  | { name: "radar" }
  | { name: "ganhos" };

export type MenuItem = {
  id: string;
  name: string;
  detail: string;
  price: number;
  popular?: boolean;
};

export type Restaurant = {
  id: string;
  name: string;
  category: string;
  kitchen: string;
  blurb: string;
  rating: number;
  reviews: number;
  etaMin: number;
  etaMax: number;
  fee: number;
  km: string;
  closes: string;
  image: string;
  items: MenuItem[];
};

export type CartLine = {
  lineId: string;
  itemId: string;
  name: string;
  price: number;
  qty: number;
  note: string;
};

export type Cart = {
  restaurantId: string | null;
  lines: CartLine[];
  coupon: string;
};

export type OrderItem = {
  itemId: string;
  name: string;
  price: number;
  qty: number;
  note: string;
};

export type Order = {
  id: string;
  code: string;
  restaurantId: string;
  items: OrderItem[];
  subtotal: number;
  fee: number;
  discount: number;
  total: number;
  coupon: string | null;
  address: string;
  payment: PayMethod;
  status: OrderStatus;
  createdAt: number;
  mine: boolean;
  customerLabel: string;
  courierLabel: string | null;
  payout: number;
  tip?: number;
  schedule?: string;
  complement?: string;
  dropoff?: string;
  confirmCode?: string | null;
  messages?: ChatMessage[];
  refunded?: number;
  issue?: string | null;
  foodRating?: number | null;
  rideRating?: number | null;
  saldoUsed?: number;
  fulfillment?: "entrega" | "retirada";
  changeFor?: number;
  cancelRequested?: boolean;
};

export type ChatFrom = "cliente" | "loja" | "entregador";

export type IssueKind = "faltou" | "atrasou" | "errado" | "nao-chegou";

export type ChatMessage = {
  id: string;
  from: ChatFrom;
  text: string;
  at: number;
};

export type PendingAdd = {
  restaurantId: string;
  itemId: string;
  qty: number;
  note: string;
};
