import React, { useState, useEffect, useRef } from 'react';
import { Send, Loader2, MessageSquare, Bot, Copy, Check, AlertCircle, Plus, Trash2, User, Menu, X } from 'lucide-react';
import ReactMarkdown from 'react-markdown';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  model?: string;
}

interface Conversation {
  sessionId: string;
  preview: string;
  timestamp: Date;
  lastMessage: string;
}

const MODELS = [
  { name: 'deepseek', displayName: 'DeepSeek Chat V3.1', color: 'blue' },
  { name: 'grok', displayName: 'Grok-4 Fast', color: 'green' },
  { name: 'gemma', displayName: 'Gemma 3 27B', color: 'purple' }
];

function App() {
  const [question, setQuestion] = useState('');
  const [selectedModel, setSelectedModel] = useState('all');
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [conversationHistory, setConversationHistory] = useState<Message[]>([]);
  const [conversations, setConversations] = useState<Map<string, Conversation>>(new Map());
  const [isLoading, setIsLoading] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({});
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Generate unique session ID
  const generateSessionId = () => {
    return 'session_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
  };

  // Initialize conversations on component mount
  useEffect(() => {
    loadConversations();
  }, []);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversationHistory]);

  // Load conversation history
  const loadConversationHistory = async (sessionId: string): Promise<Message[]> => {
    try {
      const response = await fetch(`http://localhost:8080/chat/history/${sessionId}`);
      if (response.ok) {
        const history = await response.json();
        return history;
      }
      return [];
    } catch (error) {
      console.error('Failed to load conversation history:', error);
      return [];
    }
  };

  // Clear conversation history
  const clearConversationHistory = async () => {
    if (!currentSessionId) return;
    
    try {
      const response = await fetch(`http://localhost:8080/chat/history/${currentSessionId}`, {
        method: 'DELETE',
      });
      if (response.ok) {
        setConversationHistory([]);
        setGlobalError('');
      }
    } catch (error) {
      console.error('Failed to clear conversation history:', error);
      setGlobalError('Failed to clear conversation history');
    }
  };

  const callChatAPI = async (message: string, model: string = 'all', sessionId?: string): Promise<any> => {
    const params = new URLSearchParams({
      question: message,
      model: model
    });

    if (sessionId) {
      params.append('sessionId', sessionId);
    }

    const response = await fetch(`http://localhost:8080/chat/ask?${params}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    return await response.json();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) {
      setGlobalError('Please provide a question.');
      return;
    }

    setIsLoading(true);
    setGlobalError('');
    
    // Add user message to conversation history
    const userMessage: Message = {
      role: 'user',
      content: question,
      timestamp: new Date().toISOString()
    };
    
    setConversationHistory(prev => [...prev, userMessage]);

    try {
      // Call the API with selected model
      const result = await callChatAPI(question, selectedModel, currentSessionId || undefined);
      
      // Handle the new response format
      if (result.responses) {
        // Comparison mode response - add all model responses
        Object.entries(result.responses).forEach(([modelName, response]) => {
          const aiMessage: Message = {
            role: 'assistant',
            content: response as string,
            timestamp: new Date().toISOString(),
            model: modelName
          };
          
          setConversationHistory(prev => [...prev, aiMessage]);
        });
      } else if (result.response) {
        // Single model response
        const aiMessage: Message = {
          role: 'assistant',
          content: result.response,
          timestamp: new Date().toISOString(),
          model: result.model
        };
        
        setConversationHistory(prev => [...prev, aiMessage]);
      } else {
        throw new Error('Unexpected response format');
      }
      
      // Generate session ID if this is a new conversation
      if (!currentSessionId) {
        const newSessionId = result.sessionId || generateSessionId();
        setCurrentSessionId(newSessionId);
        
        // Create new conversation in localStorage
        const newConversation: Conversation = {
          sessionId: newSessionId,
          preview: question.length > 50 ? question.substring(0, 50) + '...' : question,
          timestamp: new Date(),
          lastMessage: question
        };
        
        setConversations(prev => new Map(prev.set(newSessionId, newConversation)));
        
        // Save to localStorage
        const stored = localStorage.getItem('chatConversations');
        const conversationsArray = stored ? JSON.parse(stored) : [];
        conversationsArray.push([newSessionId, newConversation]);
        localStorage.setItem('chatConversations', JSON.stringify(conversationsArray));
      } else {
        // Update existing conversation
        updateConversationPreview();
      }
      
    } catch (err) {
      console.error('Error calling API:', err);
      setGlobalError('Failed to get responses. Please try again.');
    } finally {
      setIsLoading(false);
      setQuestion('');
    }
  };

  const copyToClipboard = async (text: string, messageId: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStates(prev => ({ ...prev, [messageId]: true }));
      setTimeout(() => {
        setCopiedStates(prev => ({ ...prev, [messageId]: false }));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy text:', err);
    }
  };


  const updateConversationPreview = () => {
    if (!currentSessionId) return;
    
    const lastMessage = conversationHistory[conversationHistory.length - 1];
    if (lastMessage) {
      const preview = lastMessage.content.length > 50 
        ? lastMessage.content.substring(0, 50) + '...' 
        : lastMessage.content;
      
      const updatedConversation: Conversation = {
        sessionId: currentSessionId,
        preview,
        timestamp: new Date(),
        lastMessage: lastMessage.content
      };
      
      // Update conversations state
      setConversations(prev => new Map(prev.set(currentSessionId, updatedConversation)));
      
      // Save to localStorage
      const stored = localStorage.getItem('chatConversations');
      const conversationsArray = stored ? JSON.parse(stored) : [];
      const filtered = conversationsArray.filter(([id]: [string, any]) => id !== currentSessionId);
      filtered.push([currentSessionId, updatedConversation]);
      localStorage.setItem('chatConversations', JSON.stringify(filtered));
    }
  };

  const loadConversation = async (sessionId: string) => {
    setCurrentSessionId(sessionId);
    setConversationHistory([]);
    
    try {
      // Try the new conversation details API first
      const response = await fetch(`http://localhost:8080/chat/conversations/${sessionId}`);
      if (response.ok) {
        const conversationData = await response.json();
        setConversationHistory(conversationData.messages || []);
        return;
      }
    } catch (error) {
      console.log('New conversation API not available, trying fallback');
    }
    
    // Fallback to old history API
    try {
      const history = await loadConversationHistory(sessionId);
      setConversationHistory(history);
    } catch (fallbackError) {
      console.error('Failed to load conversation history:', fallbackError);
      setGlobalError('Failed to load conversation history');
    }
  };

  const startNewChat = () => {
    setCurrentSessionId(null);
    setConversationHistory([]);
    setGlobalError('');
  };

  const clearConversation = async () => {
    if (!currentSessionId) return;
    
    try {
      await clearConversationHistory();
      setConversationHistory([]);
      setGlobalError('');
    } catch (error) {
      console.error('Error clearing conversation:', error);
      setGlobalError('Failed to clear conversation');
    }
  };

  const deleteConversation = async (sessionId: string) => {
    if (!confirm('Are you sure you want to delete this conversation?')) {
      return;
    }

    try {
      const response = await fetch(`http://localhost:8080/chat/conversations/${sessionId}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        // Remove from conversations state
        setConversations(prev => {
          const newConversations = new Map(prev);
          newConversations.delete(sessionId);
          return newConversations;
        });

        // If this was the current conversation, start a new one
        if (currentSessionId === sessionId) {
          startNewChat();
        }

        console.log('Conversation deleted successfully');
        return;
      }
    } catch (error) {
      console.log('New delete API not available, using localStorage fallback');
    }

    // Fallback to localStorage deletion
    try {
      // Remove from conversations state
      setConversations(prev => {
        const newConversations = new Map(prev);
        newConversations.delete(sessionId);
        return newConversations;
      });

      // Remove from localStorage
      const stored = localStorage.getItem('chatConversations');
      if (stored) {
        const conversationsArray = JSON.parse(stored);
        const filtered = conversationsArray.filter(([id]: [string, any]) => id !== sessionId);
        localStorage.setItem('chatConversations', JSON.stringify(filtered));
      }

      // If this was the current conversation, start a new one
      if (currentSessionId === sessionId) {
        startNewChat();
      }

      console.log('Conversation deleted from localStorage');
    } catch (error) {
      console.error('Error deleting conversation:', error);
      setGlobalError('Failed to delete conversation');
    }
  };


  const loadConversations = async () => {
    try {
      const response = await fetch('http://localhost:8080/chat/conversations');
      if (!response.ok) {
        throw new Error('Failed to load conversations');
      }
      
      const conversationsData = await response.json();
      const conversationsMap = new Map<string, Conversation>();
      
      conversationsData.forEach((conv: any) => {
        const conversation: Conversation = {
          sessionId: conv.sessionId,
          preview: conv.title,
          timestamp: new Date(conv.lastMessageAt || conv.createdAt),
          lastMessage: conv.title
        };
        conversationsMap.set(conv.sessionId, conversation);
      });
      
      setConversations(conversationsMap);
    } catch (error) {
      console.error('Failed to load conversations from API, using localStorage fallback:', error);
      // Fallback to localStorage if API fails
      loadStoredConversations();
    }
  };

  const loadStoredConversations = () => {
    try {
      const stored = localStorage.getItem('chatConversations');
      if (stored) {
        const conversationsArray = JSON.parse(stored);
        const conversationsMap = new Map(conversationsArray) as Map<string, Conversation>;
        setConversations(conversationsMap);
      }
    } catch (error) {
      console.error('Error loading stored conversations:', error);
    }
  };


  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar */}
      <div className={`${sidebarOpen ? 'w-80' : 'w-0'} transition-all duration-300 bg-slate-800 text-white flex flex-col overflow-hidden`}>
        <div className="p-4 border-b border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Conversations</h2>
            <button
              onClick={() => setSidebarOpen(false)}
              className="p-1 hover:bg-slate-700 rounded"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <button
            onClick={startNewChat}
            className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            New Chat
          </button>
        </div>
        
        <div className="flex-1 overflow-y-auto p-2">
          {Array.from(conversations.values()).map((conversation) => (
            <div
              key={conversation.sessionId}
              className={`p-3 mb-2 rounded-lg cursor-pointer transition-colors relative group ${
                currentSessionId === conversation.sessionId
                  ? 'bg-blue-600'
                  : 'bg-slate-700 hover:bg-slate-600'
              }`}
              onClick={() => loadConversation(conversation.sessionId)}
            >
              <div className="text-sm text-gray-200 truncate mb-1 pr-6">
                {conversation.preview}
              </div>
              <div className="text-xs text-gray-400">
                {conversation.timestamp.toLocaleTimeString()}
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation(conversation.sessionId);
                }}
                className="absolute top-2 right-2 w-5 h-5 bg-red-600 hover:bg-red-700 text-white rounded-full flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                title="Delete conversation"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                className="p-2 hover:bg-gray-100 rounded-lg"
              >
                <Menu className="w-5 h-5" />
              </button>
            )}
            <h1 className="text-xl font-semibold text-gray-800">AI Model Comparison</h1>
          </div>
          
          <div className="flex items-center gap-4">
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="all">All Models (Comparison)</option>
              <option value="deepseek">DeepSeek</option>
              <option value="grok">Grok</option>
              <option value="gemma">Gemma</option>
            </select>
            
            {currentSessionId && (
              <button
                onClick={clearConversation}
                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Clear conversation"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 bg-gray-50">
          {conversationHistory.length === 0 ? (
            <div className="text-center text-gray-500 py-12">
              <MessageSquare className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p>Start a conversation by typing a message below</p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Group messages by conversation rounds */}
              {(() => {
                const groupedMessages: Message[][] = [];
                let currentRound: Message[] = [];
                
                for (let i = 0; i < conversationHistory.length; i++) {
                  const message = conversationHistory[i];
                  if (message.role === 'user') {
                    if (currentRound.length > 0) {
                      groupedMessages.push(currentRound);
                    }
                    currentRound = [message];
                  } else {
                    currentRound.push(message);
                  }
                }
                if (currentRound.length > 0) {
                  groupedMessages.push(currentRound);
                }
                
                return groupedMessages.map((round, roundIndex) => (
                  <div key={roundIndex} className="space-y-4">
                    {/* User Question */}
                    <div className="flex justify-end">
                      <div className="flex gap-3 max-w-[80%] flex-row-reverse">
                        <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                          <User className="w-4 h-4 text-white" />
                        </div>
                        <div className="bg-blue-600 text-white rounded-lg p-3">
                          <div className="text-sm prose prose-sm max-w-none prose-invert">
                            <ReactMarkdown>{round[0].content}</ReactMarkdown>
                          </div>
                          <div className="text-xs mt-1 text-blue-100">
                            {new Date(round[0].timestamp).toLocaleTimeString()}
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    {/* Model Responses - Side by Side or Single */}
                    {(() => {
                      const assistantMessages = round.filter(msg => msg.role === 'assistant');
                      
                      // If only one response, show it in a card with header (like comparison mode)
                      if (assistantMessages.length === 1) {
                        const response = assistantMessages[0];
                        const modelName = response.model || 'AI Assistant';
                        const modelDisplayName = modelName.includes('deepseek') ? 'DeepSeek Chat V3.1' :
                                               modelName.includes('grok') ? 'Grok-4 Fast' :
                                               modelName.includes('gemma') ? 'Gemma 3 27B' : modelName;

                        const colorClasses = {
                          blue: 'border-blue-200 bg-blue-50',
                          green: 'border-green-200 bg-green-50',
                          purple: 'border-purple-200 bg-purple-50'
                        };

                        const textColorClasses = {
                          blue: 'text-blue-600',
                          green: 'text-green-600',
                          purple: 'text-purple-600'
                        };

                        const color = modelName.includes('deepseek') ? 'blue' :
                                    modelName.includes('grok') ? 'green' :
                                    modelName.includes('gemma') ? 'purple' : 'blue';

                        return (
                          <div className="max-w-4xl mx-auto">
                            <div className={`bg-white rounded-xl shadow-lg border-2 ${colorClasses[color as keyof typeof colorClasses]} overflow-hidden`}>
                              {/* Model Header */}
                              <div className="p-4 border-b border-slate-100">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className={`p-2 rounded-lg ${colorClasses[color as keyof typeof colorClasses]}`}>
                                      <Bot className={`w-5 h-5 ${textColorClasses[color as keyof typeof textColorClasses]}`} />
                                    </div>
                                    <div>
                                      <h3 className="font-semibold text-slate-800">{modelDisplayName}</h3>
                                      <p className="text-xs text-slate-500">
                                        {new Date(response.timestamp).toLocaleTimeString()}
                                      </p>
                                    </div>
                                  </div>
                                  
                                  <button
                                    onClick={() => copyToClipboard(response.content, `msg-${roundIndex}-single`)}
                                    className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                                    title="Copy response"
                                  >
                                    {copiedStates[`msg-${roundIndex}-single`] ? (
                                      <Check className="w-4 h-4 text-green-600" />
                                    ) : (
                                      <Copy className="w-4 h-4" />
                                    )}
                                  </button>
                                </div>
                              </div>

                              {/* Response Content */}
                              <div className="p-4 min-h-[200px]">
                                <div className="prose prose-slate max-w-none prose-sm">
                                  <ReactMarkdown>{response.content}</ReactMarkdown>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      }
                      
                      // Multiple responses - show in grid
                      return (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                          {assistantMessages.map((response, index) => {
                            const modelName = response.model || `model-${index}`;
                            const modelDisplayName = modelName.includes('deepseek') ? 'DeepSeek Chat V3.1' :
                                                   modelName.includes('grok') ? 'Grok-4 Fast' :
                                                   modelName.includes('gemma') ? 'Gemma 3 27B' : modelName;

                            const colorClasses = {
                              blue: 'border-blue-200 bg-blue-50',
                              green: 'border-green-200 bg-green-50',
                              purple: 'border-purple-200 bg-purple-50'
                            };

                            const textColorClasses = {
                              blue: 'text-blue-600',
                              green: 'text-green-600',
                              purple: 'text-purple-600'
                            };

                            const color = modelName.includes('deepseek') ? 'blue' :
                                        modelName.includes('grok') ? 'green' :
                                        modelName.includes('gemma') ? 'purple' : 'blue';

                            return (
                              <div
                                key={modelName}
                                className={`bg-white rounded-xl shadow-lg border-2 ${colorClasses[color as keyof typeof colorClasses]} overflow-hidden`}
                              >
                                {/* Model Header */}
                                <div className="p-4 border-b border-slate-100">
                                  <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                      <div className={`p-2 rounded-lg ${colorClasses[color as keyof typeof colorClasses]}`}>
                                        <Bot className={`w-5 h-5 ${textColorClasses[color as keyof typeof textColorClasses]}`} />
                                      </div>
                                      <div>
                                        <h3 className="font-semibold text-slate-800">{modelDisplayName}</h3>
                                        <p className="text-xs text-slate-500">
                                          {new Date(response.timestamp).toLocaleTimeString()}
                                        </p>
                                      </div>
                                    </div>
                                    
                                    <button
                                      onClick={() => copyToClipboard(response.content, `msg-${roundIndex}-${modelName}`)}
                                      className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                                      title="Copy response"
                                    >
                                      {copiedStates[`msg-${roundIndex}-${modelName}`] ? (
                                        <Check className="w-4 h-4 text-green-600" />
                                      ) : (
                                        <Copy className="w-4 h-4" />
                                      )}
                                    </button>
                                  </div>
                                </div>

                                {/* Response Content */}
                                <div className="p-4 min-h-[200px]">
                                  <div className="prose prose-slate max-w-none prose-sm">
                                    <ReactMarkdown>{response.content}</ReactMarkdown>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      );
                    })()}
                  </div>
                ));
              })()}
              
              {/* Loading Indicator */}
              {isLoading && (
                <div className="space-y-4">
                  <div className="flex justify-end">
                    <div className="flex gap-3 max-w-[80%] flex-row-reverse">
                      <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                        <User className="w-4 h-4 text-white" />
                      </div>
                      <div className="bg-blue-600 text-white rounded-lg p-3">
                        <div className="text-sm prose prose-sm max-w-none prose-invert">
                          <ReactMarkdown>{question}</ReactMarkdown>
                        </div>
                        <div className="text-xs mt-1 text-blue-100">
                          {new Date().toLocaleTimeString()}
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {selectedModel === 'all' ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {MODELS.map((model) => (
                        <div
                          key={model.name}
                          className="bg-white rounded-xl shadow-lg border-2 border-slate-200 overflow-hidden"
                        >
                          <div className="p-4 border-b border-slate-100">
                            <div className="flex items-center gap-2">
                              <div className="p-2 rounded-lg bg-slate-100">
                                <Bot className="w-5 h-5 text-slate-600" />
                              </div>
                              <h3 className="font-semibold text-slate-800">{model.displayName}</h3>
                            </div>
                          </div>
                          <div className="p-4 min-h-[200px] flex items-center justify-center">
                            <div className="flex items-center gap-2 text-slate-500">
                              <Loader2 className="w-5 h-5 animate-spin" />
                              <span>Loading...</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="max-w-4xl mx-auto">
                      <div className="bg-white rounded-xl shadow-lg border-2 border-slate-200 overflow-hidden">
                        {/* Model Header */}
                        <div className="p-4 border-b border-slate-100">
                          <div className="flex items-center gap-2">
                            <div className="p-2 rounded-lg bg-slate-100">
                              <Bot className="w-5 h-5 text-slate-600" />
                            </div>
                            <div>
                              <h3 className="font-semibold text-slate-800">
                                {selectedModel === 'deepseek' ? 'DeepSeek Chat V3.1' :
                                 selectedModel === 'grok' ? 'Grok-4 Fast' :
                                 selectedModel === 'gemma' ? 'Gemma 3 27B' : 'AI Assistant'}
                              </h3>
                              <p className="text-xs text-slate-500">
                                {new Date().toLocaleTimeString()}
                              </p>
                            </div>
                          </div>
                        </div>
                        
                        {/* Loading Content */}
                        <div className="p-4 min-h-[200px] flex items-center justify-center">
                          <div className="flex items-center gap-2 text-slate-500">
                            <Loader2 className="w-5 h-5 animate-spin" />
                            <span>AI is thinking...</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
              
              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Input Form */}
        <div className="bg-white border-t border-gray-200 p-4">
          <form onSubmit={handleSubmit} className="flex gap-3 max-w-4xl mx-auto">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask a question to compare all AI models..."
              className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !question.trim()}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors flex items-center gap-2"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {isLoading ? 'Comparing...' : 'Compare All'}
            </button>
          </form>
        </div>

        {/* Global Error Display */}
        {globalError && (
          <div className="bg-red-50 border-t border-red-200 p-4">
            <div className="flex items-center gap-2 text-red-800">
              <AlertCircle className="w-4 h-4" />
              <span className="font-medium">Error</span>
            </div>
            <p className="text-red-600 text-sm mt-1">{globalError}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;