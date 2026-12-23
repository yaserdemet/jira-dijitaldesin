import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  type NotifyPermission, desktopNotifyEnabled, disableDesktopNotify, enableDesktopNotify, notifyPermission, showTestNotice,
} from '@/lib/desktop-notify';

/** Ayarlar sayfasındaki "Masaüstü bildirimleri" bölümü. Seçim bu tarayıcıda saklanır. */
export function DesktopNotifySection() {
  const [permission, setPermission] = useState<NotifyPermission>(() => notifyPermission());
  const [enabled, setEnabled] = useState(() => desktopNotifyEnabled());

  async function toggle() {
    if (enabled) {
      disableDesktopNotify();
      setEnabled(false);
      return;
    }
    const result = await enableDesktopNotify();
    setPermission(result);
    setEnabled(result === 'granted');
  }

  return (
    <section className="grid gap-4 p-5 md:grid-cols-[220px_minmax(0,1fr)]" data-tour="ayar-bildirim">
      <div>
        <h2 id="theme-desktop-notify" className="font-sans text-base font-semibold">Masaüstü bildirimleri</h2>
        <p className="mt-1 text-sm text-muted-foreground">Yeni yorum ya da atama geldiğinde bildirim gösterir, uyarı sesi çalar ve tarayıcı sekmesi yanıp söner. Varsayılan olarak açıktır; tarayıcı izin isterse “İzin ver” de. Uygulama sekmesi açık kalmalı.</p>
      </div>
      <div className="grid content-start gap-3">
        {permission === 'unsupported' ? (
          <p className="text-sm text-muted-foreground">Bu tarayıcı masaüstü bildirimlerini desteklemiyor.</p>
        ) : permission === 'denied' ? (
          <p role="alert" className="text-sm text-muted-foreground">Tarayıcı bu site için bildirimleri engellemiş. Adres çubuğundaki site ayarlarından bildirim iznini açıp sayfayı yenile.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <Switch id="desktop-notify" checked={enabled} onCheckedChange={toggle} />
            <Label htmlFor="desktop-notify">Bildirimleri göster</Label>
            <span className="text-sm text-muted-foreground" role="status">{enabled ? 'Açık' : 'Kapalı'}</span>
            {enabled && <Button type="button" variant="ghost" size="sm" onClick={showTestNotice}>Deneme bildirimi gönder</Button>}
          </div>
        )}
      </div>
    </section>
  );
}
