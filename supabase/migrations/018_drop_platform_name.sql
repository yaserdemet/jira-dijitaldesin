-- Platform adı alanı kaldırıldı: kayıtlar marka, adres, kullanıcı adı ve şifreden oluşur.
-- 017_platform_brands.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
-- Daha önce girilmiş platform adları silinir.
begin;
-- Denetim kaydı artık platform adını okumaz; sütun silinmeden önce fonksiyon güncellenir.
create or replace function public.audit_platform_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  entry public.platform_accounts;
  label text;
begin
  if tg_op = 'DELETE' then
    entry = old;
    label = 'Platform bilgisi silindi';
  else
    new.updated_at = clock_timestamp();
    entry = new;
    label = case when tg_op = 'INSERT' then 'Platform bilgisi eklendi' else 'Platform bilgisi düzenlendi' end;
  end if;
  insert into public.audit_logs(actor_id, action, entity_id, details)
    values(auth.uid(), label, entry.id::text, entry.brand || ': ' || entry.url || ' (' || entry.username || ')');
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;$$;
revoke all on function public.audit_platform_account() from public;

alter table public.platform_accounts drop column if exists platform;
commit;
