import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';

interface User {
  id: string;
  email?: string;
  phone?: string;
  name?: string;
  registeredAt: string;
  preferences: {
    notifications?: boolean;
    voiceEnabled?: boolean;
    language?: string;
  };
  conversationCount?: number;
  lastActivity?: string;
}

export default function AdminUsers() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [sortBy, setSortBy] = useState<string>('recent');
  const { toast } = useToast();

  // Fetch users
  const { data: users = [], isLoading, refetch } = useQuery({
    queryKey: ['/api/admin/users', { search: searchQuery, sort: sortBy }],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchQuery) params.set('search', searchQuery);
      if (sortBy) params.set('sort', sortBy);
      
      const response = await fetch(`/api/admin/users?${params}`);
      if (!response.ok) throw new Error('Failed to fetch users');
      return response.json();
    }
  });

  // Update user mutation
  const updateUserMutation = useMutation({
    mutationFn: async ({ userId, updates }: { userId: string; updates: Partial<User> }) => {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
      if (!response.ok) throw new Error('Failed to update user');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/users'] });
      setEditDialogOpen(false);
      setSelectedUser(null);
      toast({
        title: "User Updated",
        description: "User settings have been updated successfully."
      });
    }
  });

  // Filter and sort users
  const filteredUsers = users.filter((user: User) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      user.name?.toLowerCase().includes(query) ||
      user.email?.toLowerCase().includes(query) ||
      user.phone?.toLowerCase().includes(query)
    );
  });

  const sortedUsers = [...filteredUsers].sort((a: User, b: User) => {
    switch (sortBy) {
      case 'name':
        return (a.name || '').localeCompare(b.name || '');
      case 'email':
        return (a.email || '').localeCompare(b.email || '');
      case 'conversations':
        return (b.conversationCount || 0) - (a.conversationCount || 0);
      case 'recent':
      default:
        return new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime();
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

  const formatTimeAgo = (timestamp: string) => {
    const now = new Date().getTime();
    const time = new Date(timestamp).getTime();
    const diff = Math.floor((now - time) / 1000 / 60); // minutes
    
    if (diff < 1) return 'just now';
    if (diff < 60) return `${diff}m ago`;
    if (diff < 1440) return `${Math.floor(diff / 60)}h ago`;
    return `${Math.floor(diff / 1440)}d ago`;
  };

  const getUserDisplay = (user: User) => {
    return user.name || user.email || user.phone || `User ${user.id.slice(-6)}`;
  };

  const handleEditUser = (user: User) => {
    setSelectedUser(user);
    setEditDialogOpen(true);
  };

  const handleUpdateUser = () => {
    if (!selectedUser) return;
    updateUserMutation.mutate({
      userId: selectedUser.id,
      updates: {
        name: selectedUser.name,
        preferences: selectedUser.preferences
      }
    });
  };



  return (
    <AdminLayout 
      title="Users Management" 
      description="Manage conference attendees and their preferences"
    >
      <div className="space-y-6">
        {/* Controls */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Users ({users.length})</CardTitle>
              <Button variant="outline" onClick={() => refetch()}>
                <i className="fas fa-refresh mr-2"></i>
                Refresh
              </Button>
            </div>
            <div className="flex space-x-4">
              <div className="flex-1">
                <Input
                  placeholder="Search by name, email, or phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="recent">Most Recent</SelectItem>
                  <SelectItem value="name">Name A-Z</SelectItem>
                  <SelectItem value="email">Email A-Z</SelectItem>
                  <SelectItem value="conversations">Most Active</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardHeader>
        </Card>

        {/* Users Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-6">
          {isLoading ? (
            Array.from({ length: 6 }).map((_, i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6">
                  <div className="space-y-3">
                    <div className="h-4 bg-gray-200 rounded w-3/4"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2"></div>
                    <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                  </div>
                </CardContent>
              </Card>
            ))
          ) : sortedUsers.length === 0 ? (
            <div className="col-span-full">
              <Card>
                <CardContent className="p-8 text-center">
                  <i className="fas fa-users text-4xl text-gray-300 mb-4"></i>
                  <h3 className="text-lg font-medium text-gray-900 mb-2">No Users Found</h3>
                  <p className="text-gray-500">
                    {searchQuery ? 'No users match your search criteria' : 'No users have registered yet'}
                  </p>
                </CardContent>
              </Card>
            </div>
          ) : (
            sortedUsers.map((user: User) => (
              <Card key={user.id} className="hover:shadow-md transition-shadow">
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <i className="fas fa-user text-blue-600"></i>
                      </div>
                      <div>
                        <h3 className="font-medium text-gray-900">
                          {getUserDisplay(user)}
                        </h3>
                        <p className="text-sm text-gray-500">
                          Registered {formatTimeAgo(user.registeredAt)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEditUser(user)}
                    >
                      <i className="fas fa-edit"></i>
                    </Button>
                  </div>

                  <div className="space-y-2 mb-4">
                    {user.email && (
                      <div className="flex items-center space-x-2">
                        <i className="fas fa-envelope text-gray-400 w-4"></i>
                        <span className="text-sm text-gray-600">{user.email}</span>
                      </div>
                    )}
                    {user.phone && (
                      <div className="flex items-center space-x-2">
                        <i className="fas fa-phone text-gray-400 w-4"></i>
                        <span className="text-sm text-gray-600">{user.phone}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {user.preferences.voiceEnabled && (
                        <Badge variant="secondary" className="text-xs">
                          <i className="fas fa-microphone mr-1"></i>
                          Voice
                        </Badge>
                      )}
                      {user.preferences.notifications && (
                        <Badge variant="secondary" className="text-xs">
                          <i className="fas fa-bell mr-1"></i>
                          Notifications
                        </Badge>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-gray-900">
                        {user.conversationCount || 0} conversations
                      </p>
                      {user.lastActivity && (
                        <p className="text-xs text-gray-500">
                          Last: {formatTimeAgo(user.lastActivity)}
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Edit User Dialog */}
        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Edit User Settings</DialogTitle>
            </DialogHeader>
            {selectedUser && (
              <div className="space-y-6">
                <div>
                  <label className="text-sm font-medium">Display Name</label>
                  <Input
                    value={selectedUser.name || ''}
                    onChange={(e) => setSelectedUser({
                      ...selectedUser,
                      name: e.target.value
                    })}
                    placeholder="Enter display name"
                  />
                </div>

                <div className="space-y-4">
                  <h4 className="text-sm font-medium">Preferences</h4>
                  
                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm">Voice Enabled</label>
                      <p className="text-xs text-muted-foreground">Allow voice interactions</p>
                    </div>
                    <Switch
                      checked={selectedUser.preferences.voiceEnabled || false}
                      onCheckedChange={(checked) => setSelectedUser({
                        ...selectedUser,
                        preferences: {
                          ...selectedUser.preferences,
                          voiceEnabled: checked
                        }
                      })}
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <label className="text-sm">Notifications</label>
                      <p className="text-xs text-muted-foreground">Receive notifications</p>
                    </div>
                    <Switch
                      checked={selectedUser.preferences.notifications || false}
                      onCheckedChange={(checked) => setSelectedUser({
                        ...selectedUser,
                        preferences: {
                          ...selectedUser.preferences,
                          notifications: checked
                        }
                      })}
                    />
                  </div>

                  <div>
                    <label className="text-sm font-medium">Language</label>
                    <Select
                      value={selectedUser.preferences.language || 'en'}
                      onValueChange={(value) => setSelectedUser({
                        ...selectedUser,
                        preferences: {
                          ...selectedUser.preferences,
                          language: value
                        }
                      })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="en">English</SelectItem>
                        <SelectItem value="es">Spanish</SelectItem>
                        <SelectItem value="fr">French</SelectItem>
                        <SelectItem value="de">German</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleUpdateUser} disabled={updateUserMutation.isPending}>
                    {updateUserMutation.isPending ? 'Updating...' : 'Update User'}
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </AdminLayout>
  );
}