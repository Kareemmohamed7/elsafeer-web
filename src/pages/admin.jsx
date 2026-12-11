// ============================================================================
// لوحة التحكم / admin panel
// ----------------------------------------------------------------------------
// دخول الموظف بكود 2FA، إحصائيات، إدارة الطلبات (تغيير حالة، مندوب، تعديل
// أصناف، طباعة فاتورة)، إدارة المنتجات والمخزون، ومراجعة التقييمات.
// Staff login with two-factor, dashboard numbers, order management (status,
// driver, items, invoice), products and stock, and review moderation.
// ============================================================================
import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { BrandMark, Icon, StatusPill } from '../components';
import { money, statusLabels } from '../data';
import { useStore } from '../store';
import {
  adminLogin, adminLoginTotp, adminLogout, adminMe, adminTotpSetup, adminTotpEnable,
  adminStats, adminOrders, adminOrder, adminUpdateOrder, adminProducts, adminCreateProduct,
  adminDeleteProduct, adminSetStock, adminReviews, adminModerateReview, adminDrivers,
  downloadCsv, importProductsCsv,
} from '../api';

// ---------------------------------------------------------------------------
// بوابة الدخول / login gate
// ---------------------------------------------------------------------------
export function AdminLayout() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [stage, setStage] = useState('password'); // password | totp | setup
  const [form, setForm] = useState({ username: '', password: '', code: '' });
  const [challenge, setChallenge] = useState('');
  const [setupData, setSetupData] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // بنشوف لو فيه جلسة شغالة / check for an existing session
  useEffect(() => {
    adminMe().then((data) => setUser(data.user)).catch(() => setUser(null)).finally(() => setChecking(false));
  }, []);

  const login = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const data = await adminLogin({ username: form.username, password: form.password });
      if (data.needTotp) { setChallenge(data.challenge); setStage('totp'); return; }
      if (data.needTotpSetup) {
        // الحساب لسه مفعّلش 2FA: بنجيب المفتاح ونعرضه / first login: show the 2FA key
        const setup = await adminTotpSetup();
        setSetupData(setup);
        setStage('setup');
        return;
      }
      setUser(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const verifyTotp = async (event) => {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      if (stage === 'setup') {
        await adminTotpEnable(form.code);
        const me = await adminMe();
        setSetupData(null);
        setStage('password');
        setUser(me.user);
        return;
      }
      const data = await adminLoginTotp({ challenge, code: form.code });
      setUser(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => { await adminLogout(); setUser(null); setStage('password'); };

  if (checking) return <div className="wrap"><p className="muted">جاري التحقق...</p></div>;

  if (!user) {
    return (
      <div className="wrap admin-login">
        <form className="card" onSubmit={stage === 'password' ? login : verifyTotp}>
          <h1>دخول لوحة التحكم</h1>
          <p className="muted small">لل موظفين والمحل بس. كل دخول بيتسجل.</p>
          {stage === 'password' && (
            <>
              <div className="field"><label htmlFor="username">اسم المستخدم</label><input id="username" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="username" required /></div>
              <div className="field"><label htmlFor="password">الباسورد</label><input id="password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" required /></div>
            </>
          )}
          {stage !== 'password' && (
            <>
              {setupData && (
                <div className="card">
                  <h3>فعّل الـ2FA</h3>
                  <p className="muted small">افتح Google Authenticator وضيف المفتاح ده، وبعدين اكتب الكود اللي هيظهر.</p>
                  <p className="mono">{setupData.secret}</p>
                  <p className="muted small" style={{ wordBreak: 'break-all' }}>{setupData.uri}</p>
                </div>
              )}
              <div className="field"><label htmlFor="code">كود الـ2FA (6 أرقام)</label><input id="code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} inputMode="numeric" maxLength={6} required /></div>
            </>
          )}
          {error && <p className="hint bad">{error}</p>}
          <button className="btn btn-primary wide" type="submit" disabled={busy}>{busy ? '...' : 'دخول'}</button>
        </form>
      </div>
    );
  }

  return (
    <div className="admin">
      <aside className="aside">
        <Link to="/" className="brand"><BrandMark /><span className="brand-txt"><span className="brand-name">السفير</span><span className="brand-sub">لوحة التحكم</span></span></Link>
        <nav className="snav">
          <NavLink to="/admin" end><Icon name="chart" />لوحة التحكم</NavLink>
          <NavLink to="/admin/orders"><Icon name="box" />الطلبات</NavLink>
          <NavLink to="/admin/products"><Icon name="tag" />المنتجات والمخزون</NavLink>
          <NavLink to="/admin/reviews"><Icon name="heart" />التقييمات</NavLink>
          <NavLink to="/"><Icon name="store" />المتجر</NavLink>
        </nav>
        <div className="suser"><span className="av">{(user.name || user.username || '؟').slice(0, 1)}</span><div><b>{user.name || user.username}</b><small>{user.role}</small></div></div>
        <button className="link-btn" onClick={logout}>خروج</button>
      </aside>
      <div className="amain"><Outlet context={{ user }} /></div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// لوحة التحكم / dashboard
// ---------------------------------------------------------------------------
export function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    adminStats(30).then(setData).catch((err) => setError(err.message));
  }, []);

  if (error) return <div className="panel"><p className="hint bad">{error}</p></div>;
  if (!data) return <div className="panel"><p className="muted">جاري التحميل...</p></div>;

  return (
    <>
      <div className="atop">
        <div><h1>لوحة التحكم</h1><p className="muted small">آخر {data.days} يوم</p></div>
      </div>
      <div className="kpis">
        <div className="kpi"><small><Icon name="wallet" /> إجمالي المبيعات</small><b>{data.kpis.sales.toLocaleString('en-US')} <span>ج.م</span></b></div>
        <div className="kpi"><small><Icon name="box" /> عدد الطلبات</small><b>{data.kpis.orders}</b></div>
        <div className="kpi"><small><Icon name="tag" /> متوسط الطلب</small><b>{data.kpis.avgOrder.toLocaleString('en-US')} <span>ج.م</span></b></div>
        <div className="kpi"><small><Icon name="card" /> محتاج مراجعة</small><b>{data.kpis.needReview}</b></div>
      </div>
      <div className="panels">
        <div className="panel">
          <div className="ph"><h3>مخزون قرب يخلص</h3><Link to="/admin/products">المخزون</Link></div>
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>المنتج</th><th>الفرع</th><th>الكمية</th><th>حد التنبيه</th></tr></thead>
            <tbody>
              {data.lowStock.length === 0 && <tr><td colSpan="4" className="muted">كل حاجة مخزونها تمام.</td></tr>}
              {data.lowStock.slice(0, 8).map((item) => (
                <tr key={`${item.variantId}-${item.branch}`}>
                  <td>{item.name} <span className="muted small">{item.size}</span></td>
                  <td>{item.branch}</td>
                  <td className={item.qty === 0 ? 'bad' : 'warn'}>{item.qty}</td>
                  <td>{item.reorderLevel}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <div className="panel">
          <div className="ph"><h3>الأكثر مبيعاً</h3></div>
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>المنتج</th><th>الكمية</th><th>المبيعات</th></tr></thead>
            <tbody>
              {data.topProducts.length === 0 && <tr><td colSpan="3" className="muted">مفيش مبيعات في الفترة دي.</td></tr>}
              {data.topProducts.map((item) => (
                <tr key={item.name}><td>{item.name}</td><td>{item.qty}</td><td>{money(item.sales)}</td></tr>
              ))}
            </tbody>
          </table></div>
        </div>
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// الطلبات / orders
// ---------------------------------------------------------------------------
const FILTERS = ['all', 'whatsapp', 'pending', 'confirmed', 'preparing', 'out_for_delivery', 'delivered', 'payment_review', 'cancelled'];
const NEXT_STATUS = {
  whatsapp: ['confirmed', 'cancelled'],
  pending: ['confirmed', 'cancelled'],
  payment_review: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['out_for_delivery', 'cancelled'],
  out_for_delivery: ['delivered'],
  delivered: [],
  cancelled: [],
};

export function AdminOrders() {
  const [list, setList] = useState([]);
  const [filter, setFilter] = useState('all');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState(null);
  const [order, setOrder] = useState(null);
  const [drivers, setDrivers] = useState([]);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [driverId, setDriverId] = useState('');

  const loadList = useCallback(() => {
    adminOrders({ status: filter === 'all' ? '' : filter, q }).then((data) => {
      setList(data.orders);
      if (!selectedId && data.orders.length) setSelectedId(data.orders[0].id);
    }).catch((err) => setError(err.message));
  }, [filter, q, selectedId]);

  useEffect(() => { loadList(); }, [filter, q]);
  useEffect(() => { adminDrivers().then((data) => setDrivers(data.drivers)).catch(() => {}); }, []);

  useEffect(() => {
    if (!selectedId) return;
    adminOrder(selectedId).then((data) => {
      setOrder(data.order);
      setDriverId(data.order.driverId || '');
    }).catch((err) => setError(err.message));
  }, [selectedId]);

  const changeStatus = async (status) => {
    setError('');
    try {
      await adminUpdateOrder(order.id, { status, note, driverId: driverId || undefined });
      setNote('');
      const data = await adminOrder(order.id);
      setOrder(data.order);
      loadList();
    } catch (err) {
      setError(err.message);
    }
  };

  const saveDriver = async () => {
    setError('');
    try {
      await adminUpdateOrder(order.id, { driverId: driverId ? Number(driverId) : null });
      const data = await adminOrder(order.id);
      setOrder(data.order);
    } catch (err) {
      setError(err.message);
    }
  };

  const printInvoice = (format) => {
    window.open(`/api/admin/orders/${order.id}/invoice?format=${format}`, '_blank');
  };

  return (
    <>
      <div className="atop">
        <div><h1>الطلبات</h1><p className="muted small">{list.length} طلب</p></div>
        <div className="atop-r">
          <label className="sel"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="رقم الطلب أو العميل" aria-label="بحث" /></label>
        </div>
      </div>
      <div className="chips">
        {FILTERS.map((value) => (
          <button key={value} className={`chip ${filter === value ? 'on' : ''}`} onClick={() => setFilter(value)}>
            {value === 'all' ? 'الكل' : statusLabels[value]}
          </button>
        ))}
      </div>
      {error && <p className="hint bad">{error}</p>}
      <div className="orders-layout">
        <div className="panel table-wrap">
          <table className="tbl">
            <thead><tr><th>الطلب</th><th>العميل</th><th>الفرع</th><th>المندوب</th><th>الإجمالي</th><th>الحالة</th></tr></thead>
            <tbody>
              {list.map((row) => (
                <tr key={row.id} className={order && row.id === order.id ? 'sel-row' : ''} onClick={() => setSelectedId(row.id)}>
                  <td className="mono">{row.orderNo}</td><td>{row.name}</td><td>{row.branch}</td>
                  <td>{row.driver || '—'}</td><td>{money(row.total)}</td><td><StatusPill status={row.status} /></td>
                </tr>
              ))}
              {list.length === 0 && <tr><td colSpan="6" className="muted">مفيش طلبات بالفلتر ده.</td></tr>}
            </tbody>
          </table>
        </div>

        {order && (
          <aside className="panel order-panel">
            <div className="ph"><h3 className="mono">{order.orderNo}</h3><StatusPill status={order.status} /></div>
            <p className="small">{order.name} · {order.phone}</p>
            <p className="muted small">{order.area} · {order.address}</p>
            <p className="muted small">الدفع: {order.payment === 'instapay' ? 'إنستاباي' : 'كاش'} · {order.paymentStatus}</p>

            <div className="field">
              <label htmlFor="driver">المندوب</label>
              <select id="driver" value={driverId} onChange={(e) => setDriverId(e.target.value)}>
                <option value="">بدون</option>
                {drivers.map((driver) => <option key={driver.id} value={driver.id}>{driver.name}</option>)}
              </select>
              <button className="link-btn" onClick={saveDriver}>حفظ المندوب</button>
            </div>

            <div className="order-items">
              {order.items.map((item) => (
                <div className="line" key={item.variantId || item.name}>
                  <span>{item.name} × {item.qty}</span><span>{money(item.lineTotal)}</span>
                </div>
              ))}
              <div className="line total"><span>الإجمالي</span><b>{money(order.total)}</b></div>
            </div>

            <div className="field">
              <label htmlFor="note">ملاحظة على التغيير (اختياري)</label>
              <input id="note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="مثال: العميل زوّد علبة" />
            </div>

            <div className="order-actions">
              {(NEXT_STATUS[order.status] || []).map((status) => (
                <button key={status} className={status === 'cancelled' ? 'btn btn-danger' : 'btn btn-ghost'} onClick={() => changeStatus(status)}>
                  {statusLabels[status]}
                </button>
              ))}
              {order.locked && <p className="hint">الطلب مقفول: مينفعش يتعدل بعد ما خرج مع المندوب.</p>}
            </div>

            <div className="order-actions">
              <button className="btn btn-ghost" onClick={() => printInvoice('a4')}>فاتورة A4</button>
              <button className="btn btn-ghost" onClick={() => printInvoice('thermal')}>فاتورة حرارية</button>
            </div>

            <h3>سجل الطلب</h3>
            <ul className="timeline">
              {order.events.map((event, index) => (
                <li key={index}><span>{statusLabels[event.to] || event.type}</span><span className="muted small">{event.by}</span></li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </>
  );
}

// ---------------------------------------------------------------------------
// المنتجات والمخزون / products and stock
// ---------------------------------------------------------------------------
export function AdminProducts() {
  const { categories, branches } = useStore();
  const [products, setProducts] = useState([]);
  const [q, setQ] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [importResult, setImportResult] = useState(null);
  const [showForm, setShowForm] = useState(false);       // الفورم مفتوح ولا لأ
  const [saving, setSaving] = useState(false);
  const [confirmId, setConfirmId] = useState(null);      // منتج مستني تأكيد الحذف
  const [form, setForm] = useState({ name: '', brand: '', categoryId: '', size: '', barcode: '', price: '', stock: {} });

  const load = () => adminProducts({ q }).then((data) => setProducts(data.products)).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [q]);

  // فتح فورم فاضي لكل منتج جديد / open a clean form for a new product
  const openForm = () => {
    setForm({ name: '', brand: '', categoryId: categories[0] ? categories[0].id : '', size: '', barcode: '', price: '', stock: {} });
    setError(''); setMessage(''); setConfirmId(null); setShowForm(true);
  };
  const closeForm = () => { setShowForm(false); setError(''); };
  const setField = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const setStockField = (branchId, value) => setForm((current) => ({ ...current, stock: { ...current.stock, [branchId]: value } }));

  // حفظ المنتج: نفس endpoint المنتجات ونفس التحقق اللي بيستخدمه الاستيراد
  // save through the same products endpoint (and the same validation) as import
  const saveProduct = async (event) => {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      const stock = branches.map((branch) => ({ branchId: branch.id, qty: Number(form.stock[branch.id] || 0) }));
      await adminCreateProduct({
        name: form.name,
        brand: form.brand,
        categoryId: form.categoryId,
        variants: [{ size: form.size, barcode: form.barcode, price: form.price, stock }],
      });
      setShowForm(false);
      setMessage('المنتج اتضاف. تقدر تعدل مخزون أي فرع من الجدول تحت.');
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  // حذف منتج بعد تأكيد / delete a product after an inline confirm
  const removeProduct = async (product) => {
    setConfirmId(null); setError(''); setMessage('');
    try {
      const result = await adminDeleteProduct(product.id);
      setMessage(result.message || 'المنتج اتمسح');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  // تعديل كمية المخزون / set a stock quantity
  const editStock = async (variantId, branchId, current) => {
    const value = window.prompt('الكمية الجديدة', String(current));
    if (value === null) return;
    setError(''); setMessage('');
    try {
      await adminSetStock({ variantId, branchId, qty: Number(value), note: 'تعديل من اللوحة' });
      setMessage('تم تحديث المخزون');
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const uploadCsv = async (event) => {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    setError(''); setMessage(''); setImportResult(null);
    try {
      const text = await file.text();
      const result = await importProductsCsv(text);
      setImportResult(result);
      load();
    } catch (err) {
      setError(err.message);
    }
    event.target.value = '';
  };

  return (
    <>
      <div className="atop">
        <div><h1>المنتجات والمخزون</h1><p className="muted small">{products.length} منتج · الباركود فريد لكل حجم</p></div>
        <div className="atop-r">
          <label className="sel wide-sel"><Icon name="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="امسح أو اكتب الباركود" aria-label="بحث بالباركود" /></label>
          <button className="btn btn-primary" type="button" onClick={openForm}><Icon name="plus" />إضافة منتج</button>
        </div>
      </div>

      <div className="order-actions">
        <button className="btn btn-ghost" onClick={() => downloadCsv('admin/export/products.csv', 'elsafeer-products.csv')}>تصدير المنتجات CSV</button>
        <button className="btn btn-ghost" onClick={() => downloadCsv('admin/export/orders.csv', 'elsafeer-orders.csv')}>تصدير الطلبات CSV</button>
        <label className="btn btn-primary" style={{ cursor: 'pointer' }}>
          استيراد منتجات CSV
          <input type="file" accept=".csv,text/csv" onChange={uploadCsv} style={{ display: 'none' }} />
        </label>
      </div>

      {showForm && (
        <form className="panel add-form" onSubmit={saveProduct}>
          <div className="ph">
            <h3>إضافة منتج</h3>
            <button className="link-btn" type="button" onClick={closeForm}>إلغاء</button>
          </div>
          <div className="pform">
            <div className="field full">
              <label htmlFor="p-name">اسم المنتج</label>
              <input id="p-name" value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="سائل غسيل الأطباق 1 لتر" required />
            </div>
            <div className="field">
              <label htmlFor="p-brand">البراند</label>
              <input id="p-brand" value={form.brand} onChange={(e) => setField('brand', e.target.value)} placeholder="ديفا" />
            </div>
            <div className="field">
              <label htmlFor="p-cat">القسم</label>
              <select id="p-cat" value={form.categoryId} onChange={(e) => setField('categoryId', e.target.value)}>
                {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="p-size">الحجم / الوحدة</label>
              <input id="p-size" value={form.size} onChange={(e) => setField('size', e.target.value)} placeholder="1 لتر" />
            </div>
            <div className="field">
              <label htmlFor="p-barcode">الباركود</label>
              <input id="p-barcode" value={form.barcode} onChange={(e) => setField('barcode', e.target.value)} placeholder="6221031000000" inputMode="numeric" />
            </div>
            <div className="field full">
              <label htmlFor="p-price">السعر (ج.م)</label>
              <input id="p-price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="45" required />
            </div>
            <div className="field full">
              <label>الكمية الافتتاحية في كل فرع</label>
              <div className="pstock">
                {branches.map((branch) => (
                  <div className="field" key={branch.id}>
                    <label htmlFor={`p-stock-${branch.id}`}>{branch.name_ar}</label>
                    <input id={`p-stock-${branch.id}`} type="number" min="0" step="1" value={form.stock[branch.id] || ''} onChange={(e) => setStockField(branch.id, e.target.value)} placeholder="0" />
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="pform-actions">
            <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? '...' : 'حفظ المنتج'}</button>
            <button className="btn btn-ghost" type="button" onClick={closeForm}>إلغاء</button>
          </div>
        </form>
      )}

      {message && <p className="hint ok">{message}</p>}
      {error && <p className="hint bad">{error}</p>}
      {importResult && (
        <p className="hint">
          اتضاف {importResult.created} منتج، اتحدّث {importResult.updated}، وفشل {importResult.failed.length} صف.
          {importResult.failed.length > 0 && ` أول خطأ في السطر ${importResult.failed[0].line}: ${importResult.failed[0].error}`}
        </p>
      )}

      <div className="panel table-wrap">
        <table className="tbl">
          <thead><tr><th>المنتج / الحجم</th><th>الباركود</th><th>السعر</th><th>المخزون</th><th>إجراء</th></tr></thead>
          <tbody>
            {products.map((product) => (
              product.variants.map((variant) => (
                <tr key={variant.id}>
                  <td><b>{product.name}</b><div className="muted small">{[product.brand, variant.size, variant.sku].filter(Boolean).join(' · ')}</div></td>
                  <td className="mono">{variant.barcode}</td>
                  <td>{money(variant.price)}</td>
                  <td>
                    <button className="link-btn" onClick={() => editStock(variant.id, 1, variant.qty)}>{variant.qty}</button>
                  </td>
                  <td>
                    {confirmId === product.id ? (
                      <>
                        <button className="link-btn bad" type="button" onClick={() => removeProduct(product)}>متأكد؟</button>
                        <button className="link-btn" type="button" onClick={() => setConfirmId(null)}>لأ</button>
                      </>
                    ) : (
                      <button className="link-btn bad" type="button" onClick={() => setConfirmId(product.id)} aria-label={`حذف ${product.name}`}><Icon name="trash" />حذف</button>
                    )}
                  </td>
                </tr>
              ))
            ))}
            {products.length === 0 && <tr><td colSpan="5" className="muted">مفيش منتجات.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="hint">الكمية المعروضة لمخزون الفرع الأول. لتعديل مخزون فرع تاني، استخدم ملف CSV.</p>
    </>
  );
}

// ---------------------------------------------------------------------------
// مراجعة التقييمات / review moderation
// ---------------------------------------------------------------------------
export function AdminReviews() {
  const [status, setStatus] = useState('pending');
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');

  const load = () => adminReviews(status).then((data) => setReviews(data.reviews)).catch((err) => setError(err.message));
  useEffect(() => { load(); }, [status]);

  const moderate = async (id, next) => {
    setError('');
    try { await adminModerateReview(id, next); load(); } catch (err) { setError(err.message); }
  };

  return (
    <>
      <div className="atop"><div><h1>التقييمات</h1><p className="muted small">التقييم بيظهر للعميل بعد الموافقة بس</p></div></div>
      <div className="chips">
        {['pending', 'approved', 'rejected', 'all'].map((value) => (
          <button key={value} className={`chip ${status === value ? 'on' : ''}`} onClick={() => setStatus(value)}>
            {{ pending: 'مستني مراجعة', approved: 'منشور', rejected: 'مرفوض', all: 'الكل' }[value]}
          </button>
        ))}
      </div>
      {error && <p className="hint bad">{error}</p>}
      <div className="panel table-wrap">
        <table className="tbl">
          <thead><tr><th>المنتج</th><th>الاسم</th><th>التقييم</th><th>التعليق</th><th>إجراء</th></tr></thead>
          <tbody>
            {reviews.map((review) => (
              <tr key={review.id}>
                <td>{review.product}</td><td>{review.name}</td><td>{review.rating}/5</td>
                <td className="muted small">{review.body}</td>
                <td>
                  <button className="link-btn" onClick={() => moderate(review.id, 'approved')}>موافقة</button>
                  <button className="link-btn bad" onClick={() => moderate(review.id, 'rejected')}>رفض</button>
                </td>
              </tr>
            ))}
            {reviews.length === 0 && <tr><td colSpan="5" className="muted">مفيش تقييمات.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
