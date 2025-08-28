import { useLocation } from 'wouter';
import { cn } from '@/lib/utils';
import { useState } from 'react';

const navigation = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: 'fas fa-tachometer-alt' },
  { name: 'Support Tickets', href: '/admin/support', icon: 'fas fa-ticket-alt' },
  { name: 'Conversations', href: '/admin/conversations', icon: 'fas fa-comments' },
  { name: 'User Management', href: '/admin/users', icon: 'fas fa-users' },
  { name: 'Sessions', href: '/admin/sessions', icon: 'fas fa-key' },
  { name: 'Allow Lists', href: '/admin/allowlists', icon: 'fas fa-shield-alt' },
  { name: 'Conference Agenda', href: '/admin/agenda', icon: 'fas fa-calendar-alt' },
  { name: 'Admin Users', href: '/admin/admin-users', icon: 'fas fa-user-shield' },
  { name: 'Testing UI', href: '/admin/testing', icon: 'fas fa-vials' },
  { name: 'Analytics', href: '/admin/analytics', icon: 'fas fa-chart-line' },
  { name: 'System Settings', href: '/admin/settings', icon: 'fas fa-cog' },
];

const quickActions = [
  { name: 'Add User', icon: 'fas fa-plus' },
  { name: 'Run Test', icon: 'fas fa-play' },
];

export default function Sidebar() {
  const [location, navigate] = useLocation();
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  return (
    <>
      {/* Mobile menu button */}
      <button 
        onClick={() => setIsMobileOpen(true)}
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-white rounded-lg shadow-lg border"
      >
        <i className="fas fa-bars text-gray-600"></i>
      </button>

      {/* Mobile overlay */}
      {isMobileOpen && (
        <div 
          className="lg:hidden fixed inset-0 z-40 bg-black/50" 
          onClick={() => setIsMobileOpen(false)}
        />
      )}
      
      {/* Sidebar */}
      <aside className={cn(
        "fixed lg:static inset-y-0 left-0 z-50 w-64 bg-white shadow-lg border-r border-gray-200 transform transition-transform duration-200 ease-in-out lg:translate-x-0",
        isMobileOpen ? "translate-x-0" : "-translate-x-full lg:block"
      )}>
        {/* Logo */}
        <div className="p-4 sm:p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 sm:space-x-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 bg-blue-600 rounded-lg flex items-center justify-center">
                <i className="fas fa-robot text-white text-sm sm:text-lg"></i>
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-sm sm:text-lg font-semibold text-gray-900 truncate">Conference AI</h1>
                <p className="text-xs sm:text-sm text-gray-500 hidden sm:block">Admin Dashboard</p>
              </div>
            </div>
            {/* Mobile close button */}
            <button 
              onClick={() => setIsMobileOpen(false)}
              className="lg:hidden p-1 text-gray-400 hover:text-gray-600"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
        </div>

      {/* Navigation */}
      <nav className="mt-6">
        <div className="px-4">
          <div className="space-y-1">
            {navigation.map((item) => {
              const isActive = location === item.href || (item.href === '/admin/dashboard' && location === '/admin');
              return (
                <button
                  key={item.name}
                  onClick={() => {
                    navigate(item.href);
                    setIsMobileOpen(false); // Close mobile menu on navigation
                  }}
                  className={cn(
                    'w-full text-left flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-colors',
                    isActive
                      ? 'bg-blue-50 text-blue-600 border-r-2 border-blue-600 rounded-r-none'
                      : 'text-gray-700 hover:bg-gray-50'
                  )}
                >
                  <i className={cn(item.icon, 'mr-3 text-base')}></i>
                  {item.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="mt-8 px-4">
          <h3 className="px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider">Quick Actions</h3>
          <div className="mt-3 space-y-1">
            {quickActions.map((action) => (
              <button
                key={action.name}
                className="w-full text-left text-gray-700 hover:bg-gray-50 flex items-center px-4 py-2 text-sm rounded-lg"
              >
                <i className={cn(action.icon, 'mr-3 text-sm')}></i>
                {action.name}
              </button>
            ))}
          </div>
        </div>
      </nav>
    </aside>
    </>
  );
}
