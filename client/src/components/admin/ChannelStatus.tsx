import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';

const getStatusBadge = (status: string) => {
  switch (status) {
    case 'operational':
      return 'bg-green-100 text-green-800';
    case 'high-latency':
      return 'bg-yellow-100 text-yellow-800';
    case 'degraded':
      return 'bg-orange-100 text-orange-800';
    case 'offline':
      return 'bg-red-100 text-red-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

interface ChannelStatusProps {
  onOpenTestingUI?: () => void;
}

export default function ChannelStatus({ onOpenTestingUI }: ChannelStatusProps) {
  const { data: channels = [], isLoading } = useQuery({
    queryKey: ['/api/admin/channel-status'],
    queryFn: async () => {
      const response = await fetch('/api/admin/channel-status');
      if (!response.ok) throw new Error('Failed to fetch channel status');
      return response.json();
    }
  });

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="p-6 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Channel Status</h3>
      </div>
      <div className="p-6">
        <div className="space-y-6">
          {isLoading ? (
            <div className="text-center text-gray-500 py-4">Loading channel status...</div>
          ) : channels.length === 0 ? (
            <div className="text-center text-gray-500 py-4">No channels configured</div>
          ) : (
            channels.map((channel: any) => (
              <div key={channel.channel} className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className={`w-10 h-10 ${channel.iconBg || 'bg-gray-100'} rounded-lg flex items-center justify-center`}>
                    <i className={`${channel.icon || 'fas fa-circle'} ${channel.iconColor || 'text-gray-600'}`}></i>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-gray-900">{channel.channel}</h4>
                    <p className="text-xs text-gray-500">{channel.sessions} active sessions</p>
                  </div>
                </div>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadge(channel.status)}`}>
                {channel.status === 'operational' ? 'Operational' : 
                 channel.status === 'high-latency' ? 'High Latency' : 
                 channel.status === 'degraded' ? 'Degraded' : 'Offline'}
              </span>
              </div>
            ))
          )}
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200">
          <Button onClick={onOpenTestingUI} className="w-full bg-blue-600 hover:bg-blue-700">
            <i className="fas fa-vials mr-2"></i>
            Open Testing UI
          </Button>
        </div>
      </div>
    </div>
  );
}
