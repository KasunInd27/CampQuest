import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from '../Header';
import Footer from '../Footer';

/**
 * Shared layout shell for public storefront and informational pages.
 */
export function PublicLayout({ children, hideHeaderFooter: forceHide }) {
  const location = useLocation();
  const hideHeaderFooter =
    forceHide ?? ['/login', '/register'].includes(location.pathname);

  return (
    <div className="min-h-screen flex flex-col bg-night-forest text-warm-paper overflow-x-clip">
      <a href="#main-content" className="cq-skip-link">
        Skip to main content
      </a>
      {!hideHeaderFooter && <Header />}
      <main id="main-content" className="flex-1 flex flex-col min-w-0">
        {children ?? <Outlet />}
      </main>
      {!hideHeaderFooter && <Footer />}
    </div>
  );
}

export default PublicLayout;
