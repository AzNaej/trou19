/** Installation, mode hors ligne et mises à jour. */

const state = { prompt: null, offlineReady: false, waiting: null, version: null };
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener());

export function onPwaChange(listener) { listeners.add(listener); }

export const isInstalled = () => matchMedia('(display-mode: standalone)').matches
  || navigator.standalone === true;

export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent)
  || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const canPrompt = () => state.prompt !== null;
export const offlineReady = () => state.offlineReady;
export const updateReady = () => state.waiting !== null;
export const appVersion = () => state.version;

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  state.prompt = event;
  notify();
});

window.addEventListener('appinstalled', () => {
  state.prompt = null;
  notify();
});

export async function promptInstall() {
  if (!state.prompt) return false;
  const { prompt } = state;
  state.prompt = null;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  notify();
  return outcome === 'accepted';
}

function askVersion(worker) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event) => resolve(event.data);
    worker.postMessage({ type: 'VERSION' }, [channel.port2]);
  });
}

let reloading = false;
export function applyUpdate() {
  if (!state.waiting) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });
  state.waiting.postMessage({ type: 'SKIP_WAITING' });
}

export async function startServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.register('./service-worker.js', { updateViaCache: 'none' });

    const watch = (worker) => {
      if (!worker) return;
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed' && navigator.serviceWorker.controller) {
          state.waiting = worker;
          notify();
        }
      });
    };
    if (registration.waiting && navigator.serviceWorker.controller) state.waiting = registration.waiting;
    watch(registration.installing);
    registration.addEventListener('updatefound', () => watch(registration.installing));

    /* Une app installée reste ouverte des jours : on cherche une mise à jour à son retour au premier plan. */
    let lastCheck = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || !navigator.onLine) return;
      if (Date.now() - lastCheck < 30 * 60 * 1000) return;
      lastCheck = Date.now();
      registration.update().catch(() => {});
    });

    const ready = await navigator.serviceWorker.ready;
    state.offlineReady = true;
    state.version = await askVersion(ready.active);
    notify();
  } catch (error) {
    console.warn('Mode hors ligne indisponible :', error);
  }
}
