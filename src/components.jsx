import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useStore } from './store';
import { money, statusLabels } from './data';

const SYMBOLS = ['search','cart','user','home','grid','heart','pin','chev','star','plus','minus','trash','check','filter','sort','bell','wallet','truck','box','tag','chart','users','card','cog','layers','store','wa','pen','close','clock'];

export function BrandMark({ className = 'brand-mark' }) {
  return (
    <svg className={className} viewBox="0 0 64 84" aria-hidden="true">
      <path fill="currentColor" fillRule="evenodd" d="M6 84V33.5c0-4.6 1.9-9 5.3-12.2L25.6 8.1a9.7 9.7 0 0 1 12.8 0l14.3 13.2A16.6 16.6 0 0 1 58 33.5V84h-9V33.5c0-1.9-.8-3.7-2.2-5L32.5 15.3a1 1 0 0 0-1 0L17.2 28.5a6.6 6.6 0 0 0-2.2 5V84z"/>
      <circle cx="32" cy="60" r="5.6" fill="currentColor"/>
    </svg>
  );
}

export function Icon({ name, className = 'ic', style }) {
  return (
    <svg className={className} style={style} aria-hidden="true">
      <use href={`#i-${name}`} />
    </svg>
  );
}

export function Sprite() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <symbol id="i-search" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></symbol>
        <symbol id="i-cart" viewBox="0 0 24 24"><path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6"/><circle cx="10" cy="20" r="1.3"/><circle cx="18" cy="20" r="1.3"/></symbol>
        <symbol id="i-user" viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.5 3.1-5.5 7-5.5s7 2 7 5.5"/></symbol>
        <symbol id="i-home" viewBox="0 0 24 24"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></symbol>
        <symbol id="i-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></symbol>
        <symbol id="i-heart" viewBox="0 0 24 24"><path d="M12 20s-7-4.3-7-9a3.9 3.9 0 0 1 7-2.4A3.9 3.9 0 0 1 19 11c0 4.7-7 9-7 9z"/></symbol>
        <symbol id="i-pin" viewBox="0 0 24 24"><path d="M12 21s6-5.3 6-10a6 6 0 1 0-12 0c0 4.7 6 10 6 10z"/><circle cx="12" cy="11" r="2.2"/></symbol>
        <symbol id="i-chev" viewBox="0 0 24 24"><path d="m14 6-6 6 6 6"/></symbol>
        <symbol id="i-star" viewBox="0 0 24 24"><path d="m12 4 2.4 5 5.6.8-4 3.9 1 5.5-5-2.7-5 2.7 1-5.5-4-3.9 5.6-.8z"/></symbol>
        <symbol id="i-plus" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></symbol>
        <symbol id="i-minus" viewBox="0 0 24 24"><path d="M5 12h14"/></symbol>
        <symbol id="i-trash" viewBox="0 0 24 24"><path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/></symbol>
        <symbol id="i-check" viewBox="0 0 24 24"><path d="m5 13 4.5 4.5L19 7"/></symbol>
        <symbol id="i-filter" viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></symbol>
        <symbol id="i-sort" viewBox="0 0 24 24"><path d="M7 5v14m0 0-3-3m3 3 3-3M17 19V5m0 0-3 3m3-3 3 3"/></symbol>
        <symbol id="i-bell" viewBox="0 0 24 24"><path d="M6 9a6 6 0 1 1 12 0c0 4 1.5 5.5 1.5 5.5H4.5S6 13 6 9z"/><path d="M10 18a2 2 0 0 0 4 0"/></symbol>
        <symbol id="i-wallet" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2"/></symbol>
        <symbol id="i-truck" viewBox="0 0 24 24"><path d="M3 7h11v9H3zM14 11h4l3 3v2h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17.5" cy="18" r="1.6"/></symbol>
        <symbol id="i-box" viewBox="0 0 24 24"><path d="m12 3 8 4v10l-8 4-8-4V7z"/><path d="M4 7l8 4 8-4M12 11v10"/></symbol>
        <symbol id="i-tag" viewBox="0 0 24 24"><path d="M4 12.5V5h7.5L20 13.5 13.5 20z"/><circle cx="8.5" cy="8.5" r="1.2"/></symbol>
        <symbol id="i-chart" viewBox="0 0 24 24"><path d="M4 20V4M4 20h16M8 17v-5M12.5 17V8M17 17v-7"/></symbol>
        <symbol id="i-users" viewBox="0 0 24 24"><circle cx="9" cy="9" r="3"/><path d="M3 19c0-3 2.7-4.6 6-4.6s6 1.6 6 4.6"/><path d="M16 6.2A3 3 0 0 1 16 12M17.5 19c0-2-.8-3.3-2-4"/></symbol>
        <symbol id="i-card" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M3 10h18"/></symbol>
        <symbol id="i-cog" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6 2.1 2.1m0-12.8-2.1 2.1M7.7 16.3l-2.1 2.1"/></symbol>
        <symbol id="i-layers" viewBox="0 0 24 24"><path d="m12 3 8 4.5-8 4.5-8-4.5z"/><path d="m4 12 8 4.5 8-4.5M4 16.5 12 21l8-4.5"/></symbol>
        <symbol id="i-store" viewBox="0 0 24 24"><path d="M4 9h16v11H4z"/><path d="M3 9l2-5h14l2 5"/><path d="M9 20v-5h6v5"/></symbol>
        <symbol id="i-wa" viewBox="0 0 24 24"><path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3z" fill="none" stroke="currentColor" strokeWidth="1.8"/><path d="M9.2 8.4c.3-.6.6-.6.9-.6h.6c.2 0 .4.1.5.4l.6 1.3c.1.2 0 .4-.1.6l-.5.5c-.1.2-.2.3 0 .6.3.5.9 1.2 1.5 1.5.3.2.4.1.6 0l.5-.5c.2-.2.4-.2.6-.1l1.3.6c.2.1.3.3.3.5v.6c0 .4-.2.8-.6 1-.5.3-1.2.5-2.1.2-1.5-.4-2.8-1.2-3.8-2.3-.8-1-1.4-2-1.6-2.9-.1-.6 0-1.1.2-1.5z" fill="currentColor" stroke="none"/></symbol>
        <symbol id="i-pen" viewBox="0 0 24 24"><path d="M5 19h3l9-9-3-3-9 9z"/><path d="m14 7 3 3"/></symbol>
        <symbol id="i-close" viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></symbol>
        <symbol id="i-clock" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 8v4.5l3 1.5"/></symbol>
      </defs>
    </svg>
  );
}

