-- Platform bilgileri (adres, kullanıcı adı, şifre): yalnızca süper admin görür ve yönetir.
-- 015_guide_images.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
begin;
create table if not exists public.platform_accounts (
  id uuid primary key default gen_random_uuid(),
  -- Adres tabloda bağlantı olarak gösterildiği için yalnızca http/https kabul edilir.
  url text not null check(length(url) <= 500 and url ~* '^https?://[^[:space:]]+$'),
  username text not null check(length(trim(username)) between 1 and 200),
  password text not null check(length(password) between 1 and 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.platform_accounts enable row level security;
revoke all on public.platform_accounts from anon, authenticated;
grant select, delete on public.platform_accounts to authenticated;
grant insert(url, username, password), update(url, username, password) on public.platform_accounts to authenticated;

drop policy if exists admin_platform_accounts on public.platform_accounts;
create policy admin_platform_accounts on public.platform_accounts for all to authenticated
  using(public.is_super_admin()) with check(public.is_super_admin());

-- Denetim kaydına adres ve kullanıcı adı yazılır; şifre hiçbir zaman yazılmaz.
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
    values(auth.uid(), label, entry.id::text, entry.url || ' (' || entry.username || ')');
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;$$;
revoke all on function public.audit_platform_account() from public;

drop trigger if exists audit_platform_account on public.platform_accounts;
create trigger audit_platform_account before insert or update or delete on public.platform_accounts
  for each row execute function public.audit_platform_account();
commit;
