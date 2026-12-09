import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Icon, ProductCard, Qty, StatusPill } from '../components';
import { useStore } from '../store';
import { areas, categories, money, products, statusSteps } from '../data';

export function Home() {
  const best = products.slice(0, 4);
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
        <div className="grid4">{best.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      </section>

      <section>
        <div className="sec-head"><h2>عروض وتخفيضات</h2><Link to="/products">كل العروض <Icon name="chev" /></Link></div>
        <div className="offers">
          <div className="offer"><div><span className="tag-orange">كود خصم</span><h3>10% على أول طلب</h3><p>كود SAFEER10 · لأول طلب من أي فرع</p></div><img src="/img/p4.jpg" alt="" /></div>
          <div className="offer"><div><span className="tag-orange">الورقيات</span><h3>خصم 15% على الورقيات</h3><p>مناديل ومناشف مطبخ لحد آخر الشهر</p></div><img src="/img/p5.jpg" alt="" /></div>
        </div>
      </section>
    </div>
  );
}


const arNorm = (v) => (v || '')
  .toString()
  .toLowerCase()
  .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
  .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
  .replace(/\u0629/g, '\u0647')
  .replace(/\u0649/g, '\u064A')
  .replace(/\s+/g, ' ')
  .trim();

export function Products() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const cat = params.get('cat') || '';
  const sort = params.get('sort') || 'popular';

  const list = useMemo(() => {
    let out = products.filter((p) =>
      (!cat || p.cat === cat) &&
      (!q || [p.name, p.brand, p.sku].join(' ').toLowerCase().includes(q.toLowerCase()) || arNorm([p.name, p.brand, p.sku].join(' ')).includes(arNorm(q)))
    );
    if (sort === 'price-asc') out = [...out].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') out = [...out].sort((a, b) => b.price - a.price);
    if (sort === 'name') out = [...out].sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    return out;
  }, [q, cat, sort]);

  const set = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v); else next.delete(k);
    setParams(next, { replace: true });
  };

  return (
    <div className="wrap">
      <div className="page-head">
        <h1>{cat ? categories.find((c) => c.id === cat)?.name : 'كل المنتجات'}</h1>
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
      {list.length === 0 ? (
        <div className="empty"><Icon name="search" /><p>مفيش منتجات بالاسم ده. جرّب كلمة تانية.</p></div>
      ) : (
        <div className="grid4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
      )}
    </div>
  );
}

