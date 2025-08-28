import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const adminUserSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['admin', 'viewer']),
});

type AdminUserForm = z.infer<typeof adminUserSchema>;

interface AdminUser {
  id: string;
  username: string;
  role: string;
  lastLogin?: string;
  createdAt: string;
}

export default function AdminUsers() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<AdminUser | null>(null);
  const { toast } = useToast();

  const form = useForm<AdminUserForm>({
    resolver: zodResolver(adminUserSchema),
    defaultValues: {
      username: '',
      password: '',
      role: 'viewer',
    },
  });

  // Fetch admin users
  const { data: adminUsers = [], isLoading } = useQuery({
    queryKey: ['/api/admin/admin-users'],
    queryFn: async () => {
      const response = await fetch('/api/admin/admin-users');
      if (!response.ok) throw new Error('Failed to fetch admin users');
      return response.json();
    }
  });

  // Create admin user mutation
  const createAdminMutation = useMutation({
    mutationFn: async (data: AdminUserForm) => {
      const response = await fetch('/api/admin/admin-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to create admin user');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/admin-users'] });
      setDialogOpen(false);
      form.reset();
      toast({
        title: "Admin User Created",
        description: "New admin user has been created successfully."
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create admin user",
        variant: "destructive"
      });
    }
  });

  // Update admin user mutation
  const updateAdminMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<AdminUserForm> }) => {
      const response = await fetch(`/api/admin/admin-users/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to update admin user');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/admin-users'] });
      setDialogOpen(false);
      setEditingUser(null);
      form.reset();
      toast({
        title: "Admin User Updated",
        description: "Admin user has been updated successfully."
      });
    }
  });

  // Delete admin user mutation
  const deleteAdminMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/admin/admin-users/${id}`, {
        method: 'DELETE'
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to delete admin user');
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/admin-users'] });
      toast({
        title: "Admin User Deleted",
        description: "Admin user has been deleted successfully."
      });
    }
  });

  const handleSubmit = (data: AdminUserForm) => {
    if (editingUser) {
      updateAdminMutation.mutate({ id: editingUser.id, data });
    } else {
      createAdminMutation.mutate(data);
    }
  };

  const openEditDialog = (user: AdminUser) => {
    setEditingUser(user);
    form.reset({
      username: user.username,
      password: '', // Don't pre-fill password for security
      role: user.role as 'admin' | 'viewer',
    });
    setDialogOpen(true);
  };

  const openCreateDialog = () => {
    setEditingUser(null);
    form.reset();
    setDialogOpen(true);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getRoleBadgeColor = (role: string) => {
    return role === 'admin' ? 'bg-red-100 text-red-800' : 'bg-blue-100 text-blue-800';
  };

  return (
    <AdminLayout 
      title="Admin User Management" 
      description="Manage administrator accounts and permissions"
    >
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Admin Users</h2>
          <p className="text-gray-600">Create and manage administrator accounts</p>
        </div>
        <Button onClick={openCreateDialog}>
          <i className="fas fa-plus mr-2"></i>
          Add Admin User
        </Button>
      </div>

      {/* Current Admin Login Info */}
      <Card className="mb-6">
        <CardHeader>
          <CardTitle className="flex items-center">
            <i className="fas fa-info-circle mr-2 text-blue-600"></i>
            Current Admin Login Credentials
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-800">
              <strong>Username:</strong> admin<br/>
              <strong>Password:</strong> admin123<br/>
              <span className="text-xs text-blue-600">
                Note: Change the default password after logging in for security.
              </span>
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Admin Users List */}
      <Card>
        <CardHeader>
          <CardTitle>Administrator Accounts ({adminUsers.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
          ) : adminUsers.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <i className="fas fa-users text-4xl mb-4 text-gray-300"></i>
              <p>No admin users found</p>
            </div>
          ) : (
            <div className="space-y-4">
              {adminUsers.map((user: AdminUser) => (
                <div key={user.id} className="flex items-center justify-between p-4 border rounded-lg">
                  <div className="flex items-center space-x-4">
                    <div className="w-10 h-10 bg-gray-100 rounded-full flex items-center justify-center">
                      <i className="fas fa-user text-gray-600"></i>
                    </div>
                    <div>
                      <h3 className="font-medium text-gray-900">{user.username}</h3>
                      <div className="flex items-center space-x-2 text-sm text-gray-500">
                        <span>Created: {formatDate(user.createdAt)}</span>
                        {user.lastLogin && (
                          <>
                            <span>•</span>
                            <span>Last login: {formatDate(user.lastLogin)}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Badge className={getRoleBadgeColor(user.role)}>
                      {user.role}
                    </Badge>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => openEditDialog(user)}
                    >
                      <i className="fas fa-edit mr-1"></i>
                      Edit
                    </Button>
                    {user.username !== 'admin' && (
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => deleteAdminMutation.mutate(user.id)}
                        className="text-red-600 hover:bg-red-50"
                      >
                        <i className="fas fa-trash mr-1"></i>
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Create/Edit Admin User Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editingUser ? 'Edit Admin User' : 'Create New Admin User'}
            </DialogTitle>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="username"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Username</FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        placeholder="Enter username"
                        disabled={!!editingUser} // Don't allow username changes
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      Password {editingUser && '(leave blank to keep current)'}
                    </FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        type="password"
                        placeholder={editingUser ? "Enter new password" : "Enter password"}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="role"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Role</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select role" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="admin">Admin (Full access)</SelectItem>
                        <SelectItem value="viewer">Viewer (Read-only)</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end space-x-2">
                <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createAdminMutation.isPending || updateAdminMutation.isPending}
                >
                  {createAdminMutation.isPending || updateAdminMutation.isPending ? (
                    <i className="fas fa-spinner fa-spin mr-2"></i>
                  ) : null}
                  {editingUser ? 'Update' : 'Create'} Admin User
                </Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </AdminLayout>
  );
}