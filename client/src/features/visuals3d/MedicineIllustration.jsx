/**
 * @file client/src/features/visuals3d/MedicineIllustration.jsx - Loads the optional capsule scene.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The static illustration is shown while the scene loads and for reduced-motion users.
 * @dependsOn React lazy loading and CapsuleFallback.jsx
 * @usedBy MedicineReport.jsx
 * @contract none
 * @status real
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { CapsuleFallback } from './CapsuleFallback.jsx';

const CapsuleScene = lazy(() => import('./CapsuleScene.jsx'));

export function MedicineIllustration() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(preference.matches);
    update();
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  return <div className="medicine-illustration" aria-hidden="true">
    {reduced ? <CapsuleFallback /> : <Suspense fallback={<CapsuleFallback />}><CapsuleScene /></Suspense>}
  </div>;
}
