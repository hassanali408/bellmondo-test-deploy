import AdminLayout from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AdminAnalytics() {
  return (
    <AdminLayout 
      title="Analytics" 
      description="System performance and usage analytics"
    >
      <Card>
        <CardHeader>
          <CardTitle>System Analytics</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">Analytics dashboard will be implemented here.</p>
          <div className="mt-4 text-sm text-gray-500">
            Features to include:
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>Usage patterns by channel</li>
              <li>Response time trends</li>
              <li>Token usage optimization</li>
              <li>User engagement metrics</li>
              <li>System performance monitoring</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
