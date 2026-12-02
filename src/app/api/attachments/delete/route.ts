import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

// Tek dosyayı siler. Yetki veritabanında (012_delete_attachment.sql) kullanıcının oturumuyla denetlenir;
// depodaki dosyayı normal kullanıcı silemediği için burada yönetici anahtarıyla siliyoruz.
const BUCKET = 'task-files';
const body = z.object({ id: z.uuid('Geçersiz dosya.') });

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json({ error: 'Sunucu bağlantısı yapılandırılmadı.' }, { status: 503 });

  const token = req.headers.get('authorization')?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return Response.json({ error: 'Oturum gerekli.' }, { status: 401 });

  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: 'Geçersiz dosya.' }, { status: 400 });

  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  const caller = createClient(url, key, { ...options, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: path, error } = await caller.rpc('delete_attachment', { target_id: parsed.data.id });
  if (error) {
    if (error.code === 'PGRST202') return Response.json({ error: 'Önce 012_delete_attachment.sql geçişini uygulayın.' }, { status: 503 });
    if (error.code?.startsWith('PGRST3')) return Response.json({ error: 'Oturum geçersiz. Yeniden giriş yapın.' }, { status: 401 });
    return Response.json({ error: error.message }, { status: 403 });
  }

  // Kayıt silindi; depodan silinemezse kullanıcıya bildirilir.
  const admin = createClient(url, key, options);
  const { error: removeError } = await admin.storage.from(BUCKET).remove([path as string]);
  return Response.json({ fileError: removeError?.message ?? '' });
}
