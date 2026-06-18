import { Cpu, Wifi, Monitor, Clock, HardDrive, Globe } from 'lucide-react';

interface Metric { label: string; value: string; icon: React.ReactNode; color: string; }

export function SystemMonitor() {
  const metrics: Metric[] = [
    {
      label: 'Browser',
      value: navigator.userAgent.includes('Edg') ? 'Edge' : navigator.userAgent.includes('Chrome') ? 'Chrome' : navigator.userAgent.includes('Firefox') ? 'Firefox' : 'Unknown',
      icon: <Globe className="w-3.5 h-3.5" />, color: '#60a5fa',
    },
    {
      label: 'CPU Cores',
      value: String(navigator.hardwareConcurrency ?? '?'),
      icon: <Cpu className="w-3.5 h-3.5" />, color: '#22d3ee',
    },
    {
      label: 'Network',
      value: navigator.onLine ? 'Online' : 'Offline',
      icon: <Wifi className="w-3.5 h-3.5" />, color: navigator.onLine ? '#34d399' : '#f87171',
    },
    {
      label: 'Memory',
      value: 'deviceMemory' in navigator ? `${(navigator as { deviceMemory?: number }).deviceMemory ?? '?'} GB` : 'Unknown',
      icon: <HardDrive className="w-3.5 h-3.5" />, color: '#a78bfa',
    },
    {
      label: 'Screen',
      value: `${screen.width}×${screen.height}`,
      icon: <Monitor className="w-3.5 h-3.5" />, color: '#94a3b8',
    },
    {
      label: 'Platform',
      value: navigator.platform.substring(0, 10),
      icon: <Clock className="w-3.5 h-3.5" />, color: '#fbbf24',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2">
      {metrics.map((m) => (
        <div key={m.label} className="flex items-center gap-2.5 p-3 rounded-xl"
          style={{ background: 'rgba(30,41,59,0.6)', border: '1px solid rgba(51,65,85,0.5)' }}>
          <span style={{ color: m.color, flexShrink: 0 }}>{m.icon}</span>
          <div className="min-w-0">
            <p className="text-[10px] uppercase tracking-wider leading-none mb-0.5" style={{ color: '#475569' }}>
              {m.label}
            </p>
            <p className="text-xs font-medium truncate" style={{ color: '#cbd5e1' }}>{m.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
