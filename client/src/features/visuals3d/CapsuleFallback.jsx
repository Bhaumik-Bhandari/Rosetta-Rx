/**
 * @file client/src/features/visuals3d/CapsuleFallback.jsx - Draws a static capsule illustration.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain This decorative image remains available when 3D rendering or motion is unavailable. It carries no medical information.
 * @dependsOn React
 * @usedBy MedicineIllustration.jsx and CapsuleScene.jsx
 * @contract none
 * @status real
 */
import { useId } from 'react';

export function CapsuleFallback() {
  const id = useId().replace(/:/g, '');
  return <svg className="capsule-art" viewBox="0 0 240 140" aria-hidden="true">
    <defs>
      <linearGradient id={id + 'teal'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#7dd3c7" /><stop offset=".45" stopColor="#0f766e" /><stop offset="1" stopColor="#134e4a" />
      </linearGradient>
      <linearGradient id={id + 'light'} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" /><stop offset=".5" stopColor="#e2e8e5" /><stop offset="1" stopColor="#94a9a3" />
      </linearGradient>
    </defs>
    <ellipse cx="123" cy="112" rx="75" ry="9" fill="#18312e" opacity=".12" />
    <g transform="rotate(-24 120 68)">
      <path d="M120 43 H77 A25 25 0 0 0 77 93 H120 Z" fill={'url(#' + id + 'teal)'} />
      <path d="M120 43 H163 A25 25 0 0 1 163 93 H120 Z" fill={'url(#' + id + 'light)'} />
      <path d="M120 43 V93" stroke="#405d55" strokeWidth="2" opacity=".55" />
      <path d="M65 57 Q76 48 106 51 M131 51 H160" stroke="white" strokeWidth="3" opacity=".45" fill="none" strokeLinecap="round" />
    </g>
  </svg>;
}