export function StatusPill({ status }) {
  const map = {
    delivered: 'ok', confirmed: 'ok', preparing: 'info', out_for_delivery: 'info',
    payment_review: 'warn', whatsapp: 'plain', pending: 'plain', cancelled: 'bad',
  };
  return <span className={`pill ${map[status] || 'plain'}`}>{statusLabels[status] || status}</span>;
}

export function Qty({ value, onChange, min = 1 }) {
  return (
    <div className="qty">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} aria-label="تقليل"><Icon name="minus" /></button>
      <span>{value}</span>
      <button type="button" onClick={() => onChange(value + 1)} aria-label="زيادة"><Icon name="plus" /></button>
    </div>
  );
}

export function ProductCard({ p }) {
  const { add, wishlist, toggleWish } = useStore();
  const off = p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
  return (
    <article className="pc">
      <Link to={`/product/${p.id}`} className="pc-img">
        <img src={p.img} alt={p.name} loading="lazy" />
        {off > 0 && <span className="pc-badge">-{off}%</span>}
      </Link>
      <button type="button" className={`pc-fav ${wishlist.includes(p.id) ? 'on' : ''}`} onClick={() => toggleWish(p.id)} aria-label="المفضلة">
        <Icon name="heart" />
      </button>
      <div className="pc-body">
        <span className="pc-brand">{p.brand}</span>
        <Link to={`/product/${p.id}`} className="pc-name">{p.name}</Link>
        <div className="pc-foot">
          <div className="price"><b>{p.price}</b><span className="cur">ج.م</span>{p.oldPrice && <s>{p.oldPrice}</s>}</div>
          <button type="button" className="add" onClick={() => add(p.id)} aria-label="أضف للسلة"><Icon name="plus" /></button>
        </div>
      </div>
    </article>
  );
}

export function Layout() {
  const { totals, area, setArea, areaInfo } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  return (
    <div className="app">
      <Sprite />
      <header className="hdr">
        <div className="hdr-in">
          <Link to="/" className="brand"><BrandMark /><span className="brand-txt"><span className="brand-name">السفير</span><span className="brand-sub">منظفات وورقيات</span></span></Link>
          <nav className="dnav">
            <NavLink to="/" end>الرئيسية</NavLink>
            <NavLink to="/products">المنتجات</NavLink>
            <NavLink to="/account">حسابي</NavLink>
            <NavLink to="/track">تتبع طلب</NavLink>
          </nav>
          <form className="search" onSubmit={(e) => { e.preventDefault(); nav(`/products?q=${encodeURIComponent(q)}`); }}>
            <Icon name="search" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر على منتج، براند أو قسم" aria-label="بحث" />
          </form>
          <div className="hdr-actions">
            <Link to="/account" className="icon-btn" aria-label="حسابي"><Icon name="user" /></Link>
            <Link to="/cart" className="icon-btn" aria-label="السلة">
              <Icon name="cart" />
              {totals.count > 0 && <span className="dot">{totals.count}</span>}
            </Link>
          </div>
        </div>
        <div className="hdr-sub">
          <div className="branch-pill"><Icon name="pin" /> بتشتري من {areaInfo.name}
            <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="المنطقة">
              {['shibin', 'menouf', 'bagour', 'quwesna', 'ashmoun', 'tala'].map((id) => (
                <option key={id} value={id}>{({ shibin: 'شبين الكوم', menouf: 'منوف', bagour: 'الباجور', quwesna: 'قويسنا', ashmoun: 'أشمون', tala: 'تلا' })[id]}</option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="main"><Outlet /></main>

      <footer className="ftr">
        <div>
          <b>السفير</b>
          <p>منظفات وورقيات ومستحضرات تجميل وأدوات منزلية · فرعين في المنوفية</p>
        </div>
        <div>
          <b>فرع شبين الكوم</b>
          <p>شارع جمال عبد الناصر · 010 0000 0001</p>
        </div>
        <div>
          <b>فرع منوف</b>
          <p>ميدان الساعة · 010 0000 0002</p>
        </div>
      </footer>

      <nav className="bnav">
        <NavLink to="/" end><Icon name="home" />الرئيسية</NavLink>
        <NavLink to="/products"><Icon name="grid" />المنتجات</NavLink>
        <NavLink to="/cart"><Icon name="cart" />السلة</NavLink>
        <NavLink to="/account"><Icon name="user" />حسابي</NavLink>
      </nav>
    </div>
  );
}

