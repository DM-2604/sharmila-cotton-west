import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { SiteProvider } from './components/SiteContext.jsx';
import { LangProvider } from './lib/i18n.jsx';
import { AuthProvider } from './components/AuthContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import SiteLayout from './pages/site/SiteLayout.jsx';
import Home from './pages/site/Home.jsx';

// Public pages other than Home, and the whole portal, are split into their own chunks.
const About = lazy(() => import('./pages/site/About.jsx'));
const Products = lazy(() => import('./pages/site/Products.jsx'));
const Gallery = lazy(() => import('./pages/site/Gallery.jsx'));
const Memories = lazy(() => import('./pages/site/Memories.jsx'));
const Contact = lazy(() => import('./pages/site/Contact.jsx'));
const NotFound = lazy(() => import('./pages/site/NotFound.jsx'));
const Portal = lazy(() => import('./pages/portal/PortalRoutes.jsx'));

const Loading = () => <div className="spinner" role="status" aria-label="Loading" style={{ marginTop: 140 }} />;

export default function App() {
  return (
    <LangProvider>
    <SiteProvider>
      <ToastProvider>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/portal/*" element={<AuthProvider><Portal /></AuthProvider>} />
            <Route element={<SiteLayout />}>
              <Route index element={<Home />} />
              <Route path="about" element={<About />} />
              <Route path="products" element={<Products />} />
              <Route path="gallery" element={<Gallery />} />
              <Route path="memories" element={<Memories />} />
              <Route path="contact" element={<Contact />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </ToastProvider>
    </SiteProvider>
    </LangProvider>
  );
}
