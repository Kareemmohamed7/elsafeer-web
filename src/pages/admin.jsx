import { useMemo, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandMark, Icon, StatusPill } from '../components';
import { useStore } from '../store';
import { money, products, statusLabels } from '../data';

export function AdminLayout() {
  return (
    <div className="admin">
      <aside className="aside">
        <Link to="/" className="brand"><BrandMark /><span className="brand-txt"><span className="brand-name">السفير</span><span className="brand-sub">لوحة التحكم</span></span></Link>
        <nav className="snav">
          <NavLink to="/admin" end><Icon name="chart" />لوحة التحكم</NavLink>
          <NavLink to="/admin/orders"><Icon name="box" />الطلبات</NavLink>
          <NavLink to="/admin/products"><Icon name="tag" />المنتجات والمخزون</NavLink>
          <NavLink to="/"><Icon name="store" />المتجر</NavLink>
        </nav>
        <div className="suser"><span className="av">ك</span><div><b>كريم محمد</b><small>مالك المتجر</small></div></div>
      </aside>
      <div className="amain"><Outlet /></div>
    </div>
  );
}

export function Dashboard() {
  const { orders } = useStore();
  const sales = orders.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0);
  const avg = orders.length ? Math.round(sales / orders.length) : 0;
  const review = orders.filter((o) => ['payment_review', 'whatsapp', 'pending'].includes(o.status)).length;
  const low = products.filter((p) => p.stock.shibin < 13 || p.stock.menouf < 13).slice(0, 5);

  return (
    <>
      <div className="atop">
        <div><h1>لوحة التحكم</h1><p className="muted small">آخر تحديث: النهاردة</p></div>
        <div className="atop-r"><span className="sel"><Icon name="store" /> الفرعين</span></div>
      </div>
      <div className="kpis">
        <div className="kpi"><small><Icon name="wallet" /> إجمالي المبيعات</small><b>{sales.toLocaleString('en-US')} <span>ج.م</span></b></div>
        <div className="kpi"><small><Icon name="box" /> عدد الطلبات</small><b>{orders.length}</b></div>
        <div className="kpi"><small><Icon name="tag" /> متوسط الطلب</small><b>{avg.toLocaleString('en-US')} <span>ج.م</span></b></div>
        <div className="kpi"><small><Icon name="card" /> محتاج مراجعة</small><b>{review}</b></div>
      </div>
      <div className="panels">
        <div className="panel">
          <div className="ph"><h3>آخر الطلبات</h3><Link to="/admin/orders">عرض الكل</Link></div>
          <div className="table-wrap"><table className="tbl tbl-dash">
            <thead><tr><th>الطلب</th><th>العميل</th><th>الفرع</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
            <tbody>
              {orders.slice(0, 6).map((o) => (
                <tr key={o.id}><td className="mono">{o.id}</td><td>{o.name}</td><td>{o.branch}</td><td>{money(o.total)}</td><td><StatusPill status={o.status} /></td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <div className="panel">
          <div className="ph"><h3>مخزون قرب يخلص</h3><Link to="/admin/products">المخزون</Link></div>
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>المنتج</th><th>شبين الكوم</th><th>منوف</th></tr></thead>
            <tbody>
              {low.map((p) => (
                <tr key={p.id}><td>{p.name}</td><td className={p.stock.shibin < 13 ? 'bad' : ''}>{p.stock.shibin}</td><td className={p.stock.menouf < 13 ? 'bad' : ''}>{p.stock.menouf}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}

const FILTERS = ['all', 'whatsapp', 'pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'payment_review', 'cancelled'];

export function AdminOrders() {
  const { orders, updateOrder } = useStore();
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState(orders[0]?.id || null);

  const list = useMemo(() => orders.filter((o) =>
    (filter === 'all' || o.status === filter) &&
    (!q || [o.id, o.name, o.phone].join(' ').toLowerCase().includes(q.toLowerCase()))
  ), [orders, filter, q]);

  const order = orders.find((o) => o.id === selected) || list[0];
  const locked = order && ['out_for_delivery', 'delivered', 'cancelled'].includes(order.status);

  return (
    <>
      <div className="atop">
        <div><h1>الطلبات</h1><p className="muted small">{list.length} طلب من {orders.length}</p></div>
        <div className="atop-r">
          <label className="sel"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="رقم الطلب أو العميل" aria-label="بحث" /></label>
        </div>
      </div>
      <div className="chips">
        {FILTERS.map((f) => (
          <button key={f} className={`chip ${filter === f ? 'on' : ''}`} onClick={() => setFilter(f)}>
            {f === 'all' ? 'الكل' : statusLabels[f]}
          </button>
        ))}
      </div>
      <div className="orders-layout">
        <div className="panel table-wrap">
          <table className="tbl">
            <thead><tr><th>الطلب</th><th>العميل</th><th>الفرع</th><th>المندوب</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th></tr></thead>
            <tbody>
              {list.map((o) => (
                <tr key={o.id} className={order && o.id === order.id ? 'sel-row' : ''} onClick={() => setSelected(o.id)}>
                  <td className="mono">{o.id}</td><td>{o.name}</td><td>{o.branch}</td><td>{o.driver || '—'}</td>
                  <td>{money(o.total)}</td><td>{o.payment}</td><td><StatusPill status={o.status} /></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan="7" className="muted">مفيش طلبات بالفلتر ده.</td></tr>}
            </tbody>
          </table>
        </div>
        {order && (
          <aside className="panel order-panel">
            <div className="ph"><h3 className="mono">{order.id}</h3><StatusPill status={order.status} /></div>
            <p className="small">{order.name} · {order.phone}</p>
            <p className="muted small">{order.area} · {order.address}</p>
            {order.driver && <div className="driver-box"><div><b>المندوب: {order.driver}</b><small>خرج بالساعة 3:10 م</small></div><span className="link-btn">تغيير</span></div>}
            <div className="order-items">
              {order.items.map((it) => {
                const p = products.find((x) => x.id === it.id);
                return <div className="line" key={it.id}><span>{p ? p.name : it.id} × {it.qty}</span><span>{money(p ? p.price * it.qty : 0)}</span></div>;
              })}
              <div className="line total"><span>الإجمالي</span><b>{money(order.total)}</b></div>
            </div>
            <div className="order-actions">
              <button className="btn btn-primary" disabled={locked} onClick={() => updateOrder(order.id, { status: 'preparing' })}>تم التجهيز</button>
              <button className="btn btn-ghost" disabled={locked} onClick={() => updateOrder(order.id, { status: 'out_for_delivery', driver: order.driver || 'محمد عبد الله' })}>خرج للتوصيل</button>
              <button className="btn btn-ghost" disabled={locked} onClick={() => updateOrder(order.id, { status: 'delivered' })}>تم التسليم</button>
              <button className="btn btn-danger" disabled={locked} onClick={() => updateOrder(order.id, { status: 'cancelled' })}>إلغاء</button>
            </div>
            <p className="hint">{locked ? 'الطلب مقفول: مينفعش يتعدل بعد ما خرج مع المندوب.' : 'التعديل متاح لحد ما الطلب يخرج مع المندوب، وبعدها يتقفل.'}</p>
          </aside>
        )}
      </div>
    </>
  );
}

export function AdminProducts() {
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const list = products.filter((p) =>
    (cat === 'all' || p.cat === cat) &&
    (!q || [p.name, p.brand, p.barcode, p.sku].join(' ').includes(q))
  );
  return (
    <>
      <div className="atop">
        <div><h1>المنتجات والمخزون</h1><p className="muted small">{products.length} منتج · الباركود فريد لكل حجم</p></div>
        <div className="atop-r">
          <label className="sel wide-sel"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="امسح أو اكتب الباركود" aria-label="بحث بالباركود" /></label>
        </div>
      </div>
      <div className="chips">
        <button className={`chip ${cat === 'all' ? 'on' : ''}`} onClick={() => setCat('all')}>كل الأقسام</button>
        {['wash', 'dish', 'floor', 'paper', 'care', 'home'].map((c) => (
          <button key={c} className={`chip ${cat === c ? 'on' : ''}`} onClick={() => setCat(c)}>
            {{ wash: 'منظفات الغسيل', dish: 'سائل الأطباق', floor: 'منظفات الأرضيات', paper: 'الورقيات', care: 'العناية الشخصية', home: 'أدوات منزلية' }[c]}
          </button>
        ))}
      </div>
      <div className="panel table-wrap">
        <table className="tbl">
          <thead><tr><th>المنتج / الحجم</th><th>الباركود</th><th>السعر</th><th>شبين الكوم</th><th>منوف</th><th>الحالة</th></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id}>
                <td><b>{p.name}</b><div className="muted small">{p.brand} · {p.sku}</div></td>
                <td className="mono">{p.barcode}</td>
                <td>{money(p.price)}</td>
                <td className={p.stock.shibin < 13 ? 'bad' : ''}>{p.stock.shibin}</td>
                <td className={p.stock.menouf < 13 ? 'bad' : ''}>{p.stock.menouf}</td>
                <td>{p.stock.shibin + p.stock.menouf === 0 ? <span className="pill bad">خلص</span> : (p.stock.shibin < 13 || p.stock.menouf < 13) ? <span className="pill warn">تنبيه مخزون</span> : <span className="pill ok">متوفر</span>}</td>
              </tr>
            ))}
            {list.length === 0 && <tr><td colSpan="6" className="muted">مفيش منتج بالباركود ده.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
