import { CheckCircle, XCircle, Clock, AlertTriangle, Loader, ExternalLink } from 'lucide-react';

export interface CommandEntry {
  id: string;
  command: string;
  type: string;
  status: 'pending' | 'executing' | 'completed' | 'failed' | 'cancelled';
  result?: string;
  openedUrl?: string;
  timestamp: Date;
}

interface CommandHistoryPanelProps {
  history: CommandEntry[];
  onClear: () => void;
}

const STATUS_ICON = {
  pending:   <Clock    className="w-3.5 h-3.5" style={{ color: '#fbbf24' }} />,
  executing: <Loader   className="w-3.5 h-3.5 animate-spin" style={{ color: '#60a5fa' }} />,
  completed: <CheckCircle className="w-3.5 h-3.5" style={{ color: '#34d399' }} />,
  failed:    <XCircle  className="w-3.5 h-3.5" style={{ color: '#f87171' }} />,
  cancelled: <AlertTriangle className="w-3.5 h-3.5" style={{ color: '#fbbf24' }} />,
};

const TYPE_COLOR: Record<string, { bg: string; text: string; border: string }> = {
  open_url:    { bg: 'rgba(59,130,246,0.15)',  text: '#93c5fd', border: 'rgba(59,130,246,0.3)'  },
  open_youtube:{ bg: 'rgba(239,68,68,0.15)',   text: '#fca5a5', border: 'rgba(239,68,68,0.3)'   },
  search_web:  { bg: 'rgba(34,211,238,0.12)',  text: '#67e8f9', border: 'rgba(34,211,238,0.3)'  },
  open_app:    { bg: 'rgba(168,85,247,0.15)',  text: '#d8b4fe', border: 'rgba(168,85,247,0.3)'  },
  open_folder: { bg: 'rgba(251,191,36,0.12)',  text: '#fcd34d', border: 'rgba(251,191,36,0.3)'  },
  system_info: { bg: 'rgba(52,211,153,0.12)',  text: '#6ee7b7', border: 'rgba(52,211,153,0.3)'  },
  general_qa:  { bg: 'rgba(100,116,139,0.15)', text: '#94a3b8', border: 'rgba(100,116,139,0.3)' },
  time_date:   { bg: 'rgba(99,102,241,0.15)',  text: '#a5b4fc', border: 'rgba(99,102,241,0.3)'  },
  calculate:   { bg: 'rgba(249,115,22,0.15)',  text: '#fdba74', border: 'rgba(249,115,22,0.3)'  },
};

const TYPE_LABEL: Record<string, string> = {
  open_url: 'URL', open_youtube: 'YouTube', search_web: 'Search',
  open_app: 'App', open_folder: 'Folder',  system_info: 'System',
  general_qa: 'Q&A', time_date: 'Time', calculate: 'Calc', weather: 'Weather', define: 'Define',
};

export function CommandHistoryPanel({ history, onClear }: CommandHistoryPanelProps) {
  if (history.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-3" style={{ color: '#475569' }}>
        <Clock className="w-10 h-10" style={{ color: '#334155' }} />
        <p className="text-sm font-medium">No commands yet</p>
        <p className="text-xs text-center max-w-xs">Commands you say or type will appear here with their execution status.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-2.5"
        style={{ borderBottom: '1px solid rgba(51,65,85,0.5)' }}>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: '#64748b' }}>
          History ({history.length})
        </span>
        <button onClick={onClear}
          className="text-xs transition-colors"
          style={{ color: '#475569' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#94a3b8')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#475569')}>
          Clear all
        </button>
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-thin">
        {[...history].reverse().map((entry) => {
          const tc = TYPE_COLOR[entry.type] || TYPE_COLOR.general_qa;
          return (
            <div key={entry.id}
              className="px-4 py-3 group transition-colors"
              style={{ borderBottom: '1px solid rgba(30,41,59,0.8)' }}
              onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(30,41,59,0.5)')}
              onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}>
              <div className="flex items-start gap-2">
                <div className="mt-0.5 flex-shrink-0">{STATUS_ICON[entry.status]}</div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-medium truncate" style={{ color: '#cbd5e1' }}>
                      {entry.command}
                    </span>
                    {entry.openedUrl && (
                      <a href={entry.openedUrl} target="_blank" rel="noopener noreferrer"
                        className="flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <ExternalLink className="w-3 h-3" style={{ color: '#22d3ee' }} />
                      </a>
                    )}
                  </div>
                  {entry.result && (
                    <p className="text-xs line-clamp-2 leading-relaxed mb-1" style={{ color: '#64748b' }}>
                      {entry.result}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] px-1.5 py-0.5 rounded font-medium"
                      style={{ background: tc.bg, color: tc.text, border: `1px solid ${tc.border}` }}>
                      {TYPE_LABEL[entry.type] || entry.type}
                    </span>
                    <span className="text-[10px]" style={{ color: '#334155' }}>
                      {entry.timestamp.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
