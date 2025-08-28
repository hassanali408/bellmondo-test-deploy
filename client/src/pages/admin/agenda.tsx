import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import AdminLayout from '@/components/layout/AdminLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { useToast } from '@/hooks/use-toast';
import { queryClient } from '@/lib/queryClient';

interface AgendaDay {
  id: string;
  date: string;
  title: string;
  description?: string;
  createdAt: string;
}

interface AgendaSession {
  id: string;
  dayId: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  speaker?: string;
  location?: string;
  sessionType: string;
  capacity?: number;
  registrationRequired: boolean;
  createdAt: string;
}

export default function AdminAgenda() {
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [dayDialogOpen, setDayDialogOpen] = useState(false);
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false);
  const [editingDay, setEditingDay] = useState<AgendaDay | null>(null);
  const [editingSession, setEditingSession] = useState<AgendaSession | null>(null);
  const { toast } = useToast();

  // Form states
  const [dayForm, setDayForm] = useState({
    date: new Date(),
    title: '',
    description: ''
  });

  const [sessionForm, setSessionForm] = useState({
    title: '',
    description: '',
    startTime: '',
    endTime: '',
    speaker: '',
    location: '',
    sessionType: 'presentation',
    capacity: '',
    registrationRequired: false
  });

  // Fetch agenda days
  const { data: days = [], isLoading: daysLoading, refetch: refetchDays } = useQuery({
    queryKey: ['/api/admin/agenda-days'],
    queryFn: async () => {
      const response = await fetch('/api/admin/agenda-days');
      if (!response.ok) throw new Error('Failed to fetch agenda days');
      return response.json();
    }
  });

  // Fetch sessions for selected day
  const { data: sessions = [], isLoading: sessionsLoading, refetch: refetchSessions } = useQuery({
    queryKey: ['/api/admin/agenda-sessions', selectedDay],
    queryFn: async () => {
      if (!selectedDay) return [];
      const response = await fetch(`/api/admin/agenda-sessions?dayId=${selectedDay}`);
      if (!response.ok) throw new Error('Failed to fetch sessions');
      return response.json();
    },
    enabled: !!selectedDay
  });

  // Create/update day mutation
  const dayMutation = useMutation({
    mutationFn: async (dayData: any) => {
      const url = editingDay ? `/api/admin/agenda-days/${editingDay.id}` : '/api/admin/agenda-days';
      const method = editingDay ? 'PATCH' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dayData)
      });
      if (!response.ok) throw new Error(`Failed to ${editingDay ? 'update' : 'create'} day`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/agenda-days'] });
      setDayDialogOpen(false);
      setEditingDay(null);
      resetDayForm();
      toast({
        title: editingDay ? "Day Updated" : "Day Created",
        description: `Agenda day has been ${editingDay ? 'updated' : 'created'} successfully.`
      });
    }
  });

  // Create/update session mutation
  const sessionMutation = useMutation({
    mutationFn: async (sessionData: any) => {
      const url = editingSession ? `/api/admin/agenda-sessions/${editingSession.id}` : '/api/admin/agenda-sessions';
      const method = editingSession ? 'PATCH' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...sessionData, dayId: selectedDay })
      });
      if (!response.ok) throw new Error(`Failed to ${editingSession ? 'update' : 'create'} session`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/agenda-sessions'] });
      setSessionDialogOpen(false);
      setEditingSession(null);
      resetSessionForm();
      refetchSessions();
      toast({
        title: editingSession ? "Session Updated" : "Session Created",
        description: `Session has been ${editingSession ? 'updated' : 'created'} successfully.`
      });
    }
  });

  // Delete mutations
  const deleteDayMutation = useMutation({
    mutationFn: async (dayId: string) => {
      const response = await fetch(`/api/admin/agenda-days/${dayId}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete day');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/agenda-days'] });
      if (selectedDay && days.find((d: AgendaDay) => d.id === selectedDay)) {
        setSelectedDay(null);
      }
      toast({ title: "Day Deleted", description: "Agenda day has been deleted successfully." });
    }
  });

  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      const response = await fetch(`/api/admin/agenda-sessions/${sessionId}`, { method: 'DELETE' });
      if (!response.ok) throw new Error('Failed to delete session');
      return response.json();
    },
    onSuccess: () => {
      refetchSessions();
      toast({ title: "Session Deleted", description: "Session has been deleted successfully." });
    }
  });

  const resetDayForm = () => {
    setDayForm({ date: new Date(), title: '', description: '' });
  };

  const resetSessionForm = () => {
    setSessionForm({
      title: '',
      description: '',
      startTime: '',
      endTime: '',
      speaker: '',
      location: '',
      sessionType: 'presentation',
      capacity: '',
      registrationRequired: false
    });
  };

  const handleEditDay = (day: AgendaDay) => {
    setEditingDay(day);
    setDayForm({
      date: new Date(day.date),
      title: day.title,
      description: day.description || ''
    });
    setDayDialogOpen(true);
  };

  const handleEditSession = (session: AgendaSession) => {
    setEditingSession(session);
    setSessionForm({
      title: session.title,
      description: session.description || '',
      startTime: session.startTime,
      endTime: session.endTime,
      speaker: session.speaker || '',
      location: session.location || '',
      sessionType: session.sessionType,
      capacity: session.capacity?.toString() || '',
      registrationRequired: session.registrationRequired
    });
    setSessionDialogOpen(true);
  };

  const handleSubmitDay = () => {
    if (!dayForm.title.trim()) return;
    
    dayMutation.mutate({
      date: dayForm.date.toISOString().split('T')[0],
      title: dayForm.title.trim(),
      description: dayForm.description.trim() || undefined
    });
  };

  const handleSubmitSession = () => {
    if (!sessionForm.title.trim() || !sessionForm.startTime || !sessionForm.endTime) return;
    
    sessionMutation.mutate({
      title: sessionForm.title.trim(),
      description: sessionForm.description.trim() || undefined,
      startTime: sessionForm.startTime,
      endTime: sessionForm.endTime,
      speaker: sessionForm.speaker.trim() || undefined,
      location: sessionForm.location.trim() || undefined,
      sessionType: sessionForm.sessionType,
      capacity: sessionForm.capacity ? parseInt(sessionForm.capacity) : undefined,
      registrationRequired: sessionForm.registrationRequired
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const formatTime = (timeString: string) => {
    return new Date(`2000-01-01T${timeString}`).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const getSessionTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      'presentation': 'bg-blue-100 text-blue-800',
      'workshop': 'bg-green-100 text-green-800',
      'panel': 'bg-purple-100 text-purple-800',
      'keynote': 'bg-orange-100 text-orange-800',
      'networking': 'bg-pink-100 text-pink-800',
      'break': 'bg-gray-100 text-gray-800'
    };
    return colors[type] || 'bg-gray-100 text-gray-800';
  };

  return (
    <AdminLayout 
      title="Agenda Management" 
      description="Manage conference schedule and sessions"
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Days List */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Conference Days</CardTitle>
                <Dialog open={dayDialogOpen} onOpenChange={setDayDialogOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" onClick={() => { setEditingDay(null); resetDayForm(); }}>
                      <i className="fas fa-plus mr-2"></i>
                      Add Day
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingDay ? 'Edit Day' : 'Add New Day'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      <div>
                        <label className="text-sm font-medium">Date</label>
                        <Calendar
                          mode="single"
                          selected={dayForm.date}
                          onSelect={(date) => date && setDayForm({ ...dayForm, date })}
                          className="rounded-md border"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium">Title</label>
                        <Input
                          value={dayForm.title}
                          onChange={(e) => setDayForm({ ...dayForm, title: e.target.value })}
                          placeholder="e.g., Day 1: Opening & Keynotes"
                        />
                      </div>
                      <div>
                        <label className="text-sm font-medium">Description (Optional)</label>
                        <Textarea
                          value={dayForm.description}
                          onChange={(e) => setDayForm({ ...dayForm, description: e.target.value })}
                          placeholder="Brief description of the day's theme"
                        />
                      </div>
                      <div className="flex justify-end space-x-2">
                        <Button variant="outline" onClick={() => setDayDialogOpen(false)}>
                          Cancel
                        </Button>
                        <Button onClick={handleSubmitDay} disabled={dayMutation.isPending}>
                          {dayMutation.isPending ? (editingDay ? 'Updating...' : 'Creating...') : (editingDay ? 'Update' : 'Create')}
                        </Button>
                      </div>
                    </div>
                  </DialogContent>
                </Dialog>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {daysLoading ? (
                <div className="p-4 text-center">Loading days...</div>
              ) : days.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  No agenda days created yet
                </div>
              ) : (
                <div className="space-y-2 p-4">
                  {days.map((day: AgendaDay) => (
                    <div
                      key={day.id}
                      className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                        selectedDay === day.id ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
                      }`}
                      onClick={() => setSelectedDay(day.id)}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="font-medium">{day.title}</h3>
                        <div className="flex space-x-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); handleEditDay(day); }}
                          >
                            <i className="fas fa-edit text-xs"></i>
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => { e.stopPropagation(); deleteDayMutation.mutate(day.id); }}
                          >
                            <i className="fas fa-trash text-xs text-red-500"></i>
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-muted-foreground">{formatDate(day.date)}</p>
                      {day.description && (
                        <p className="text-xs text-gray-600 mt-1">{day.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Sessions for Selected Day */}
        <div className="lg:col-span-2">
          {!selectedDay ? (
            <Card>
              <CardContent className="p-8 text-center">
                <i className="fas fa-calendar-alt text-4xl text-gray-300 mb-4"></i>
                <h3 className="text-lg font-medium text-gray-900 mb-2">Select a Day</h3>
                <p className="text-gray-500">Choose a conference day to view and manage its sessions</p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>
                      {days.find((d: AgendaDay) => d.id === selectedDay)?.title || 'Sessions'}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground mt-1">
                      {days.find((d: AgendaDay) => d.id === selectedDay)?.date && 
                        formatDate(days.find((d: AgendaDay) => d.id === selectedDay)!.date)}
                    </p>
                  </div>
                  <Dialog open={sessionDialogOpen} onOpenChange={setSessionDialogOpen}>
                    <DialogTrigger asChild>
                      <Button onClick={() => { setEditingSession(null); resetSessionForm(); }}>
                        <i className="fas fa-plus mr-2"></i>
                        Add Session
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="max-w-2xl">
                      <DialogHeader>
                        <DialogTitle>{editingSession ? 'Edit Session' : 'Add New Session'}</DialogTitle>
                      </DialogHeader>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                          <label className="text-sm font-medium">Session Title</label>
                          <Input
                            value={sessionForm.title}
                            onChange={(e) => setSessionForm({ ...sessionForm, title: e.target.value })}
                            placeholder="Session title"
                          />
                        </div>
                        <div className="col-span-2">
                          <label className="text-sm font-medium">Description</label>
                          <Textarea
                            value={sessionForm.description}
                            onChange={(e) => setSessionForm({ ...sessionForm, description: e.target.value })}
                            placeholder="Session description"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Start Time</label>
                          <Input
                            type="time"
                            value={sessionForm.startTime}
                            onChange={(e) => setSessionForm({ ...sessionForm, startTime: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">End Time</label>
                          <Input
                            type="time"
                            value={sessionForm.endTime}
                            onChange={(e) => setSessionForm({ ...sessionForm, endTime: e.target.value })}
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Speaker</label>
                          <Input
                            value={sessionForm.speaker}
                            onChange={(e) => setSessionForm({ ...sessionForm, speaker: e.target.value })}
                            placeholder="Speaker name"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Location</label>
                          <Input
                            value={sessionForm.location}
                            onChange={(e) => setSessionForm({ ...sessionForm, location: e.target.value })}
                            placeholder="Room/location"
                          />
                        </div>
                        <div>
                          <label className="text-sm font-medium">Session Type</label>
                          <Select
                            value={sessionForm.sessionType}
                            onValueChange={(value) => setSessionForm({ ...sessionForm, sessionType: value })}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="presentation">Presentation</SelectItem>
                              <SelectItem value="workshop">Workshop</SelectItem>
                              <SelectItem value="panel">Panel Discussion</SelectItem>
                              <SelectItem value="keynote">Keynote</SelectItem>
                              <SelectItem value="networking">Networking</SelectItem>
                              <SelectItem value="break">Break</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        <div>
                          <label className="text-sm font-medium">Capacity (Optional)</label>
                          <Input
                            type="number"
                            value={sessionForm.capacity}
                            onChange={(e) => setSessionForm({ ...sessionForm, capacity: e.target.value })}
                            placeholder="Max attendees"
                          />
                        </div>
                        <div className="col-span-2 flex items-center space-x-2">
                          <input
                            type="checkbox"
                            id="registration"
                            checked={sessionForm.registrationRequired}
                            onChange={(e) => setSessionForm({ ...sessionForm, registrationRequired: e.target.checked })}
                          />
                          <label htmlFor="registration" className="text-sm">
                            Registration Required
                          </label>
                        </div>
                        <div className="col-span-2 flex justify-end space-x-2">
                          <Button variant="outline" onClick={() => setSessionDialogOpen(false)}>
                            Cancel
                          </Button>
                          <Button onClick={handleSubmitSession} disabled={sessionMutation.isPending}>
                            {sessionMutation.isPending ? (editingSession ? 'Updating...' : 'Creating...') : (editingSession ? 'Update' : 'Create')}
                          </Button>
                        </div>
                      </div>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {sessionsLoading ? (
                  <div className="text-center py-8">Loading sessions...</div>
                ) : sessions.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    No sessions scheduled for this day
                  </div>
                ) : (
                  <div className="space-y-4">
                    {sessions
                      .sort((a: AgendaSession, b: AgendaSession) => a.startTime.localeCompare(b.startTime))
                      .map((session: AgendaSession) => (
                        <div key={session.id} className="p-4 border rounded-lg hover:bg-gray-50">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <div className="flex items-center space-x-2 mb-2">
                                <h3 className="font-medium">{session.title}</h3>
                                <Badge className={getSessionTypeColor(session.sessionType)} variant="secondary">
                                  {session.sessionType}
                                </Badge>
                                {session.registrationRequired && (
                                  <Badge variant="outline">
                                    <i className="fas fa-user-check mr-1"></i>
                                    Registration Required
                                  </Badge>
                                )}
                              </div>
                              <div className="flex items-center space-x-4 text-sm text-gray-600 mb-2">
                                <span>
                                  <i className="fas fa-clock mr-1"></i>
                                  {formatTime(session.startTime)} - {formatTime(session.endTime)}
                                </span>
                                {session.speaker && (
                                  <span>
                                    <i className="fas fa-user mr-1"></i>
                                    {session.speaker}
                                  </span>
                                )}
                                {session.location && (
                                  <span>
                                    <i className="fas fa-map-marker-alt mr-1"></i>
                                    {session.location}
                                  </span>
                                )}
                                {session.capacity && (
                                  <span>
                                    <i className="fas fa-users mr-1"></i>
                                    Max {session.capacity}
                                  </span>
                                )}
                              </div>
                              {session.description && (
                                <p className="text-sm text-gray-600">{session.description}</p>
                              )}
                            </div>
                            <div className="flex space-x-1 ml-4">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => handleEditSession(session)}
                              >
                                <i className="fas fa-edit text-xs"></i>
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => deleteSessionMutation.mutate(session.id)}
                              >
                                <i className="fas fa-trash text-xs text-red-500"></i>
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}