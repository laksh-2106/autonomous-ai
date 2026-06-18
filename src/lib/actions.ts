import { ParsedCommand } from './commandParser';
import { supabase } from './supabase';

const SUPABASE_URL      = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export interface ActionResult {
  success: boolean;
  message: string;
  data?: Record<string, unknown>;
  openedUrl?: string;
}

export async function executeCommand(cmd: ParsedCommand): Promise<ActionResult> {
  switch (cmd.type) {
    case 'open_url':    return openUrl(cmd.url!, cmd.target);
    case 'open_youtube': return openUrl(cmd.url!, `YouTube: ${cmd.query}`);
    case 'search_web':  return executeWebSearch(cmd.query!, cmd.url);
    case 'open_app':    return openApp(cmd.appName!, cmd.target!);
    case 'open_folder': return openFolder(cmd.target!);
    case 'time_date':   return getTimeDate();
    case 'calculate':   return calculate(cmd.query!);
    case 'system_info': return getSystemInfo();
    case 'weather':     return openUrl(cmd.url!, `Weather – ${cmd.query}`);
    case 'define':      return openUrl(cmd.url!, `Define: ${cmd.query}`);
    case 'general_qa':  return searchForAnswer(cmd.query!);
    default:            return { success: false, message: "I'm not sure how to handle that yet." };
  }
}

function openUrl(url: string, label?: string): ActionResult {
  try {
    window.open(url, '_blank', 'noopener,noreferrer');
    return { success: true, message: `Opening ${label || url}...`, openedUrl: url };
  } catch {
    return { success: false, message: `Failed to open ${label || url}.` };
  }
}

function openApp(appName: string, target: string): ActionResult {
  const protocols: Record<string, string> = {
    vscode: 'vscode://', spotify: 'spotify://', slack: 'slack://',
    discord: 'discord://', zoom: 'zoommtg://', teams: 'msteams://',
  };
  const proto = protocols[target.toLowerCase()];
  if (proto) {
    window.open(proto, '_blank');
    return { success: true, message: `Launching ${appName}...` };
  }
  return {
    success: true,
    message: `To open ${appName}, press Win + S and type "${appName}". In a desktop (Electron) version of JARVIS, I could launch it directly for you.`,
  };
}

function openFolder(target: string): ActionResult {
  const labels: Record<string, string> = {
    download: 'Downloads', document: 'Documents', desktop: 'Desktop',
    picture: 'Pictures', music: 'Music', video: 'Videos', explorer: 'File Explorer',
  };
  const label = labels[target.toLowerCase()] || target;
  return {
    success: true,
    message: `Your ${label} folder is at C:\\Users\\[YourName]\\${label}. Press Win + E to open File Explorer and navigate there. A desktop version of JARVIS can open folders directly.`,
    data: { folder: label },
  };
}

function getTimeDate(): ActionResult {
  const now = new Date();
  const time = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
  const date = now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  return { success: true, message: `It is ${time} on ${date}.`, data: { time, date } };
}

function calculate(expression: string): ActionResult {
  try {
    const sanitized = expression.replace(/[^0-9+\-*/%.() ^]/g, '').replace(/\^/g, '**');
    if (!sanitized) return { success: false, message: 'Invalid expression.' };
    // eslint-disable-next-line no-new-func
    const result = new Function(`"use strict"; return (${sanitized})`)() as number;
    if (typeof result !== 'number' || !isFinite(result))
      return { success: false, message: 'Could not evaluate that expression.' };
    return { success: true, message: `${expression} = ${result}`, data: { result } };
  } catch {
    return { success: false, message: 'Could not calculate that. Please try a simpler expression.' };
  }
}

function getSystemInfo(): ActionResult {
  const info = {
    Browser:    navigator.userAgent.includes('Chrome') ? 'Chrome' : navigator.userAgent.includes('Firefox') ? 'Firefox' : 'Browser',
    Platform:   navigator.platform,
    Language:   navigator.language,
    'CPU Cores': String(navigator.hardwareConcurrency ?? 'Unknown'),
    Memory:     'deviceMemory' in navigator ? `${(navigator as { deviceMemory?: number }).deviceMemory ?? '?'} GB` : 'Unknown',
    Network:    navigator.onLine ? 'Online' : 'Offline',
    Screen:     `${screen.width} × ${screen.height}`,
  };
  const summary = Object.entries(info).map(([k, v]) => `${k}: ${v}`).join(' | ');
  return { success: true, message: `System info — ${summary}`, data: info as Record<string, unknown> };
}

async function executeWebSearch(query: string, fallbackUrl?: string): Promise<ActionResult> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/jarvis-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ query }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json() as { directAnswer?: string; results?: { title: string }[]; searchLinks?: { google: string } };

    let message = '';
    if (data.directAnswer) {
      message = data.directAnswer;
    } else if (data.results?.length) {
      const top = data.results.slice(0, 3).map((r) => r.title).join(', ');
      message = `Here is what I found for "${query}": ${top}. Opening Google for full results.`;
    } else {
      message = `Opening Google search for "${query}"...`;
    }

    const url = data.searchLinks?.google || `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    return { success: true, message, openedUrl: url };
  } catch {
    const url = fallbackUrl || `https://www.google.com/search?q=${encodeURIComponent(query)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    return { success: true, message: `Opening search results for "${query}"...`, openedUrl: url };
  }
}

async function searchForAnswer(query: string): Promise<ActionResult> {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/jarvis-search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      body: JSON.stringify({ query }),
    });
    if (!res.ok) throw new Error(`${res.status}`);
    const data = await res.json() as { directAnswer?: string; results?: { snippet: string }[] };

    if (data.directAnswer) return { success: true, message: data.directAnswer };
    if (data.results?.length)
      return { success: true, message: `Based on my search: ${data.results[0].snippet}. Say "search the web for ${query}" to see full results.` };
    return { success: true, message: `I couldn't find a direct answer for "${query}". Say "search the web for ${query}" to open Google.` };
  } catch {
    return { success: true, message: `Say "search the web for ${query}" and I'll open Google for you.` };
  }
}

export async function logCommandToDb(
  command: string, type: string, status: string,
  result?: string, requiresPermission = false, permissionGranted?: boolean
) {
  await supabase.from('command_history').insert({
    command, command_type: type, status, result,
    requires_permission: requiresPermission,
    permission_granted: permissionGranted,
  });
}
