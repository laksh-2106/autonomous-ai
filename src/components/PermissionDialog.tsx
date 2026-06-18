import { AlertTriangle, Check, X, ExternalLink } from 'lucide-react';
import { ParsedCommand } from '../lib/commandParser';

interface PermissionDialogProps {
  command: ParsedCommand;
  onApprove: () => void;
  onDeny: () => void;
}

const DESCRIPTIONS: Record<string, string> = {
  open_app:       'This will launch an application on your computer using a protocol handler.',
  delete_file:    'This will permanently delete a file. This action cannot be undone.',
  system_command: 'This will execute a system-level command.',
};

export function PermissionDialog({ command, onApprove, onDeny }: PermissionDialogProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 backdrop-blur-sm" style={{ background: 'rgba(0,0,0,0.75)' }} onClick={onDeny} />
      <div className="relative z-10 w-full max-w-md rounded-2xl overflow-hidden animate-fade-in"
        style={{ background: '#0f172a', border: '1px solid rgba(251,191,36,0.35)', boxShadow: '0 0 60px rgba(251,191,36,0.08)' }}>
        <div className="absolute inset-x-0 top-0 h-px"
          style={{ background: 'linear-gradient(90deg, transparent, rgba(251,191,36,0.6), transparent)' }} />

        <div className="p-6">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center"
              style={{ background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.3)' }}>
              <AlertTriangle className="w-6 h-6" style={{ color: '#fbbf24' }} />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Permission Required</h2>
              <p className="text-xs flex items-center gap-1" style={{ color: '#fbbf24' }}>
                <AlertTriangle className="w-3 h-3" /> Requires your approval
              </p>
            </div>
          </div>

          <div className="rounded-xl p-4 mb-5"
            style={{ background: 'rgba(30,41,59,0.7)', border: '1px solid rgba(51,65,85,0.6)' }}>
            <p className="text-[10px] uppercase tracking-wider mb-1" style={{ color: '#64748b' }}>Requested Action</p>
            <p className="text-sm font-medium text-white mb-2">{command.intent}</p>
            <p className="text-xs leading-relaxed" style={{ color: '#94a3b8' }}>
              {DESCRIPTIONS[command.type] || 'This action requires your confirmation before proceeding.'}
            </p>
            {command.appName && (
              <div className="mt-2.5 flex items-center gap-2">
                <span className="text-xs" style={{ color: '#64748b' }}>Application:</span>
                <span className="text-xs font-medium" style={{ color: '#22d3ee' }}>{command.appName}</span>
              </div>
            )}
            {command.url && (
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs" style={{ color: '#64748b' }}>URL:</span>
                <a href={command.url} target="_blank" rel="noopener noreferrer"
                  className="text-xs font-medium flex items-center gap-1 hover:opacity-80 transition-opacity"
                  style={{ color: '#22d3ee' }}>
                  {command.url.length > 45 ? command.url.substring(0, 45) + '...' : command.url}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button onClick={onDeny}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{ background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(51,65,85,0.7)', color: '#94a3b8' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(51,65,85,0.6)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(30,41,59,0.8)'; }}>
              <X className="w-4 h-4" /> Deny
            </button>
            <button onClick={onApprove}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all"
              style={{ background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.4)', color: '#fcd34d' }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(251,191,36,0.25)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'rgba(251,191,36,0.15)'; }}>
              <Check className="w-4 h-4" /> Allow
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
