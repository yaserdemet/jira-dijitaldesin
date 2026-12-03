-- Rehber bölümleri (Ticimax, İkas, Meta, Diğer) ve mevcut rehberlerin başlığa göre taşınması.
-- 013_edit_guides.sql sonrasında SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
begin;
do $$
begin
  -- Taşıma yalnızca sütun ilk eklenirken yapılır; sonradan elle seçilen bölümler ezilmez.
  if not exists(
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'guides' and column_name = 'category'
  ) then
    alter table public.guides add column category text not null default 'Diğer'
      constraint guides_category_check check(category in ('Ticimax', 'İkas', 'Meta', 'Diğer'));
    -- Toplu taşıma, rehber düzenleme kaydı ya da yeni güncellenme tarihi üretmesin.
    alter table public.guides disable trigger audit_guide_edit;
    update public.guides set category = case
      when lower(replace(title, 'İ', 'i')) like '%ticimax%' then 'Ticimax'
      when lower(replace(title, 'İ', 'i')) ~ '(^|\s)ikas' then 'İkas'
      when lower(replace(title, 'İ', 'i')) ~ '^\s*sıcak kitle' then 'Meta'
      else 'Diğer'
    end;
    alter table public.guides enable trigger audit_guide_edit;
  end if;
end;$$;

grant update(category) on public.guides to authenticated;
commit;
