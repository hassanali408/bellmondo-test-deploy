import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import MetricCard from '@/components/admin/MetricCard';
import ActivityFeed from '@/components/admin/ActivityFeed';
import ChannelStatus from '@/components/admin/ChannelStatus';
import ConversationTable from '@/components/admin/ConversationTable';
import TokenUsage from '@/components/admin/TokenUsage';
import TestingUI from '@/components/admin/TestingUI';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export default function AdminDashboard() {
  const [showTestingUI, setShowTestingUI] = useState(false);
  const [, navigate] = useLocation();

  // Fetch real metrics from the API
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ['/api/admin/metrics'],
    queryFn: async () => {
      const response = await fetch('/api/admin/metrics');
      if (!response.ok) throw new Error('Failed to fetch metrics');
      return response.json();
    }
  });

  // Fetch support tickets for dashboard display
  const { data: supportTickets } = useQuery({
    queryKey: ['/api/admin/support-tickets'],
    queryFn: async () => {
      const response = await fetch('/api/admin/support-tickets');
      if (!response.ok) {
        throw new Error('Failed to fetch support tickets');
      }
      return response.json();
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const openTicketCount = (supportTickets as any[] || []).filter((t: any) => t.ticket?.status === 'open').length;

  return (
    <AdminLayout 
      title="Dashboard Overview" 
      description="Monitor your Conference AI Assistant system"
    >
      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6 mb-6 sm:mb-8">
        <MetricCard
          title="Active Conversations"
          value={metricsLoading ? '...' : metrics?.activeConversations?.toString() || '0'}
          icon="fas fa-comments"
          trend={{ value: 'Live', label: 'real-time', positive: true }}
          iconBgColor="bg-blue-100"
          iconColor="text-blue-600"
        />
        <MetricCard
          title="Registered Users"
          value={metricsLoading ? '...' : metrics?.registeredUsers?.toString() || '0'}
          icon="fas fa-users"
          trend={{ value: 'Active', label: 'total users', positive: true }}
          iconBgColor="bg-green-100"
          iconColor="text-green-600"
        />
        <MetricCard
          title="Avg Response Time"
          value={metricsLoading ? '...' : metrics?.avgResponseTime || '0ms'}
          icon="fas fa-stopwatch"
          trend={{ value: 'Live', label: 'calculated', positive: true }}
          iconBgColor="bg-yellow-100"
          iconColor="text-yellow-600"
        />
        <MetricCard
          title="System Uptime"
          value={metricsLoading ? '...' : metrics?.systemUptime || '100.00%'}
          icon="fas fa-heartbeat"
          trend={{ value: 'Live', label: '24h period', positive: true }}
          iconBgColor="bg-green-100"
          iconColor="text-green-600"
        />
      </div>

      {/* Support Tickets Alert */}
      {openTicketCount > 0 && (
        <div className="mb-6 sm:mb-8 bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0">
                <i className="fas fa-ticket-alt text-amber-600 text-xl"></i>
              </div>
              <div>
                <h3 className="text-lg font-medium text-amber-800">
                  Open Support Tickets
                </h3>
                <p className="text-sm text-amber-700">
                  You have {openTicketCount} open support ticket{openTicketCount !== 1 ? 's' : ''} requiring attention.
                </p>
              </div>
            </div>
            <Button 
              onClick={() => navigate('/admin/support')}
              className="bg-amber-600 hover:bg-amber-700 text-white"
            >
              View Tickets ({openTicketCount})
            </Button>
          </div>
        </div>
      )}

      {/* Real-time Activity & Channel Status */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6 mb-6 sm:mb-8">
        <ActivityFeed />
        <ChannelStatus onOpenTestingUI={() => setShowTestingUI(true)} />
      </div>

      {/* Recent Conversations & Token Usage */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 sm:gap-6">
        <ConversationTable />
        <TokenUsage />
      </div>

      {/* Testing UI Modal */}
      <Dialog open={showTestingUI} onOpenChange={setShowTestingUI}>
        <DialogContent className="max-w-6xl">
          <DialogHeader>
            <DialogTitle>Multi-Channel Testing UI</DialogTitle>
          </DialogHeader>
          <TestingUI />
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}
