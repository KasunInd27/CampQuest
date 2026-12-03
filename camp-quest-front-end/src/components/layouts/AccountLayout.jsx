import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowLeft, LogOut, ShoppingCart } from 'lucide-react';
import { cn } from '../../lib/cn';
import { BrandLogo } from '../ui';

/**
 * Shared layout shell for authenticated customer account pages.
 * Provides responsive navigation drawer, clear active states, and consistent spacing.
 */
export function AccountLayout({
  navItems = [],
  activeItem,
  onSelect,
  user,
  onLogout,
  cartCount = 0,
  children,
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const toggleButtonRef = useRef(null);
  const closeButtonRef = useRef(null);

  const closeSidebar = () => setSidebarOpen(false);
  const userInitial = user?.name?.charAt(0).toUpperCase() || 'U';

  // Move focus into the drawer when it opens on mobile
  useEffect(() => {
    if (sidebarOpen) {
      closeButtonRef.current?.focus();
    }
  }, [sidebarOpen]);

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        toggleButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  return (
    <div className="min-h-screen bg-night-forest text-warm-paper flex flex-col md:flex-row overflow-x-clip">
      <a href="#account-main-content" className="cq-skip-link">
        Skip to account content
      </a>

      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-[var(--cq-z-header)] bg-night-forest/95 backdrop-blur-md border-b border-border h-16 flex items-center justify-between px-4 gap-3">
        <BrandLogo to="/" presentation="admin" subtitle="Account" />
        <div className="flex items-center gap-1">
          <Link
            to="/cart"
            aria-label={
              cartCount > 0 ? `Shopping cart, ${cartCount} items` : 'Shopping cart'
            }
            className="relative inline-flex items-center justify-center min-w-11 min-h-11 p-2 rounded-lg text-trail-lime hover:bg-forest-700/80 transition-colors"
          >
            <ShoppingCart className="w-5 h-5" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="absolute top-1 right-1 bg-trail-lime text-night-forest text-[11px] font-bold min-w-5 h-5 px-1 flex items-center justify-center rounded-full tabular-nums">
                {cartCount}
              </span>
            )}
          </Link>
          <button
            ref={toggleButtonRef}
            type="button"
            onClick={() => setSidebarOpen((prev) => !prev)}
            aria-expanded={sidebarOpen}
            aria-controls="account-sidebar-nav"
            aria-label={sidebarOpen ? 'Close account menu' : 'Open account menu'}
            className="inline-flex items-center justify-center min-w-11 min-h-11 p-2 rounded-lg text-text-secondary hover:text-warm-paper hover:bg-forest-700/80 transition-colors cursor-pointer"
          >
            {sidebarOpen ? (
              <X className="w-6 h-6" aria-hidden="true" />
            ) : (
              <Menu className="w-6 h-6" aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-[var(--cq-z-drawer-backdrop)] bg-black/65 backdrop-blur-sm md:hidden"
          onClick={closeSidebar}
          aria-hidden="true"
        />
      )}

      {/* Account Sidebar */}
      <aside
        id="account-sidebar-nav"
        aria-label="Account navigation"
        className={cn(
          'fixed md:sticky top-0 left-0 z-[var(--cq-z-drawer)] md:z-[var(--cq-z-sticky)]',
          'h-full md:h-screen w-72 md:w-64 shrink-0',
          'bg-night-forest border-r border-border flex flex-col',
          'transform transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none md:translate-x-0',
          // When closed on mobile the drawer is also hidden from keyboard and
          // assistive tech; visibility flips after the slide-out finishes.
          sidebarOpen
            ? 'translate-x-0 shadow-[var(--shadow-xl)]'
            : '-translate-x-full max-md:invisible'
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-5 h-16 lg:h-20 border-b border-border shrink-0">
          <BrandLogo to="/" presentation="admin" subtitle="My Account" />
          <button
            ref={closeButtonRef}
            type="button"
            onClick={closeSidebar}
            aria-label="Close account navigation"
            className="md:hidden inline-flex items-center justify-center min-w-10 min-h-10 p-2 rounded-lg text-text-muted hover:text-warm-paper hover:bg-forest-700/80 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* User Summary */}
        {user && (
          <div className="px-4 py-4 border-b border-border/70">
            <div className="flex items-center gap-3 p-2.5 rounded-xl bg-surface border border-border">
              <div className="w-10 h-10 rounded-full bg-trail-lime text-night-forest flex items-center justify-center font-bold text-sm shrink-0">
                {userInitial}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-warm-paper truncate">
                  {user.name}
                </p>
                <p className="text-xs text-text-muted truncate">{user.email}</p>
              </div>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeItem === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  onSelect?.(item.id);
                  closeSidebar();
                }}
                className={cn(
                  'w-full flex items-center gap-3 min-h-11 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer text-left',
                  isActive
                    ? 'bg-trail-lime text-night-forest font-semibold shadow-[var(--shadow-sm)]'
                    : 'text-text-secondary hover:bg-forest-700/80 hover:text-warm-paper'
                )}
              >
                {Icon && (
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0',
                      isActive ? 'text-night-forest' : 'text-text-muted'
                    )}
                    aria-hidden="true"
                  />
                )}
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Footer Actions */}
        <div className="p-3 border-t border-border space-y-1 shrink-0">
          <Link
            to="/"
            onClick={closeSidebar}
            className="flex items-center gap-2.5 min-h-11 px-3.5 py-2.5 rounded-lg text-sm font-medium text-text-secondary hover:text-trail-lime hover:bg-forest-700/80 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Back to Store</span>
          </Link>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              className="flex items-center gap-2.5 w-full min-h-11 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-300 hover:bg-danger/15 hover:text-red-200 transition-colors cursor-pointer text-left"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-surface/60">
        <main
          id="account-main-content"
          className="flex-1 w-full max-w-6xl mx-auto p-4 sm:p-6 lg:p-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

export default AccountLayout;
