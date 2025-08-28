import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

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

const formatFullDate = (timestamp: string) => {
  return new Date(timestamp).toLocaleString();
};

export default function AdminActivityPage() {
  const [page, setPage] = useState(1);
  const [limit] = useState(50);
  const [levelFilter, setLevelFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const { data: activities = [], isLoading } = useQuery({
    queryKey: ['/api/admin/activity', page, limit, levelFilter, searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: limit.toString(),
        ...(levelFilter !== 'all' && { level: levelFilter }),
        ...(searchTerm && { search: searchTerm })
      });
      
      const response = await fetch(`/api/admin/activity?${params}`);
      if (!response.ok) throw new Error('Failed to fetch activity');
      return response.json();
    }
  });

  const filteredActivities = activities.filter((activity: any) => {
    if (levelFilter !== 'all' && activity.level !== levelFilter) return false;
    if (searchTerm && !activity.message.toLowerCase().includes(searchTerm.toLowerCase())) return false;
    return true;
  });

  return (
    <AdminLayout 
      title="Activity Feed" 
      description="View all system activities and events"
    >
      <div className="space-y-6">
        {/* Filters */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search activities..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="max-w-md"
              />
            </div>
            <Select value={levelFilter} onValueChange={setLevelFilter}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by level" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Levels</SelectItem>
                <SelectItem value="info">Info</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="warn">Warning</SelectItem>
                <SelectItem value="error">Error</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Activity List */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200">
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">
              System Activities ({filteredActivities.length})
            </h3>
          </div>
          
          <div className="p-6">
            {isLoading ? (
              <div className="text-center text-gray-500 py-8">Loading activities...</div>
            ) : filteredActivities.length === 0 ? (
              <div className="text-center text-gray-500 py-8">No activities found</div>
            ) : (
              <div className="space-y-4">
                {filteredActivities.map((activity: any) => (
                  <div key={activity.id} className="flex items-start space-x-4 p-4 border border-gray-100 rounded-lg hover:bg-gray-50">
                    <div className={`w-3 h-3 ${getActivityColor(activity.level)} rounded-full mt-2 flex-shrink-0`}></div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between">
                        <p className="text-sm text-gray-900">{activity.message}</p>
                        <div className="flex flex-col items-end text-xs text-gray-500 ml-4">
                          <span>{formatTimeAgo(activity.createdAt)}</span>
                          <span>{formatFullDate(activity.createdAt)}</span>
                        </div>
                      </div>
                      {activity.details && (
                        <div className="mt-2 text-xs text-gray-600 bg-gray-50 p-2 rounded">
                          <pre className="whitespace-pre-wrap">{JSON.stringify(activity.details, null, 2)}</pre>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pagination */}
        <div className="flex justify-center">
          <div className="flex space-x-2">
            <Button
              variant="outline"
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
            >
              Previous
            </Button>
            <span className="flex items-center px-4 py-2 text-sm text-gray-700">
              Page {page}
            </span>
            <Button
              variant="outline"
              onClick={() => setPage(page + 1)}
              disabled={filteredActivities.length < limit}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
