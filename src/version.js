// Raidbound TCG — app version surfaced in the UI.
// The build replaces __APP_VERSION__ with package.json's version; the fallback
// keeps unit tests and non-Vite imports working.
/* global __APP_VERSION__ */
export const APP_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';

export const APP_VERSION_LABEL = `v${APP_VERSION}`;