export function ProductDetails() {
  const { id } = useParams();
  const { add, wishlist, toggleWish, areaInfo } = useStore();
  const [qty, setQty] = useState(1);
  const p = products.find((x) => x.id === id);
  if (!p) return <div className="wrap"><div className="empty"><p>المنتج مش موجود.</p><Link className="btn btn-primary" to="/products">رجوع للمنتجات</Link></div></div>;
  const branchKey = areaInfo.name === 'منوف' ? 'menouf' : 'shibin';
  const stock = p.stock[branchKey];
  const similar = products.filter((x) => x.id !== p.id && x.cat === p.cat).slice(0, 3);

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
            <div><dt>القسم</dt><dd>{categories.find((c) => c.id === p.cat)?.name}</dd></div>
            <div><dt>الكود</dt><dd>{p.sku}</dd></div>
          </dl>
        </div>
      </div>
      {similar.length > 0 && (
        <section>
          <div className="sec-head"><h2>منتجات مشابهة</h2></div>
          <div className="grid4">{similar.map((s) => <ProductCard key={s.id} p={s} />)}</div>
        </section>
      )}
    </div>
  );
}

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
          {totals.lines.map((l) => (
            <div className="ci" key={l.id}>
              <img src={l.product.img} alt={l.product.name} />
              <div className="ci-mid">
                <Link to={`/product/${l.id}`} className="ci-name">{l.product.name}</Link>
                <span className="muted small">{l.product.brand} · {l.product.size}</span>
                <div className="ci-row">
                  <div className="price"><b>{l.product.price}</b><span className="cur">ج.م</span></div>
                  <Qty value={l.qty} onChange={(v) => setQty(l.id, v)} />
                </div>
              </div>
              <button className="ci-x" onClick={() => remove(l.id)} aria-label="حذف"><Icon name="trash" /></button>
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

export function Checkout() {
  const { totals, placeOrder, area, setArea, areaInfo } = useStore();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', phone: '', address: '', notes: '' });
  const [method, setMethod] = useState('delivery');
  const [payment, setPayment] = useState('cod');
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});

  const validate = (f) => {
    const err = {};
    if (f.name.trim().length < 3) err.name = 'اكتب الاسم بالكامل';
    if (!/^01[0-9]{9}$/.test(f.phone.replace(/\s/g, ''))) err.phone = 'رقم موبايل مصري 11 رقم يبدأ بـ 01';
    if (f.address.trim().length < 8) err.address = 'اكتب العنوان بالتفصيل (شارع، عمارة، دور)';
    return err;
  };

  const update = (k, v) => {
    const next = { ...form, [k]: v };
    setForm(next);
    if (touched[k]) setErrors((prev) => ({ ...prev, [k]: validate(next)[k] }));
  };

  const blur = (k) => {
    setTouched((t) => ({ ...t, [k]: true }));
    setErrors((prev) => ({ ...prev, [k]: validate(form)[k] }));
  };

  if (totals.lines.length === 0) {
    return <div className="wrap"><div className="empty"><p>السلة فاضية، ضيف منتجات الأول.</p><Link className="btn btn-primary" to="/products">المنتجات</Link></div></div>;
  }

  const fee = method === 'pickup' ? 0 : areaInfo.fee;
  const total = totals.subtotal - totals.discount + fee;

  const submit = (e) => {
    e.preventDefault();
    const err = validate(form);
    setTouched({ name: true, phone: true, address: true });
    setErrors(err);
    if (Object.keys(err).length) return;
    const order = placeOrder({ ...form, method, payment });
    nav(`/track/${order.id}`);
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
                <span><b>InstaPay</b><small>تحوّل وترفع صورة الإيصال، وبنراجعها قبل التأكيد</small></span>
                <span className="radio" />
              </button>
            </div>
          </section>
        </div>

        <aside className="summary">
          <h3>ملخص الطلب</h3>
          {totals.lines.map((l) => (
            <div className="line" key={l.id}><span>{l.product.name} × {l.qty}</span><span>{money(l.line)}</span></div>
          ))}
          {totals.discount > 0 && <div className="line ok"><span>الخصم</span><span>- {money(totals.discount)}</span></div>}
          <div className="line"><span>{method === 'pickup' ? 'استلام من الفرع' : 'التوصيل'}</span><span>{money(fee)}</span></div>
          <div className="line total"><span>الإجمالي</span><b>{money(total)}</b></div>
          <button className="btn btn-primary wide" type="submit">تأكيد الطلب</button>
          <p className="hint">هيوصلك تأكيد على نفس رقم الموبايل. الدفع عند الاستلام أو تحويل InstaPay بمراجعة.</p>
        </aside>
      </form>
    </div>
  );
}

export function Track() {
  const { id } = useParams();
  const { orders } = useStore();
  const order = id ? orders.find((o) => o.id === id) : orders[0];
  if (!order) {
    return <div className="wrap"><div className="empty"><p>مفيش طلب بالرقم ده.</p><Link className="btn btn-primary" to="/products">المنتجات</Link></div></div>;
  }
  const idx = Math.max(0, statusSteps.findIndex((s) => s.key === order.status));
  const active = ['pending', 'confirmed', 'preparing'].includes(order.status) ? Math.max(idx, 1) : idx;

  return (
    <div className="wrap">
      <div className="page-head"><h1>تتبع الطلب</h1></div>
      <div className="track">
        <div className="track-main">
          <div className="card">
            <div className="track-top">
              <div><span className="muted small">رقم الطلب</span><b className="mono">{order.id}</b></div>
              <StatusPill status={order.status} />
            </div>
            <div className="tl">
              {statusSteps.map((s, i) => (
                <div key={s.key} className={`tli ${i <= active ? 'done' : ''} ${i === active ? 'now' : ''}`}>
                  <span className="pt"><Icon name={i < active ? 'check' : 'box'} /></span>
                  <div><b>{s.label}</b><small>{s.note}</small></div>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <h3><Icon name="box" /> تفاصيل الطلب</h3>
            {order.items.map((it) => {
              const p = products.find((x) => x.id === it.id);
              return <div className="line" key={it.id}><span>{p ? p.name : it.id} × {it.qty}</span><span>{money((p ? p.price : 0) * it.qty)}</span></div>;
            })}
            <div className="line"><span>التوصيل</span><span>{money(order.fee)}</span></div>
            <div className="line total"><span>الإجمالي</span><b>{money(order.total)}</b></div>
            <div className="line"><span>الدفع</span><span>{order.payment}</span></div>
            <div className="line"><span>العنوان</span><span>{order.area} · {order.address}</span></div>
            {order.driver && <div className="line"><span>المندوب</span><span>{order.driver}</span></div>}
          </div>
        </div>
        <aside className="summary">
          <h3>محتاج مساعدة؟</h3>
          <p className="muted small">كلّم الفرع اللي بيجهّز طلبك على واتساب وهنرد عليك.</p>
          <a className="btn btn-wa wide" href="https://wa.me/201000000001" target="_blank" rel="noreferrer"><Icon name="wa" /> تواصل مع الفرع</a>
          <Link className="link-center" to="/account">كل طلباتي</Link>
        </aside>
      </div>
    </div>
  );
}

export function Account() {
  const { orders, wishlist } = useStore();
  const [tab, setTab] = useState('orders');
  const wish = products.filter((p) => wishlist.includes(p.id));
  return (
    <div className="wrap">
      <div className="prof">
        <div className="av">ك م</div>
        <div><h1>كريم محمد</h1><span>010 6864 2659 · شبين الكوم</span></div>
      </div>
      <div className="tabs">
        <button className={tab === 'orders' ? 'on' : ''} onClick={() => setTab('orders')}>طلباتي</button>
        <button className={tab === 'address' ? 'on' : ''} onClick={() => setTab('address')}>العناوين</button>
        <button className={tab === 'wish' ? 'on' : ''} onClick={() => setTab('wish')}>المفضلة</button>
      </div>
      {tab === 'orders' && (
        <div className="ord-list">
          {orders.map((o) => (
            <Link to={`/track/${o.id}`} className="ord" key={o.id}>
              <div className="ord-top"><b>{o.id}</b><StatusPill status={o.status} /></div>
              <div className="ord-meta"><span>{o.area}</span><span>{money(o.total)}</span><span>{o.items.length} منتجات</span></div>
              <div className="ord-items">{o.items.slice(0, 4).map((it) => { const p = products.find((x) => x.id === it.id); return p ? <img key={it.id} src={p.img} alt="" /> : null; })}</div>
            </Link>
          ))}
        </div>
      )}
      {tab === 'address' && (
        <div className="card"><h3><Icon name="pin" /> عناويني</h3><p className="muted">شبين الكوم · شارع جمال عبد الناصر، عمارة 12، الدور 3</p><p className="muted">منوف · ميدان الساعة، عمارة 4</p></div>
      )}
      {tab === 'wish' && (
        wish.length ? <div className="grid4">{wish.map((p) => <ProductCard key={p.id} p={p} />)}</div> : <div className="empty"><p>مفيش منتجات في المفضلة.</p></div>
      )}
    </div>
  );
}
