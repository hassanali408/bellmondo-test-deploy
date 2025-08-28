import AdminLayout from '@/components/layout/AdminLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function AdminSettings() {
  return (
    <AdminLayout 
      title="System Settings" 
      description="Configure system parameters and integrations"
    >
      <Card>
        <CardHeader>
          <CardTitle>System Configuration</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-gray-600">System settings interface will be implemented here.</p>
          <div className="mt-4 text-sm text-gray-500">
            Features to include:
            <ul className="list-disc list-inside mt-2 space-y-1">
              <li>OpenAI API configuration</li>
              <li>Twilio integration settings</li>
              <li>WhatsApp Business API setup</li>
              <li>ElevenLabs TTS configuration</li>
              <li>System prompts and responses</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
