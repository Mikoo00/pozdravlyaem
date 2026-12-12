import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_SIZE = 20 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/quicktime',
  'video/webm',
]);

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Войдите в аккаунт, чтобы приложить доказательства.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { name?: unknown; contentType?: unknown; size?: unknown } | null;
  if (!body || typeof body.name !== 'string' || typeof body.contentType !== 'string' || typeof body.size !== 'number') {
    return NextResponse.json({ error: 'Не удалось прочитать данные файла. Выберите его заново.' }, { status: 400 });
  }

  if (!ALLOWED_TYPES.has(body.contentType)) {
    return NextResponse.json({ error: 'Формат файла не поддерживается. Используйте JPG, PNG, WebP, GIF, MP4, MOV или WebM.' }, { status: 415 });
  }

  if (!Number.isFinite(body.size) || body.size <= 0 || body.size > MAX_SIZE) {
    return NextResponse.json({ error: 'Размер файла должен быть больше 0 и не превышать 20 МБ.' }, { status: 413 });
  }

  const safeName = body.name.normalize('NFKD').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80) || 'evidence';
  const path = `${user.id}/${crypto.randomUUID()}-${safeName}`;
  const { data, error } = await supabase.storage
    .from('report-evidence')
    .createSignedUploadUrl(path, { upsert: false });

  if (error || !data?.token) {
    console.error('Report evidence signing failed:', error?.message ?? 'No upload token returned');
    return NextResponse.json({ error: 'Не удалось подготовить защищённую загрузку. Попробуйте ещё раз.' }, { status: 503 });
  }

  return NextResponse.json({ path, token: data.token }, { status: 201 });
}

export async function DELETE(request: Request) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Войдите в аккаунт.' }, { status: 401 });
  }

  const body = await request.json().catch(() => null) as { paths?: unknown } | null;
  if (!Array.isArray(body?.paths) || body.paths.length > 5 || body.paths.some((path) => typeof path !== 'string' || !path.startsWith(`${user.id}/`) || path.includes('..'))) {
    return NextResponse.json({ error: 'Некорректный список файлов.' }, { status: 400 });
  }

  if (body.paths.length) {
    const { error } = await supabase.storage.from('report-evidence').remove(body.paths as string[]);
    if (error) {
      console.error('Report evidence cleanup failed:', error.message);
      return NextResponse.json({ error: 'Не удалось удалить временные файлы доказательств.' }, { status: 503 });
    }
  }

  return NextResponse.json({ ok: true });
}
