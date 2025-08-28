import { useQuery } from '@tanstack/react-query';

export default function TokenUsage() {
  const { data: tokenStats, isLoading } = useQuery({
    queryKey: ['/api/admin/token-usage'],
    queryFn: async () => {
      const response = await fetch('/api/admin/token-usage');
      if (!response.ok) throw new Error('Failed to fetch token usage');
      return response.json();
    }
  });

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Token Usage</h3>
        </div>
        <div className="p-6">
          <div className="text-center text-gray-500 py-4">Loading token usage...</div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200">
      <div className="p-6 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Token Usage</h3>
      </div>
      <div className="p-6">
        <div className="space-y-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Today's Usage</span>
              <span className="text-sm text-gray-500">{tokenStats?.todayUsage || '0'} / {tokenStats?.maxTokens || '1,000,000'}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-blue-600 h-2 rounded-full" 
                style={{ width: `${tokenStats?.usagePercentage || 0}%` }}
              ></div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Context Summaries</span>
              <span className="text-sm text-gray-500">{tokenStats?.summariesGenerated || 0}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className="bg-orange-500 h-2 rounded-full" 
                style={{ width: `${Math.min((tokenStats?.summariesGenerated || 0) / 100 * 100, 100)}%` }}
              ></div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200">
            <h4 className="text-sm font-medium text-gray-700 mb-3">By Channel</h4>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Web Chat</span>
                <span className="text-sm font-medium text-gray-900">{tokenStats?.byChannel?.webChat || 0}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">WhatsApp</span>
                <span className="text-sm font-medium text-gray-900">{tokenStats?.byChannel?.whatsapp || 0}%</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-600">Voice</span>
                <span className="text-sm font-medium text-gray-900">{tokenStats?.byChannel?.voice || 0}%</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
