import { ReactNode, useState } from 'react';
import { useLocation } from 'wouter';
import Sidebar from '@/components/admin/Sidebar';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useToast } from '@/hooks/use-toast';

interface AdminLayoutProps {
  children: ReactNode;
  title: string;
  description: string;
}

export default function AdminLayout({ children, title, description }: AdminLayoutProps) {
  const { admin, logout } = useAdminAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const handleLogout = () => {
    logout();
    toast({
      title: "Logged Out",
      description: "You have been successfully logged out.",
    });
    navigate('/admin');
  };

  return (
    <div className="flex h-full bg-gray-50">
      <Sidebar />
      <main className="flex-1 flex flex-col overflow-hidden lg:pl-0 pl-0">
        {/* Header */}
        <header className="bg-white shadow-sm border-b border-gray-200 px-3 sm:px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg sm:text-2xl font-semibold text-gray-900 truncate">{title}</h2>
              <p className="text-xs sm:text-sm text-gray-600 mt-1 hidden sm:block">{description}</p>
            </div>
            
            {/* Right Side - Status and User Section */}
            <div className="flex items-center space-x-4">
              {/* System Status */}
              <div className="hidden sm:flex items-center space-x-2">
                <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                <span className="text-sm font-medium text-gray-700">System Operational</span>
              </div>
              
              {/* Notification Icon - Separate from User Dropdown */}
              <button className="relative p-2 text-gray-600 hover:text-gray-800 hover:bg-gray-100 rounded-lg transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-5 5v-5z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 9a2 2 0 000-4 2 2 0 000 4z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
                </svg>
                <span className="absolute -top-2 -right-2 h-4 w-4 bg-red-500 rounded-full flex items-center justify-center text-xs text-white font-medium">3</span>
              </button>
              
              {/* User Section - Separate Dropdown */}
              <DropdownMenu open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="flex items-center space-x-3 p-2 hover:bg-gray-100 rounded-lg">
                    {/* Avatar */}
                    <img 
                      className="h-8 w-8 rounded-full object-cover border-2 border-gray-200" 
                      src="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80" 
                      alt="Admin user avatar" 
                    />
                    
                    {/* Username */}
                    <div className="hidden sm:block text-left">
                      <p className="text-sm font-medium text-gray-900">
                        {admin?.username || 'Admin User'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {admin?.role === 'admin' ? 'Administrator' : 'Viewer'}
                      </p>
                    </div>
                    
                    {/* Dropdown Arrow */}
                    <i className="fas fa-chevron-down text-gray-400 text-xs"></i>
                  </Button>
                </DropdownMenuTrigger>
                
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex items-center space-x-3">
                      <img 
                        className="h-10 w-10 rounded-full object-cover" 
                        src="https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?ixlib=rb-1.2.1&ixid=eyJhcHBfaWQiOjEyMDd9&auto=format&fit=facearea&facepad=2&w=256&h=256&q=80" 
                        alt="Admin user avatar" 
                      />
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">
                          {admin?.username || 'Admin User'}
                        </p>
                        <p className="text-xs leading-none text-muted-foreground">
                          {admin?.role === 'admin' ? 'Administrator' : 'Viewer'}
                        </p>
                      </div>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => navigate('/admin/settings')}>
                    <i className="fas fa-cog mr-2 h-4 w-4"></i>
                    <span>Settings</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate('/admin/admin-users')}>
                    <i className="fas fa-users-cog mr-2 h-4 w-4"></i>
                    <span>Manage Users</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout} className="text-red-600 focus:text-red-600">
                    <i className="fas fa-sign-out-alt mr-2 h-4 w-4"></i>
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>
        
        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6">
          {children}
        </div>
      </main>
    </div>
  );
}
