import { useQuery } from '@tanstack/react-query';

const getChannelInfo = (channel: string) => {
  const channelMap: Record<string, { name: string; icon: string; color: string }> = {
    'web_text': { name: 'Web Chat', icon: 'fas fa-comments', color: 'bg-blue-100 text-blue-800' },
    'web_voice': { name: 'Web Voice', icon: 'fas fa-microphone', color: 'bg-purple-100 text-purple-800' },
    'whatsapp_text': { name: 'WhatsApp', icon: 'fab fa-whatsapp', color: 'bg-green-100 text-green-800' },
    'whatsapp_voice': { name: 'WhatsApp Voice', icon: 'fab fa-whatsapp', color: 'bg-green-100 text-green-800' },
    'twilio_voice': { name: 'Twilio Voice', icon: 'fas fa-phone', color: 'bg-indigo-100 text-indigo-800' }
  };
  return channelMap[channel] || { name: channel, icon: 'fas fa-circle', color: 'bg-gray-100 text-gray-800' };
};

const getStatusInfo = (status: string) => {
  const statusMap: Record<string, { label: string; color: string }> = {
    'active': { label: 'Active', color: 'bg-green-100 text-green-800' },
    'completed': { label: 'Completed', color: 'bg-gray-100 text-gray-800' },
    'failed': { label: 'Failed', color: 'bg-red-100 text-red-800' }
  };
  return statusMap[status] || { label: status, color: 'bg-gray-100 text-gray-800' };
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

const getUserInitials = (email?: string, phone?: string) => {
  if (email) {
    const name = email.split('@')[0];
    return name.length >= 2 ? name.slice(0, 2).toUpperCase() : name.toUpperCase();
  }
  if (phone) {
    return phone.slice(-2);
  }
  return '??';
};

export default function ConversationTable() {
  const { data: conversations = [], isLoading } = useQuery({
    queryKey: ['/api/admin/conversations'],
    queryFn: async () => {
      const response = await fetch('/api/admin/conversations');
      if (!response.ok) throw new Error('Failed to fetch conversations');
      return response.json();
    }
  });
  return (
    <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="p-6 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">Recent Conversations</h3>
          <button className="text-blue-600 hover:text-blue-800 text-sm font-medium">View All</button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">User</th>
              <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">Channel</th>
              <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Message</th>
              <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
              <th className="px-3 sm:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider hidden sm:table-cell">Time</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                  Loading conversations...
                </td>
              </tr>
            ) : conversations.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-4 text-center text-gray-500">
                  No conversations found
                </td>
              </tr>
            ) : (
              conversations.map((conversation: any) => {
                const channelInfo = getChannelInfo(conversation.channel);
                const statusInfo = getStatusInfo(conversation.status);
                const userInitials = getUserInitials(conversation.userEmail, conversation.userPhone);
                
                return (
                  <tr key={conversation.id}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="h-8 w-8 rounded-full bg-gray-200 flex items-center justify-center">
                          <span className="text-xs font-medium text-gray-600">{userInitials}</span>
                        </div>
                        <div className="ml-3">
                          <div className="text-sm font-medium text-gray-900">
                            {conversation.userEmail || conversation.userPhone || 'Unknown User'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <i className={`${channelInfo.icon} text-xs mr-2`}></i>
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${channelInfo.color}`}>
                          {channelInfo.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">
                        {conversation.lastMessage ? (
                          <span className="truncate max-w-xs block">
                            {conversation.lastMessage}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">No messages yet</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatTimeAgo(conversation.startedAt)}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
