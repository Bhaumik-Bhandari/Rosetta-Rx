/**
 * @file client/src/features/visuals3d/CapsuleIntro.jsx - Optional skippable 2.5s 3D capsule intro overlay (F18).
 * @owner A
 * @author A (written with AI assistance)
 * @explain Runs once per browser session when reduced motion is off and WebGL is available. Always skippable and never blocks login or data loading.
 * @dependsOn CapsuleScene.jsx
 * @usedBy Layout.jsx
 * @contract Agent Guide F18
 * @status real
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

const INTRO_KEY = 'rosetta_capsule_intro_seen';
const CapsuleScene = lazy(() => import('./CapsuleScene.jsx'));

function shouldShowIntro() {
  if (typeof window === 'undefined') return false;
  try {
    if (window.sessionStorage.getItem(INTRO_KEY)) return false;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return false;
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export function CapsuleIntro() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(shouldShowIntro);

  useEffect(() => {
    if (!visible) return undefined;
    try { window.sessionStorage.setItem(INTRO_KEY, '1'); } catch { /* ignore */ }
    const timer = window.setTimeout(() => setVisible(false), 2500);
    return () => window.clearTimeout(timer);
  }, [visible]);

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-slate-950/90 p-6 text-white" role="dialog" aria-label="Rosetta Rx">
      <div className="h-56 w-56">
        <Suspense fallback={null}><CapsuleScene /></Suspense>
      </div>
      <p className="text-lg font-semibold">{t('nav.introCaption')}</p>
      <button type="button" className="button secondary" onClick={() => setVisible(false)}>{t('nav.skipIntro')}</button>
    </div>
  );
}
