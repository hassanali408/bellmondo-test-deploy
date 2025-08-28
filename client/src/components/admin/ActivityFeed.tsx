import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';

const getActivityColor = (level: string) => {
  const colorMap: Record<string, string> = {
    'info': 'bg-blue-500',
    'success': 'bg-green-500',
    'warn': 'bg-yellow-500',
    'error': 'bg-red-500',
  };
  return colorMap[level] || 'bg-gray-500';
};

const formatTimeAgo = (timestamp: string) => {
  const now = new Date().getTime();
  const time = new Date(timestamp).getTime();
  const diff = Math.floor((now - time) / 1000 / 60); // minutes
  
  if (diff < 1) return 'just now';
  if (diff < 60) return `${diff}m ago`;
  if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
  return `${Math.floor(diff / 1440)}d ago`;
};

export default function ActivityFeed() {
  const [, navigate] = useLocation();
  
  const { data: activities = [], isLoading } = useQuery({
    queryKey: ['/api/admin/activity'],
    queryFn: async () => {
      const response = await fetch('/api/admin/activity');
      if (!response.ok) throw new Error('Failed to fetch activity');
      return response.json();
    }
  });

  // Show only the last 5 activities
  const recentActivities = activities.slice(0, 5);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Recent Activity</h3>
          <button 
            onClick={() => navigate('/admin/activity')}
            className="text-blue-600 hover:text-blue-800 text-sm font-medium"
          >
            <i className="fas fa-external-link-alt mr-1"></i>
            View All
          </button>
        </div>
      </div>
      <div className="p-6">
        <div className="space-y-4">
          {isLoading ? (
            <div className="text-center text-gray-500 py-4">Loading activity...</div>
          ) : recentActivities.length === 0 ? (
            <div className="text-center text-gray-500 py-4">No recent activity</div>
          ) : (
            recentActivities.map((activity: any) => (
              <div key={activity.id} className="flex items-start space-x-3">
                <div className={`w-2 h-2 ${getActivityColor(activity.level)} rounded-full mt-2`}></div>
                <div className="flex-1">
                  <p className="text-sm text-gray-900">{activity.message}</p>
                  <p className="text-xs text-gray-500">{formatTimeAgo(activity.createdAt)}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
