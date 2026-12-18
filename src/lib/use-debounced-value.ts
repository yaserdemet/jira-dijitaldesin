import { useEffect, useState } from 'react';

// Değer değiştikten sonra `delay` ms sessizlik olursa yeni değeri döndürür (her tuşta süzmeyi önler).
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
