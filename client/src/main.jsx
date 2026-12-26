/** @file client/src/main.jsx - Mounts the React app and registers its PWA service worker. @owner A @author A (written with ChatGPT during the foundation task) @explain This is the browser entry point. It imports the global styles, renders the app, and enables offline shell caching through the Vite PWA plugin. @dependsOn React, App.jsx, styles/index.css, virtual:pwa-register @usedBy client/index.html @contract none @status real */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.jsx';
import './styles/index.css';
import { loadKnowledgeBase } from './db/repos/kb.js';
import './i18n/index.js';
import { applySimpleMode, getSimpleMode } from './features/elderly/preferences.js';

applySimpleMode(getSimpleMode());
if (import.meta.env.PROD) registerSW({ immediate: true });
loadKnowledgeBase().catch(() => { /* The app shell remains usable until the demo data can be loaded. */ });
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
