// Arka planda yavaşlatılmayan zamanlayıcı: Realtime nabzı (src/lib/client.ts) ve sekme uyarısı (src/lib/tab-alert.ts).
addEventListener('message', event => {
  if (event.data.event !== 'start') return;
  setInterval(() => postMessage({ event: 'keepAlive' }), event.data.interval);
});
