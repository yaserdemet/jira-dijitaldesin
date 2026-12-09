-- Kullanıcı kendi bildirimlerini silebilir ("Tümünü sil"). Başkasının bildirimine dokunamaz.
-- 018'den sonra SQL Editor'da bir kez çalıştırın. Tekrar çalıştırılabilir.
grant delete on public.notifications to authenticated;

drop policy if exists delete_own_notifications on public.notifications;
create policy delete_own_notifications on public.notifications for delete to authenticated
  using (public.is_member() and recipient_id = auth.uid());
