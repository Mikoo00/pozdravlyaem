'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';

export default function FollowButton({
  targetUserId,
  isAuthenticated,
  initialFollowing = false,
  initialFollowers = 0,
  compact = false,
  onChange,
}: {
  targetUserId: string;
  isAuthenticated: boolean;
  initialFollowing?: boolean;
  initialFollowers?: number;
  compact?: boolean;
  onChange?: (following: boolean) => void;
}) {
  const [following, setFollowing] = useState(initialFollowing);
  const [followers, setFollowers] = useState(initialFollowers);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function toggle() {
    if (!isAuthenticated) {
      window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname);
      return;
    }
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const supabase = createClient();
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError || !user) {
        window.location.href = '/login?next=' + encodeURIComponent(window.location.pathname);
        return;
      }
      if (user.id === targetUserId) return;
      if (following) {
        const { error: deleteError } = await supabase.from('follows')
          .delete().eq('follower_id', user.id).eq('following_id', targetUserId);
        if (deleteError) throw deleteError;
        setFollowing(false);
        setFollowers(value => Math.max(0, value - 1));
        onChange?.(false);
      } else {
        const { error: insertError } = await supabase.from('follows')
          .insert({ follower_id: user.id, following_id: targetUserId });
        if (insertError && insertError.code !== '23505') throw insertError;
        setFollowing(true);
        if (!insertError) setFollowers(value => value + 1);
        onChange?.(true);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Не удалось изменить подписку.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={compact ? 'follow-control compact' : 'follow-control'}>
      <button type="button" className={following ? 'follow-button following' : 'follow-button'}
        onClick={() => void toggle()} disabled={busy}
        aria-pressed={following}>
        {busy ? '…' : following ? 'Вы подписаны' : 'Подписаться'}
      </button>
      {!compact && <small>{followers} подписчиков</small>}
      {error && <small className="follow-error" role="alert">Не удалось обновить подписку</small>}
    </div>
  );
}
