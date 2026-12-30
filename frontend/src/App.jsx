import { Suspense, lazy, useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import Footer from './components/Footer.jsx'
import MobileTabBar from './components/MobileTabBar.jsx'
import Navbar from './components/Navbar.jsx'
import { useAuth } from './context/AuthContext.jsx'
import CartDrawer from './components/CartDrawer.jsx'
import LoginPopup from './components/LoginPopup.jsx'
import Account from './pages/Account.jsx'
import Cart from './pages/Cart.jsx'
import Checkout from './pages/Checkout.jsx'
import Contact from './pages/Contact.jsx'
import Home from './pages/Home.jsx'
import About from './pages/About.jsx'
import Shipping from './pages/Shipping.jsx'
import InfoPage, { FaqPage } from './pages/InfoPage.jsx'
import OrderDetail from './pages/OrderDetail.jsx'
import OrderSuccess from './pages/OrderSuccess.jsx'
import ProductDetail from './pages/ProductDetail.jsx'
import Products from './pages/Products.jsx'

const AdminApp = lazy(() => import('./admin/AdminApp.jsx'))

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export default function App() {
  const { pathname } = useLocation()
  const { user } = useAuth()
  // The sign-in / register screen is a full-page layout, so it gets no footer.
  const hideFooter = pathname === '/account' && !user
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return <Suspense fallback={null}><Routes><Route path="/admin/*" element={<AdminApp />} /></Routes></Suspense>
  }
  return (
    <div className="min-h-screen bg-canvas flex flex-col">
      <ScrollToTop />
      <Navbar />
      <main className="pt-14 lg:pt-16 flex-1">
        <div key={pathname} className="animate-fade-in">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:slug" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/order-success" element={<OrderSuccess />} />
          <Route path="/account" element={<Account />} />
          <Route path="/account/details" element={<Account section="details" />} />
          <Route path="/account/password" element={<Account section="password" />} />
          <Route path="/account/orders/:id" element={<OrderDetail />} />
          <Route path="/about" element={<About />} />
          <Route path="/shipping" element={<Shipping />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/faq" element={<FaqPage />} />
          {/* The admin's text pages (Terms, Privacy…), and "page not found" for any other address */}
          <Route path="*" element={<InfoPage />} />
        </Routes>
        </div>
      </main>
      {!hideFooter && <Footer />}
      <MobileTabBar />
      <CartDrawer />
      <LoginPopup />
      <div className="h-[60px] md:hidden" aria-hidden />
    </div>
  )
}
