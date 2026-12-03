import React, { useEffect } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  MessageSquare,
  Users,
  X,
  ShoppingCart,
  CalendarClock,
  Settings,
  FileText,
  Folder,
  LifeBuoy,
  ArrowLeft,
} from 'lucide-react';
import { cn } from '../lib/cn';
import { BrandLogo } from './ui';

const NAV_GROUPS = [
  {
    label: 'Orders',
    items: [
      { to: '/admin/rental-orders', icon: CalendarClock, label: 'Rental Orders' },
      { to: '/admin/sales-orders', icon: ShoppingCart, label: 'Sales Orders' },
    ],
  },
  {
    label: 'Inventory',
    items: [
      { to: '/admin/rental-products', icon: Package, label: 'Rental Products' },
      { to: '/admin/sales-products', icon: ShoppingCart, label: 'Sales Products' },
      { to: '/admin/categories', icon: Folder, label: 'Categories' },
      { to: '/admin/packages', icon: Package, label: 'Special Packages' },
    ],
  },
  {
    label: 'Customer',
    items: [
      { to: '/admin/feedback', icon: MessageSquare, label: 'Feedback' },
      { to: '/admin/support-tickets', icon: LifeBuoy, label: 'Support Tickets' },
      { to: '/admin/users', icon: Users, label: 'Users' },
    ],
  },
  {
    label: 'Content',
    items: [{ to: '/admin/blog-posts', icon: FileText, label: 'Blog Posts' }],
  },
  {
    label: 'Admin',
    items: [{ to: '/admin/settings', icon: Settings, label: 'Settings' }],
  },
];

export function Sidebar({ sidebarOpen, setSidebarOpen }) {
  const location = useLocation();
  const close = () => setSidebarOpen(false);

  // Close drawer automatically when route changes on mobile
  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, setSidebarOpen]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSidebarOpen(false);
        // Return focus to the header toggle so keyboard users are not dropped to <body>
        document.querySelector('[aria-controls="admin-sidebar-nav"]')?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen, setSidebarOpen]);

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      <div
        className={cn(
          'fixed inset-0 z-[var(--cq-z-drawer-backdrop)] bg-black/65 backdrop-blur-sm transition-opacity duration-300 motion-reduce:transition-none lg:hidden',
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={close}
        aria-hidden="true"
      />

      {/* Sidebar Panel */}
      <aside
        id="admin-sidebar-nav"
        aria-label="Admin navigation"
        className={cn(
          'fixed top-0 left-0 h-full z-[var(--cq-z-drawer)] w-72 bg-night-forest border-r border-border',
          'flex flex-col shadow-[var(--shadow-xl)]',
          'transform transition-[transform,visibility] duration-300 ease-out motion-reduce:transition-none',
          'lg:translate-x-0 lg:static lg:inset-0 lg:w-64 lg:shadow-none shrink-0',
          // Closed drawer below lg is removed from tab order / a11y tree after sliding out
          sidebarOpen ? 'translate-x-0' : '-translate-x-full max-lg:invisible'
        )}
      >
        {/* Sidebar Header */}
        <div className="flex items-center justify-between px-4 h-[4.5rem] border-b border-border shrink-0">
          <BrandLogo
            to="/admin/dashboard"
            presentation="admin"
            subtitle="Admin Panel"
          />
          <button
            type="button"
            onClick={close}
            className="lg:hidden inline-flex items-center justify-center min-w-10 min-h-10 p-2 rounded-lg text-text-muted hover:text-warm-paper hover:bg-forest-700/80 transition-colors cursor-pointer"
            aria-label="Close sidebar"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto py-4 space-y-6 px-3">
          <div className="space-y-1">
            <NavLink
              to="/admin/dashboard"
              end
              onClick={close}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 min-h-11 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors border-l-2',
                  isActive
                    ? 'bg-trail-lime/12 text-trail-lime border-trail-lime'
                    : 'text-text-secondary hover:text-warm-paper hover:bg-forest-700/80 border-transparent'
                )
              }
            >
              {({ isActive }) => (
                <>
                  <LayoutDashboard
                    size={18}
                    className={isActive ? 'text-trail-lime' : 'text-text-muted'}
                    aria-hidden="true"
                  />
                  <span>Dashboard Overview</span>
                </>
              )}
            </NavLink>
          </div>

          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[11px] font-bold text-text-muted uppercase tracking-[0.14em] mb-1.5 truncate">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const NavIcon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      onClick={close}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3 min-h-11 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors border-l-2 group',
                          isActive
                            ? 'bg-trail-lime/12 text-trail-lime border-trail-lime'
                            : 'text-text-secondary hover:text-warm-paper hover:bg-forest-700/80 border-transparent'
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <NavIcon
                            size={18}
                            className={
                              isActive
                                ? 'text-trail-lime shrink-0'
                                : 'text-text-muted group-hover:text-warm-paper shrink-0'
                            }
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-3 py-3 border-t border-border shrink-0 space-y-2">
          <Link
            to="/"
            onClick={close}
            className="flex items-center gap-2.5 min-h-10 px-3 py-2 rounded-lg text-xs font-medium text-text-secondary hover:text-trail-lime hover:bg-forest-700/80 transition-colors"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>View Storefront</span>
          </Link>
          <p className="text-[11px] text-text-muted text-center">
            CampQuest &copy; {new Date().getFullYear()}
          </p>
        </div>
      </aside>
    </>
  );
}
