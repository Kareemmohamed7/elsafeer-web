import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { products, seedOrders, areas } from './data';

const StoreCtx = createContext(null);

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => read('elsafeer_cart', []));
  const [orders, setOrders] = useState(() => read('elsafeer_orders', seedOrders));
  const [area, setArea] = useState(() => read('elsafeer_area', 'shibin'));
  const [coupon, setCoupon] = useState(() => read('elsafeer_coupon', ''));
  const [wishlist, setWishlist] = useState(() => read('elsafeer_wishlist', ['p3']));

  useEffect(() => { localStorage.setItem('elsafeer_cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem('elsafeer_orders', JSON.stringify(orders)); }, [orders]);
  useEffect(() => { localStorage.setItem('elsafeer_area', JSON.stringify(area)); }, [area]);
  useEffect(() => { localStorage.setItem('elsafeer_coupon', JSON.stringify(coupon)); }, [coupon]);
  useEffect(() => { localStorage.setItem('elsafeer_wishlist', JSON.stringify(wishlist)); }, [wishlist]);

  const add = (id, qty = 1) =>
    setCart((c) => {
      const found = c.find((i) => i.id === id);
      if (found) return c.map((i) => (i.id === id ? { ...i, qty: i.qty + qty } : i));
      return [...c, { id, qty }];
    });

  const setQty = (id, qty) =>
    setCart((c) => (qty <= 0 ? c.filter((i) => i.id !== id) : c.map((i) => (i.id === id ? { ...i, qty } : i))));

  const remove = (id) => setCart((c) => c.filter((i) => i.id !== id));
  const clear = () => setCart([]);
  const toggleWish = (id) =>
    setWishlist((w) => (w.includes(id) ? w.filter((x) => x !== id) : [...w, id]));

  const areaInfo = areas.find((a) => a.id === area) || areas[0];

  const totals = useMemo(() => {
    const lines = cart.map((i) => {
      const p = products.find((x) => x.id === i.id);
      return { ...i, product: p, line: p ? p.price * i.qty : 0 };
    });
    const subtotal = lines.reduce((s, l) => s + l.line, 0);
    const discount = coupon.trim().toUpperCase() === 'SAFEER10' ? Math.round(subtotal * 0.1) : 0;
    const fee = cart.length ? areaInfo.fee : 0;
    return { lines, subtotal, discount, fee, total: subtotal - discount + fee, count: cart.reduce((s, i) => s + i.qty, 0) };
  }, [cart, coupon, areaInfo]);

  const placeOrder = (payload) => {
    const id = `ES-2026-0${149 + orders.filter((o) => o.id.startsWith('ES-2026-0')).length - 148}`;
    const order = {
      id,
      name: payload.name,
      phone: payload.phone,
      area: areaInfo.name,
      address: payload.address,
      branch: areaInfo.name === 'منوف' ? 'منوف' : 'شبين الكوم',
      items: cart.map((i) => ({ id: i.id, qty: i.qty })),
      subtotal: totals.subtotal,
      fee: payload.method === 'pickup' ? 0 : totals.fee,
      total: totals.subtotal - totals.discount + (payload.method === 'pickup' ? 0 : totals.fee),
      payment: payload.payment === 'instapay' ? 'InstaPay' : 'كاش عند الاستلام',
      status: payload.payment === 'instapay' ? 'payment_review' : 'confirmed',
      driver: '',
      createdAt: new Date().toISOString(),
      method: payload.method,
    };
    setOrders((o) => [order, ...o]);
    clear();
    setCoupon('');
    return order;
  };

  const updateOrder = (id, patch) =>
    setOrders((os) => os.map((o) => (o.id === id ? { ...o, ...patch } : o)));

  const value = {
    cart, add, setQty, remove, clear, totals, area, setArea, areaInfo,
    coupon, setCoupon, orders, placeOrder, updateOrder,
    wishlist, toggleWish,
  };
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);
