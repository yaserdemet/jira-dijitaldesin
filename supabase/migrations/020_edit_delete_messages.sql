-- Yorum düzenleme ve silme: yalnızca yorumu yazan kişi veya süper admin.
-- Yalnızca 'comment' türü; revize ve teslim kayıtları iş akışının parçası olduğu için değişmez.
-- Kullanıcıların messages tablosunda update/delete yetkisi yoktur; işlem bu fonksiyonlardan geçer.
-- 019'dan sonra SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
alter table public.messages add column if not exists edited_at timestamptz;

create or replace function public.edit_message(target_id uuid, new_body text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  msg public.messages;
begin
  if not public.is_member() then
    raise exception 'Oturum gerekli';
  end if;
  if new_body is null or length(trim(new_body)) not between 1 and 10000 then
    raise exception 'Yorum 1 ile 10.000 karakter arasında olmalı';
  end if;

  select * into msg from public.messages where id = target_id for update;
  if msg.id is null then
    raise exception 'Yorum bulunamadı';
  end if;
  if msg.kind <> 'comment' then
    raise exception 'Yalnızca yorumlar düzenlenebilir';
  end if;
  if msg.author_id <> auth.uid() and not public.is_super_admin() then
    raise exception 'Yorumu yalnızca yazan kişi veya süper admin düzenleyebilir';
  end if;

  update public.messages set body = trim(new_body), edited_at = now() where id = target_id;

  insert into public.audit_logs(actor_id, action, entity_id, details)
    values (auth.uid(), 'Yorum düzenlendi', msg.task_id::text, left(trim(new_body), 180));
end;
$$;

create or replace function public.delete_message(target_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  msg public.messages;
begin
  if not public.is_member() then
    raise exception 'Oturum gerekli';
  end if;

  select * into msg from public.messages where id = target_id for update;
  if msg.id is null then
    raise exception 'Yorum bulunamadı';
  end if;
  if msg.kind <> 'comment' then
    raise exception 'Yalnızca yorumlar silinebilir';
  end if;
  if msg.author_id <> auth.uid() and not public.is_super_admin() then
    raise exception 'Yorumu yalnızca yazan kişi veya süper admin silebilir';
  end if;

  delete from public.notifications where message_id = target_id;
  -- Yanıtlar silinmez; yalnızca bağlandıkları yorum kalkar.
  update public.messages set parent_id = null where parent_id = target_id;
  delete from public.messages where id = target_id;

  insert into public.audit_logs(actor_id, action, entity_id, details)
    values (auth.uid(), 'Yorum silindi', msg.task_id::text, left(msg.body, 180));
end;
$$;

revoke all on function public.edit_message(uuid, text) from public, anon;
revoke all on function public.delete_message(uuid) from public, anon;
grant execute on function public.edit_message(uuid, text) to authenticated;
grant execute on function public.delete_message(uuid) to authenticated;
