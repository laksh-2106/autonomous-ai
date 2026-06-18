import { useState, useCallback, useEffect, useRef } from 'react';
import {
  Mic, MicOff, Volume2, VolumeX, Settings, Zap,
  ChevronRight, Send, RefreshCw, Radio, Power, Globe,
  AlertTriangle, X, Info, CheckCircle,
} from 'lucide-react';
import { OrbitRing } from './components/OrbitRing';
import { ChatFeed, ChatMessage } from './components/ChatFeed';
import { CommandHistoryPanel, CommandEntry } from './components/CommandHistoryPanel';
import { PermissionDialog } from './components/PermissionDialog';
import { SystemMonitor } from './components/SystemMonitor';
import { useSpeechRecognition, useTTS, SpeechError } from './lib/speech';
import { parseCommand, ParsedCommand } from './lib/commandParser';
import { executeCommand, logCommandToDb } from './lib/actions';
import { supabase } from './lib/supabase';

type Tab = 'chat' | 'history' | 'system';

interface Toast {
  id: string;
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

function uid() { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

// Detect browser
const isBrave = () => !!(navigator as unknown as { brave?: { isBrave?: unknown } }).brave;
const isChrome = () => /Chrome/.test(navigator.userAgent) && !/Edg/.test(navigator.userAgent);
const isEdge   = () => /Edg/.test(navigator.userAgent);
const speechSupported = !!(
  (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
  (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
);

const QUICK_CMDS = [
  { label: 'Open YouTube',       cmd: 'Open YouTube' },
  { label: 'Play Arijit Singh',  cmd: 'Open YouTube and play Arijit Singh songs' },
  { label: 'Search AI News',     cmd: 'Search the web for latest AI news' },
  { label: 'System Info',        cmd: 'Show system information' },
  { label: 'What time is it?',   cmd: 'What time is it?' },
  { label: 'Open GitHub',        cmd: 'Open github.com' },
  { label: 'Open VS Code',       cmd: 'Open VS Code' },
  { label: 'Downloads Folder',   cmd: 'Open my downloads folder' },
  { label: 'Calculate 2^10',     cmd: 'Calculate 2^10' },
  { label: 'Weather today',      cmd: 'What is the weather today' },
  { label: 'Open Google',        cmd: 'Open google.com' },
  { label: 'Define Artificial Intelligence', cmd: 'Define artificial intelligence' },
];

export default function App() {
  const [messages,     setMessages]     = useState<ChatMessage[]>([]);
  const [cmdHistory,   setCmdHistory]   = useState<CommandEntry[]>([]);
  const [isThinking,   setIsThinking]   = useState(false);
  const [interim,      setInterim]      = useState('');
  const [textInput,    setTextInput]    = useState('');
  const [tab,          setTab]          = useState<Tab>('chat');
  const [voiceOn,      setVoiceOn]      = useState(true);
  const [continuous,   setContinuous]   = useState(false);
  const [pendingCmd,   setPendingCmd]   = useState<ParsedCommand | null>(null);
  const [pendingId,    setPendingId]    = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [convId,       setConvId]       = useState<string | null>(null);
  const [toasts,       setToasts]       = useState<Toast[]>([]);
  const [braveWarning, setBraveWarning] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Toast helpers ─────────────────────────────────────────────────────────────
  const addToast = useCallback((type: Toast['type'], message: string) => {
    const id = uid();
    setToasts((p) => [...p.slice(-3), { id, type, message }]);
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 6000);
  }, []);

  const removeToast = useCallback((id: string) => {
    setToasts((p) => p.filter((t) => t.id !== id));
  }, []);

  // ── Browser warning ───────────────────────────────────────────────────────────
  useEffect(() => {
    if (isBrave() || (!isChrome() && !isEdge() && speechSupported)) {
      setBraveWarning(true);
    }
  }, []);

  // ── Supabase conversation init ────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      try {
        const { data } = await supabase
          .from('conversations').insert({ title: 'JARVIS Session' }).select().maybeSingle();
        if (data) setConvId(data.id);
      } catch { /* non-critical */ }
    })();
  }, []);

  // ── TTS ───────────────────────────────────────────────────────────────────────
  const { speak, stopSpeaking, isSpeaking } = useTTS({ rate: 1.0, pitch: 1.05 });

  // ── Message helper ────────────────────────────────────────────────────────────
  const addMsg = useCallback((role: 'user' | 'assistant', content: string, type?: string, url?: string) => {
    const m: ChatMessage = { id: uid(), role, content, timestamp: new Date(), commandType: type, openedUrl: url };
    setMessages((p) => [...p, m]);
    if (convId) {
      supabase.from('messages').insert({ conversation_id: convId, role, content, command_type: type }).then(() => {});
    }
  }, [convId]);

  // ── Speech error handler ──────────────────────────────────────────────────────
  const handleSpeechError = useCallback((err: SpeechError) => {
    if (err.type === 'not-allowed') {
      addToast('error', 'Microphone blocked. Click the lock icon in the address bar and allow microphone access, then refresh.');
      return;
    }
    if (err.type === 'network') {
      // Don't spam — show once as a toast, not a chat message
      addToast('warning', 'Voice recognition unavailable. Your browser or network is blocking the speech service. Use the text input below instead.');
      setBraveWarning(true);
      return;
    }
    addToast('info', err.message);
  }, [addToast]);

  // ── Core command executor ─────────────────────────────────────────────────────
  const runCmd = useCallback(async (cmd: ParsedCommand, entryId: string) => {
    setCmdHistory((p) => p.map((e) => e.id === entryId ? { ...e, status: 'executing' } : e));
    try {
      const result = await executeCommand(cmd);
      const status = result.success ? 'completed' : 'failed';
      setCmdHistory((p) =>
        p.map((e) => e.id === entryId ? { ...e, status, result: result.message, openedUrl: result.openedUrl } : e)
      );
      addMsg('assistant', result.message, cmd.type, result.openedUrl);
      if (voiceOn) speak(result.message);
      await logCommandToDb(cmd.raw, cmd.type, status, result.message, cmd.requiresPermission);
    } catch {
      const err = 'I encountered an error processing that command. Please try again.';
      setCmdHistory((p) => p.map((e) => e.id === entryId ? { ...e, status: 'failed', result: err } : e));
      addMsg('assistant', err, cmd.type);
      if (voiceOn) speak(err);
    } finally {
      setIsThinking(false);
    }
  }, [addMsg, voiceOn, speak]);

  // ── Process any input (voice or text) ────────────────────────────────────────
  const processInput = useCallback(async (input: string) => {
    if (!input.trim()) return;
    addMsg('user', input);
    setIsThinking(true);
    setTab('chat');

    const cmd     = parseCommand(input);
    const entryId = uid();
    setCmdHistory((p) => [...p, { id: entryId, command: input, type: cmd.type, status: 'pending', timestamp: new Date() }]);

    if (cmd.requiresPermission) {
      setIsThinking(false);
      setPendingCmd(cmd);
      setPendingId(entryId);
      const msg = `I need your permission to ${cmd.intent.toLowerCase()}. Please respond in the dialog.`;
      addMsg('assistant', msg, cmd.type);
      if (voiceOn) speak(msg);
      return;
    }

    await runCmd(cmd, entryId);
  }, [addMsg, voiceOn, speak, runCmd]);

  // ── Permission handlers ───────────────────────────────────────────────────────
  const handleApprove = useCallback(async () => {
    if (!pendingCmd || !pendingId) return;
    const [cmd, id] = [pendingCmd, pendingId];
    setPendingCmd(null); setPendingId(null);
    setIsThinking(true);
    await runCmd(cmd, id);
  }, [pendingCmd, pendingId, runCmd]);

  const handleDeny = useCallback(() => {
    if (!pendingId) return;
    setCmdHistory((p) => p.map((e) => e.id === pendingId ? { ...e, status: 'cancelled' } : e));
    const msg = 'Action cancelled. No changes were made.';
    addMsg('assistant', msg);
    if (voiceOn) speak(msg);
    setPendingCmd(null); setPendingId(null);
  }, [pendingId, addMsg, voiceOn, speak]);

  // ── Speech recognition ────────────────────────────────────────────────────────
  const { isListening, wakeMode, isSupported: srSupported, permDenied,
    startListening, stopListening, startWakeWordMode } =
    useSpeechRecognition({
      wakeWord: 'hey jarvis',
      onFinal:    (t) => { setInterim(''); processInput(t); },
      onInterim:  setInterim,
      onWakeWord: () => { if (voiceOn) speak("Yes, I'm listening."); },
      onError:    handleSpeechError,
      continuous,
    });

  // ── Text input ────────────────────────────────────────────────────────────────
  const handleSubmit = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const v = textInput.trim(); setTextInput(''); processInput(v);
  }, [textInput, processInput]);

  const toggleMic  = () => { isListening ? (stopListening(), setInterim('')) : startListening(); };
  const toggleWake = () => { wakeMode ? stopListening() : startWakeWordMode(); };

  const statusLabel = isListening ? 'Listening...' : isSpeaking ? 'Speaking...' :
    isThinking ? 'Processing...' : wakeMode ? 'Wake word active' : 'Standby';
  const statusColor = isListening ? '#22d3ee' : isSpeaking ? '#34d399' :
    isThinking ? '#fbbf24' : '#475569';

  const canUseMic = srSupported && !permDenied;
  const micTitle  = !srSupported ? 'Speech not supported — use Chrome or Edge'
    : permDenied ? 'Microphone blocked — check browser permissions'
    : isListening ? 'Click to stop listening'
    : 'Click to start listening';

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: '#020617', color: '#e2e8f0', fontFamily: 'Inter, system-ui, sans-serif', overflow: 'hidden' }}>

      {/* Ambient grid background */}
      <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at top, rgba(6,182,212,0.08) 0%, transparent 60%)' }} />
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at bottom right, rgba(59,130,246,0.05) 0%, transparent 60%)' }} />
        <div style={{ position: 'absolute', inset: 0, opacity: 0.015,
          backgroundImage: 'linear-gradient(rgba(6,182,212,1) 1px, transparent 1px), linear-gradient(90deg, rgba(6,182,212,1) 1px, transparent 1px)',
          backgroundSize: '40px 40px' }} />
      </div>

      {/* ── BROWSER WARNING BANNER ── */}
      {braveWarning && (
        <div style={{ position: 'relative', zIndex: 20, background: 'rgba(120,53,15,0.9)', borderBottom: '1px solid rgba(251,191,36,0.4)', padding: '8px 20px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle style={{ width: 14, height: 14, color: '#fbbf24', flexShrink: 0 }} />
          <p style={{ fontSize: 12, color: '#fde68a', flex: 1 }}>
            <strong>Voice input limited.</strong> Brave browser blocks the speech recognition service.
            Switch to <strong>Chrome</strong> or <strong>Edge</strong> for voice commands, or use the text input below — everything else works fully.
          </p>
          <button onClick={() => setBraveWarning(false)} style={{ color: '#fbbf24', background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
            <X style={{ width: 14, height: 14 }} />
          </button>
        </div>
      )}

      {/* ── TOAST NOTIFICATIONS ── */}
      <div style={{ position: 'fixed', top: 70, right: 16, zIndex: 50, display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 360 }}>
        {toasts.map((t) => {
          const cfg = {
            info:    { bg: 'rgba(59,130,246,0.15)',  border: 'rgba(59,130,246,0.4)',  color: '#93c5fd', icon: <Info className="w-4 h-4 flex-shrink-0" style={{color:'#60a5fa'}} /> },
            success: { bg: 'rgba(52,211,153,0.15)',  border: 'rgba(52,211,153,0.4)',  color: '#6ee7b7', icon: <CheckCircle className="w-4 h-4 flex-shrink-0" style={{color:'#34d399'}} /> },
            warning: { bg: 'rgba(251,191,36,0.15)',  border: 'rgba(251,191,36,0.4)',  color: '#fcd34d', icon: <AlertTriangle className="w-4 h-4 flex-shrink-0" style={{color:'#fbbf24'}} /> },
            error:   { bg: 'rgba(239,68,68,0.15)',   border: 'rgba(239,68,68,0.4)',   color: '#fca5a5', icon: <AlertTriangle className="w-4 h-4 flex-shrink-0" style={{color:'#f87171'}} /> },
          }[t.type];
          return (
            <div key={t.id} className="animate-fade-in" style={{ background: cfg.bg, border: `1px solid ${cfg.border}`, borderRadius: 12, padding: '10px 14px', display: 'flex', alignItems: 'flex-start', gap: 10, backdropFilter: 'blur(12px)' }}>
              {cfg.icon}
              <p style={{ fontSize: 12, color: cfg.color, flex: 1, lineHeight: 1.5 }}>{t.message}</p>
              <button onClick={() => removeToast(t.id)} style={{ color: '#64748b', background: 'none', border: 'none', cursor: 'pointer', padding: 2, flexShrink: 0 }}>
                <X style={{ width: 12, height: 12 }} />
              </button>
            </div>
          );
        })}
      </div>

      {/* ── HEADER ── */}
      <header style={{ position: 'relative', zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 20px', borderBottom: '1px solid rgba(30,41,59,0.9)', background: 'rgba(2,6,23,0.95)', backdropFilter: 'blur(12px)', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(34,211,238,0.1)', border: '1px solid rgba(34,211,238,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Power style={{ width: 16, height: 16, color: '#22d3ee' }} />
          </div>
          <div>
            <h1 style={{ fontSize: 15, fontWeight: 700, letterSpacing: '0.15em', color: '#f8fafc', margin: 0 }}>
              J<span style={{ color: '#22d3ee' }}>ARVIS</span>
            </h1>
            <p style={{ fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.2em', color: '#334155', margin: 0 }}>
              AI Desktop Assistant
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
          {([
            { label: 'Online',    active: navigator.onLine, color: '#34d399' },
            { label: 'Listening', active: isListening,      color: '#22d3ee' },
            { label: 'Speaking',  active: isSpeaking,       color: '#60a5fa' },
            { label: 'Wake Word', active: wakeMode,         color: '#fbbf24' },
          ] as const).filter((b) => b.active).map((b) => (
            <div key={b.label} style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 500, background: `${b.color}18`, border: `1px solid ${b.color}40`, color: b.color }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: b.color, animation: 'pulse 2s infinite' }} />
              {b.label}
            </div>
          ))}
          {/* Always show Online when offline */}
          {!navigator.onLine && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 500, background: '#f8717118', border: '1px solid #f8717140', color: '#f87171' }}>
              <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#f87171' }} />
              Offline
            </div>
          )}
        </div>

        <button onClick={() => setSettingsOpen((v) => !v)}
          style={{ padding: 8, borderRadius: 8, background: settingsOpen ? 'rgba(30,41,59,0.8)' : 'transparent', border: 'none', cursor: 'pointer', color: '#64748b', transition: 'color 0.2s' }}
          onMouseEnter={(e) => (e.currentTarget.style.color = '#94a3b8')}
          onMouseLeave={(e) => (e.currentTarget.style.color = '#64748b')}>
          <Settings style={{ width: 16, height: 16 }} />
        </button>
      </header>

      {/* ── SETTINGS BAR ── */}
      {settingsOpen && (
        <div className="animate-fade-in" style={{ position: 'relative', zIndex: 9, display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap', padding: '10px 20px', borderBottom: '1px solid rgba(30,41,59,0.8)', background: 'rgba(15,23,42,0.97)', flexShrink: 0 }}>
          <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#475569' }}>Settings</p>
          {([
            { label: 'Voice Responses',      val: voiceOn,    toggle: () => { setVoiceOn((v) => !v); stopSpeaking(); } },
            { label: 'Continuous Listening', val: continuous, toggle: () => setContinuous((v) => !v) },
          ]).map((s) => (
            <div key={s.label} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }} onClick={s.toggle}>
              <div style={{ width: 36, height: 20, borderRadius: 10, background: s.val ? '#22d3ee' : '#1e293b', border: '1px solid rgba(100,116,139,0.3)', position: 'relative', transition: 'background 0.2s' }}>
                <div style={{ position: 'absolute', top: 2, width: 16, height: 16, borderRadius: '50%', background: '#fff', transition: 'transform 0.2s', transform: `translateX(${s.val ? 16 : 2}px)` }} />
              </div>
              <span style={{ fontSize: 12, color: '#94a3b8' }}>{s.label}</span>
            </div>
          ))}
          {!srSupported && (
            <span style={{ fontSize: 11, color: '#fbbf24', display: 'flex', alignItems: 'center', gap: 4 }}>
              <AlertTriangle style={{ width: 12, height: 12 }} />
              Voice requires Chrome or Edge browser
            </span>
          )}
        </div>
      )}

      {/* ── MAIN LAYOUT ── */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative', zIndex: 1 }}>

        {/* ── LEFT SIDEBAR ── */}
        <aside style={{ width: 232, flexShrink: 0, display: 'flex', flexDirection: 'column', borderRight: '1px solid rgba(30,41,59,0.8)', background: 'rgba(2,6,23,0.7)' }}>

          {/* Orb + controls */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '28px 16px 20px', gap: 16, borderBottom: '1px solid rgba(30,41,59,0.8)' }}>
            <OrbitRing isListening={isListening} isSpeaking={isSpeaking} isThinking={isThinking} />

            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: 13, fontWeight: 500, color: statusColor, margin: '0 0 4px', transition: 'color 0.3s' }}>{statusLabel}</p>
              {wakeMode && !isListening && (
                <p style={{ fontSize: 11, color: '#92400e', margin: 0 }}>Say "Hey Jarvis"</p>
              )}
              {permDenied && (
                <p style={{ fontSize: 10, color: '#f87171', margin: 0, maxWidth: 160, lineHeight: 1.4 }}>
                  Mic blocked — allow in browser settings
                </p>
              )}
            </div>

            {/* Control buttons */}
            <div style={{ display: 'flex', gap: 8 }}>
              {/* Mic button */}
              <button onClick={toggleMic} title={micTitle}
                style={{
                  width: 44, height: 44, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background:   isListening ? 'rgba(34,211,238,0.2)' : 'rgba(30,41,59,0.8)',
                  border:       isListening ? '2px solid rgba(34,211,238,0.7)' : '1px solid rgba(51,65,85,0.7)',
                  color:        isListening ? '#22d3ee' : canUseMic ? '#94a3b8' : '#475569',
                  boxShadow:    isListening ? '0 0 20px rgba(34,211,238,0.3)' : 'none',
                  cursor:       'pointer',
                  opacity:      canUseMic ? 1 : 0.5,
                  transition:   'all 0.2s',
                }}>
                {isListening ? <Mic style={{ width: 17, height: 17 }} /> : <MicOff style={{ width: 17, height: 17 }} />}
              </button>

              {/* Wake word button */}
              <button onClick={toggleWake} title={wakeMode ? 'Disable wake word' : 'Enable "Hey Jarvis" wake word'}
                style={{
                  width: 44, height: 44, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: wakeMode ? 'rgba(251,191,36,0.2)' : 'rgba(30,41,59,0.8)',
                  border:     wakeMode ? '2px solid rgba(251,191,36,0.7)' : '1px solid rgba(51,65,85,0.7)',
                  color:      wakeMode ? '#fbbf24' : canUseMic ? '#94a3b8' : '#475569',
                  boxShadow:  wakeMode ? '0 0 20px rgba(251,191,36,0.25)' : 'none',
                  cursor:     'pointer',
                  opacity:    canUseMic ? 1 : 0.5,
                  transition: 'all 0.2s',
                }}>
                <Radio style={{ width: 17, height: 17 }} />
              </button>

              {/* Voice mute */}
              <button onClick={() => { setVoiceOn((v) => !v); stopSpeaking(); }} title={voiceOn ? 'Mute voice responses' : 'Enable voice responses'}
                style={{
                  width: 44, height: 44, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'rgba(30,41,59,0.8)', border: '1px solid rgba(51,65,85,0.7)',
                  color: voiceOn ? '#94a3b8' : '#475569', cursor: 'pointer', transition: 'all 0.2s',
                }}>
                {voiceOn ? <Volume2 style={{ width: 17, height: 17 }} /> : <VolumeX style={{ width: 17, height: 17 }} />}
              </button>
            </div>

            {/* Mic not supported hint */}
            {!srSupported && (
              <p style={{ fontSize: 10, color: '#64748b', textAlign: 'center', lineHeight: 1.4, maxWidth: 170 }}>
                Use the text box below — voice works in Chrome/Edge
              </p>
            )}
          </div>

          {/* Quick commands list */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '12px 8px' }} className="scrollbar-thin">
            <p style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.12em', color: '#334155', padding: '0 8px', marginBottom: 6 }}>
              Quick Commands
            </p>
            {QUICK_CMDS.map((q) => (
              <button key={q.cmd} onClick={() => processInput(q.cmd)}
                style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 8, fontSize: 12, textAlign: 'left', background: 'transparent', border: 'none', color: '#64748b', cursor: 'pointer', transition: 'all 0.15s' }}
                onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(30,41,59,0.7)'; e.currentTarget.style.color = '#e2e8f0'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748b'; }}>
                <ChevronRight style={{ width: 12, height: 12, color: '#22d3ee', flexShrink: 0 }} />
                {q.label}
              </button>
            ))}
          </div>
        </aside>

        {/* ── CENTER PANEL ── */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>

          {/* Tab bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '8px 16px', borderBottom: '1px solid rgba(30,41,59,0.8)', background: 'rgba(2,6,23,0.6)', flexShrink: 0 }}>
            {([
              { id: 'chat',    label: 'Chat',    icon: <Globe    style={{ width: 13, height: 13 }} /> },
              { id: 'history', label: 'History', icon: <Zap      style={{ width: 13, height: 13 }} />, badge: cmdHistory.length },
              { id: 'system',  label: 'System',  icon: <RefreshCw style={{ width: 13, height: 13 }} /> },
            ] as { id: Tab; label: string; icon: React.ReactNode; badge?: number }[]).map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 5, padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 500, cursor: 'pointer', transition: 'all 0.15s',
                  ...(tab === t.id
                    ? { background: 'rgba(34,211,238,0.12)', border: '1px solid rgba(34,211,238,0.25)', color: '#67e8f9' }
                    : { background: 'transparent', border: '1px solid transparent', color: '#475569' }),
                }}
                onMouseEnter={(e) => { if (tab !== t.id) e.currentTarget.style.color = '#94a3b8'; }}
                onMouseLeave={(e) => { if (tab !== t.id) e.currentTarget.style.color = '#475569'; }}>
                {t.icon}
                {t.label}
                {t.badge ? (
                  <span style={{ fontSize: 10, padding: '0 6px', borderRadius: 999, background: 'rgba(34,211,238,0.2)', color: '#22d3ee' }}>
                    {t.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {/* Tab content */}
          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            {tab === 'chat' && (
              <ChatFeed messages={messages} interimTranscript={interim} isThinking={isThinking} />
            )}
            {tab === 'history' && (
              <CommandHistoryPanel history={cmdHistory} onClear={() => setCmdHistory([])} />
            )}
            {tab === 'system' && (
              <div style={{ flex: 1, overflowY: 'auto', padding: 16 }} className="scrollbar-thin">
                <p style={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.1em', color: '#475569', marginBottom: 16 }}>
                  System Information
                </p>
                <SystemMonitor />
              </div>
            )}
          </div>

          {/* Text input */}
          <div style={{ padding: 16, borderTop: '1px solid rgba(30,41,59,0.8)', background: 'rgba(2,6,23,0.7)', flexShrink: 0 }}>
            <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
              <input
                ref={inputRef}
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder='Type a command — "Open YouTube and play Arijit Singh songs"'
                style={{
                  flex: 1, fontSize: 13, background: 'rgba(15,23,42,0.9)', border: '1px solid rgba(51,65,85,0.7)',
                  borderRadius: 12, padding: '10px 16px', color: '#e2e8f0', outline: 'none', transition: 'border-color 0.2s',
                  caretColor: '#22d3ee',
                }}
                onFocus={(e) => (e.currentTarget.style.borderColor = 'rgba(34,211,238,0.5)')}
                onBlur={(e) => (e.currentTarget.style.borderColor = 'rgba(51,65,85,0.7)')}
              />
              <button type="submit" disabled={!textInput.trim()}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6, padding: '10px 18px', borderRadius: 12, fontSize: 13, fontWeight: 500, cursor: textInput.trim() ? 'pointer' : 'not-allowed',
                  background: textInput.trim() ? 'rgba(34,211,238,0.15)' : 'rgba(30,41,59,0.5)',
                  border: `1px solid ${textInput.trim() ? 'rgba(34,211,238,0.4)' : 'rgba(51,65,85,0.5)'}`,
                  color: textInput.trim() ? '#22d3ee' : '#475569',
                  opacity: textInput.trim() ? 1 : 0.6, transition: 'all 0.15s',
                }}
                onMouseEnter={(e) => { if (textInput.trim()) e.currentTarget.style.background = 'rgba(34,211,238,0.25)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.background = textInput.trim() ? 'rgba(34,211,238,0.15)' : 'rgba(30,41,59,0.5)'; }}>
                <Send style={{ width: 15, height: 15 }} /> Send
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* ── PERMISSION DIALOG ── */}
      {pendingCmd && (
        <PermissionDialog command={pendingCmd} onApprove={handleApprove} onDeny={handleDeny} />
      )}
    </div>
  );
}
