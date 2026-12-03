-- Rehberleri yalnızca yazan kişi veya süper admin düzenler.
-- 012_delete_attachment.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
begin;
alter table public.guides add column if not exists updated_at timestamptz not null default now();

-- Yazar ve oluşturma tarihi değiştirilemesin diye yalnızca içerik sütunlarına izin verilir.
grant update(title, body) on public.guides to authenticated;

drop policy if exists edit_guides on public.guides;
create policy edit_guides on public.guides for update to authenticated
  using(public.is_member() and (author_id = auth.uid() or public.is_super_admin()))
  with check(public.is_member() and (author_id = auth.uid() or public.is_super_admin()));

create or replace function public.audit_guide_edit() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at = now();
  insert into public.audit_logs(actor_id, action, entity_id, details)
  values(auth.uid(), 'Rehber düzenlendi', new.id::text, new.title);
  return new;
end;$$;
revoke all on function public.audit_guide_edit() from public;

drop trigger if exists audit_guide_edit on public.guides;
create trigger audit_guide_edit before update on public.guides
  for each row execute function public.audit_guide_edit();
commit;
