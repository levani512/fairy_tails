import { useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Settings = {
  autoNarration: boolean;
  soundEffects: boolean;
  backgroundMusic: boolean;
  watch: boolean;
  largeText: boolean;
};
const defaults: Settings = {
  autoNarration: true,
  soundEffects: true,
  backgroundMusic: true,
  watch: false,
  largeText: false,
};
const key = 'fairytails-reader-settings-v1';
let snapshot = { settings: defaults, ready: false };
let loading: Promise<void> | undefined;
let writes = Promise.resolve();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
function load() {
  return (loading ??= AsyncStorage.getItem(key)
    .then((raw) => {
      const stored = raw ? JSON.parse(raw) : {};
      const settings = { ...defaults };
      for (const name of Object.keys(defaults) as (keyof Settings)[])
        if (typeof stored?.[name] === 'boolean') settings[name] = stored[name];
      if (settings.watch) settings.autoNarration = true;
      snapshot = { settings, ready: true };
    })
    .catch(() => {
      snapshot = { ...snapshot, ready: true };
    })
    .then(notify));
}
export function updateReaderSettings(patch: Partial<Settings>) {
  if (!snapshot.ready) {
    void load().then(() => updateReaderSettings(patch));
    return;
  }
  const settings = { ...snapshot.settings, ...patch };
  if (patch.watch === true) settings.autoNarration = true;
  if (patch.autoNarration === false) settings.watch = false;
  snapshot = { settings, ready: true };
  notify();
  writes = writes
    .then(() => AsyncStorage.setItem(key, JSON.stringify(settings)))
    .catch(() => {});
}
export function useReaderSettings() {
  const value = useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  );
  useEffect(() => {
    void load();
  }, []);
  return { ...value, update: updateReaderSettings };
}
