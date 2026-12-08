/**
 * Bridge to the iOS home-screen widgets (docs/WIDGETS.md).
 *
 * Writes the widget snapshot JSON into the shared App Group's UserDefaults and
 * asks WidgetKit to reload. A no-op everywhere the native module is missing:
 * Android, web, Expo Go, and jest.
 */
import { Platform } from 'react-native';
import { WIDGET_SNAPSHOT_KEY, type WidgetSnapshot } from '../domain/widgets';

/** Must match ios.entitlements in app.config.ts and Snapshot.swift. */
export const WIDGET_APP_GROUP = 'group.com.pharosapp.app';

export interface WidgetStorage {
  setString(key: string, value: string): void;
  reload(): void;
}

// undefined = not resolved yet; null = unavailable on this runtime.
let storage: WidgetStorage | null | undefined;
let lastWritten: string | null = null;

function resolveStorage(): WidgetStorage | null {
  if (storage !== undefined) return storage;
  storage = null;
  if (Platform.OS !== 'ios') return storage;
  const native = (globalThis as { expo?: { modules?: Record<string, unknown> } }).expo?.modules?.ExtensionStorage;
  if (!native) return storage; // Expo Go or a build without the widget extension
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { ExtensionStorage } = require('@bacons/apple-targets') as typeof import('@bacons/apple-targets');
    const group = new ExtensionStorage(WIDGET_APP_GROUP);
    storage = {
      setString: (key, value) => group.set(key, value),
      reload: () => ExtensionStorage.reloadWidget(),
    };
  } catch (e) {
    console.warn('[widgets] native storage unavailable', e);
  }
  return storage;
}

/**
 * Write the snapshot if it changed since the last write. Returns true when it
 * was written (and the widgets were asked to reload).
 */
export function writeWidgetSnapshot(snapshot: WidgetSnapshot): boolean {
  const s = resolveStorage();
  if (!s) return false;
  const json = JSON.stringify(snapshot);
  if (json === lastWritten) return false;
  try {
    s.setString(WIDGET_SNAPSHOT_KEY, json);
    s.reload();
    lastWritten = json;
    return true;
  } catch (e) {
    console.warn('[widgets] write failed', e);
    return false;
  }
}

/** Test seam: inject a storage (or null) and reset the change cache. */
export function setWidgetStorageForTests(next: WidgetStorage | null | undefined): void {
  storage = next;
  lastWritten = null;
}
