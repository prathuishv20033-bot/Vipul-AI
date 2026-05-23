import React, { useState, useRef, useEffect } from "react";
import { Send, Loader2, User, LogOut, FileText, MessageSquare, Plus, Menu, X, Trash2, BellRing } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import ReactMarkdown from "react-markdown";
import { Message, Policy } from "../types";
import { auth } from "../lib/firebase";
import { VipulLogo } from "./VipulLogo";
import { googleSignIn, getAccessToken } from "../lib/workspaceAuth";

export interface ChatSession {
  id: string;
  title: string;
  updatedAt: number;
  messages: Message[];
}

interface ChatViewProps {
  onOpenProfile: () => void;
  onLogout: () => void;
  policies: Policy[];
  userProfile: any;
  isGuest: boolean;
}

const BotAvatar = () => (
  <div className="flex-none flex items-center justify-center w-8 h-8 rounded-full bg-white shadow-sm border border-slate-200 overflow-hidden shrink-0">
    <VipulLogo className="w-5 h-5 mx-auto" showText={false} />
  </div>
);

export function ChatView({ onOpenProfile, onLogout, policies, userProfile, isGuest }: ChatViewProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const userId = auth.currentUser?.uid || "guest";
  const [alerting, setAlerting] = useState(false);

  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    let saved = null;
    try {
      saved = localStorage.getItem(`vipul_chats_${userId}`);
    } catch (e) {
      console.warn("localStorage not available:", e);
    }
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.length > 0) return parsed;
      } catch (e) {}
    }
    return [
      {
        id: Date.now().toString(),
        title: "New Chat",
        updatedAt: Date.now(),
        messages: [
          {
            id: "welcome",
            role: "model",
            content: "Hello! I am VipulAssist. I can help you understand your policies, assist with claim filings, and provide personalized recommendations based on your portfolio. How can I help you today?",
          },
        ]
      }
    ];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(sessions[0]?.id);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];
  const messages = activeSession.messages;

  useEffect(() => {
    try {
      localStorage.setItem(`vipul_chats_${userId}`, JSON.stringify(sessions));
    } catch (e) {
      console.warn("localStorage not available:", e);
    }
  }, [sessions, userId]);

  const updateSessionMessages = (newMessages: Message[]) => {
    setSessions(prev => prev.map(s => {
      if (s.id === activeSessionId) {
        // Auto-generate title from first user message if it's currently "New Chat" and new message added
        let newTitle = s.title;
        if (newTitle === "New Chat" && newMessages.length > 1 && newMessages[1].role === "user") {
          newTitle = newMessages[1].content.slice(0, 30) + (newMessages[1].content.length > 30 ? "..." : "");
        }
        return { ...s, messages: newMessages, updatedAt: Date.now(), title: newTitle };
      }
      return s;
    }).sort((a, b) => b.updatedAt - a.updatedAt));
  };

  const createNewSession = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: "New Chat",
      updatedAt: Date.now(),
      messages: [
        {
          id: "welcome",
          role: "model",
          content: "Hello! I am VipulAssist. I can help you understand your policies, assist with claim filings, and provide personalized recommendations based on your portfolio. How can I help you today?",
        },
      ]
    };
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
    if (window.innerWidth < 768) setIsSidebarOpen(false);
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setSessions(prev => {
      const filtered = prev.filter(s => s.id !== id);
      if (filtered.length === 0) {
        const newSession = {
          id: Date.now().toString(),
          title: "New Chat",
          updatedAt: Date.now(),
          messages: [{
            id: "welcome",
            role: "model" as const,
            content: "Hello! I am VipulAssist. I can help you understand your policies, assist with claim filings, and provide personalized recommendations based on your portfolio. How can I help you today?",
          }]
        };
        setActiveSessionId(newSession.id);
        return [newSession];
      }
      if (id === activeSessionId) {
        setActiveSessionId(filtered[0].id);
      }
      return filtered;
    });
  };

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLElement>(null);

  const scrollToBottom = () => {
    if (scrollContainerRef.current) {
      const scrollElement = scrollContainerRef.current;
      scrollElement.scrollTo({
        top: scrollElement.scrollHeight,
        behavior: "smooth",
      });
    }
  };

  useEffect(() => {
    const timeoutId = setTimeout(scrollToBottom, 50);
    return () => clearTimeout(timeoutId);
  }, [messages, isLoading]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
    };
    
    const newMessages = [...messages, userMessage];
    updateSessionMessages(newMessages);
    setInput("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [...messages, userMessage].map((m) => ({
            role: m.role,
            content: m.content,
          })),
          userContext: {
            policies // Pass the contextual personalized data to the server
          }
        }),
      });

      if (!response.ok) {
        let errStr = "Failed to send message";
        try {
          const errData = await response.json();
          if (errData.error) errStr = errData.error;
        } catch(e) {}
        throw new Error(errStr);
      }

      const data = await response.json();
      updateSessionMessages([
        ...newMessages,
        {
          id: (Date.now() + 1).toString(),
          role: "model",
          content: data.content,
        },
      ]);
    } catch (error: any) {
      console.error(error);
      updateSessionMessages([
        ...newMessages,
        {
          id: (Date.now() + 1).toString(),
          role: "model",
          content: `Error: ${error.message || "I am currently facing technical difficulties. Please try again later."}`,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAlertAgent = async () => {
    setAlerting(true);
    try {
      const res = await fetch('/api/send-alert', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: userProfile.name,
          phone: userProfile.phone,
          email: userProfile.email,
          policies: policies
        })
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        throw new Error(errorData?.error || 'Failed to send alert');
      }

      alert('Alert sent! Prathuish will contact you shortly.');
    } catch (err: any) {
      alert(err.message || 'Error sending alert.');
    } finally {
      setAlerting(false);
    }
  };

  return (
    <div className="h-full flex w-full bg-mesh font-sans text-slate-900 overflow-hidden selection:bg-[#0a1275]/10 relative z-0">
      {/* Background shapes */}
      <div className="absolute top-0 right-0 w-96 h-96 bg-[#0a1275]/10 rounded-full blur-[100px] -z-10 mix-blend-multiply pointer-events-none"></div>
      <div className="absolute top-1/2 left-0 w-80 h-80 bg-[#e30713]/10 rounded-full blur-[100px] -z-10 mix-blend-multiply pointer-events-none"></div>

      {/* Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40 md:hidden" 
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar for Chat History */}
      <aside className={`fixed md:static inset-y-0 left-0 w-72 glass-panel border-r border-white/50 z-50 flex flex-col transform transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}>
        <div className="p-4 border-b border-white/50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-800 font-bold">
            <MessageSquare className="w-5 h-5 text-[#0a1275]" />
            Chats
          </div>
          <div className="flex items-center gap-2">
            <button onClick={createNewSession} className="p-1.5 bg-white border border-slate-200 text-slate-600 rounded-lg shadow-sm hover:text-[#0a1275] transition-colors" title="New Chat">
              <Plus className="w-5 h-5" />
            </button>
            <button onClick={() => setIsSidebarOpen(false)} className="p-2 text-slate-400 hover:text-slate-600 md:hidden">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.map(session => (
            <div 
              key={session.id}
              onClick={() => {
                setActiveSessionId(session.id);
                if (window.innerWidth < 768) setIsSidebarOpen(false);
              }}
              className={`group flex items-center justify-between w-full text-left p-3 rounded-xl transition-all cursor-pointer border ${activeSessionId === session.id ? 'bg-white shadow-sm border-blue-500/20' : 'hover:bg-white/50 border-transparent text-slate-600'} `}
            >
              <div className="flex-1 truncate pr-2 text-sm font-medium">
                {session.title}
              </div>
              <button 
                onClick={(e) => deleteSession(e, session.id)} 
                className="opacity-0 group-hover:opacity-100 p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-md transition-all"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 relative">
        {/* Header */}
        <header className="h-[64px] glass-panel border-b border-white/50 flex items-center justify-between px-4 sm:px-6 flex-shrink-0 z-20 shadow-sm relative">
          <div className="flex items-center gap-2 sm:gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-2 text-slate-500 hover:text-slate-800 md:hidden rounded-lg hover:bg-slate-100"
            >
              <Menu className="w-6 h-6" />
            </button>
            <BotAvatar />
            <div className="flex flex-col justify-center">
            <span className="font-bold tracking-tight text-[16px] leading-none text-slate-800">
              VipulAssist
            </span>
            <span className="text-[11px] text-emerald-600 font-medium tracking-wide flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.8)] animate-pulse"></span>
              Online
            </span>
          </div>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={handleAlertAgent}
            disabled={alerting}
            className="flex items-center gap-1.5 sm:gap-2 bg-red-50 text-red-600 hover:bg-red-100 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold shadow-sm transition-all active:scale-95 disabled:opacity-70 disabled:active:scale-100"
          >
            {alerting ? <Loader2 className="w-3 h-3 sm:w-4 sm:h-4 animate-spin" /> : <BellRing className="w-3 h-3 sm:w-4 sm:h-4" />}
            <span className="hidden sm:inline">SOS Alert</span>
            <span className="sm:hidden">SOS</span>
          </button>
          <button 
            onClick={onLogout}
            className="w-9 h-9 bg-red-50 text-red-600 rounded-full flex items-center justify-center hover:bg-red-100 transition-colors border border-red-100 shadow-sm"
            title="Log Out"
          >
            <LogOut className="w-4 h-4 ml-0.5" />
          </button>
          <div 
            className="w-9 h-9 bg-white rounded-full flex items-center justify-center border border-slate-200 shadow-sm overflow-hidden cursor-pointer hover:ring-2 ring-blue-500/50 transition-all"
            onClick={onOpenProfile}
          >
             {userProfile.photoURL ? (
               <img src={userProfile.photoURL} alt="Avatar" className="w-full h-full object-cover" />
             ) : (
               <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${userProfile.name || userProfile.email || 'avatar'}&backgroundColor=e2e8f0`} alt="Avatar" className="w-full h-full object-cover" />
             )}
          </div>
        </div>
      </header>

      {/* Chat Area */}
      <section className="flex-1 flex flex-col bg-transparent overflow-hidden relative">
        <main ref={scrollContainerRef} className="flex-1 overflow-y-auto p-3 sm:p-6 w-full max-w-4xl mx-auto scroll-smooth">
          <div className="space-y-6 pb-2">
            <AnimatePresence initial={false}>
              {messages.map((message) => (
                <motion.div
                  layout="position"
                  key={message.id}
                  initial={{ opacity: 0, y: 20, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ type: "spring", stiffness: 400, damping: 30, mass: 0.8 }}
                  className={`flex items-start gap-3 sm:gap-4 ${
                    message.role === "user"
                      ? "flex-row-reverse self-end max-w-[92%] sm:max-w-[85%]"
                      : "flex-row max-w-[98%] sm:max-w-[90%]"
                  }`}
                >
                  {/* Avatar */}
                  {message.role === "user" ? (
                    <div className="flex-none flex items-center justify-center w-8 h-8 rounded-full shadow-sm bg-white border border-slate-200 overflow-hidden">
                      {userProfile?.photoURL ? (
                        <img src={userProfile.photoURL} alt="You" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-[10px] font-bold text-slate-500">YOU</span>
                      )}
                    </div>
                  ) : (
                    <BotAvatar />
                  )}

                  {/* Message Bubble */}
                  <div className={`flex flex-col gap-1.5 ${message.role === "user" ? "items-end" : ""}`}>
                    <div
                      className={`px-5 py-3.5 text-[14.5px] leading-relaxed ${
                        message.role === "user"
                          ? "bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] text-white rounded-2xl rounded-tr-sm border border-[#0a1275]/20 shadow-[0_4px_12px_-4px_rgba(10,18,117,0.3)]"
                          : "glass-card border border-white/60 rounded-2xl rounded-tl-sm text-slate-800 shadow-sm"
                      }`}
                    >
                      {message.role === "user" ? (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      ) : (
                        <div className="markdown-body text-[14px] leading-relaxed max-w-none [&_p]:my-1.5 last:[&_p]:mb-0 [&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_h1]:mb-2 [&_h1]:mt-4 [&_h1]:font-semibold [&_h1]:text-lg [&_h2]:mb-2 [&_h2]:mt-4 [&_h2]:font-semibold [&_h2]:text-base [&_h3]:mb-2 [&_h3]:mt-3 [&_h3]:font-semibold [&_strong]:font-semibold">
                          <ReactMarkdown
                            components={{
                              a: ({ node, ...props }) => {
                                const isActionLink = props.href?.startsWith('tel:') || props.href?.startsWith('mailto:') || props.href?.startsWith('https://wa.me');
                                if (isActionLink) {
                                  return (
                                    <a 
                                      {...props} 
                                      className="inline-flex items-center px-4 py-2 bg-[#0a1275] text-white no-underline hover:text-white rounded-xl font-semibold shadow-md my-2 flex-wrap text-sm gap-2 mr-2 hover:bg-[#0a1275]/90 transition-colors"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                    />
                                  );
                                }
                                return <a {...props} className="text-blue-600 underline hover:text-blue-800" />;
                              }
                            }}
                          >
                            {message.content}
                          </ReactMarkdown>
                        </div>
                      )}
                    </div>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>

            {isLoading && (
              <motion.div
                layout="position"
                initial={{ opacity: 0, y: 20, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
                transition={{ type: "spring", stiffness: 400, damping: 30, mass: 0.8 }}
                className="flex items-start gap-4 max-w-[90%]"
              >
                <BotAvatar />
                <div className="flex flex-col gap-1.5">
                  <div className="px-5 py-3.5 bg-white border border-slate-200/70 rounded-2xl rounded-tl-sm shadow-sm flex items-center h-[52px]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#0a1275]" />
                  </div>
                </div>
              </motion.div>
            )}
            <div ref={messagesEndRef} className="h-px" />
          </div>
        </main>
      </section>

      {/* Input Area */}
      <footer className="flex-none p-3 sm:p-5 border-t border-white/50 glass-panel z-10 w-full relative z-20 pb-4 sm:pb-6">
        <div className="max-w-4xl mx-auto w-full relative">
          <div className="absolute inset-0 bg-white/40 blur-xl rounded-full -z-10"></div>
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 bg-white/70 backdrop-blur-md border border-white/60 rounded-2xl p-1.5 focus-within:bg-white/90 focus-within:ring-4 focus-within:ring-[#0a1275]/10 focus-within:border-[#0a1275]/30 shadow-sm transition-all relative"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit(e);
                }
              }}
              placeholder="Ask about policies, quotes..."
              className="flex-1 max-h-32 min-h-[44px] bg-transparent border-0 resize-none py-3 pl-4 pr-2 focus:ring-0 text-[15px] sm:text-[14.5px] outline-none leading-relaxed text-slate-800 placeholder:text-slate-400"
              rows={input.split("\n").length > 1 ? Math.min(input.split("\n").length, 4) : 1}
            />
            <div className="flex-none flex items-center justify-end gap-2 mb-[2px] mr-[2px]">
              <button
                type="submit"
                disabled={!input.trim() || isLoading}
                className="w-[40px] h-[40px] sm:w-auto sm:px-6 bg-gradient-to-br from-[#0a1275] to-[#1e2a9b] hover:from-[#0a1275] hover:to-[#0a1275] disabled:opacity-50 disabled:active:scale-100 text-white rounded-xl text-sm font-semibold transition-all flex items-center justify-center cursor-pointer shadow-md shadow-blue-900/20 active:scale-95 border border-[#0a1275]/20"
              >
                <span className="hidden sm:inline">Send</span>
                <Send className="w-5 h-5 sm:hidden" />
              </button>
            </div>
            </form>
          </div>
        </footer>
      </div>
    </div>
  );
}
