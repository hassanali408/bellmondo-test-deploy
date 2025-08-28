import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Search, MessageSquare, Calendar, Sparkles } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface SearchResult {
  messageId: string;
  content: string;
  contentType: string;
  similarity: number;
  timestamp: string;
}

interface ConversationResult {
  conversationId: string;
  averageSimilarity: number;
  relevantMessages: Array<{
    content: string;
    similarity: number;
    timestamp: string;
  }>;
}

interface SemanticSearchProps {
  userId?: string;
}

export function SemanticSearch({ userId }: SemanticSearchProps) {
  const [query, setQuery] = useState('');
  const [messageResults, setMessageResults] = useState<SearchResult[]>([]);
  const [conversationResults, setConversationResults] = useState<ConversationResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchType, setSearchType] = useState<'messages' | 'conversations'>('messages');
  const { toast } = useToast();

  const searchMessages = async () => {
    if (!query.trim()) {
      toast({
        title: "Search Query Required",
        description: "Please enter a search query to find relevant messages",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const response = await fetch('/api/search/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query.trim(),
          userId,
          limit: 20,
          threshold: 0.6
        })
      });

      if (response.ok) {
        const data = await response.json();
        setMessageResults(data.results || []);
        setSearchType('messages');
        
        toast({
          title: "Search Complete",
          description: `Found ${data.results?.length || 0} relevant messages`,
        });
      } else {
        throw new Error('Search failed');
      }
    } catch (error) {
      console.error('Message search error:', error);
      toast({
        title: "Search Failed",
        description: "Could not search messages. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const searchConversations = async () => {
    if (!query.trim()) {
      toast({
        title: "Search Query Required",
        description: "Please enter a search query to find relevant conversations",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const response = await fetch('/api/search/conversations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: query.trim(),
          userId
        })
      });

      if (response.ok) {
        const data = await response.json();
        setConversationResults(data.results || []);
        setSearchType('conversations');
        
        toast({
          title: "Search Complete",
          description: `Found ${data.results?.length || 0} relevant conversations`,
        });
      } else {
        throw new Error('Conversation search failed');
      }
    } catch (error) {
      console.error('Conversation search error:', error);
      toast({
        title: "Search Failed",
        description: "Could not search conversations. Please try again.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  const getSimilarityColor = (similarity: number) => {
    if (similarity >= 0.8) return 'bg-green-500';
    if (similarity >= 0.7) return 'bg-yellow-500';
    return 'bg-blue-500';
  };

  return (
    <Card data-testid="semantic-search">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-5 w-5" />
          Semantic Search
        </CardTitle>
        <CardDescription>
          Search through conversation history using AI-powered semantic understanding
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Search Input */}
        <div className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for messages or concepts... (e.g., 'schedule information', 'speaker details')"
            onKeyDown={(e) => e.key === 'Enter' && searchMessages()}
            disabled={loading}
            data-testid="search-input"
          />
          <Button 
            onClick={searchMessages} 
            disabled={loading || !query.trim()}
            data-testid="search-messages-button"
          >
            <Search className="h-4 w-4" />
          </Button>
        </div>

        {/* Search Type Buttons */}
        <div className="flex gap-2">
          <Button
            variant={searchType === 'messages' ? 'default' : 'outline'}
            onClick={searchMessages}
            disabled={loading || !query.trim()}
            className="flex items-center gap-2"
            data-testid="search-messages-tab"
          >
            <MessageSquare className="h-4 w-4" />
            Search Messages
          </Button>
          <Button
            variant={searchType === 'conversations' ? 'default' : 'outline'}
            onClick={searchConversations}
            disabled={loading || !query.trim()}
            className="flex items-center gap-2"
            data-testid="search-conversations-tab"
          >
            <Calendar className="h-4 w-4" />
            Search Conversations
          </Button>
        </div>

        {loading && (
          <div className="flex items-center justify-center p-8 text-sm text-muted-foreground">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary mr-3"></div>
            Searching through conversation history...
          </div>
        )}

        {/* Message Results */}
        {searchType === 'messages' && messageResults.length > 0 && (
          <div className="space-y-4">
            <h3 className="font-medium text-sm text-muted-foreground">
              Message Search Results ({messageResults.length})
            </h3>
            {messageResults.map((result, index) => (
              <Card key={`${result.messageId}-${index}`} className="bg-gray-50 dark:bg-gray-800" data-testid={`message-result-${index}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1">
                      <p className="text-sm leading-relaxed">{result.content}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="outline" className="text-xs">
                          {result.contentType}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {formatTimestamp(result.timestamp)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`w-2 h-2 rounded-full ${getSimilarityColor(result.similarity)} mb-1`}></div>
                      <span className="text-xs font-mono text-muted-foreground">
                        {Math.round(result.similarity * 100)}%
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Conversation Results */}
        {searchType === 'conversations' && conversationResults.length > 0 && (
          <div className="space-y-4">
            <h3 className="font-medium text-sm text-muted-foreground">
              Conversation Search Results ({conversationResults.length})
            </h3>
            {conversationResults.map((result, index) => (
              <Card key={`${result.conversationId}-${index}`} className="bg-gray-50 dark:bg-gray-800" data-testid={`conversation-result-${index}`}>
                <CardContent className="p-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge variant="default" className="text-xs">
                          Conversation
                        </Badge>
                        <span className="text-xs font-mono text-muted-foreground">
                          {result.conversationId.slice(0, 8)}...
                        </span>
                      </div>
                      <div className="text-right">
                        <div className={`w-2 h-2 rounded-full ${getSimilarityColor(result.averageSimilarity)} mb-1`}></div>
                        <span className="text-xs font-mono text-muted-foreground">
                          {Math.round(result.averageSimilarity * 100)}%
                        </span>
                      </div>
                    </div>
                    
                    <Separator />
                    
                    <div className="space-y-2">
                      {result.relevantMessages.slice(0, 3).map((message, msgIndex) => (
                        <div key={msgIndex} className="text-sm p-2 bg-white dark:bg-gray-900 rounded border">
                          <p className="leading-relaxed">{message.content}</p>
                          <div className="flex items-center justify-between mt-1">
                            <span className="text-xs text-muted-foreground">
                              {formatTimestamp(message.timestamp)}
                            </span>
                            <span className="text-xs font-mono text-muted-foreground">
                              {Math.round(message.similarity * 100)}%
                            </span>
                          </div>
                        </div>
                      ))}
                      {result.relevantMessages.length > 3 && (
                        <p className="text-xs text-muted-foreground text-center">
                          +{result.relevantMessages.length - 3} more relevant messages
                        </p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* No Results */}
        {!loading && query && (
          (searchType === 'messages' && messageResults.length === 0) ||
          (searchType === 'conversations' && conversationResults.length === 0)
        ) && (
          <Card className="bg-gray-50 dark:bg-gray-800">
            <CardContent className="p-6 text-center">
              <Search className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                No results found for "{query}". Try different keywords or search terms.
              </p>
            </CardContent>
          </Card>
        )}

        {/* Help Text */}
        {!query && (
          <Card className="bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
            <CardContent className="p-4">
              <h4 className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
                Search Tips
              </h4>
              <ul className="text-xs text-blue-800 dark:text-blue-200 space-y-1">
                <li>• Use natural language: "Tell me about the keynote speaker"</li>
                <li>• Search by topic: "networking sessions", "lunch schedule"</li>
                <li>• Find specific information: "room locations", "registration"</li>
                <li>• Use concepts: "AI presentations", "technical workshops"</li>
              </ul>
            </CardContent>
          </Card>
        )}
      </CardContent>
    </Card>
  );
}