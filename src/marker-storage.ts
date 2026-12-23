import type { RadarMarker } from './types.js';

const MARKER_STORAGE_KEY = 'radar-card-markers';
const MARKERS_UPDATED_EVENT = 'radar-card-markers-updated';

export function loadMarkers(): RadarMarker[] {
  try {
    const storedMarkers = localStorage.getItem(MARKER_STORAGE_KEY);
    return storedMarkers ? JSON.parse(storedMarkers) : [];
  } catch (e) {
    console.error('RadarCard: Failed to load markers from localStorage', e);
    return [];
  }
}

/**
 * Applies `change` to what is stored right now, not to a copy a card loaded
 * earlier: another tab may have saved markers since, and writing the old copy
 * back would delete them.
 */
export function updateMarkers(change: (markers: RadarMarker[]) => RadarMarker[]): void {
  try {
    localStorage.setItem(MARKER_STORAGE_KEY, JSON.stringify(change(loadMarkers())));
    window.dispatchEvent(new CustomEvent(MARKERS_UPDATED_EVENT));
  } catch (e) {
    console.error('RadarCard: Failed to save markers to localStorage', e);
  }
}

/** Calls `listener` when markers change in this tab or in another one. Returns the unsubscribe function. */
export function onMarkersChanged(listener: () => void): () => void {
  // The browser fires `storage` only in the other tabs. A null key means the whole storage was cleared.
  const onStorage = (e: StorageEvent): void => {
    if (e.key === MARKER_STORAGE_KEY || e.key === null) listener();
  };
  window.addEventListener(MARKERS_UPDATED_EVENT, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(MARKERS_UPDATED_EVENT, listener);
    window.removeEventListener('storage', onStorage);
  };
}
