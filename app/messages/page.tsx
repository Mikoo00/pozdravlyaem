import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import MessagesClient from '@/components/messages-client';

export const dynamic = 'force-dynamic';
export default async function MessagesPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return <MessagesClient />;
}
