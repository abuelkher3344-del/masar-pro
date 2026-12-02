import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

interface MasarWindow extends Window {
  __masarInstallPrompt?: BeforeInstallPromptEvent | null;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window !== 'undefined') {
      return (window as MasarWindow).__masarInstallPrompt ?? null;
    }
    return null;
  });
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);
  const [isInIframe, setIsInIframe] = useState(false);
  const [swReady, setSwReady] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    try {
      setIsInIframe(window.self !== window.top);
    } catch {
      setIsInIframe(true);
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice =
      /iphone|ipad|ipod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(iosDevice);
    setIsAndroid(/android/.test(ua));

    // Sync any early-captured prompt from index.html head script
    const existing = (window as MasarWindow).__masarInstallPrompt;
    if (existing) {
      setDeferredPrompt(existing);
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistration('/').then((reg) => {
        if (reg && (reg.active || reg.installing || reg.waiting)) {
          setSwReady(true);
        }
      }).catch(() => {});
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      (window as MasarWindow).__masarInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleEarlyReady = () => {
      const captured = (window as MasarWindow).__masarInstallPrompt;
      if (captured) setDeferredPrompt(captured);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      (window as MasarWindow).__masarInstallPrompt = null;
    };

    const handleSwReady = () => setSwReady(true);

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('masar-install-ready', handleEarlyReady);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('masar-app-installed', handleAppInstalled);
    window.addEventListener('masar-sw-ready', handleSwReady);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('masar-install-ready', handleEarlyReady);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('masar-app-installed', handleAppInstalled);
      window.removeEventListener('masar-sw-ready', handleSwReady);
    };
  }, []);

  const install = useCallback(async () => {
    const promptToUse = deferredPrompt || (window as MasarWindow).__masarInstallPrompt;
    if (!promptToUse) return false;
    try {
      await promptToUse.prompt();
      const { outcome } = await promptToUse.userChoice;
      if (outcome === 'accepted') {
        setIsInstalled(true);
        setDeferredPrompt(null);
        (window as MasarWindow).__masarInstallPrompt = null;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [deferredPrompt]);

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    isAndroid,
    isInIframe,
    swReady,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
