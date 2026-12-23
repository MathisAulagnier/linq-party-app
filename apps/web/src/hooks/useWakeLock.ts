import { useEffect, useState } from 'react';

interface WakeLockSentinelLike {
  release(): Promise<void>;
}

export function useWakeLock(enabled: boolean): boolean {
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setActive(false);
      return;
    }
    const nav = navigator as Navigator & {
      wakeLock?: { request(type: 'screen'): Promise<WakeLockSentinelLike> };
    };
    if (!nav.wakeLock) return;

    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const requestLock = async () => {
      try {
        const lock = await nav.wakeLock!.request('screen');
        if (cancelled) {
          await lock.release();
          return;
        }
        sentinel = lock;
        setActive(true);
      } catch {
        setActive(false);
      }
    };

    void requestLock();

    const onVisibility = () => {
      if (document.visibilityState === 'visible' && !cancelled) {
        void requestLock();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (sentinel) {
        void sentinel.release().catch(() => {});
      }
      setActive(false);
    };
  }, [enabled]);

  return active;
}
