-- Platform bilgileri markaya göre tutulur: her kayıtta marka ve platform adı bulunur.
-- 016_platform_accounts.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
begin;
-- Daha önce girilmiş kayıtlar varsayılan değerleri alır; uygulamadan düzenlenip doğru markaya taşınabilir.
alter table public.platform_accounts
  add column if not exists brand text not null default 'Markasız' check(length(trim(brand)) between 1 and 100),
  add column if not exists platform text not null default 'Adsız platform' check(length(trim(platform)) between 1 and 100);
-- Yeni kayıtlarda marka ve platform adı zorunlu.
alter table public.platform_accounts alter column brand drop default, alter column platform drop default;
grant insert(brand, platform), update(brand, platform) on public.platform_accounts to authenticated;

-- Denetim kaydı hangi markanın hangi platformu olduğunu da yazar; şifre yine yazılmaz.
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
    values(auth.uid(), label, entry.id::text, entry.brand || ', ' || entry.platform || ': ' || entry.url || ' (' || entry.username || ')');
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;$$;
revoke all on function public.audit_platform_account() from public;
commit;
