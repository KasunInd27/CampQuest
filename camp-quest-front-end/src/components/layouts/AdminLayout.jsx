import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../Sidebar';
import { Header } from '../Adminheader';

/**
 * Shared layout shell for CampQuest administration pages.
 */
export function AdminLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex h-screen bg-night-forest text-warm-paper overflow-hidden">
      <a href="#admin-main-content" className="cq-skip-link">
        Skip to admin content
      </a>
      <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
      <div className="flex flex-col flex-1 overflow-hidden min-w-0">
        <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
        <main
          id="admin-main-content"
          className="flex-1 overflow-y-auto bg-surface/70 p-4 sm:p-6 lg:p-8 w-full"
        >
          <div className="max-w-7xl mx-auto w-full min-w-0">
            {children ?? <Outlet />}
          </div>
        </main>
      </div>
    </div>
  );
}

export default AdminLayout;
