import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Message = {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  command_type?: string;
  action_data?: Record<string, unknown>;
  created_at: string;
};

export type Conversation = {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
};

export type CommandHistoryEntry = {
  id: string;
  command: string;
  command_type: string;
  status: 'pending' | 'executing' | 'completed' | 'failed' | 'cancelled';
  result?: string;
  error_message?: string;
  requires_permission: boolean;
  permission_granted?: boolean;
  created_at: string;
};
