// Tarayıcı sekmesinde yanıp sönen uyarı: başlık ve favicon, kullanıcı uygulamaya dokunana kadar değişir.
const alertTitle = '● Yeni bildirim';

// İki kare de data: URL, böylece her değişimde ağ isteği çıkmaz.
const icon = (background: string, dot: string) =>
  'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="${background}"/><circle cx="16" cy="16" r="8" fill="${dot}"/></svg>`,
  );
const frames = [icon('#e6007e', '#fff'), icon('#0b0b12', '#e6007e')];

let stopCurrent: (() => void) | null = null;

export function stopTabAlert(): void {
  stopCurrent?.();
}

export function startTabAlert(): void {
  // Uyarı zaten sürüyorsa ikinci bir zamanlayıcı açılmaz.
  if (stopCurrent || typeof document === 'undefined') return;

  const links = Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'))
    .map(link => ({ link, href: link.getAttribute('href') ?? '' }));
  let title = document.title;
  let step = 0;

  function tick() {
    // Uygulama bu arada başlığı değiştirdiyse geri dönülecek başlık odur.
    if (document.title !== alertTitle) title = document.title;
    document.title = step % 2 === 0 ? alertTitle : title;
    links.forEach(({ link }) => link.setAttribute('href', frames[step % 2]));
    step += 1;
  }

  const stopTimer = startTimer(tick);
  const onVisible = () => {
    if (document.visibilityState === 'visible') stopTabAlert();
  };
  // window + capture: onay penceresi ve tanıtım turu olayın document'a ulaşmasını engelliyor.
  const capture = { capture: true };
  window.addEventListener('focus', stopTabAlert);
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('pointerdown', stopTabAlert, capture);
  window.addEventListener('keydown', stopTabAlert, capture);

  stopCurrent = () => {
    stopCurrent = null;
    stopTimer();
    window.removeEventListener('focus', stopTabAlert);
    document.removeEventListener('visibilitychange', onVisible);
    window.removeEventListener('pointerdown', stopTabAlert, capture);
    window.removeEventListener('keydown', stopTabAlert, capture);
    if (document.title === alertTitle) document.title = title;
    links.forEach(({ link, href }) => link.setAttribute('href', href));
  };
  tick();
}

// Arka plandaki sekmede tarayıcı zamanlayıcıları dakikada bire kadar yavaşlatır; Worker'ınki yavaşlamaz.
function startTimer(tick: () => void): () => void {
  if (typeof Worker === 'undefined') {
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }
  const worker = new Worker('/realtime-worker.js');
  worker.onmessage = tick;
  worker.postMessage({ event: 'start', interval: 1000 });
  return () => worker.terminate();
}
