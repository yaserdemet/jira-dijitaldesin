// Kısa uyarı tonu (Web Audio). Ses dosyası yok; CSP'ye dokunmak gerekmez.
let context: AudioContext | null = null;
let lastPlayed = 0;

/**
 * Tarayıcı, kullanıcı sayfayla etkileşmeden ses çalmaya izin vermez.
 * Ses açılana kadar tıklama ve tuşlar dinlenir. Dönen fonksiyon dinleyicileri kaldırır.
 */
export function unlockSoundOnGesture(): () => void {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return () => {};
  const events = ['pointerdown', 'keydown'] as const;
  const capture = { capture: true };
  const stop = () => events.forEach(e => window.removeEventListener(e, unlock, capture));
  async function unlock() {
    context ??= new AudioContext();
    await context.resume().catch(() => {});
    if (context.state === 'running') stop();
  }
  events.forEach(e => window.addEventListener(e, unlock, capture));
  return stop;
}

/** Ses çalındıysa (ya da az önce çalındıysa) true; false ise işletim sisteminin bildirim sesi yedek kalır. */
export function playNoticeSound(): boolean {
  // Ses hatası masaüstü bildirimini engellemesin.
  try {
    return play();
  } catch {
    return false;
  }
}

function play(): boolean {
  if (!context || context.state !== 'running') return false;
  // Art arda gelen bildirimler tek ses çıkarır.
  if (Date.now() - lastPlayed < 2000) return true;
  lastPlayed = Date.now();

  const start = context.currentTime;
  [880, 1175].forEach((frequency, index) => {
    const at = start + index * 0.16;
    const oscillator = context!.createOscillator();
    const gain = context!.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.2, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.3);
  });
  return true;
}
