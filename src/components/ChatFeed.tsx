import { useEffect, useRef } from 'react';
import { User, Bot, ExternalLink } from 'lucide-react';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  openedUrl?: string;
  commandType?: string;
}

interface ChatFeedProps {
  messages: ChatMessage[];
  interimTranscript?: string;
  isThinking?: boolean;
}

const SUGGESTIONS = [
  'Open YouTube and play Arijit Singh songs',
  'Search the web for React interview questions',
  'Open Chrome and search for AI news',
  'What time is it?',
  'Calculate 2^10 + 500',
  'Open VS Code',
];

export function ChatFeed({ messages, interimTranscript, isThinking }: ChatFeedProps) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interimTranscript, isThinking]);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4 scrollbar-thin">
      {messages.length === 0 && !interimTranscript && (
        <div className="flex flex-col items-center justify-center min-h-full gap-5 py-8 text-center animate-fade-in">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
            style={{ background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.2)' }}>
            <Bot className="w-8 h-8" style={{ color: '#22d3ee' }} />
          </div>
          <div>
            <p className="text-white font-semibold text-xl mb-1">JARVIS is ready</p>
            <p className="text-slate-400 text-sm max-w-xs leading-relaxed">
              Say <span style={{ color: '#22d3ee' }} className="font-medium">"Hey Jarvis"</span> or click the mic to give a command.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 w-full max-w-sm">
            {SUGGESTIONS.map((s) => (
              <div key={s}
                className="px-3 py-2 rounded-xl text-xs text-slate-400 text-left leading-relaxed"
                style={{ background: 'rgba(30,41,59,0.6)', border: '1px solid rgba(51,65,85,0.5)' }}>
                "{s}"
              </div>
            ))}
          </div>
        </div>
      )}

      {messages.map((msg) => (
        <div key={msg.id} className={`flex gap-3 animate-fade-in ${msg.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
          <div className="flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center"
            style={{
              background: msg.role === 'user' ? 'rgba(59,130,246,0.15)' : 'rgba(34,211,238,0.12)',
              border: `1px solid ${msg.role === 'user' ? 'rgba(59,130,246,0.3)' : 'rgba(34,211,238,0.25)'}`,
            }}>
            {msg.role === 'user'
              ? <User  className="w-4 h-4" style={{ color: '#60a5fa' }} />
              : <Bot   className="w-4 h-4" style={{ color: '#22d3ee' }} />
            }
          </div>
          <div className={`flex flex-col gap-1 max-w-[78%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            <div className="px-4 py-2.5 rounded-2xl text-sm leading-relaxed"
              style={msg.role === 'user'
                ? { background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.25)', color: '#bfdbfe', borderTopRightRadius: 4 }
                : { background: 'rgba(30,41,59,0.8)',    border: '1px solid rgba(51,65,85,0.5)',    color: '#e2e8f0', borderTopLeftRadius: 4 }
              }>
              {msg.content}
              {msg.openedUrl && (
                <a href={msg.openedUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1 mt-1.5 text-xs hover:opacity-80 transition-opacity"
                  style={{ color: '#22d3ee' }}>
                  <ExternalLink className="w-3 h-3" />
                  {msg.openedUrl.length > 55 ? msg.openedUrl.substring(0, 55) + '...' : msg.openedUrl}
                </a>
              )}
            </div>
            <span className="text-[10px]" style={{ color: '#475569' }}>
              {msg.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      ))}

      {/* Live interim transcript */}
      {interimTranscript && (
        <div className="flex gap-3 flex-row-reverse animate-fade-in">
          <div className="flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)' }}>
            <User className="w-4 h-4" style={{ color: '#60a5fa' }} />
          </div>
          <div className="px-4 py-2.5 rounded-2xl rounded-tr-sm text-sm italic"
            style={{ background: 'rgba(59,130,246,0.08)', border: '1px solid rgba(59,130,246,0.2)', color: 'rgba(147,197,253,0.7)' }}>
            {interimTranscript}
            <span className="inline-block w-0.5 h-4 ml-1 align-middle animate-pulse"
              style={{ background: 'rgba(96,165,250,0.6)' }} />
          </div>
        </div>
      )}

      {/* Thinking dots */}
      {isThinking && (
        <div className="flex gap-3 animate-fade-in">
          <div className="flex-shrink-0 w-8 h-8 rounded-xl flex items-center justify-center"
            style={{ background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.25)' }}>
            <Bot className="w-4 h-4" style={{ color: '#22d3ee' }} />
          </div>
          <div className="px-4 py-3 rounded-2xl rounded-tl-sm"
            style={{ background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(51,65,85,0.5)' }}>
            <div className="flex gap-1.5 items-center">
              {[0, 1, 2].map((i) => (
                <div key={i} className="w-1.5 h-1.5 rounded-full animate-bounce"
                  style={{ background: '#22d3ee', animationDelay: `${i * 0.15}s`, opacity: 0.7 }} />
              ))}
            </div>
          </div>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
