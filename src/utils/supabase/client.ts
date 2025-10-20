import { createBrowserClient } from '@supabase/ssr';
import { projectId, publicAnonKey } from './info';

let client: ReturnType<typeof createBrowserClient> | null = null;

export function createClient() {
  if (client) return client;
  
  client = createBrowserClient(
    `https://${projectId}.supabase.co`,
    publicAnonKey
  );
  
  return client;
}
