import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';

const activitySchema = z.object({
  action: z.enum(['like', 'save', 'privacy']),
  pageId: z.string().uuid().optional(),
  enabled: z.boolean().optional(),
  active: z.boolean().optional(),
});

export async function GET(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const url = new URL(request.url);
  const targetUserId = url.searchParams.get('userId') || user?.id || '';
  const type = url.searchParams.get('type') || 'like';

  if (!targetUserId) {
    return NextResponse.json({ error: 'Профиль не найден.' }, { status: 404 });
  }
  if (!['posts', 'like', 'save'].includes(type)) {
    return NextResponse.json({ error: 'Неизвестная вкладка.' }, { status: 400 });
  }
  if (!user && type !== 'posts') {
    return NextResponse.json({ error: 'Войдите, чтобы просмотреть эту вкладку.' }, { status: 401 });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('saved_public')
    .eq('user_id', targetUserId)
    .maybeSingle();

  if (!profile) {
    return NextResponse.json({ error: 'Профиль не найден.' }, { status: 404 });
  }
  if (type === 'save' && targetUserId !== user?.id && !profile.saved_public) {
    return NextResponse.json({ items: [], private: true, savedPublic: false });
  }

  if (type === 'posts') {
    const { data: pages, error } = await supabase
      .from('pages')
      .select('id,slug,title,occasion,recipient_name,cover_path,media_path,media_type,created_at,owner_id')
      .eq('owner_id', targetUserId)
      .eq('status', 'published')
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      return NextResponse.json({ error: 'Не удалось загрузить публикации.' }, { status: 500 });
    }
    return NextResponse.json({
      items: (pages || []).map((page) => ({
        id: page.id,
        created_at: page.created_at,
        pages: { ...page, cover_url: page.cover_path ? supabase.storage.from('covers').getPublicUrl(page.cover_path).data.publicUrl : null, media_url: page.media_path ? supabase.storage.from('media').getPublicUrl(page.media_path).data.publicUrl : null },
      })),
      private: false,
      savedPublic: Boolean(profile.saved_public),
    });
  }

  if (!user) {
    return NextResponse.json({ error: 'Войдите, чтобы просмотреть эту вкладку.' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('page_user_activity')
    .select('id,created_at,pages!inner(id,slug,title,occasion,recipient_name,cover_path,media_path,media_type,created_at,owner_id,status)')
    .eq('user_id', targetUserId)
    .eq('activity_type', type)
    .eq('pages.status', 'published')
    .order('created_at', { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: 'Не удалось загрузить публикации.' }, { status: 500 });
  }
  type PageWithCover = { cover_path: string | null; media_path?: string | null; [key: string]: unknown };
  type ActivityResult = { id: string; created_at: string; pages: PageWithCover | PageWithCover[] | null };
  const activityRows = (data || []) as unknown as ActivityResult[];
  const items = activityRows.map((row) => {
    const addCoverUrl = (page: PageWithCover) => ({
      ...page,
      cover_url: page.cover_path
        ? supabase.storage.from('covers').getPublicUrl(page.cover_path).data.publicUrl
        : null,
      media_url: page.media_path
        ? supabase.storage.from('media').getPublicUrl(page.media_path).data.publicUrl
        : null,
    });
    return {
      ...row,
      pages: Array.isArray(row.pages)
        ? row.pages.map(addCoverUrl)
        : row.pages
          ? addCoverUrl(row.pages)
          : null,
    };
  });

  return NextResponse.json({
    items,
    private: false,
    savedPublic: Boolean(profile.saved_public),
  });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Войдите в аккаунт.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос.' }, { status: 400 });
  }

  const parsed = activitySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Некорректные данные.' }, { status: 400 });
  }

  if (parsed.data.action === 'privacy') {
    if (typeof parsed.data.enabled !== 'boolean') {
      return NextResponse.json({ error: 'Укажите видимость избранного.' }, { status: 400 });
    }
    const { data: updatedProfile, error } = await supabase
      .from('profiles')
      .upsert(
        { user_id: user.id, saved_public: parsed.data.enabled },
        { onConflict: 'user_id' },
      )
      .select('saved_public')
      .single();

    if (error || !updatedProfile) {
      console.error('Profile saved-list privacy update failed:', error?.message ?? 'No profile row returned');
      return NextResponse.json(
        { error: error?.message || 'Профиль не найден. Обновите страницу и попробуйте снова.' },
        { status: 500 },
      );
    }
    return NextResponse.json({ savedPublic: updatedProfile.saved_public });
  }

  if (!parsed.data.pageId) {
    return NextResponse.json({ error: 'Не указана публикация.' }, { status: 400 });
  }

  const { data: existing, error: lookupError } = await supabase
    .from('page_user_activity')
    .select('id')
    .eq('user_id', user.id)
    .eq('page_id', parsed.data.pageId)
    .eq('activity_type', parsed.data.action)
    .maybeSingle();

  if (lookupError) {
    return NextResponse.json({ error: 'Не удалось проверить список.' }, { status: 500 });
  }

  const shouldBeActive = parsed.data.active ?? !existing;
  if (existing && !shouldBeActive) {
    const { error } = await supabase
      .from('page_user_activity')
      .delete()
      .eq('id', existing.id);
    if (error) {
      return NextResponse.json({ error: 'Не удалось обновить список.' }, { status: 500 });
    }
    return NextResponse.json({ active: false });
  }

  if (!existing && shouldBeActive) {
    const { error } = await supabase
      .from('page_user_activity')
      .insert({
        user_id: user.id,
        page_id: parsed.data.pageId,
        activity_type: parsed.data.action,
      });
    if (error) {
      return NextResponse.json({ error: 'Не удалось добавить публикацию.' }, { status: 500 });
    }
  }

  return NextResponse.json({ active: shouldBeActive });
}
