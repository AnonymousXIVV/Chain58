import { useSyncExternalStore } from 'react';

// ---------------------------------------------------------------------------
// SINGLE SOURCE OF TRUTH for platform defaults.
//
// This object snapshots the original Chain-IQ visual identity (logo letters,
// brand names, hero copy, contact info, colors). It is what the admin
// "Revert to Default Design" button restores when clicked.
//
// IMPORTANT: do NOT mutate this object at runtime. Spread it instead:
//   const fresh = { ...DEFAULT_PLATFORM_SETTINGS, ...overrides };
// ---------------------------------------------------------------------------

export const DEFAULT_PLATFORM_SETTINGS = Object.freeze({
  // Identity
  platformName: 'Chain-IQ',
  platformAbbreviation: 'CIQ',
  cardBrandName: 'Chain-IQ',
  cardBrandFollowsPlatformName: false,
  platformYear: '2025',

  // Contact
  platformPhone: '+1 (555) 123-4567',
  platformAddress: '123 Blockchain Street, Crypto City, CC 12345',
  supportEmail: 'support@chain-iq.com',

  // Hero (landing page)
  heroHeader: 'The next-gen\ncrypto wallet.\nPowered by insights.',
  heroStatement:
    'Real-time market analytics, DeFi tools, and seamless cross-chain swaps in one non-custodial wallet.',

  // Currency
  baseCurrency: 'USD',

  // Toggles
  registrationEnabled: true,
  kycRequiredForWithdrawals: true,
  twoFactorAuthEnabled: true,
  sessionTimeoutMinutes: 30,
  maxFailedLoginAttempts: 5,

  // Color scheme — the original Chain-IQ "binance gold on dark" identity
  primaryColor: '#F0B90B',
  secondaryColor: '#8E8E93',
  accentColor: '#F0B90B',
  buttonColor: '#F0B90B',
  backgroundColor: '#0a0a0f',
  textColor: '#F9FAFB',

  // Card tier display names
  cardTypes: {
    platinum: { name: 'Platinum' },
    gold: { name: 'Gold' },
    premium: { name: 'Premium' },
    virtual: { name: 'Virtual' },
    silver: { name: 'Silver' },
  },
});

// localStorage key used everywhere the platform settings are persisted.
export const PLATFORM_SETTINGS_STORAGE_KEY = 'chainiq_platform_settings';

// Same-tab broadcast event name. The browser's native `storage` event only
// fires across tabs/windows, so we dispatch this CustomEvent on `window`
// after every save so the user app and the admin panel re-render in sync
// even when both are mounted in the same tab.
export const PLATFORM_SETTINGS_EVENT = 'chainiq:platform-settings-updated';

/**
 * Merge persisted overrides on top of the canonical defaults so every
 * consumer sees a complete settings object (no missing fields).
 */
export const mergePlatformSettings = (overrides = {}) => ({
  ...DEFAULT_PLATFORM_SETTINGS,
  ...overrides,
});

/**
 * Persist the given settings to localStorage AND notify same-tab listeners.
 * Returns the merged object that was actually saved.
 */
export const persistPlatformSettings = (settings) => {
  const merged = mergePlatformSettings(settings);
  try {
    localStorage.setItem(
      PLATFORM_SETTINGS_STORAGE_KEY,
      JSON.stringify(merged)
    );
  } catch (err) {
    console.warn('[platformDefaults] failed to persist settings', err);
  }
  try {
    window.dispatchEvent(
      new CustomEvent(PLATFORM_SETTINGS_EVENT, { detail: merged })
    );
  } catch (err) {
    // CustomEvent unavailable (e.g. SSR) — safe to ignore.
  }
  return merged;
};

/**
 * Load persisted settings from localStorage, merged on top of defaults.
 */
export const loadPlatformSettings = () => {
  try {
    const saved = localStorage.getItem(PLATFORM_SETTINGS_STORAGE_KEY);
    return mergePlatformSettings(saved ? JSON.parse(saved) : {});
  } catch {
    return mergePlatformSettings();
  }
};

/**
 * Subscribe to platform-settings changes from any source:
 *   - the admin Settings page (same-tab CustomEvent)
 *   - another tab/window (native `storage` event)
 *
 * The callback receives a fully-merged settings object. Returns an
 * unsubscribe function suitable for a React useEffect cleanup.
 */
export const subscribePlatformSettings = (callback) => {
  if (typeof window === 'undefined') return () => {};

  const handleCustom = (event) => {
    if (event?.detail) {
      callback(mergePlatformSettings(event.detail));
    }
  };

  const handleStorage = (event) => {
    if (event.key !== PLATFORM_SETTINGS_STORAGE_KEY || !event.newValue) return;
    try {
      callback(mergePlatformSettings(JSON.parse(event.newValue)));
    } catch {
      // Malformed localStorage payload — ignore.
    }
  };

  window.addEventListener(PLATFORM_SETTINGS_EVENT, handleCustom);
  window.addEventListener('storage', handleStorage);
  return () => {
    window.removeEventListener(PLATFORM_SETTINGS_EVENT, handleCustom);
    window.removeEventListener('storage', handleStorage);
  };
};

// ---------------------------------------------------------------------------
// React hook — the ONLY way components should read platform settings.
//
// Backed by useSyncExternalStore so every component re-renders synchronously
// the moment persistPlatformSettings() runs anywhere in the app (admin save,
// other tab via the storage event, programmatic call). No React Context
// required — the store lives in localStorage + the window event bus, and
// useSyncExternalStore guarantees tear-free reads across the whole tree.
//
// `cachedSnapshot` memoizes the merged object reference between reads so
// useSyncExternalStore's identity check doesn't loop. It's invalidated each
// time we receive a change notification.
// ---------------------------------------------------------------------------

let cachedSnapshot = null;
let cachedRaw = null;

const getSnapshot = () => {
  if (typeof window === 'undefined') {
    return mergePlatformSettings();
  }
  let raw;
  try {
    raw = localStorage.getItem(PLATFORM_SETTINGS_STORAGE_KEY);
  } catch {
    raw = null;
  }
  if (cachedSnapshot && raw === cachedRaw) return cachedSnapshot;
  cachedRaw = raw;
  try {
    cachedSnapshot = mergePlatformSettings(raw ? JSON.parse(raw) : {});
  } catch {
    cachedSnapshot = mergePlatformSettings();
  }
  return cachedSnapshot;
};

const getServerSnapshot = () => mergePlatformSettings();

const subscribe = (notify) => {
  // Bust the snapshot cache before notifying React so its next getSnapshot()
  // call returns a fresh reference and the component actually re-renders.
  return subscribePlatformSettings(() => {
    cachedSnapshot = null;
    cachedRaw = null;
    notify();
  });
};

/**
 * Read the current platform settings. Components subscribed via this hook
 * automatically re-render whenever the settings change, regardless of
 * whether the change happened in the same tab, another tab, the admin
 * panel, or any other code path that ultimately calls persistPlatformSettings.
 */
export const usePlatformSettings = () =>
  useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
