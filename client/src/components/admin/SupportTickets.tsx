import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertTriangle, Clock, User, MessageCircle, Send, CheckCircle, Archive } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { formatDistanceToNow } from "date-fns";

interface SupportTicket {
  ticket: {
    id: string;
    subject: string;
    userMessage: string;
    aiContext?: string;
    category: string;
    priority: string;
    status: string;
    createdAt: string;
    updatedAt: string;
    metadata?: {
      channel?: string;
      userContactPreference?: string;
    };
  };
  user: {
    name?: string;
    email?: string;
    phone?: string;
  };
}

const priorityColors = {
  low: "bg-blue-100 text-blue-800",
  normal: "bg-gray-100 text-gray-800", 
  high: "bg-orange-100 text-orange-800",
  urgent: "bg-red-100 text-red-800"
};

const categoryIcons = {
  technical: AlertTriangle,
  agenda: Clock,
  logistics: User,
  complaint: MessageCircle,
  general: MessageCircle
};

export default function SupportTickets() {
  const [selectedTicket, setSelectedTicket] = useState<SupportTicket | null>(null);
  const [responseText, setResponseText] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [activeTab, setActiveTab] = useState("open");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: tickets, isLoading } = useQuery({
    queryKey: ['/api/admin/support-tickets'],
    queryFn: async () => {
      const response = await fetch('/api/admin/support-tickets');
      if (!response.ok) {
        throw new Error('Failed to fetch support tickets');
      }
      const data = await response.json();
      return data;
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const respondMutation = useMutation({
    mutationFn: async ({ ticketId, responseText, isInternal }: { 
      ticketId: string; 
      responseText: string; 
      isInternal: boolean; 
    }) => {
      const response = await fetch(`/api/admin/support-tickets/${ticketId}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ responseText, isInternal }),
      });
      
      if (!response.ok) {
        throw new Error('Failed to respond to ticket');
      }
      
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Response sent",
        description: isInternal 
          ? "Internal note added successfully" 
          : "Response sent to user via email and WhatsApp",
      });
      setResponseText("");
      setIsInternal(false);
      setSelectedTicket(null);
      queryClient.invalidateQueries({ queryKey: ['/api/admin/support-tickets'] });
    },
    onError: (error) => {
      toast({
        title: "Failed to send response",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleRespond = () => {
    if (!selectedTicket || !responseText.trim()) return;
    
    respondMutation.mutate({
      ticketId: selectedTicket.ticket.id,
      responseText: responseText.trim(),
      isInternal,
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-8 bg-gray-200 rounded animate-pulse" />
        <div className="h-32 bg-gray-200 rounded animate-pulse" />
        <div className="h-32 bg-gray-200 rounded animate-pulse" />
      </div>
    );
  }

  const openTickets = (tickets as SupportTicket[] || []).filter((t: SupportTicket) => t.ticket.status === 'open');
  const resolvedTickets = (tickets as SupportTicket[] || []).filter((t: SupportTicket) => t.ticket.status === 'resolved');

  const renderTicketCard = (ticket: SupportTicket, isResolved: boolean = false) => {
    const CategoryIcon = categoryIcons[ticket.ticket.category as keyof typeof categoryIcons];
    
    return (
      <Card key={ticket.ticket.id} className={`hover:shadow-md transition-shadow ${isResolved ? 'bg-gray-50 border-gray-200' : ''}`}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <CategoryIcon className="h-5 w-5 text-gray-600" />
              <div>
                <CardTitle className="text-lg">{ticket.ticket.subject}</CardTitle>
                <div className="flex items-center gap-2 mt-1">
                  <Badge className={priorityColors[ticket.ticket.priority as keyof typeof priorityColors]}>
                    {ticket.ticket.priority}
                  </Badge>
                  <Badge variant="outline">{ticket.ticket.category}</Badge>
                  {ticket.ticket.metadata?.channel && (
                    <Badge variant="outline">{ticket.ticket.metadata.channel}</Badge>
                  )}
                  {isResolved && (
                    <Badge variant="secondary" className="bg-green-100 text-green-800">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      Resolved
                    </Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="text-right text-sm text-gray-500">
              <div>{formatDistanceToNow(new Date(ticket.ticket.createdAt))} ago</div>
              <div className="font-medium">
                {ticket.user.name || ticket.user.email || ticket.user.phone || 'Unknown user'}
              </div>
              {isResolved && (
                <div className="text-xs text-gray-400">
                  Resolved {formatDistanceToNow(new Date(ticket.ticket.updatedAt))} ago
                </div>
              )}
            </div>
          </div>
        </CardHeader>
        
        <CardContent className="pt-0">
          <div className="mb-4">
            <h4 className="font-medium mb-2">User Message:</h4>
            <p className="text-gray-700 bg-gray-50 p-3 rounded-md">
              {ticket.ticket.userMessage}
            </p>
          </div>
          
          {ticket.ticket.aiContext && (
            <div className="mb-4">
              <h4 className="font-medium mb-2">AI Context:</h4>
              <p className="text-gray-600 bg-blue-50 p-3 rounded-md text-sm">
                {ticket.ticket.aiContext}
              </p>
            </div>
          )}
          
          <div className="flex items-center justify-between">
            <div className="text-sm text-gray-600">
              Contact: {ticket.user.email && ticket.user.phone 
                ? `${ticket.user.email} • ${ticket.user.phone}`
                : ticket.user.email || ticket.user.phone || 'No contact info'}
            </div>
            
            {!isResolved && (
              <Dialog>
                <DialogTrigger asChild>
                  <Button 
                    onClick={() => setSelectedTicket(ticket)}
                    className="ml-4"
                  >
                    <MessageCircle className="h-4 w-4 mr-2" />
                    Respond
                  </Button>
                </DialogTrigger>
                
                <DialogContent className="max-w-2xl max-h-[80vh]">
                  <DialogHeader>
                    <DialogTitle>Respond to Support Ticket</DialogTitle>
                  </DialogHeader>
                  
                  {selectedTicket && (
                    <ScrollArea className="max-h-[60vh]">
                      <div className="space-y-4">
                        <div>
                          <h4 className="font-medium mb-2">Original Request:</h4>
                          <p className="text-sm bg-gray-50 p-3 rounded-md">
                            {selectedTicket.ticket.userMessage}
                          </p>
                        </div>
                        
                        {selectedTicket.ticket.aiContext && (
                          <div>
                            <h4 className="font-medium mb-2">AI Context:</h4>
                            <p className="text-sm bg-blue-50 p-3 rounded-md">
                              {selectedTicket.ticket.aiContext}
                            </p>
                          </div>
                        )}
                        
                        <Separator />
                        
                        <div>
                          <Label htmlFor="response">Your Response</Label>
                          <Textarea
                            id="response"
                            placeholder="Write your response to the user..."
                            value={responseText}
                            onChange={(e) => setResponseText(e.target.value)}
                            className="mt-2 min-h-[120px]"
                          />
                        </div>
                        
                        <div className="flex items-center space-x-2">
                          <Switch
                            id="internal"
                            checked={isInternal}
                            onCheckedChange={setIsInternal}
                          />
                          <Label htmlFor="internal" className="text-sm">
                            Internal note (won't be sent to user)
                          </Label>
                        </div>
                        
                        {!isInternal && (
                          <div className="text-sm text-gray-600 bg-yellow-50 p-3 rounded-md">
                            This response will be sent to the user via{' '}
                            {selectedTicket.user.email && selectedTicket.user.phone 
                              ? 'email and WhatsApp'
                              : selectedTicket.user.email 
                              ? 'email' 
                              : selectedTicket.user.phone 
                              ? 'WhatsApp' 
                              : 'available contact method'}.
                          </div>
                        )}
                        
                        <div className="flex gap-2 pt-4">
                          <Button
                            onClick={handleRespond}
                            disabled={!responseText.trim() || respondMutation.isPending}
                            className="flex-1"
                          >
                            <Send className="h-4 w-4 mr-2" />
                            {respondMutation.isPending 
                              ? 'Sending...' 
                              : isInternal 
                              ? 'Add Note' 
                              : 'Send Response'}
                          </Button>
                        </div>
                      </div>
                    </ScrollArea>
                  )}
                </DialogContent>
              </Dialog>
            )}
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Support Tickets</h2>
        <div className="flex items-center gap-4">
          <Badge variant="secondary" className="text-sm">
            {openTickets.length} open tickets
          </Badge>
          <Badge variant="outline" className="text-sm">
            {resolvedTickets.length} resolved tickets
          </Badge>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="open" className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4" />
            Open Tickets ({openTickets.length})
          </TabsTrigger>
          <TabsTrigger value="resolved" className="flex items-center gap-2">
            <Archive className="h-4 w-4" />
            Resolved Tickets ({resolvedTickets.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="open" className="space-y-4">
          {openTickets.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">All caught up!</h3>
                <p className="text-gray-600">No open support tickets at the moment.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {openTickets.map((ticket: SupportTicket) => renderTicketCard(ticket, false))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="resolved" className="space-y-4">
          {resolvedTickets.length === 0 ? (
            <Card>
              <CardContent className="p-6 text-center">
                <Archive className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold mb-2">No resolved tickets</h3>
                <p className="text-gray-600">Resolved tickets will appear here once you start resolving support requests.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {resolvedTickets.map((ticket: SupportTicket) => renderTicketCard(ticket, true))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}