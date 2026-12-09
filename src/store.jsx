// ============================================================================
// حالة المتجر / store state
// ----------------------------------------------------------------------------
// بيجيب المنتجات والأقسام والمناطق من السيرفر، وبيحفظ السلة والمفضلة
// والمنطقة في المتصفح عشان تفضل موجودة لو الصفحة اتعملها تحديث.
// Loads the catalog from the API and keeps the cart, wishlist and chosen area
// in the browser so a page refresh does not lose them.
// ============================================================================
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { getCatalog, createOrder } from './api';

const StoreCtx = createContext(null);

// قراءة قيمة محفوظة في المتصفح / read a saved browser value
function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
}

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(() => read('elsafeer_cart', []));
  const [areaId, setAreaId] = useState(() => read('elsafeer_area', null));
  const [coupon, setCoupon] = useState(() => read('elsafeer_coupon', ''));
  const [wishlist, setWishlist] = useState(() => read('elsafeer_wishlist', []));

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [areas, setAreas] = useState([]);
  const [branches, setBranches] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // تحميل بيانات المتجر / load the catalog once on start
  useEffect(() => {
    let alive = true;
    getCatalog()
      .then((data) => {
        if (!alive) return;
        setProducts(data.products || []);
        setCategories((data.categories || []).map((c) => ({ id: c.id, name: c.name_ar })));
        setAreas((data.areas || []).map((a) => ({
          id: a.id, name: a.name_ar, fee: a.fee, minutes: a.eta_minutes || 60, branchId: a.branch_id,
        })));
        setBranches(data.branches || []);
        setSettings(data.settings || {});
        setLoadError('');
      })
      .catch((err) => { if (alive) setLoadError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);

  useEffect(() => { localStorage.setItem('elsafeer_cart', JSON.stringify(cart)); }, [cart]);
  useEffect(() => { localStorage.setItem('elsafeer_coupon', JSON.stringify(coupon)); }, [coupon]);
  useEffect(() => { localStorage.setItem('elsafeer_wishlist', JSON.stringify(wishlist)); }, [wishlist]);
  useEffect(() => { if (areaId !== null) localStorage.setItem('elsafeer_area', JSON.stringify(areaId)); }, [areaId]);

  // المنطقة المختارة، ولو مفيش بناخد أول منطقة / chosen area, default to the first
  const area = areaId || (areas[0] ? areas[0].id : '');
  const areaInfo = areas.find((a) => String(a.id) === String(area)) || areas[0] || { id: '', name: '', fee: 0, minutes: 60 };
  const branch = branches.find((b) => b.id === areaInfo.branchId) || branches[0] || null;

  const add = (id, qty = 1) =>
    setCart((current) => {
      const found = current.find((item) => String(item.id) === String(id));
      if (found) return current.map((item) => (String(item.id) === String(id) ? { ...item, qty: item.qty + qty } : item));
      return [...current, { id, qty }];
    });

  const setQty = (id, qty) =>
    setCart((current) => (qty <= 0
      ? current.filter((item) => String(item.id) !== String(id))
      : current.map((item) => (String(item.id) === String(id) ? { ...item, qty } : item))));

  const remove = (id) => setCart((current) => current.filter((item) => String(item.id) !== String(id)));
  const clear = () => setCart([]);
  const toggleWish = (id) =>
    setWishlist((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  // حساب الإجماليات المعروضة / the totals shown in the cart
  const totals = useMemo(() => {
    // بنشيل أي بند منتجه مش موجود في الكتالوج (مثلاً سلة قديمة اتخزنت قبل كده
    // أو منتج اتشال من المتجر) عشان الصفحة متضربش.
    // Drop any line whose product is not in the catalog (an old saved cart, or a
    // product that was removed) so the cart page never crashes.
    const lines = cart.map((item) => {
      const product = products.find((x) => String(x.id) === String(item.id));
      return { ...item, product, line: product ? product.price * item.qty : 0 };
    }).filter((line) => line.product);
    const subtotal = lines.reduce((sum, line) => sum + line.line, 0);
    const discount = coupon.trim().toUpperCase() === 'SAFEER10' ? Math.round(subtotal * 0.1) : 0;
    const fee = lines.length ? areaInfo.fee : 0;
    return {
      lines,
      subtotal,
      discount,
      fee,
      total: subtotal - discount + fee,
      count: lines.reduce((sum, item) => sum + item.qty, 0),
    };
  }, [cart, coupon, areaInfo, products]);

  // إرسال الطلب للسيرفر / send the order to the server
  // السيرفر بيراجع الأسعار والمخزون ويطلع رقم الطلب.
  const placeOrder = useCallback(async (payload) => {
    const items = cart.map((item) => {
      const product = products.find((x) => String(x.id) === String(item.id));
      return { variantId: product && product.variants && product.variants[0] ? product.variants[0].id : null, qty: item.qty };
    }).filter((item) => item.variantId);

    const result = await createOrder({
      items,
      name: payload.name,
      phone: payload.phone,
      address: payload.address,
      notes: payload.notes,
      areaId: payload.method === 'pickup' ? null : areaInfo.id,
      deliveryMethod: payload.method === 'pickup' ? 'pickup' : 'delivery',
      paymentMethod: payload.payment === 'instapay' ? 'instapay' : 'cash',
      couponCode: coupon.trim() || undefined,
    });

    clear();
    setCoupon('');
    return result.order; // { id, order_no, status, total }
  }, [cart, products, areaInfo, coupon]);

  const value = {
    products, categories, areas, branches, settings, loading, loadError,
    cart, add, setQty, remove, clear, totals,
    area, setArea: setAreaId, areaInfo, branch,
    coupon, setCoupon,
    wishlist, toggleWish,
    placeOrder,
  };

  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export const useStore = () => useContext(StoreCtx);
