import { AppState } from '../types';

const STORAGE_KEY = 'suraksha_ai_demo_state_v1';

export function loadAppState(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.incidents) ||
      !Array.isArray(parsed.auditEvents) ||
      !Array.isArray(parsed.registeredAssets)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveAppState(state: AppState): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearAppState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
