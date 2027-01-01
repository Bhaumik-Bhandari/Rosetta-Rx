/** @file client/postcss.config.js - Connects Tailwind and autoprefixer to Vite CSS processing. @explain PostCSS expands Tailwind directives and adds browser prefixes during the client build. @dependsOn Tailwind CSS, autoprefixer @usedBy Vite @contract none @status real */
export default { plugins: { tailwindcss: {}, autoprefixer: {} } };
