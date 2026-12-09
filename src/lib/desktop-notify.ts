// Masaüstü bildirimleri (tarayıcı Notification API'si). Yalnızca sekme açıkken çalışır;
// sekme kapalıyken bildirim için service worker + Web Push gerekir (kapsam dışı).
const storageKey = 'akis-masaustu-bildirim';

export type NotifyPermission = NotificationPermission | 'unsupported';

export function notifyPermission(): NotifyPermission {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

// Varsayılan açık: kullanıcı kapatmadıkça ('off') bildirim tarayıcı izni verilir verilmez çalışır.
const userTurnedOff = () => localStorage.getItem(storageKey) === 'off';

/** Hem tarayıcı izni verilmiş hem de kullanıcı bu tarayıcıda kapatmamış olmalı. */
export function desktopNotifyEnabled(): boolean {
  return notifyPermission() === 'granted' && !userTurnedOff();
}

export async function enableDesktopNotify(): Promise<NotifyPermission> {
  if (notifyPermission() === 'unsupported') return 'unsupported';
  localStorage.setItem(storageKey, 'on');
  return Notification.requestPermission();
}

export function disableDesktopNotify(): void {
  localStorage.setItem(storageKey, 'off');
}

/**
 * Tarayıcılar izni sayfa açılırken değil kullanıcı etkileşimiyle sorulmasını ister.
 * Bu yüzden izin henüz sorulmamışsa ve kullanıcı kapatmamışsa, uygulamadaki ilk tıklama ya da tuşta bir kez sorulur.
 * Dönen fonksiyon dinleyicileri kaldırır.
 */
export function askPermissionOnFirstGesture(): () => void {
  if (notifyPermission() !== 'default' || userTurnedOff()) return () => {};
  const events = ['pointerdown', 'keydown'] as const;
  const stop = () => events.forEach(e => document.removeEventListener(e, ask));
  function ask() {
    stop();
    void Notification.requestPermission();
  }
  events.forEach(e => document.addEventListener(e, ask));
  return stop;
}

type Notice = { id: string; body: string; onClick: () => void };

function show({ id, body, onClick }: Notice) {
  // tag: aynı bildirim tekrar gelirse üst üste yığılmaz.
  const n = new Notification('Akış', { body, tag: id, icon: '/logo.svg' });
  n.onclick = () => {
    window.focus();
    onClick();
    n.close();
  };
}

/** Kullanıcı zaten uygulamaya bakıyorsa göstermez: ekranda görünen bildirimi ayrıca açmak gürültü olur. */
export function showDesktopNotice(notice: Notice): void {
  if (!desktopNotifyEnabled()) return;
  if (document.visibilityState === 'visible' && document.hasFocus()) return;
  show(notice);
}

/** Ayarlar sayfasındaki deneme düğmesi: odak denetimi yapmaz. */
export function showTestNotice(): void {
  if (notifyPermission() !== 'granted') return;
  show({ id: 'deneme', body: 'Masaüstü bildirimleri çalışıyor.', onClick: () => {} });
}
