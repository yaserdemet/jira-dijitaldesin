-- Rehberlere görsel: özel bir depo alanı ve rehber kaydında görsel listesi.
-- 014_guide_categories.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
begin;
alter table public.guides add column if not exists images jsonb not null default '[]'::jsonb;
alter table public.guides drop constraint if exists guides_images_check;
alter table public.guides add constraint guides_images_check
  check(case when jsonb_typeof(images) = 'array' then jsonb_array_length(images) <= 10 else false end);
grant update(images) on public.guides to authenticated;

-- Listeye yeni eklenen her görsel depoda bulunmalı ve ekleyenin kendi yüklemesi olmalı;
-- aksi hâlde başkasının dosyası bir rehbere bağlanıp silinebilirdi.
create or replace function public.guard_guide_images() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  item jsonb;
  file_path text;
begin
  for item in select value from jsonb_array_elements(new.images) loop
    file_path = item->>'path';
    if file_path is null or coalesce(item->>'name', '') = '' then
      raise exception 'Görsel bilgisi eksik';
    end if;
    if tg_op = 'UPDATE' and old.images @> jsonb_build_array(jsonb_build_object('path', file_path)) then
      continue;
    end if;
    if split_part(file_path, '/', 1) <> auth.uid()::text or split_part(file_path, '/', 2) <> new.id::text
      or not exists(select 1 from storage.objects o where o.bucket_id = 'guide-images' and o.name = file_path) then
      raise exception 'Görsel bulunamadı';
    end if;
  end loop;
  return new;
end;$$;
revoke all on function public.guard_guide_images() from public;

drop trigger if exists guard_guide_images on public.guides;
create trigger guard_guide_images before insert or update of images on public.guides
  for each row execute function public.guard_guide_images();

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values('guide-images', 'guide-images', false, 20971520, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists read_guide_images on storage.objects;
create policy read_guide_images on storage.objects for select to authenticated
  using(bucket_id = 'guide-images' and public.is_member());

drop policy if exists upload_guide_images on storage.objects;
create policy upload_guide_images on storage.objects for insert to authenticated
  with check(
    bucket_id = 'guide-images' and public.is_member()
    and (storage.foldername(name))[1] = auth.uid()::text
    and lower(storage.extension(name)) in ('png', 'jpg', 'jpeg', 'webp')
  );

-- Yalnızca hiçbir rehberde kullanılmayan dosya silinir: yükleyen, rehberi yazan veya süper admin.
drop policy if exists delete_guide_images on storage.objects;
create policy delete_guide_images on storage.objects for delete to authenticated
  using(
    bucket_id = 'guide-images' and public.is_member()
    and not exists(
      select 1 from public.guides g
      where g.images @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))
    )
    and (
      (storage.foldername(storage.objects.name))[1] = auth.uid()::text
      or public.is_super_admin()
      or exists(
        select 1 from public.guides g
        where g.id::text = (storage.foldername(storage.objects.name))[2] and g.author_id = auth.uid()
      )
    )
  );
commit;
