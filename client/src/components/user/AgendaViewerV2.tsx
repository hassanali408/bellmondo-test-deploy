import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, Clock, MapPin, Users, Star, TrendingUp, Award, Lightbulb, ChevronLeft, ChevronRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';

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

export default function AgendaViewerV2() {
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [isStaticData, setIsStaticData] = useState(false); // Will be set based on API availability
  
  // Fetch agenda data from API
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

  // Update static data flag based on API availability
  useEffect(() => {
    if (agendaDays && agendaSessions) {
      setIsStaticData(false);
    } else if (daysLoading === false && sessionsLoading === false) {
      setIsStaticData(true);
    }
  }, [agendaDays, agendaSessions, daysLoading, sessionsLoading]);

  // Set default selected day to first available day
  useEffect(() => {
    if (agendaDays && agendaDays.length > 0 && !selectedDay) {
      setSelectedDay(agendaDays[0].id);
    }
  }, [agendaDays, selectedDay]);

  // Get sessions for selected day
  const getSessionsForDay = (dayId: string) => {
    return agendaSessions?.filter(session => session.dayId === dayId) || [];
  };

  const agendaItems = selectedDay ? getSessionsForDay(selectedDay) : [];



  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'keynote':
        return <Star className="h-5 w-5 text-yellow-500" />;
      case 'session':
        return <Lightbulb className="h-5 w-5 text-blue-500" />;
      case 'workshop':
        return <TrendingUp className="h-5 w-5 text-green-500" />;
      case 'panel':
        return <Users className="h-5 w-5 text-purple-500" />;
      case 'networking':
        return <Award className="h-5 w-5 text-pink-500" />;
      default:
        return <Calendar className="h-5 w-5 text-gray-500" />;
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'low':
        return 'bg-green-100 text-green-800 border-green-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'keynote':
        return 'bg-gradient-to-r from-yellow-400 to-orange-500';
      case 'session':
        return 'bg-gradient-to-r from-blue-400 to-indigo-500';
      case 'workshop':
        return 'bg-gradient-to-r from-green-400 to-emerald-500';
      case 'panel':
        return 'bg-gradient-to-r from-purple-400 to-pink-500';
      case 'networking':
        return 'bg-gradient-to-r from-pink-400 to-rose-500';
      default:
        return 'bg-gradient-to-r from-gray-400 to-slate-500';
    }
  };

  // Show loading state
  if (daysLoading || sessionsLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600">Loading agenda data...</p>
        </div>
      </div>
    );
  }

  // Show error state if no data
  if (!agendaDays || !agendaSessions) {
    return (
      <div className="text-center py-12">
        <div className="text-red-500 mb-4">
          <Calendar className="h-16 w-16 mx-auto" />
        </div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Failed to load agenda</h3>
        <p className="text-gray-600">Unable to fetch agenda data. Please try again later.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">

             {/* Day Navigation */}
       <div className="flex items-center justify-center space-x-2">
         <Button
           variant="outline"
           size="sm"
           onClick={() => {
             const currentIndex = agendaDays?.findIndex(day => day.id === selectedDay) || 0;
             const prevDay = agendaDays?.[currentIndex - 1];
             if (prevDay) setSelectedDay(prevDay.id);
           }}
           disabled={!agendaDays || agendaDays.findIndex(day => day.id === selectedDay) <= 0}
           className="flex items-center space-x-1"
         >
           <ChevronLeft className="h-4 w-4" />
           <span>Previous</span>
         </Button>
         
         <div className="flex space-x-1">
           {agendaDays?.map((day, index) => (
             <Button
               key={day.id}
               variant={selectedDay === day.id ? "default" : "outline"}
               size="sm"
               onClick={() => setSelectedDay(day.id)}
               className="min-w-[80px]"
             >
               {index === 0 ? "Today" : index === 1 ? "Tomorrow" : `Day ${index + 1}`}
             </Button>
           )) || []}
         </div>
         
         <Button
           variant="outline"
           size="sm"
           onClick={() => {
             const currentIndex = agendaDays?.findIndex(day => day.id === selectedDay) || 0;
             const nextDay = agendaDays?.[currentIndex + 1];
             if (nextDay) setSelectedDay(nextDay.id);
           }}
           disabled={!agendaDays || (agendaDays.findIndex(day => day.id === selectedDay) >= (agendaDays.length - 1))}
           className="flex items-center space-x-1"
         >
           <span>Next</span>
           <ChevronRight className="h-4 w-4" />
         </Button>
       </div>

      {/* Timeline View */}
      <div className="relative">
        {/* Timeline Line */}
        <div className="absolute left-8 top-0 bottom-0 w-0.5 bg-gradient-to-b from-blue-200 via-indigo-200 to-purple-200"></div>
        
        <div className="space-y-6">
          {agendaItems.map((item, index) => (
            <div key={item.id} className="relative flex items-start space-x-6">
              {/* Time Badge */}
              <div className="flex-shrink-0">
                                 <div className="w-16 h-16 bg-white border-2 border-indigo-200 rounded-full flex items-center justify-center shadow-md relative z-10">
                   <div className="text-center">
                     <div className="text-xs font-bold text-indigo-600">
                       {new Date(item.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                     </div>
                     <div className="text-xs text-gray-500">
                       {new Date(item.endTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                     </div>
                   </div>
                 </div>
              </div>

              {/* Content Card */}
              <div className="flex-1 min-w-0">
                <Card className="bg-white/90 backdrop-blur-sm border border-indigo-100 shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-[1.02]">
                  <CardContent className="p-6">
                    <div className="flex items-start justify-between mb-4">
                                             <div className="flex items-center space-x-3">
                         <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${getTypeColor(item.sessionType)}`}>
                           {getTypeIcon(item.sessionType)}
                         </div>
                        <div>
                          <h3 className="text-lg font-semibold text-gray-900">{item.title}</h3>
                          <div className="flex items-center space-x-4 text-sm text-gray-600">
                            <span className="flex items-center space-x-1">
                              <Users className="h-4 w-4" />
                              <span>{item.speaker}</span>
                            </span>
                            <span className="flex items-center space-x-1">
                              <MapPin className="h-4 w-4" />
                              <span>{item.location}</span>
                            </span>
                          </div>
                        </div>
                      </div>
                      
                                             <div className="flex items-center space-x-2">
                         <span className="px-3 py-1 bg-indigo-100 text-indigo-800 rounded-full text-xs font-medium">
                           {item.sessionType.charAt(0).toUpperCase() + item.sessionType.slice(1)}
                         </span>
                         <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
                           {item.capacity || 'Unlimited'} capacity
                         </span>
                       </div>
                    </div>

                                         {/* Additional Info */}
                     <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t border-indigo-100">
                       <div className="text-center p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg">
                         <div className="text-2xl font-bold text-blue-600">
                           {new Date(item.startTime).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}
                         </div>
                         <div className="text-xs text-blue-600">Start Time</div>
                       </div>
                       <div className="text-center p-3 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg">
                         <div className="text-2xl font-bold text-indigo-600">
                           {item.sessionType.charAt(0).toUpperCase() + item.sessionType.slice(1)}
                         </div>
                         <div className="text-xs text-indigo-600">Session Type</div>
                       </div>
                       <div className="text-center p-3 bg-gradient-to-r from-purple-50 to-pink-50 rounded-lg">
                         <div className="text-2xl font-bold text-purple-600">{item.capacity || '∞'}</div>
                         <div className="text-xs text-purple-600">Capacity</div>
                       </div>
                     </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          ))}
        </div>
      </div>

             {/* Summary Stats */}
       <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-8">
         <Card className="bg-gradient-to-r from-blue-500 to-blue-600 text-white border-0 text-center p-4">
           <div className="text-2xl font-bold">{agendaItems.length}</div>
           <div className="text-sm opacity-90">Total Sessions</div>
         </Card>
         
         <Card className="bg-gradient-to-r from-indigo-500 to-indigo-600 text-white border-0 text-center p-4">
           <div className="text-2xl font-bold">
             {agendaItems.filter(item => item.sessionType === 'keynote').length}
           </div>
           <div className="text-sm opacity-90">Keynotes</div>
         </Card>
         
         <Card className="bg-gradient-to-r from-purple-500 to-purple-600 text-white border-0 text-center p-4">
           <div className="text-2xl font-bold">
             {agendaItems.reduce((total, item) => total + (item.capacity || 0), 0)}
           </div>
           <div className="text-sm opacity-90">Total Capacity</div>
         </Card>
         
         <Card className="bg-gradient-to-r from-pink-500 to-pink-600 text-white border-0 text-center p-4">
           <div className="text-2xl font-bold">
             {agendaItems.filter(item => item.sessionType === 'workshop').length}
           </div>
           <div className="text-sm opacity-90">Workshops</div>
         </Card>
       </div>
    </div>
  );
}
