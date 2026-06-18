export type CommandType =
  | 'open_url'
  | 'open_app'
  | 'search_web'
  | 'open_youtube'
  | 'play_music'
  | 'open_file'
  | 'open_folder'
  | 'system_info'
  | 'weather'
  | 'calculate'
  | 'define'
  | 'time_date'
  | 'general_qa'
  | 'unknown';

export interface ParsedCommand {
  type: CommandType;
  intent: string;
  target?: string;
  query?: string;
  url?: string;
  appName?: string;
  requiresPermission: boolean;
  confidence: number;
  raw: string;
}

const PATTERNS: Array<{
  pattern: RegExp;
  type: CommandType;
  requiresPermission: boolean;
  extract: (match: RegExpMatchArray) => Partial<ParsedCommand>;
}> = [
  // YouTube
  {
    pattern: /(?:open\s+)?youtube\s+(?:and\s+)?(?:play|search(?:\s+for)?)\s+(.+)/i,
    type: 'open_youtube', requiresPermission: false,
    extract: (m) => ({
      query: m[1].trim(),
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(m[1].trim())}`,
      target: 'YouTube',
    }),
  },
  {
    pattern: /play\s+(.+?)\s+(?:on\s+)?(?:youtube|music|songs?)/i,
    type: 'open_youtube', requiresPermission: false,
    extract: (m) => ({
      query: m[1].trim(),
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(m[1].trim())}`,
      target: 'YouTube',
    }),
  },
  {
    pattern: /(?:open\s+)?youtube(?:\s|$)/i,
    type: 'open_url', requiresPermission: false,
    extract: () => ({ url: 'https://www.youtube.com', target: 'YouTube' }),
  },
  // Chrome / Browser + search
  {
    pattern: /open\s+(?:chrome|browser|edge|firefox)\s+(?:and\s+)?(?:search(?:\s+for)?|look\s+up)\s+(.+)/i,
    type: 'search_web', requiresPermission: false,
    extract: (m) => ({
      query: m[1].trim(),
      url: `https://www.google.com/search?q=${encodeURIComponent(m[1].trim())}`,
      target: 'Browser',
    }),
  },
  {
    pattern: /open\s+(?:chrome|browser|edge|firefox)\s+(?:and\s+)?(?:open|visit|go\s+to)\s+(.+)/i,
    type: 'open_url', requiresPermission: false,
    extract: (m) => {
      let url = m[1].trim();
      if (!url.startsWith('http')) url = `https://${url}`;
      return { url, target: url };
    },
  },
  {
    pattern: /open\s+(?:chrome|browser|edge|firefox)(?:\s|$)/i,
    type: 'open_url', requiresPermission: false,
    extract: () => ({ url: 'https://www.google.com', target: 'Google Chrome' }),
  },
  // Web Search
  {
    pattern: /(?:search(?:\s+the\s+(?:web|internet))?|google|look\s+up)\s+(?:for\s+)?(.+)/i,
    type: 'search_web', requiresPermission: false,
    extract: (m) => ({
      query: m[1].trim(),
      url: `https://www.google.com/search?q=${encodeURIComponent(m[1].trim())}`,
    }),
  },
  // VS Code
  {
    pattern: /open\s+(?:vs\s*code|visual\s+studio\s+code|vscode)/i,
    type: 'open_app', requiresPermission: true,
    extract: () => ({ appName: 'Visual Studio Code', target: 'vscode' }),
  },
  // Common apps
  {
    pattern: /open\s+(notepad|calculator|calc|spotify|slack|discord|zoom|teams|word|excel|powerpoint)/i,
    type: 'open_app', requiresPermission: true,
    extract: (m) => ({ appName: m[1], target: m[1].toLowerCase() }),
  },
  // File Explorer
  {
    pattern: /open\s+(?:file\s+explorer|explorer|my\s+computer|this\s+pc)/i,
    type: 'open_folder', requiresPermission: false,
    extract: () => ({ appName: 'File Explorer', target: 'explorer' }),
  },
  // Named folders
  {
    pattern: /open\s+(?:my\s+)?(downloads?|documents?|desktop|pictures?|music|videos?)\s+(?:folder|directory)?/i,
    type: 'open_folder', requiresPermission: false,
    extract: (m) => ({ target: m[1].replace(/s$/, '').toLowerCase() }),
  },
  // Generic URL
  {
    pattern: /(?:open|go\s+to|visit|navigate\s+to)\s+((?:https?:\/\/)?[\w.-]+(?:\.com|\.org|\.net|\.io|\.co|\.dev)[^\s]*)/i,
    type: 'open_url', requiresPermission: false,
    extract: (m) => {
      let url = m[1].trim();
      if (!url.startsWith('http')) url = `https://${url}`;
      return { url, target: url };
    },
  },
  // Weather
  {
    pattern: /(?:what(?:'s|\s+is)\s+(?:the\s+)?)?weather(?:\s+(?:in|for|at)\s+(.+))?/i,
    type: 'weather', requiresPermission: false,
    extract: (m) => ({
      query: m[1]?.trim() || 'current location',
      url: `https://www.google.com/search?q=weather+${encodeURIComponent(m[1]?.trim() || 'today')}`,
    }),
  },
  // Time / Date
  {
    pattern: /(?:what(?:'s|\s+is)\s+(?:the\s+)?)?(?:current\s+)?(?:time|date|day|today)/i,
    type: 'time_date', requiresPermission: false,
    extract: () => ({}),
  },
  // Calculate
  {
    pattern: /(?:calculate|compute|what\s+is)\s+([\d\s+\-*/%.()^]+)/i,
    type: 'calculate', requiresPermission: false,
    extract: (m) => ({ query: m[1].trim() }),
  },
  // Define
  {
    pattern: /(?:define|what\s+(?:does|is|means?)\s+(?:the\s+word\s+)?)\s*["']?(\w+)["']?/i,
    type: 'define', requiresPermission: false,
    extract: (m) => ({
      query: m[1].trim(),
      url: `https://www.google.com/search?q=define+${encodeURIComponent(m[1].trim())}`,
    }),
  },
  // System info
  {
    pattern: /(?:system\s+info(?:rmation)?|cpu\s+usage|memory\s+usage|battery|ram|hardware)/i,
    type: 'system_info', requiresPermission: false,
    extract: () => ({}),
  },
];

export function parseCommand(raw: string): ParsedCommand {
  const text = raw.trim();
  for (const rule of PATTERNS) {
    const match = text.match(rule.pattern);
    if (match) {
      const extracted = rule.extract(match);
      return {
        type: rule.type,
        intent: getIntentLabel(rule.type, extracted),
        requiresPermission: rule.requiresPermission,
        confidence: 0.9,
        raw: text,
        ...extracted,
      };
    }
  }
  return {
    type: 'general_qa',
    intent: `Answer: ${text}`,
    query: text,
    requiresPermission: false,
    confidence: 0.5,
    raw: text,
  };
}

function getIntentLabel(type: CommandType, data: Partial<ParsedCommand>): string {
  switch (type) {
    case 'open_youtube': return `Search YouTube for "${data.query}"`;
    case 'open_url':     return `Open ${data.target || data.url}`;
    case 'search_web':   return `Search the web for "${data.query}"`;
    case 'open_app':     return `Launch ${data.appName}`;
    case 'open_folder':  return `Open ${data.target} folder`;
    case 'system_info':  return 'Get system information';
    case 'weather':      return `Weather for ${data.query}`;
    case 'time_date':    return 'Current time & date';
    case 'calculate':    return `Calculate ${data.query}`;
    case 'define':       return `Define "${data.query}"`;
    case 'general_qa':   return `Answer: ${data.query}`;
    default:             return 'Process command';
  }
}
