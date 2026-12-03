import React from 'react';
import {
  Menu,
  Bell,
  User,
  LogOut,
  Settings,
  ChevronDown,
  ExternalLink,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { cn } from '../lib/cn';
import {
  Dropdown,
  DropdownHeader,
  DropdownDivider,
  DropdownItem,
} from './ui';

const ADMIN_ROUTE_TITLES = [
  { prefix: '/admin/rental-orders', title: 'Rental Orders' },
  { prefix: '/admin/sales-orders', title: 'Sales Orders' },
  { prefix: '/admin/rental-products', title: 'Rental Products' },
  { prefix: '/admin/sales-products', title: 'Sales Products' },
  { prefix: '/admin/categories', title: 'Categories' },
  { prefix: '/admin/packages', title: 'Special Packages' },
  { prefix: '/admin/feedback', title: 'Feedback' },
  { prefix: '/admin/support-tickets', title: 'Support Tickets' },
  { prefix: '/admin/users', title: 'Users' },
  { prefix: '/admin/blog-posts', title: 'Blog Posts' },
  { prefix: '/admin/settings', title: 'Settings' },
];

function getAdminPageTitle(pathname) {
  const match = ADMIN_ROUTE_TITLES.find((route) =>
    pathname.startsWith(route.prefix)
  );
  return match ? match.title : 'Dashboard Overview';
}

export function Header({ sidebarOpen = false, setSidebarOpen }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const pageTitle = getAdminPageTitle(location.pathname);

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  return (
    <header className="bg-night-forest border-b border-border h-16 flex items-center px-4 sm:px-6 shrink-0 gap-3">
      {/* Hamburger — mobile & tablet */}
      <button
        type="button"
        onClick={() => setSidebarOpen(true)}
        className="inline-flex items-center justify-center min-w-11 min-h-11 p-2 -ml-2 rounded-lg text-text-secondary hover:text-warm-paper hover:bg-forest-700/80 transition-colors lg:hidden shrink-0 cursor-pointer"
        aria-label="Open admin navigation"
        aria-controls="admin-sidebar-nav"
        aria-expanded={sidebarOpen}
      >
        <Menu size={20} aria-hidden="true" />
      </button>

      {/* Page Heading */}
      <div className="flex-1 min-w-0">
        <h1 className="text-base sm:text-lg font-bold text-warm-paper truncate">
          {pageTitle}
        </h1>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button
          type="button"
          className="relative inline-flex items-center justify-center min-w-10 min-h-10 p-2 rounded-lg text-text-secondary hover:text-warm-paper hover:bg-forest-700/80 transition-colors cursor-pointer"
          aria-label="Notifications"
        >
          <Bell size={19} aria-hidden="true" />
          <span
            className="absolute top-2 right-2 w-2 h-2 bg-trail-lime rounded-full"
            aria-hidden="true"
          />
        </button>

        <Dropdown
          align="right"
          widthClass="w-52"
          trigger={({ open }) => (
            <button
              type="button"
              aria-label="Admin user menu"
              className="inline-flex items-center gap-2 min-h-10 p-1.5 rounded-lg text-text-secondary hover:text-warm-paper hover:bg-forest-700/80 transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 bg-trail-lime/15 border border-trail-lime/40 rounded-full flex items-center justify-center shrink-0">
                <User size={15} className="text-trail-lime" aria-hidden="true" />
              </div>
              <span className="text-sm font-medium hidden sm:block max-w-[8rem] truncate text-warm-paper">
                {user?.name || 'Admin'}
              </span>
              <ChevronDown
                size={14}
                className={cn(
                  'hidden sm:block transition-transform duration-200 motion-reduce:transition-none',
                  open && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>
          )}
        >
          <DropdownHeader>
            <p className="text-warm-paper text-sm font-semibold truncate">
              {user?.name || 'Admin'}
            </p>
            <p className="text-text-muted text-xs truncate">
              {user?.email || 'admin@campquest.com'}
            </p>
          </DropdownHeader>
          <DropdownItem to="/" icon={<ExternalLink size={15} />}>
            View Storefront
          </DropdownItem>
          <DropdownItem to="/admin/settings" icon={<Settings size={15} />}>
            Settings
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem
            onClick={handleLogout}
            tone="danger"
            icon={<LogOut size={15} />}
          >
            Log out
          </DropdownItem>
        </Dropdown>
      </div>
    </header>
  );
}
