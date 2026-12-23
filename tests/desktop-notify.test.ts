import test from 'node:test';
import assert from 'node:assert/strict';
import { announceNotice, createNoticeTracker, desktopNotifyEnabled,disableDesktopNotify, enableDesktopNotify, notifyPermission, showDesktopNotice } from '../src/lib/desktop-notify';
import { stopTabAlert } from '../src/lib/tab-alert';

type G = Record<string, unknown>;
const g = globalThis as unknown as G;

// Tarayıcı ortamını taklit eder; test bitince geri alır.
function withBrowser(permission: string, run: () => void | Promise<void>) {
  const store = new Map<string, string>();
  const saved = { window: g.window, Notification: g.Notification, localStorage: g.localStorage };
  const notification = Object.assign(function () {}, { permission, requestPermission: async () => permission });
  g.window = { Notification: notification }; // 'Notification' in window denetimi için
  g.Notification = notification;
  g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  const restore = () => { g.window = saved.window; g.Notification = saved.Notification; g.localStorage = saved.localStorage; };
  return Promise.resolve(run()).finally(restore);
}

test('Notification API yoksa masaüstü bildirimi sessizce kapalıdır', () => {
  assert.equal(notifyPermission(), 'unsupported');
  assert.equal(desktopNotifyEnabled(), false);
  assert.doesNotThrow(() => showDesktopNotice({ id: '1', body: 'Deneme', onClick: () => {} }));
});

test('izin verilmişse varsayılan açıktır; kullanıcı kapatınca kapanır, açınca geri gelir', () => withBrowser('granted', async () => {
  assert.equal(desktopNotifyEnabled(), true, 'hiçbir şey seçilmediyse açık');
  disableDesktopNotify();
  assert.equal(desktopNotifyEnabled(), false);
  await enableDesktopNotify();
  assert.equal(desktopNotifyEnabled(), true);
}));

test('izin verilmemişse ya da engellenmişse açık sayılmaz', async () => {
  await withBrowser('default', () => { assert.equal(notifyPermission(), 'default'); assert.equal(desktopNotifyEnabled(), false); });
  await withBrowser('denied', () => { assert.equal(notifyPermission(), 'denied'); assert.equal(desktopNotifyEnabled(), false); });
});

test('yoklama yalnızca girişten sonraki bildirimleri, her birini bir kez gösterir', () => {
  const shown: string[] = [];
  const tracker = createNoticeTracker(n => shown.push(n.id));
  const row = (id: string, minute: number) => ({ id, created_at: `2026-12-23T10:0${minute}:00Z` });

  tracker.sync([row('eski', 1)]);
  assert.deepEqual(shown, [], 'ilk sonuç yalnızca başlangıç noktası');

  tracker.offer(row('canli', 2)); // Realtime'dan gelen
  tracker.sync([row('kacan', 3), row('canli', 2), row('eski', 1), row('daha-eski', 0)]);
  tracker.sync([row('kacan', 3)]);
  assert.deepEqual(shown, ['canli', 'kacan']);
});

test('hiç bildirimi olmayan kullanıcıda ilk yeni bildirim gösterilir', () => {
  const shown: string[] = [];
  const tracker = createNoticeTracker(n => shown.push(n.id));
  tracker.sync([]);
  tracker.sync([{ id: 'ilk', created_at: '2026-12-23T10:00:00Z' }]);
  assert.deepEqual(shown, ['ilk']);
});

test('uygulama öndeyken de bildirim çıkar; sekme başlığı ve ikonu uyarı bitince eski haline döner', () => {
  const saved = { window: g.window, document: g.document, Notification: g.Notification, localStorage: g.localStorage };
  const shown: string[] = [];
  let off = false;
  let href = '/icon.svg';
  const link = { getAttribute: () => href, setAttribute: (_: string, v: string) => { href = v; } };
  const listeners = { addEventListener: () => {}, removeEventListener: () => {} };
  const document = { ...listeners, title: 'Uygulama', visibilityState: 'visible', hasFocus: () => true, querySelectorAll: () => [link] };
  const notification = Object.assign(function (_: string, o: { body: string }) { shown.push(o.body); }, { permission: 'granted' });
  Object.assign(g, {
    window: { ...listeners, Notification: notification },
    document,
    Notification: notification,
    localStorage: { getItem: () => (off ? 'off' : null) },
  });
  const notice = { id: '1', body: 'Yeni talep', onClick: () => {} };
  try {
    announceNotice(notice);
    assert.deepEqual(shown, ['Yeni talep']);
    assert.equal(document.title, '● Yeni bildirim');
    assert.match(href, /^data:image\/svg\+xml,/);
    stopTabAlert();
    assert.equal(document.title, 'Uygulama');
    assert.equal(href, '/icon.svg');

    off = true;
    announceNotice(notice);
    assert.equal(shown.length, 1);
    assert.equal(document.title, 'Uygulama');

    off = false;
    for (const permission of ['default', 'denied']) {
      notification.permission = permission;
      announceNotice(notice);
      assert.equal(document.title, 'Uygulama', 'izin yokken anahtar kapalı görünür');
    }
  } finally {
    stopTabAlert();
    Object.assign(g, saved);
  }
});
