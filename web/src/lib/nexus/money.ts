import type { OrderStatus, PayMethod } from "./types";

export function brl(cents: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(cents / 100);
}

export function courierPayout(fee: number) {
  return fee;
}

export function platformCut(subtotal: number) {
  return Math.round(subtotal * 0.12);
}

export function storeNet(subtotal: number) {
  return subtotal - platformCut(subtotal);
}

export type Quote = {
  code: string;
  discount: number;
  feeDue: number;
  total: number;
  error: string | null;
};

export function priceQuote(subtotal: number, fee: number, couponRaw: string): Quote {
  const code = couponRaw.trim().toUpperCase();
  if (!code) {
    return { code: "", discount: 0, feeDue: fee, total: subtotal + fee, error: null };
  }
  let discount = 0;
  let feeDue = fee;
  let error: string | null = null;
  if (code === "NEXUS10") {
    if (subtotal < 2500) error = "NEXUS10 vale a partir de R$ 25";
    else discount = Math.round(subtotal * 0.1);
  } else if (code === "QUEIMA") {
    if (subtotal < 4000) error = "QUEIMA vale a partir de R$ 40";
    else discount = 800;
  } else if (code === "FRETE0") {
    if (subtotal < 5000) error = "FRETE0 vale a partir de R$ 50";
    else feeDue = 0;
  } else {
    error = "Cupom não reconhecido";
  }
  if (error) {
    return { code, discount: 0, feeDue: fee, total: subtotal + fee, error };
  }
  return {
    code,
    discount,
    feeDue,
    total: Math.max(0, subtotal - discount) + feeDue,
    error: null,
  };
}

export const STATUS_LABEL: Record<OrderStatus, string> = {
  novo: "Novo",
  preparando: "Na cozinha",
  pronto: "Pronto",
  coletado: "A caminho",
  entregue: "Entregue",
  cancelado: "Cancelado",
};

export const PAY_LABEL: Record<PayMethod, string> = {
  pix: "Pix",
  cartao: "Cartão",
  dinheiro: "Dinheiro",
};

export function dueNow(total: number, tip: number, saldo: number, useSaldo: boolean) {
  const gross = Math.max(0, total + tip);
  const saldoUsed = useSaldo ? Math.min(Math.max(0, saldo), gross) : 0;
  return { saldoUsed, pay: gross - saldoUsed };
}

export function isLate(createdAt: number, etaMax: number, now: number) {
  return now - createdAt > etaMax * 60 * 1000;
}

export function isOpen(closes: string, now: Date) {
  const [hour, minute] = closes.split(":").map(Number);
  const close = hour * 60 + (minute || 0);
  const cur = now.getHours() * 60 + now.getMinutes();
  const opens = 11 * 60;
  if (close <= 6 * 60) return cur >= opens || cur < close;
  return cur >= opens && cur < close;
}

export function ago(at: number, now: number) {
  const min = Math.max(0, Math.round((now - at) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `há ${h} h`;
  return `há ${Math.round(h / 24)} d`;
}
