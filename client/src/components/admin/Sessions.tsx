import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/hooks/use-toast';

interface Session {
  id: string;
  userId: string;
  uuid: string;
  loginTime: string;
  expiresAt: string;
  userAgent: string;
  ipAddress: string;
}

interface SessionsResponse {
  count: number;
  sessions: Session[];
}

export default function Sessions() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [sortBy, setSortBy] = useState('loginTime');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const { toast } = useToast();

  useEffect(() => {
    fetchSessions();
  }, []);

  const fetchSessions = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/sessions', {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
        }
      });

      if (!response.ok) {
        throw new Error('Failed to fetch sessions');
      }

      const data: SessionsResponse = await response.json();
      setSessions(data.sessions);
    } catch (error) {
      console.error('Error fetching sessions:', error);
      toast({
        title: "Error",
        description: "Failed to fetch sessions",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = () => {
    fetchSessions();
  };

  const handleForceLogout = async (sessionId: string) => {
    try {
      const response = await fetch('/api/admin/force-logout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('adminToken')}`
        },
        body: JSON.stringify({ sessionId })
      });

      if (!response.ok) {
        throw new Error('Failed to force logout');
      }

      toast({
        title: "Success",
        description: "User forcefully logged out",
      });

      // Refresh sessions list
      fetchSessions();
    } catch (error) {
      console.error('Error forcing logout:', error);
      toast({
        title: "Error",
        description: "Failed to force logout user",
        variant: "destructive"
      });
    }
  };

  const filteredAndSortedSessions = sessions
    .filter(session => {
      const matchesSearch = 
        session.uuid.toLowerCase().includes(searchTerm.toLowerCase()) ||
        session.ipAddress.toLowerCase().includes(searchTerm.toLowerCase()) ||
        session.userAgent.toLowerCase().includes(searchTerm.toLowerCase());
      
      if (filterStatus === 'all') return matchesSearch;
      if (filterStatus === 'active') return matchesSearch && new Date(session.expiresAt) > new Date();
      if (filterStatus === 'expired') return matchesSearch && new Date(session.expiresAt) <= new Date();
      
      return matchesSearch;
    })
    .sort((a, b) => {
      let aValue: any = a[sortBy as keyof Session];
      let bValue: any = b[sortBy as keyof Session];

      if (sortBy === 'loginTime' || sortBy === 'expiresAt') {
        aValue = new Date(aValue).getTime();
        bValue = new Date(bValue).getTime();
      }

      if (sortOrder === 'asc') {
        return aValue > bValue ? 1 : -1;
      } else {
        return aValue < bValue ? 1 : -1;
      }
    });

  const getSessionStatus = (session: Session) => {
    const now = new Date();
    const expiresAt = new Date(session.expiresAt);
    
    if (expiresAt <= now) {
      return { status: 'expired', color: 'destructive' as const };
    }
    
    const timeLeft = expiresAt.getTime() - now.getTime();
    const minutesLeft = Math.floor(timeLeft / (1000 * 60));
    
    if (minutesLeft < 30) {
      return { status: 'expiring soon', color: 'secondary' as const };
    }
    
    return { status: 'active', color: 'default' as const };
  };

  const formatTime = (timeString: string) => {
    const date = new Date(timeString);
    return date.toLocaleString();
  };

  const formatTimeAgo = (timeString: string) => {
    const date = new Date(timeString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    
    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${Math.floor(diffHours / 24)}d ago`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Active Sessions</h1>
          <p className="text-gray-600">Manage and monitor user sessions</p>
        </div>
        <Button onClick={handleRefresh} variant="outline">
          <i className="fas fa-sync-alt mr-2"></i>
          Refresh
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900">{sessions.length}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Active Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {sessions.filter(s => new Date(s.expiresAt) > new Date()).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Expired Sessions</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {sessions.filter(s => new Date(s.expiresAt) <= new Date()).length}
            </div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Unique Users</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600">
              {new Set(sessions.map(s => s.userId)).size}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <Label htmlFor="search">Search</Label>
              <Input
                id="search"
                placeholder="Search by UUID or User Agent..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            
            <div>
              <Label htmlFor="status">Status</Label>
              <Select value={filterStatus} onValueChange={setFilterStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sessions</SelectItem>
                  <SelectItem value="active">Active Only</SelectItem>
                  <SelectItem value="expired">Expired Only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div>
              <Label htmlFor="sort">Sort By</Label>
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="loginTime">Login Time</SelectItem>
                  <SelectItem value="expiresAt">Expires At</SelectItem>
                  <SelectItem value="uuid">UUID</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <Button
              variant={sortOrder === 'asc' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSortOrder('asc')}
            >
              <i className="fas fa-sort-up mr-1"></i>
              Ascending
            </Button>
            <Button
              variant={sortOrder === 'desc' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSortOrder('desc')}
            >
              <i className="fas fa-sort-down mr-1"></i>
              Descending
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Sessions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Sessions ({filteredAndSortedSessions.length})</CardTitle>
          <CardDescription>
            Monitor active user sessions and manage access
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Login Time</TableHead>
                  <TableHead>Expires At</TableHead>
                  <TableHead>User Agent</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAndSortedSessions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-gray-500 py-8">
                      No sessions found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredAndSortedSessions.map((session) => {
                    const sessionStatus = getSessionStatus(session);
                    return (
                      <TableRow key={session.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium text-gray-900">
                              {session.uuid.substring(0, 8)}...
                            </div>
                            <div className="text-sm text-gray-500">
                              ID: {session.userId.substring(0, 8)}...
                            </div>
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <Badge variant={sessionStatus.color}>
                            {sessionStatus.status}
                          </Badge>
                        </TableCell>
                        
                        <TableCell>
                          <div>
                            <div className="text-sm text-gray-900">
                              {formatTime(session.loginTime)}
                            </div>
                            <div className="text-xs text-gray-500">
                              {formatTimeAgo(session.loginTime)}
                            </div>
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <div>
                            <div className="text-sm text-gray-900">
                              {formatTime(session.expiresAt)}
                            </div>
                            <div className="text-xs text-gray-500">
                              {new Date(session.expiresAt) > new Date() 
                                ? `${Math.floor((new Date(session.expiresAt).getTime() - new Date().getTime()) / (1000 * 60))}m left`
                                : 'Expired'
                              }
                            </div>
                          </div>
                        </TableCell>
                        
                        
                        <TableCell>
                          <div className="max-w-xs truncate text-sm text-gray-600">
                            {session.userAgent}
                          </div>
                        </TableCell>
                        
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleForceLogout(session.id)}
                            disabled={sessionStatus.status === 'expired'}
                          >
                            <i className="fas fa-sign-out-alt mr-1"></i>
                            Force Logout
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
