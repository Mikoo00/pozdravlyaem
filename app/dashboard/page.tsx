import { redirect } from 'next/navigation';
import DashboardClient from '@/components/dashboard-client';
import { createClient } from '@/lib/supabase/server';
import type { EventPage, Wish } from '@/lib/types';
export const dynamic = 'force-dynamic';
export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data: pages } = await supabase.from('pages').select('*').eq('owner_id', user.id).order('created_at', { ascending: false });
  const pageIds = (pages ?? []).map((p: EventPage) => p.id);
  let wishes: Wish[] = [];
  if (pageIds.length) {
    const { data } = await supabase.from('wishes').select('*').in('page_id', pageIds).order('created_at', { ascending: false });
    wishes = (data ?? []) as Wish[];
  }
  return <DashboardClient email={user.email ?? ''} initialPages={(pages ?? []) as EventPage[]} initialWishes={wishes} />;
}
