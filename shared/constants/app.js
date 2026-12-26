/**
 * @file    shared/constants/app.js - Canonical Rosetta Rx name and tagline.
 * @owner   A
 * @author  A (written with ChatGPT during the foundation task)
 * @explain This module keeps the visible product name in one place. UI titles, logs, and the generated PWA manifest can import these values instead of repeating branding text. Change APP_NAME here when the project is renamed.
 * @dependsOn none
 * @usedBy    client UI, manifest generation, server logs
 * @contract  none
 * @status    real
 */
export const APP_NAME = 'Rosetta Rx';
export const APP_TAGLINE = 'Safer prescriptions, even offline.';
