// ============================================================================
// صفحات المتجر / storefront pages
// ----------------------------------------------------------------------------
// الرئيسية، المنتجات، تفاصيل المنتج، السلة، الدفع، تتبع الطلب، حسابي.
// البيانات كلها بتيجي من الـAPI، والسلة بس محفوظة في المتصفح.
// Home, products, product page, cart, checkout, order tracking and account.
// All data comes from the API; only the cart lives in the browser.
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon, ProductCard, Qty, StatusPill } from '../components';
import { useStore } from '../store';
import { money, statusLabels, statusSteps } from '../data';
import { getProduct, sendReview, trackOrder, customerLogin, customerRegister, customerLogout, customerMe, customerCancel } from '../api';

// ---------------------------------------------------------------------------
// الرئيسية / home page
// ---------------------------------------------------------------------------
export function Home() {
  const { products, categories, settings, loading, loadError } = useStore();
  const best = products.slice(0, 4);
  const whatsapp = (settings && settings.whatsapp) || '';

  if (loadError) {
    return <div className="wrap"><div className="empty"><p>{loadError}</p></div></div>;
  }

  return (
    <div className="wrap">
      <section className="hero">
        <div className="hero-txt">
          <span className="tag-orange">عرض الأسبوع</span>
          <h1>خصم 20% على منظفات الغسيل</h1>
          <p>منظفات، ورقيات، مستحضرات تجميل وأدوات منزلية. اطلب من أقرب فرع ليك والتوصيل خلال يوم واحد.</p>
          <div className="hero-cta">
            <Link className="btn btn-primary" to="/products?cat=wash">اتفرج على العرض</Link>
            <Link className="btn btn-ghost" to="/products">كل المنتجات</Link>
          </div>
        </div>
        <div className="hero-img"><img src="/img/hero.jpg" alt="منتجات السفير" /></div>
      </section>

      <section className="servs">
        <div className="serv"><span className="si"><Icon name="truck" /></span><div><b>توصيل خلال يوم</b><small>حسب المنطقة</small></div></div>
        <div className="serv"><span className="si"><Icon name="wallet" /></span><div><b>كاش عند الاستلام</b><small>أو InstaPay</small></div></div>
        <div className="serv"><span className="si"><Icon name="store" /></span><div><b>استلام من الفرع</b><small>من غير رسوم</small></div></div>
        <div className="serv"><span className="si"><Icon name="wa" /></span><div><b>اطلب على واتساب</b><small>من غير حساب</small></div></div>
      </section>

      <section>
        <div className="sec-head"><h2>الأقسام</h2><Link to="/products">كل الأقسام <Icon name="chev" /></Link></div>
        <div className="cats">
          {categories.map((c) => (
            <Link key={c.id} to={`/products?cat=${c.id}`} className="cat">
              <span className="ci"><Icon name="box" /></span>
              <span>{c.name}</span>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="sec-head"><h2>الأكثر مبيعاً</h2><Link to="/products">الكل <Icon name="chev" /></Link></div>
        {loading ? <p className="muted">جاري التحميل...</p> : <div className="grid4">{best.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
      </section>

      <section>
        <div className="sec-head"><h2>عروض وتخفيضات</h2><Link to="/products">كل العروض <Icon name="chev" /></Link></div>
        <div className="offers">
          <div className="offer"><div><span className="tag-orange">كود خصم</span><h3>10% على أول طلب</h3><p>كود SAFEER10 · لأول طلب من أي فرع</p></div><img src="/img/p4.jpg" alt="" /></div>
          <div className="offer"><div><span className="tag-orange">الورقيات</span><h3>خصم 15% على الورقيات</h3><p>مناديل ومناشف مطبخ لحد آخر الشهر</p></div><img src="/img/p5.jpg" alt="" /></div>
        </div>
      </section>

      {whatsapp && (
        <p className="hint center">للاستفسار: <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">واتساب المحل</a></p>
      )}
    </div>
  );
}

// تطبيع النص العربي للبحث / normalise Arabic text for search
const arNorm = (v) => (v || '')
  .toString()
  .toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
  .replace(/\u0629/g, '\u0647')
  .replace(/\u0649/g, '\u064A')
  .replace(/\s+/g, ' ')
  .trim();

// ---------------------------------------------------------------------------
// كل المنتجات / products list
// ---------------------------------------------------------------------------
export function Products() {
  const { products, categories, loading } = useStore();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const cat = params.get('cat') || '';
  const sort = params.get('sort') || 'popular';

  const list = useMemo(() => {
    let out = products.filter((p) =>
      (!cat || p.cat === cat) &&
      (!q || [p.name, p.brand, p.sku, p.barcode].join(' ').toLowerCase().includes(q.toLowerCase())
        || arNorm([p.name, p.brand, p.sku].join(' ')).includes(arNorm(q))));
    if (sort === 'price-asc') out = [...out].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') out = [...out].sort((a, b) => b.price - a.price);
    if (sort === 'name') out = [...out].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return out;
  }, [products, q, cat, sort]);

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  return (
    <div className="wrap">
      <div className="page-head">
        <h1>{cat ? (categories.find((c) => c.id === cat)?.name || 'كل المنتجات') : 'كل المنتجات'}</h1>
        <span className="muted">{list.length} منتج</span>
      </div>
      <div className="chips">
        <button className={`chip ${!cat ? 'on' : ''}`} onClick={() => set('cat', '')}>الكل</button>
        {categories.map((c) => (
          <button key={c.id} className={`chip ${cat === c.id ? 'on' : ''}`} onClick={() => set('cat', c.id)}>{c.name}</button>
        ))}
      </div>
      <div className="toolbar">
        <label className="sel">
          <Icon name="sort" />
          <select value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="ترتيب">
            <option value="popular">الأكثر مبيعاً</option>
            <option value="price-asc">الأرخص أولاً</option>
            <option value="price-desc">الأغلى أولاً</option>
            <option value="name">الاسم</option>
          </select>
        </label>
        {q && <span className="sel">بحث: {q} <button className="link-btn" onClick={() => set('q', '')}>مسح</button></span>}
      </div>
      {loading ? <p className="muted">جاري التحميل...</p> : list.length === 0 ? (
        <div className="empty"><Icon name="search" /><p>مفيش منتجات بالاسم ده. جرّب كلمة تانية.</p></div>
      ) : (
        <div className="grid4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// صفحة المنتج / product details
// ---------------------------------------------------------------------------
export function ProductDetails() {
  const { id } = useParams();
  const { products, categories, add, wishlist, toggleWish, areaInfo, branch } = useStore();
  const [qty, setQty] = useState(1);
  const [detail, setDetail] = useState(null);
  const [review, setReview] = useState({ name: '', rating: 5, body: '' });
  const [reviewMsg, setReviewMsg] = useState('');
  const [reviewErr, setReviewErr] = useState('');

  const p = products.find((x) => String(x.id) === String(id));

  // بنجيب تفاصيل المنتج والتقييمات من السيرفر / load reviews for this product
  useEffect(() => {
    let alive = true;
    if (!id) return undefined;
    getProduct(id, branch ? branch.id : undefined)
      .then((data) => { if (alive) setDetail(data.product); })
      .catch(() => { if (alive) setDetail(null); });
    return () => { alive = false; };
  }, [id, branch]);

  if (!p) return <div className="wrap"><div className="empty"><p>المنتج مش موجود.</p><Link className="btn btn-primary" to="/products">رجوع للمنتجات</Link></div></div>;

  const stock = p.stock;
  // بنعرض اسم القسم بالعربي بدل الكود الإنجليزي / show the Arabic category name, not the slug
  const catName = (categories.find((c) => c.id === p.cat) || {}).name || p.cat;
  const similar = products.filter((x) => x.id !== p.id && x.cat === p.cat).slice(0, 3);
  const reviews = (detail && detail.reviews) || [];

  const submitReview = async (event) => {
    event.preventDefault();
    setReviewMsg(''); setReviewErr('');
    try {
      await sendReview({ productId: p.id, name: review.name, rating: Number(review.rating), body: review.body });
      setReviewMsg('تم إرسال تقييمك، هيظهر بعد المراجعة');
      setReview({ name: '', rating: 5, body: '' });
    } catch (err) {
      setReviewErr(err.message);
    }
  };

  return (
    <div className="wrap">
      <div className="crumb"><Link to="/products"><Icon name="chev" /> كل المنتجات</Link></div>
      <div className="pdp">
        <div className="pdp-img"><img src={p.img} alt={p.name} /></div>
        <div className="pdp-info">
          <span className="pc-brand">{p.brand}</span>
          <h1>{p.name}</h1>
          <div className="pdp-price">
            <b>{p.price}</b><span>ج.م</span>
            {p.oldPrice && <s>{p.oldPrice}</s>}
            {p.oldPrice && <span className="save">وفّر {p.oldPrice - p.price} ج.م</span>}
          </div>
          <div className={`stock ${stock > 0 ? '' : 'out'}`}>
            <span className="ok"><Icon name={stock > 0 ? 'check' : 'close'} /></span>
            <div>
              <b>{stock > 0 ? `متوفر في ${areaInfo.name}` : `غير متوفر في ${areaInfo.name} حالياً`}</b>
              <small>{stock > 0 ? `${stock} عبوة · التوصيل خلال ${areaInfo.minutes} دقيقة` : 'جرّب منطقة تانية أو تواصل مع الفرع'}</small>
            </div>
          </div>
          <p className="desc">{p.desc}</p>
          <div className="pdp-buy">
            <Qty value={qty} onChange={setQty} />
            <button className="btn btn-primary" onClick={() => add(p.id, qty)} disabled={stock === 0}>
              <Icon name="cart" /> أضف للسلة
            </button>
            <button className={`btn btn-icon ${wishlist.includes(p.id) ? 'on' : ''}`} onClick={() => toggleWish(p.id)} aria-label="المفضلة"><Icon name="heart" /></button>
          </div>
          <dl className="specs">
            <div><dt>البراند</dt><dd>{p.brand}</dd></div>
            <div><dt>الحجم</dt><dd>{p.size}</dd></div>
            <div><dt>القسم</dt><dd>{catName}</dd></div>
            <div><dt>الكود</dt><dd>{p.sku}</dd></div>
            {p.rating && <div><dt>التقييم</dt><dd>{p.rating} من 5 ({p.reviewCount})</dd></div>}
          </dl>
        </div>
      </div>

      <section>
        <div className="sec-head"><h2>تقييمات العملاء</h2></div>
        {reviews.length === 0 ? <p className="muted">مفيش تقييمات لسه.</p> : (
          <div className="card">
            {reviews.map((r) => (
              <div className="line" key={r.id}><span>{r.name} · {r.rating}/5</span><span className="muted">{r.body}</span></div>
            ))}
          </div>
        )}
        <form className="card" onSubmit={submitReview}>
          <h3>اكتب تقييمك</h3>
          <div className="field"><label htmlFor="rname">الاسم</label><input id="rname" value={review.name} onChange={(e) => setReview({ ...review, name: e.target.value })} required /></div>
          <div className="field"><label htmlFor="rrating">التقييم</label>
            <select id="rrating" value={review.rating} onChange={(e) => setReview({ ...review, rating: e.target.value })}>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} من 5</option>)}
            </select>
          </div>
          <div className="field"><label htmlFor="rbody">التعليق</label><input id="rbody" value={review.body} onChange={(e) => setReview({ ...review, body: e.target.value })} /></div>
          {reviewMsg && <p className="hint ok">{reviewMsg}</p>}
          {reviewErr && <p className="hint bad">{reviewErr}</p>}
          <button className="btn btn-primary" type="submit">إرسال التقييم</button>
        </form>
      </section>

      {similar.length > 0 && (
        <section>
          <div className="sec-head"><h2>منتجات مشابهة</h2></div>
          <div className="grid4">{similar.map((s) => <ProductCard key={s.id} p={s} />)}</div>
        </section>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// السلة / cart
// ---------------------------------------------------------------------------
export function Cart() {
  const { totals, setQty, remove, coupon, setCoupon, areaInfo } = useStore();
  if (totals.lines.length === 0) {
    return (
      <div className="wrap">
        <div className="empty"><Icon name="cart" /><p>السلة فاضية.</p><Link className="btn btn-primary" to="/products">اتفرج على المنتجات</Link></div>
      </div>
    );
  }
  return (
    <div className="wrap">
      <div className="page-head"><h1>السلة ({totals.count})</h1></div>
      <div className="cart-layout">
        <div className="cart-lines">
          {totals.lines.map((line) => (
            <div className="ci" key={line.id}>
              <img src={line.product.img} alt={line.product.name} />
              <div className="ci-mid">
                <Link to={`/product/${line.id}`} className="ci-name">{line.product.name}</Link>
                <span className="muted small">{line.product.brand} · {line.product.size}</span>
                <div className="ci-row">
                  <div className="price"><b>{line.product.price}</b><span className="cur">ج.م</span></div>
                  <Qty value={line.qty} onChange={(v) => setQty(line.id, v)} />
                </div>
              </div>
              <button className="ci-x" onClick={() => remove(line.id)} aria-label="حذف"><Icon name="trash" /></button>
            </div>
          ))}
        </div>
        <aside className="summary">
          <h3>ملخص الطلب</h3>
          <div className="coupon">
            <input value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="عندك كود خصم؟" />
            <span className="sel">{coupon.trim().toUpperCase() === 'SAFEER10' ? 'اتطبق' : 'جرب SAFEER10'}</span>
          </div>
          <div className="line"><span>المجموع</span><span>{money(totals.subtotal)}</span></div>
          {totals.discount > 0 && <div className="line ok"><span>الخصم</span><span>- {money(totals.discount)}</span></div>}
          <div className="line"><span>التوصيل لـ{areaInfo.name}</span><span>{money(totals.fee)}</span></div>
          <div className="line total"><span>الإجمالي</span><b>{money(totals.total)}</b></div>
          <Link className="btn btn-primary wide" to="/checkout">إتمام الطلب</Link>
          <Link className="link-center" to="/products">أو كمّل تسوق</Link>
        </aside>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// إتمام الطلب / checkout
// ---------------------------------------------------------------------------
export function Checkout() {
  const { totals, placeOrder, area, setArea, areaInfo, areas } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', phone: '', address: '', notes: '' });
  const [method, setMethod] = useState('delivery');
  const [payment, setPayment] = useState('cod');
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const [sending, setSending] = useState(false);
  const [serverError, setServerError] = useState('');

  const validate = (values) => {
    const err = {};
    if (values.name.trim().length < 3) err.name = 'اكتب الاسم بالكامل';
    if (!/^01[0-9]{9}$/.test(values.phone.replace(/\s/g, ''))) err.phone = 'رقم موبايل مصري 11 رقم يبدأ بـ 01';
    if (method === 'delivery' && values.address.trim().length < 8) err.address = 'اكتب العنوان بالتفصيل (شارع، عمارة، دور)';
    return err;
  };

  const update = (key, value) => {
    const next = { ...form, [key]: value };
    setForm(next);
    if (touched[key]) setErrors((prev) => ({ ...prev, [key]: validate(next)[key] }));
  };

  const blur = (key) => {
    setTouched((t) => ({ ...t, [key]: true }));
    setErrors((prev) => ({ ...prev, [key]: validate(form)[key] }));
  };

  if (totals.lines.length === 0) {
    return <div className="wrap"><div className="empty"><p>السلة فاضية، ضيف منتجات الأول.</p><Link className="btn btn-primary" to="/products">المنتجات</Link></div></div>;
  }

  const fee = method === 'pickup' ? 0 : areaInfo.fee;
  const total = totals.subtotal - totals.discount + fee;

  const submit = async (event) => {
    event.preventDefault();
    const err = validate(form);
    setTouched({ name: true, phone: true, address: true });
    setErrors(err);
    if (Object.keys(err).length) return;
    setSending(true);
    setServerError('');
    try {
      const order = await placeOrder({ ...form, method, payment });
      // بنحفظ رقم الموبايل عشان صفحة التتبع تقدر تجيب الطلب
      sessionStorage.setItem(`elsafeer_phone_${order.order_no}`, form.phone.replace(/\s/g, ''));
      navigate(`/track/${order.order_no}`);
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="wrap">
      <div className="page-head"><h1>إتمام الطلب</h1></div>
      <div className="steps"><span className="on">بياناتك</span><span className="on">التوصيل</span><span>الدفع</span></div>
      <form className="checkout" onSubmit={submit} noValidate>
        <div className="checkout-main">
          <section className="card">
            <h3><Icon name="user" /> بيانات التوصيل</h3>
            <div className="field"><label htmlFor="name">الاسم</label><input id="name" value={form.name} onChange={(e) => update('name', e.target.value)} onBlur={() => blur('name')} placeholder="كريم محمد" aria-invalid={!!errors.name} />{errors.name && <span className="err">{errors.name}</span>}</div>
            <div className="field"><label htmlFor="phone">رقم الموبايل</label><input id="phone" value={form.phone} onChange={(e) => update('phone', e.target.value)} onBlur={() => blur('phone')} placeholder="01012345678" inputMode="tel" aria-invalid={!!errors.phone} />{errors.phone && <span className="err">{errors.phone}</span>}</div>
            <div className="field"><label htmlFor="area">المنطقة</label>
              <select id="area" value={area} onChange={(e) => setArea(e.target.value)}>
                {areas.map((a) => <option key={a.id} value={a.id}>{a.name} — التوصيل {a.fee} ج.م · خلال {a.minutes} دقيقة</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="address">العنوان بالتفصيل</label><input id="address" value={form.address} onChange={(e) => update('address', e.target.value)} onBlur={() => blur('address')} placeholder="شارع، عمارة، دور" aria-invalid={!!errors.address} />{errors.address && <span className="err">{errors.address}</span>}</div>
            <div className="field"><label htmlFor="notes">ملاحظات للمندوب (اختياري)</label><input id="notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder="كلمني قبل ما توصل بـ10 دقايق" /></div>
          </section>

          <section className="card">
            <h3><Icon name="truck" /> طريقة الاستلام</h3>
            <div className="seg">
              <button type="button" className={method === 'delivery' ? 'on' : ''} onClick={() => setMethod('delivery')}>توصيل للعنوان<small>{areaInfo.fee} ج.م · خلال {areaInfo.minutes} دقيقة</small></button>
              <button type="button" className={method === 'pickup' ? 'on' : ''} onClick={() => setMethod('pickup')}>استلام من الفرع<small>مجاناً · النهاردة</small></button>
            </div>
            <h3><Icon name="wallet" /> طريقة الدفع</h3>
            <div className="pays">
              <button type="button" className={`pay ${payment === 'cod' ? 'on' : ''}`} onClick={() => setPayment('cod')}>
                <span className="pi"><Icon name="wallet" /></span>
                <span><b>كاش عند الاستلام</b><small>تدفع للمندوب لما الطلب يوصلك</small></span>
                <span className="radio" />
              </button>
              <button type="button" className={`pay ${payment === 'instapay' ? 'on' : ''}`} onClick={() => setPayment('instapay')}>
                <span className="pi"><Icon name="card" /></span>
                <span><b>InstaPay</b><small>تحوّل وتبعتلنا صورة التحويل، وبنراجعها قبل التأكيد</small></span>
                <span className="radio" />
              </button>
            </div>
          </section>
        </div>

        <aside className="summary">
          <h3>ملخص الطلب</h3>
          {totals.lines.map((line) => (
            <div className="line" key={line.id}><span>{line.product.name} × {line.qty}</span><span>{money(line.line)}</span></div>
          ))}
          {totals.discount > 0 && <div className="line ok"><span>الخصم</span><span>- {money(totals.discount)}</span></div>}
          <div className="line"><span>{method === 'pickup' ? 'استلام من الفرع' : 'التوصيل'}</span><span>{money(fee)}</span></div>
          <div className="line total"><span>الإجمالي</span><b>{money(total)}</b></div>
          {serverError && <p className="hint bad">{serverError}</p>}
          <button className="btn btn-primary wide" type="submit" disabled={sending}>{sending ? 'جاري الإرسال...' : 'تأكيد الطلب'}</button>
          <p className="hint">الطلب بيتأكد من الفرع، والمخزون بيتخصم وقت التأكيد.</p>
        </aside>
      </form>
    </div>
  );
}

// ---------------------------------------------------------------------------
// تتبع الطلب / order tracking
// ---------------------------------------------------------------------------
export function Track() {
  const { orderNo } = useParams();
  const { settings } = useStore();
  const [order, setOrder] = useState(null);
  const [number, setNumber] = useState(orderNo || '');
  const [phone, setPhone] = useState(() => (orderNo ? sessionStorage.getItem(`elsafeer_phone_${orderNo}`) || '' : ''));
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async (orderValue, phoneValue) => {
    setLoading(true);
    setError('');
    try {
      const data = await trackOrder(orderValue, phoneValue);
      setOrder(data.order);
    } catch (err) {
      setOrder(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (orderNo && phone) load(orderNo, phone);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNo]);

  const submit = (event) => {
    event.preventDefault();
    if (number && phone) load(number, phone);
  };

  const activeIndex = order ? Math.max(0, statusSteps.findIndex((s) => s.key === order.status)) : 0;

  return (
    <div className="wrap">
      <div className="page-head"><h1>تتبع الطلب</h1></div>
      <form className="card" onSubmit={submit}>
        <h3><Icon name="box" /> اكتب رقم الطلب والموبايل</h3>
        <div className="field"><label htmlFor="orderNo">رقم الطلب</label>
          <input id="orderNo" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="ES-2026-0001" />
        </div>
        <div className="field"><label htmlFor="trackPhone">الموبايل</label><input id="trackPhone" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="01012345678" inputMode="tel" /></div>
        <button className="btn btn-primary" type="submit" disabled={loading}>{loading ? 'جاري البحث...' : 'اعرض الطلب'}</button>
        {error && <p className="hint bad">{error}</p>}
      </form>

      {order && (
        <div className="track">
          <div className="track-main">
            <div className="card">
              <div className="track-top">
                <div><span className="muted small">رقم الطلب</span><b className="mono">{order.orderNo}</b></div>
                <StatusPill status={order.status} />
              </div>
              <div className="tl">
                {statusSteps.map((step, index) => (
                  <div key={step.key} className={`tli ${index <= activeIndex ? 'done' : ''} ${index === activeIndex ? 'now' : ''}`}>
                    <span className="pt"><Icon name={index < activeIndex ? 'check' : 'box'} /></span>
                    <div><b>{step.label}</b><small>{step.note}</small></div>
                  </div>
                ))}
              </div>
            </div>
            <div className="card">
              <h3><Icon name="box" /> تفاصيل الطلب</h3>
              {order.items.map((item) => (
                <div className="line" key={item.variantId || item.name}><span>{item.name} × {item.qty}</span><span>{money(item.lineTotal)}</span></div>
              ))}
              <div className="line"><span>التوصيل</span><span>{money(order.fee)}</span></div>
              <div className="line total"><span>الإجمالي</span><b>{money(order.total)}</b></div>
              <div className="line"><span>الدفع</span><span>{order.payment === 'instapay' ? 'InstaPay' : 'كاش عند الاستلام'}</span></div>
              <div className="line"><span>العنوان</span><span>{order.area} · {order.address}</span></div>
              {order.driver && <div className="line"><span>المندوب</span><span>{order.driver}</span></div>}
            </div>
          </div>
          <aside className="summary">
            <h3>محتاج مساعدة؟</h3>
            <p className="muted small">كلّم المحل على واتساب وهنرد عليك.</p>
            {settings && settings.whatsapp && (
              <a className="btn btn-wa wide" href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noreferrer"><Icon name="wa" /> تواصل مع المحل</a>
            )}
            <Link className="link-center" to="/account">كل طلباتي</Link>
          </aside>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// حسابي / customer account
// ---------------------------------------------------------------------------
export function Account() {
  const { products, wishlist } = useStore();
  const [me, setMe] = useState(null);
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ name: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState('orders');

  const loadMe = () => customerMe().then((data) => setMe(data)).catch(() => setMe(null));

  useEffect(() => { loadMe(); }, []);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await customerRegister(form);
      else await customerLogin({ phone: form.phone, password: form.password });
      await loadMe();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => { await customerLogout(); setMe(null); };

  const cancel = async (id) => {
    setError('');
    try {
      await customerCancel(id);
      await loadMe();
    } catch (err) {
      setError(err.message);
    }
  };

  const wish = products.filter((p) => wishlist.includes(p.id));
  const customer = me && me.customer;

  return (
    <div className="wrap">
      <div className="prof">
        <div className="av">{customer ? customer.name.slice(0, 1) : '؟'}</div>
        <div>
          <h1>{customer ? customer.name : 'حسابي'}</h1>
          <span>{customer ? customer.phone : 'سجل دخولك تشوف طلباتك'}</span>
        </div>
        {customer && <button className="link-btn" onClick={logout}>خروج</button>}
      </div>

      {!customer && (
        <form className="card" onSubmit={submit}>
          <h3>{mode === 'register' ? 'حساب جديد' : 'تسجيل الدخول'}</h3>
          {mode === 'register' && (
            <div className="field"><label htmlFor="cname">الاسم</label><input id="cname" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          )}
          <div className="field"><label htmlFor="cphone">الموبايل</label><input id="cphone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" required /></div>
          <div className="field"><label htmlFor="cpass">الباسورد</label><input id="cpass" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>
          {error && <p className="hint bad">{error}</p>}
          <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? '...' : (mode === 'register' ? 'إنشاء الحساب' : 'دخول')}</button>
          <button type="button" className="link-btn" onClick={() => setMode(mode === 'register' ? 'login' : 'register')}>
            {mode === 'register' ? 'عندك حساب؟ سجل دخول' : 'معندكش حساب؟ اعمل واحد'}
          </button>
        </form>
      )}

      {customer && (
        <>
          <div className="tabs">
            <button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>طلباتي</button>
            <button className={tab === 'address' ? 'on' : ''} onClick={() => setTab('address')}>العناوين</button>
            <button className={tab === 'wish' ? 'on' : ''} onClick={() => setTab('wish')}>المفضلة</button>
          </div>
          {error && <p className="hint bad">{error}</p>}
          {tab === 'orders' && (
            <div className="ord-list">
              {me.orders.length === 0 && <p className="muted">مفيش طلبات لسه.</p>}
              {me.orders.map((order) => (
                <div className="ord" key={order.id}>
                  <div className="ord-top"><b>{order.orderNo}</b><StatusPill status={order.status} /></div>
                  <div className="ord-meta"><span>{money(order.total)}</span><span>{statusLabels[order.status] || order.status}</span></div>
                  <div className="ord-actions">
                    <Link to={`/track/${order.orderNo}`} className="link-btn">تتبع</Link>
                    {['pending', 'confirmed', 'preparing', 'payment_review', 'whatsapp'].includes(order.status) && (
                      <button className="link-btn bad" onClick={() => cancel(order.id)}>إلغاء الطلب</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {tab === 'address' && (
            <div className="card">
              <h3><Icon name="pin" /> عناويني</h3>
              {me.addresses.length === 0 ? <p className="muted">مفيش عناوين محفوظة.</p> : me.addresses.map((a) => (
                <p className="muted" key={a.id}>{a.label ? `${a.label} · ` : ''}{a.area || ''} · {a.address}</p>
              ))}
            </div>
          )}
          {tab === 'wish' && (
            wish.length ? <div className="grid4">{wish.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <div className="empty"><p>مفيش منتجات في المفضلة.</p></div>
          )}
        </>
      )}
    </div>
  );
}
