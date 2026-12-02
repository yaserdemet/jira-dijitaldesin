-- Tek dosyayı silme: yalnızca dosyayı yükleyen, talebi açan kişi veya süper admin.
-- Depodaki dosyayı normal kullanıcı silemediği için fonksiyon yolu döndürür;
-- sunucu ucu (/api/attachments/delete) bunu yönetici anahtarıyla depodan siler.
-- 011_notes_and_assignees.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
create or replace function public.delete_attachment(target_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare
  file public.attachments;
  owner uuid;
begin
  if not public.is_member() then
    raise exception 'Oturum gerekli';
  end if;

  select * into file from public.attachments where id = target_id for update;
  if file.id is null then
    raise exception 'Dosya bulunamadı';
  end if;

  select creator_id into owner from public.tasks where id = file.task_id;
  if file.uploader_id <> auth.uid() and owner is distinct from auth.uid() and not public.is_super_admin() then
    raise exception 'Dosyayı yalnızca yükleyen, talebi açan kişi veya süper admin silebilir';
  end if;

  delete from public.attachments where id = target_id;

  insert into public.audit_logs(actor_id, action, entity_id, details)
    values (auth.uid(), 'Dosya silindi', file.task_id::text, file.name);

  return file.path;
end;
$$;

revoke all on function public.delete_attachment(uuid) from public, anon;
grant execute on function public.delete_attachment(uuid) to authenticated;
