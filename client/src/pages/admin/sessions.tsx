import { useEffect } from 'react';
import { useLocation } from 'wouter';
import Sessions from '@/components/admin/Sessions';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import AdminLayout from '@/components/layout/AdminLayout';

export default function AdminSessionsPage() {
  const { isAuthenticated, loading } = useAdminAuth();
  const [, navigate] = useLocation();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      navigate('/admin/login');
    }
  }, [isAuthenticated, loading, navigate]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return (
    <AdminLayout
      title="Sessions"
      description="Manage user sessions"
    >   
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Sidebar will be rendered by the layout */}
        <div className="flex-1 p-6">
          <Sessions />
        </div>
      </div>
    </div>
    </AdminLayout>
  );
}
