-- Yorum bildirimi: talebi açan, sorumlular ve (varsa) seçilen kişi haber alır; yazana bildirim gitmez.
-- Revize için ayrıca yorum bildirimi yok: durum değişikliği zaten "Talep güncellendi" bildirimi üretiyor.
-- 020'den sonra SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
create or replace function public.notify_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  author text;
  target uuid;
begin
  select name into author from public.profiles where id = new.author_id;

  for target in
    select new.recipient_id
    union
    select unnest(array[t.creator_id] || t.assignee_ids) from public.tasks t
      where t.id = new.task_id and new.kind <> 'revision'
  loop
    if target is not null and target <> new.author_id
       and exists(select 1 from public.profiles where id = target and active) then
      insert into public.notifications(recipient_id, task_id, message_id, body)
      values (target, new.task_id, new.id,
        author || case when target = new.recipient_id then ' sana bir yorum yazdı.' else ' bir talebe yorum yazdı.' end);
    end if;
  end loop;

  insert into public.task_events(actor_id, task_id, action, details)
  values (new.author_id, new.task_id,
    case when new.kind = 'revision' then 'Revize istendi' when new.kind = 'delivery' then 'Teslim açıklaması eklendi' else 'Yorum eklendi' end,
    left(new.body, 180));
  return new;
end;
$$;
