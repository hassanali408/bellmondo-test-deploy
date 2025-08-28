import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';

interface AllowlistEmail {
  id: string;
  email: string;
  domain?: string;
  createdAt: string;
}

interface AllowlistPhone {
  id: string;
  phone: string;
  prefix?: string;
  createdAt: string;
}

export default function AdminAllowlists() {
  const [newEmail, setNewEmail] = useState('');
  const [newEmailDomain, setNewEmailDomain] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPhonePrefix, setNewPhonePrefix] = useState('');
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const [phoneDialogOpen, setPhoneDialogOpen] = useState(false);
  const { toast } = useToast();

  // Fetch allowlist emails
  const { data: emails = [], isLoading: emailsLoading } = useQuery({
    queryKey: ['/api/admin/allowlist/emails'],
    queryFn: async () => {
      const response = await fetch('/api/admin/allowlist/emails');
      if (!response.ok) throw new Error('Failed to fetch emails');
      return response.json();
    }
  });

  // Fetch allowlist phones
  const { data: phones = [], isLoading: phonesLoading } = useQuery({
    queryKey: ['/api/admin/allowlist/phones'],
    queryFn: async () => {
      const response = await fetch('/api/admin/allowlist/phones');
      if (!response.ok) throw new Error('Failed to fetch phones');
      return response.json();
    }
  });

  // Add email mutation
  const addEmailMutation = useMutation({
    mutationFn: async (data: { email: string; domain?: string }) => {
      const response = await fetch('/api/admin/allowlist/emails', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Failed to add email');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/allowlist/emails'] });
      setNewEmail('');
      setNewEmailDomain('');
      setEmailDialogOpen(false);
      toast({
        title: "Email Added",
        description: "Email has been added to the allowlist successfully."
      });
    }
  });

  // Add phone mutation
  const addPhoneMutation = useMutation({
    mutationFn: async (data: { phone: string; prefix?: string }) => {
      const response = await fetch('/api/admin/allowlist/phones', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) throw new Error('Failed to add phone');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/allowlist/phones'] });
      setNewPhone('');
      setNewPhonePrefix('');
      setPhoneDialogOpen(false);
      toast({
        title: "Phone Added",
        description: "Phone number has been added to the allowlist successfully."
      });
    }
  });

  // Remove email mutation
  const removeEmailMutation = useMutation({
    mutationFn: async (emailId: string) => {
      const response = await fetch(`/api/admin/allowlist/emails/${emailId}`, {
        method: 'DELETE'
      });
      if (!response.ok) throw new Error('Failed to remove email');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/allowlist/emails'] });
      toast({
        title: "Email Removed",
        description: "Email has been removed from the allowlist."
      });
    }
  });

  // Remove phone mutation
  const removePhoneMutation = useMutation({
    mutationFn: async (phoneId: string) => {
      const response = await fetch(`/api/admin/allowlist/phones/${phoneId}`, {
        method: 'DELETE'
      });
      if (!response.ok) throw new Error('Failed to remove phone');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/allowlist/phones'] });
      toast({
        title: "Phone Removed",
        description: "Phone number has been removed from the allowlist."
      });
    }
  });

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const handleAddEmail = () => {
    const email = newEmail.trim();
    const domain = newEmailDomain.trim();
    
    if (!email && !domain) {
      toast({
        title: "Input Required",
        description: "Please provide either an email address or a domain.",
        variant: "destructive"
      });
      return;
    }
    
    addEmailMutation.mutate({ 
      email: email || undefined, 
      domain: domain || undefined 
    });
  };

  const handleAddPhone = () => {
    if (!newPhone.trim()) return;
    addPhoneMutation.mutate({ 
      phone: newPhone.trim(), 
      prefix: newPhonePrefix.trim() || undefined 
    });
  };

  return (
    <AdminLayout 
      title="Allowlists Management" 
      description="Manage pre-approved emails and phone numbers for conference access"
    >
      <Tabs defaultValue="emails" className="space-y-6">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="emails">Email Allowlist</TabsTrigger>
          <TabsTrigger value="phones">Phone Allowlist</TabsTrigger>
        </TabsList>

        <TabsContent value="emails" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-7">
              <div>
                <CardTitle>Email Allowlist</CardTitle>
                <p className="text-sm text-muted-foreground mt-2">
                  Pre-approved email addresses and domains for conference access
                </p>
              </div>
              <Dialog open={emailDialogOpen} onOpenChange={setEmailDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <i className="fas fa-plus mr-2"></i>
                    Add Email
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Email to Allowlist</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Email Address (Optional for domain-only entries)</label>
                      <Input
                        type="email"
                        placeholder="user@example.com (leave empty for domain-only)"
                        value={newEmail}
                        onChange={(e) => setNewEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Domain</label>
                      <Input
                        placeholder="example.com"
                        value={newEmailDomain}
                        onChange={(e) => setNewEmailDomain(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        For domain-only entries, leave email empty and just specify domain (e.g., "rainventures.ai")
                      </p>
                    </div>
                    <div className="flex justify-end space-x-2">
                      <Button variant="outline" onClick={() => setEmailDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleAddEmail} disabled={addEmailMutation.isPending}>
                        {addEmailMutation.isPending ? 'Adding...' : 'Add Email'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {emailsLoading ? (
                <div className="text-center py-8">Loading emails...</div>
              ) : emails.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No emails in allowlist. Add some to get started.
                </div>
              ) : (
                <div className="space-y-3">
                  {emails.map((email: AllowlistEmail) => (
                    <div key={email.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <i className="fas fa-envelope text-blue-500"></i>
                        <div>
                          {email.email ? (
                            <p className="font-medium">{email.email}</p>
                          ) : (
                            <p className="font-medium">@{email.domain}</p>
                          )}
                          {email.email && email.domain && (
                            <p className="text-sm text-muted-foreground">Domain: {email.domain}</p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Added: {formatDate(email.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary">Active</Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeEmailMutation.mutate(email.id)}
                          disabled={removeEmailMutation.isPending}
                        >
                          <i className="fas fa-trash text-red-500"></i>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="phones" className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-7">
              <div>
                <CardTitle>Phone Allowlist</CardTitle>
                <p className="text-sm text-muted-foreground mt-2">
                  Pre-approved phone numbers and prefixes for conference access
                </p>
              </div>
              <Dialog open={phoneDialogOpen} onOpenChange={setPhoneDialogOpen}>
                <DialogTrigger asChild>
                  <Button>
                    <i className="fas fa-plus mr-2"></i>
                    Add Phone
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Phone to Allowlist</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <label className="text-sm font-medium">Phone Number</label>
                      <Input
                        type="tel"
                        placeholder="+1234567890"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-sm font-medium">Country Prefix (Optional)</label>
                      <Input
                        placeholder="+1"
                        value={newPhonePrefix}
                        onChange={(e) => setNewPhonePrefix(e.target.value)}
                      />
                      <p className="text-xs text-muted-foreground mt-1">
                        If specified, allows all numbers with this prefix
                      </p>
                    </div>
                    <div className="flex justify-end space-x-2">
                      <Button variant="outline" onClick={() => setPhoneDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button onClick={handleAddPhone} disabled={addPhoneMutation.isPending}>
                        {addPhoneMutation.isPending ? 'Adding...' : 'Add Phone'}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {phonesLoading ? (
                <div className="text-center py-8">Loading phones...</div>
              ) : phones.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No phone numbers in allowlist. Add some to get started.
                </div>
              ) : (
                <div className="space-y-3">
                  {phones.map((phone: AllowlistPhone) => (
                    <div key={phone.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <i className="fas fa-phone text-green-500"></i>
                        <div>
                          <p className="font-medium">{phone.phone}</p>
                          {phone.prefix && (
                            <p className="text-sm text-muted-foreground">Prefix: {phone.prefix}</p>
                          )}
                          <p className="text-xs text-muted-foreground">
                            Added: {formatDate(phone.createdAt)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant="secondary">Active</Badge>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removePhoneMutation.mutate(phone.id)}
                          disabled={removePhoneMutation.isPending}
                        >
                          <i className="fas fa-trash text-red-500"></i>
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </AdminLayout>
  );
}