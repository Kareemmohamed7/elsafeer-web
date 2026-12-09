import { Route, Routes } from 'react-router-dom';
import { Layout } from './components';
import { Account, Cart, Checkout, Home, ProductDetails, Products, Track } from './pages/store';
import { AdminLayout, AdminOrders, AdminProducts, AdminReviews, Dashboard } from './pages/admin';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<Products />} />
        <Route path="/product/:id" element={<ProductDetails />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/track" element={<Track />} />
        <Route path="/track/:id" element={<Track />} />
        <Route path="/account" element={<Account />} />
      </Route>
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="orders" element={<AdminOrders />} />
        <Route path="products" element={<AdminProducts />} />
        <Route path="reviews" element={<AdminReviews />} />
      </Route>
      <Route path="*" element={<Layout />}>
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}
