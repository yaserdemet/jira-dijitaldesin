// Masaüstü bildirimleri (tarayıcı Notification API'si). Yalnızca sekme açıkken çalışır;
// sekme kapalıyken bildirim için service worker + Web Push gerekir (kapsam dışı).
import { playNoticeSound } from './notice-sound';
import { startTabAlert, stopTabAlert } from './tab-alert';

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

function show({ id, body, onClick }: Notice, silent: boolean) {
  // tag: aynı bildirim tekrar gelirse üst üste yığılmaz. silent: kendi sesimiz çaldıysa iki ses duyulmasın.
  const n = new Notification('Akış', { body, tag: id, icon: '/logo.svg', silent });
  n.onclick = () => {
    stopTabAlert();
    window.focus();
    onClick();
    n.close();
  };
}

/** Uygulama ekranda açık olsa da gösterilir. */
export function showDesktopNotice(notice: Notice, silent = false): void {
  if (!desktopNotifyEnabled()) return;
  try {
    show(notice, silent);
  } catch {
    // Android Chrome gibi tarayıcılar new Notification() kabul etmez; sekme uyarısı yine çalışır.
  }
}

/** Yeni bildirim. Ses ve sekme uyarısı da ayarlardaki anahtara uyar: anahtar kapalı görünüyorsa hepsi susar. */
export function announceNotice(notice: Notice): void {
  if (!desktopNotifyEnabled()) return;
  startTabAlert();
  showDesktopNotice(notice, playNoticeSound());
}

type NoticeRow = { id: string; created_at: string };

/**
 * Canlı olay ile yedek yoklamanın aynı bildirimi iki kez göstermesini önler ve
 * giriş anından önceki eski bildirimlerin topluca patlamasını engeller.
 */
export function createNoticeTracker<T extends NoticeRow>(show: (notice: T) => void) {
  const seen = new Set<string>();
  // Sınır istemci saatinden değil, veritabanındaki en yeni kayıttan alınır.
  let baseline: string | null = null;

  function offer(notice: T) {
    if (seen.has(notice.id)) return;
    seen.add(notice.id);
    show(notice);
  }

  /** Yoklama sonucu (en yeni önce). İlk sonuç yalnızca başlangıç noktasıdır. */
  function sync(latest: T[]) {
    if (baseline === null) {
      latest.forEach(n => seen.add(n.id));
      baseline = latest[0]?.created_at ?? '';
      return;
    }
    const since = baseline;
    latest.filter(n => n.created_at >= since).reverse().forEach(offer);
  }

  return { offer, sync };
}

/** Ayarlar sayfasındaki deneme düğmesi: bildirimle birlikte sekme uyarısını da gösterir. */
export function showTestNotice(): void {
  if (notifyPermission() !== 'granted') return;
  startTabAlert();
  showDesktopNotice({ id: 'deneme', body: 'Masaüstü bildirimleri çalışıyor.', onClick: () => {} }, playNoticeSound());
}
