import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Clock, MapPin, Users, Calendar, ChevronRight, Star } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

interface AgendaDay {
  id: string;
  date: string;
  theme: string;
  dayNumber: number;
  title: string;
}

interface AgendaSession {
  id: string;
  dayId: string;
  title: string;
  description: string;
  speaker: string;
  startTime: string;
  endTime: string;
  location: string;
  sessionType: string;
  capacity?: number;
  registeredCount?: number;
}

export default function AgendaViewer() {
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [selectedSession, setSelectedSession] = useState<AgendaSession | null>(null);

  const { data: agendaDays, isLoading: daysLoading } = useQuery<AgendaDay[]>({
    queryKey: ['/api/agenda/days'],
    queryFn: async () => {
      const response = await fetch('/api/agenda/days');
      if (!response.ok) {
        throw new Error('Failed to fetch agenda days');
      }
      return response.json();
    },
    retry: 1,
  });

  const { data: agendaSessions, isLoading: sessionsLoading } = useQuery<AgendaSession[]>({
    queryKey: ['/api/agenda/sessions'],
    queryFn: async () => {
      const response = await fetch('/api/agenda/sessions');
      if (!response.ok) {
        throw new Error('Failed to fetch agenda sessions');
      }
      return response.json();
    },
    retry: 1,
  });

  const formatTime = (timeString: string) => {
    // Handle both timestamp and time formats
    if (timeString.includes('T') || timeString.includes(' ')) {
      return new Date(timeString).toLocaleTimeString('en-US', {
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });
    }
    return new Date(`2025-01-01T${timeString}`).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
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

  const getSessionTypeColor = (type: string) => {
    switch (type.toLowerCase()) {
      case 'keynote': return 'bg-purple-100 text-purple-800 border-purple-200';
      case 'workshop': return 'bg-green-100 text-green-800 border-green-200';
      case 'panel': return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'networking': return 'bg-orange-100 text-orange-800 border-orange-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getSessionsForDay = (dayId: string) => {
    return agendaSessions?.filter(session => session.dayId === dayId) || [];
  };

  // Set default selected day to first available day
  if (agendaDays && agendaDays.length > 0 && !selectedDay) {
    setSelectedDay(agendaDays[0].id);
  }

  const getCurrentDaySessions = () => {
    const today = new Date().toISOString().split('T')[0];
    const todayDay = agendaDays?.find(day => day.date.startsWith(today));
    return todayDay ? getSessionsForDay(todayDay.id) : [];
  };

  if (daysLoading || sessionsLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-8">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        </CardContent>
      </Card>
    );
  }

  const currentSessions = getCurrentDaySessions();
  const displayDays = agendaDays || [];

  return (
    <div className="space-y-6">
      {/* Today's Sessions Quick View */}
      {currentSessions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Star className="h-5 w-5 text-yellow-500" />
              Today's Sessions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {currentSessions.slice(0, 3).map((session) => (
                <div key={session.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge variant="outline" className={getSessionTypeColor(session.sessionType)}>
                        {session.sessionType}
                      </Badge>
                      <span className="text-sm text-gray-600 flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTime(session.startTime)} - {formatTime(session.endTime)}
                      </span>
                    </div>
                    <h4 className="font-medium text-gray-900">{session.title}</h4>
                    <p className="text-sm text-gray-600">{session.speaker}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setSelectedSession(session)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Full Agenda */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5" />
            Full Conference Agenda
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs value={selectedDay} onValueChange={setSelectedDay}>
            <div className="overflow-x-auto custom-scrollbar">
              <TabsList className="flex gap-2 w-max">
                {displayDays.map((day) => (
                  <TabsTrigger key={day.id} value={day.id} className="text-xs flex-shrink-0">
                    {day.title}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>




            {displayDays.map((day) => (
              <TabsContent key={day.id} value={day.id} className="mt-4">
                <div className="space-y-4">
                  <div className="border-l-4 border-blue-500 pl-4">
                    <h3 className="text-lg font-semibold text-gray-900">{day.theme}</h3>
                    <p className="text-sm text-gray-600">{formatDate(day.date)}</p>
                  </div>

                  <div className="space-y-3">
                    {getSessionsForDay(day.id).map((session) => (
                      <div key={session.id} className="border rounded-lg p-4 hover:bg-gray-50 transition-colors">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-2">
                              <Badge variant="outline" className={getSessionTypeColor(session.sessionType)}>
                                {session.sessionType}
                              </Badge>
                              <span className="text-sm text-gray-600 flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                {formatTime(session.startTime)} - {formatTime(session.endTime)}
                              </span>
                            </div>
                            <h4 className="font-medium text-gray-900 mb-1">{session.title}</h4>
                            <p className="text-sm text-gray-700 mb-2">{session.description}</p>
                            <div className="flex items-center gap-4 text-sm text-gray-600">
                              <span className="flex items-center gap-1">
                                <Users className="h-3 w-3" />
                                {session.speaker}
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {session.location}
                              </span>
                              {session.capacity && (
                                <span className="flex items-center gap-1">
                                  <Users className="h-3 w-3" />
                                  {session.registeredCount || 0}/{session.capacity}
                                </span>
                              )}
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setSelectedSession(session)}
                          >
                            Details
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>

      {/* Session Details Dialog */}
      <Dialog open={!!selectedSession} onOpenChange={(open) => !open && setSelectedSession(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Badge variant="outline" className={selectedSession ? getSessionTypeColor(selectedSession.sessionType) : ''}>
                {selectedSession?.sessionType}
              </Badge>
              {selectedSession?.title}
            </DialogTitle>
            <DialogDescription>
              <div className="space-y-2 mt-2">
                <div className="flex items-center gap-4 text-sm">
                  <span className="flex items-center gap-1">
                    <Clock className="h-4 w-4" />
                    {selectedSession && `${formatTime(selectedSession.startTime)} - ${formatTime(selectedSession.endTime)}`}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {selectedSession?.location}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  <span className="font-medium">{selectedSession?.speaker}</span>
                </div>
              </div>
            </DialogDescription>
          </DialogHeader>
          <div className="mt-4">
            <p className="text-gray-700 leading-relaxed">{selectedSession?.description}</p>
            {selectedSession?.capacity && (
              <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-blue-900">
                    Available Spots: {(selectedSession.capacity - (selectedSession.registeredCount || 0))}
                  </span>
                  <span className="text-sm text-blue-700">
                    {selectedSession.registeredCount || 0}/{selectedSession.capacity} registered
                  </span>
                </div>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}