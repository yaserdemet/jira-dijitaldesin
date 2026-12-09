import test from 'node:test';
import assert from 'node:assert/strict';
import { desktopNotifyEnabled, disableDesktopNotify, enableDesktopNotify, notifyPermission, showDesktopNotice } from '../src/lib/desktop-notify';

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
