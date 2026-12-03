import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShoppingCart,
  Menu,
  X,
  ChevronDown,
  LayoutDashboard,
  LogOut,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { cn } from '../lib/cn';
import {
  BrandLogo,
  Button,
  Dropdown,
  DropdownHeader,
  DropdownDivider,
  DropdownItem,
} from './ui';

const NAV_ITEMS = [
  { path: '/', label: 'Home' },
  { path: '/rent', label: 'Rent' },
  { path: '/shop', label: 'Shop' },
  { path: '/blog', label: 'Blog' },
  { path: '/about', label: 'About' },
  { path: '/support', label: 'Support' },
];

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const { getCartCount } = useCart();
  const location = useLocation();

  const cartCount = getCartCount();
  const isAuthenticated = Boolean(user);
  const dashboardRoute = user?.role === 'admin' ? '/admin/dashboard' : '/dashboard';
  const userInitial = user?.name?.charAt(0).toUpperCase() || 'U';

  const isActivePath = (path) => {
    if (path === '/') {
      return location.pathname === '/';
    }
    return location.pathname.startsWith(path);
  };

  // Close mobile menu when route changes
  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname]);

  // Close mobile menu with Escape
  useEffect(() => {
    if (!isMenuOpen) return undefined;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsMenuOpen(false);
        // Menu content unmounts; keep keyboard focus on the toggle
        document.querySelector('[aria-controls="mobile-primary-nav"]')?.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMenuOpen]);

  const handleLogout = async () => {
    try {
      await logout();
      setIsMenuOpen(false);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const renderCartLink = () => (
    <Link
      to="/cart"
      aria-label={
        cartCount > 0
          ? `Shopping cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`
          : 'Shopping cart'
      }
      className={cn(
        'relative inline-flex items-center justify-center min-w-11 min-h-11 p-2 rounded-lg',
        'text-trail-lime hover:bg-forest-700/80 transition-colors duration-200',
        'focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-2'
      )}
    >
      <ShoppingCart className="w-5 h-5 xl:w-6 xl:h-6" aria-hidden="true" />
      {cartCount > 0 && (
        <span className="absolute top-1 right-1 bg-trail-lime text-night-forest text-[11px] font-bold min-w-5 h-5 px-1 flex items-center justify-center rounded-full shadow-[var(--shadow-sm)] tabular-nums">
          {cartCount}
        </span>
      )}
    </Link>
  );

  return (
    <header className="sticky top-0 z-[var(--cq-z-header)] bg-night-forest/95 backdrop-blur-md border-b border-border/70 text-warm-paper shadow-[var(--shadow-md)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20 gap-4">
          {/* Brand Logo */}
          <div className="flex items-center shrink-0">
            <BrandLogo to="/" presentation="navbar" />
          </div>

          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-7 xl:gap-10"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActivePath(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative py-2 text-sm xl:text-base font-medium transition-colors duration-200',
                    'focus-visible:outline-2 focus-visible:outline-focus-ring focus-visible:outline-offset-4 rounded-sm',
                    active
                      ? 'text-trail-lime'
                      : 'text-text-secondary hover:text-trail-lime'
                  )}
                >
                  {item.label}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-trail-lime"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Desktop User Actions */}
          <div className="hidden lg:flex items-center gap-3 xl:gap-4 shrink-0">
            {renderCartLink()}

            {!isAuthenticated ? (
              <div className="flex items-center gap-2.5">
                <Button
                  as={Link}
                  to="/login"
                  variant="ghost"
                  size="md"
                  className="text-text-secondary hover:text-trail-lime"
                >
                  Sign In
                </Button>
                <Button as={Link} to="/register" variant="primary" size="md">
                  Sign Up
                </Button>
              </div>
            ) : (
              <Dropdown
                align="right"
                widthClass="w-56"
                trigger={({ open }) => (
                  <button
                    type="button"
                    aria-label="User menu"
                    className={cn(
                      'inline-flex items-center gap-2.5 min-h-11 px-2.5 py-1.5 rounded-lg',
                      'text-text-secondary hover:text-warm-paper hover:bg-forest-700/80',
                      'transition-colors duration-200 cursor-pointer'
                    )}
                  >
                    <span className="w-8 h-8 rounded-full bg-trail-lime text-night-forest flex items-center justify-center font-bold text-sm shrink-0">
                      {userInitial}
                    </span>
                    <span className="hidden xl:block text-sm font-medium max-w-[9rem] truncate text-warm-paper">
                      {user?.name}
                    </span>
                    <ChevronDown
                      className={cn(
                        'w-4 h-4 transition-transform duration-200 motion-reduce:transition-none',
                        open && 'rotate-180'
                      )}
                      aria-hidden="true"
                    />
                  </button>
                )}
              >
                <DropdownHeader>
                  <p className="text-sm font-semibold text-warm-paper truncate">
                    {user?.name}
                  </p>
                  <p className="text-xs text-text-muted truncate">{user?.email}</p>
                </DropdownHeader>
                <DropdownItem
                  to={dashboardRoute}
                  icon={<LayoutDashboard className="w-4 h-4" />}
                >
                  Dashboard
                </DropdownItem>
                <DropdownDivider />
                <DropdownItem
                  onClick={handleLogout}
                  tone="danger"
                  icon={<LogOut className="w-4 h-4" />}
                >
                  Sign Out
                </DropdownItem>
              </Dropdown>
            )}
          </div>

          {/* Mobile Cart & Menu Button */}
          <div className="flex items-center gap-1.5 lg:hidden shrink-0">
            {renderCartLink()}

            <button
              type="button"
              onClick={() => setIsMenuOpen((prev) => !prev)}
              aria-expanded={isMenuOpen}
              aria-controls="mobile-primary-nav"
              aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className={cn(
                'inline-flex items-center justify-center min-w-11 min-h-11 p-2 rounded-lg',
                'text-text-secondary hover:text-trail-lime hover:bg-forest-700/80',
                'transition-colors duration-200 cursor-pointer'
              )}
            >
              {isMenuOpen ? (
                <X className="w-6 h-6" aria-hidden="true" />
              ) : (
                <Menu className="w-6 h-6" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer Panel */}
      {isMenuOpen && (
        <div
          id="mobile-primary-nav"
          className="lg:hidden bg-surface border-t border-border shadow-[var(--shadow-xl)] max-h-[calc(100svh-4rem)] overflow-y-auto"
        >
          <nav aria-label="Mobile navigation" className="px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const active = isActivePath(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setIsMenuOpen(false)}
                  className={cn(
                    'flex items-center min-h-11 px-3.5 py-2.5 rounded-lg text-base font-medium transition-colors duration-150',
                    active
                      ? 'text-trail-lime bg-forest-700/80 border-l-4 border-trail-lime'
                      : 'text-text-secondary hover:text-trail-lime hover:bg-forest-700/50'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="px-4 py-4 border-t border-border">
            {!isAuthenticated ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Button
                  as={Link}
                  to="/login"
                  variant="secondary"
                  fullWidth
                  onClick={() => setIsMenuOpen(false)}
                >
                  Sign In
                </Button>
                <Button
                  as={Link}
                  to="/register"
                  variant="primary"
                  fullWidth
                  onClick={() => setIsMenuOpen(false)}
                >
                  Sign Up
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3 px-3.5 py-2.5 bg-forest-700/60 border border-border rounded-xl">
                  <div className="w-10 h-10 bg-trail-lime text-night-forest rounded-full flex items-center justify-center font-bold shrink-0">
                    {userInitial}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-trail-lime truncate">
                      {user?.name}
                    </p>
                    <p className="text-xs text-text-muted truncate">
                      {user?.email}
                    </p>
                  </div>
                </div>

                <Link
                  to={dashboardRoute}
                  onClick={() => setIsMenuOpen(false)}
                  className={cn(
                    'flex items-center gap-2.5 min-h-11 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors',
                    isActivePath(dashboardRoute)
                      ? 'text-trail-lime bg-forest-700'
                      : 'text-text-secondary hover:text-trail-lime hover:bg-forest-700/60'
                  )}
                >
                  <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Dashboard</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-2.5 w-full min-h-11 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-300 hover:bg-danger/15 hover:text-red-200 transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
