import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms?: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt: () => Promise<void>;
}

type Listener = () => void;

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let listenersInitialized = false;
const subscribers = new Set<Listener>();

function notify() {
  subscribers.forEach((fn) => fn());
}

export function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return true;
  if (typeof window.matchMedia === 'function') {
    if (window.matchMedia('(display-mode: standalone)').matches) return true;
    if (window.matchMedia('(display-mode: fullscreen)').matches) return true;
  }
  return false;
}

export function detectIosSafari(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIosDevice =
    /iPad|iPhone|iPod/i.test(ua) ||
    (window.navigator.platform === 'MacIntel' && (window.navigator.maxTouchPoints || 0) > 1);
  if (!isIosDevice) return false;
  const isOtherIosBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo/i.test(ua);
  const isSafari = /Safari/i.test(ua) && !isOtherIosBrowser;
  return isSafari;
}

function ensureGlobalListeners() {
  if (listenersInitialized || typeof window === 'undefined') return;
  listenersInitialized = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    notify();
  });
}

// Capture beforeinstallprompt as early as module load
ensureGlobalListeners();

export interface PwaInstallState {
  isStandalone: boolean;
  canPromptInstall: boolean;
  isIosSafari: boolean;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

export function usePwaInstall(): PwaInstallState {
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandaloneMode());
  const [canPromptInstall, setCanPromptInstall] = useState<boolean>(() => deferredPrompt !== null);
  const [isIosSafari] = useState<boolean>(() => detectIosSafari());

  useEffect(() => {
    ensureGlobalListeners();
    const sync = () => {
      setCanPromptInstall(deferredPrompt !== null);
      setIsStandalone(detectStandaloneMode());
    };
    subscribers.add(sync);
    sync();

    const mq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(display-mode: standalone)')
        : null;
    const onMqChange = () => setIsStandalone(detectStandaloneMode());
    mq?.addEventListener?.('change', onMqChange);

    return () => {
      subscribers.delete(sync);
      mq?.removeEventListener?.('change', onMqChange);
    };
  }, []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredPrompt) return 'unavailable';
    const promptEvt = deferredPrompt;
    try {
      await promptEvt.prompt();
      const choice = await promptEvt.userChoice;
      if (choice.outcome === 'accepted') {
        deferredPrompt = null;
        notify();
      }
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, []);

  return {
    isStandalone,
    canPromptInstall,
    isIosSafari,
    promptInstall,
  };
}
