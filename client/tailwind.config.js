/** @file client/tailwind.config.js - Sets the client utility CSS scan paths and theme. @owner A @author A (written with ChatGPT during the foundation task) @explain Tailwind scans React source for utility classes and uses a small Rosetta Rx color palette. This keeps the UI styling local and avoids another styling dependency. @dependsOn Tailwind CSS @usedBy client/src/styles/index.css @contract none @status real */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: { extend: { colors: { brand: { 700: '#134e4a', 800: '#0f3d39' } } } },
  plugins: [],
};
