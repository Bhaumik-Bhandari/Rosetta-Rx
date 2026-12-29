/**
 * @file client/src/app/AuthenticatedVideoBackground.tsx - Displays the signed-in background.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Two video elements crossfade while the page is visible. The controls respect reduced motion and the selected interface language.
 * @dependsOn React, browser media APIs and react-i18next
 * @usedBy Layout.jsx
 * @contract none
 * @status real
 */
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

const VIDEO_URL = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261201_153246_e82ad014-d624-4cfb-8c32-fa968f07f47f.mp4';
const IMAGE_URL = 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd2ol7oe51mr4n9.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fadf7bc8c-e291-4faa-93f6-582944da24ee.png&w=1920&q=85';
const FADE_MS = 1200;

export function AuthenticatedVideoBackground() {
  const { t } = useTranslation();
  const firstRef = useRef<HTMLVideoElement | null>(null);
  const secondRef = useRef<HTMLVideoElement | null>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const first = firstRef.current;
    const second = secondRef.current;
    if (reducedMotion || !first || !second) return undefined;

    let current = first;
    let next = second;
    let frame = 0;
    let animation: Animation | null = null;
    let swapping = false;
    let disposed = false;
    let userPaused = pausedRef.current;

    const schedule = () => {
      if (!frame && !disposed && !userPaused && !document.hidden) frame = requestAnimationFrame(tick);
    };

    const finishFade = (outgoing: HTMLVideoElement, incoming: HTMLVideoElement) => {
      animation = incoming.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: FADE_MS,
        easing: 'ease-in-out',
        fill: 'forwards',
      });
      animation.onfinish = () => {
        if (disposed) return;
        incoming.style.opacity = '1';
        outgoing.pause();
        outgoing.style.opacity = '0';
        outgoing.style.zIndex = '0';
        current = incoming;
        next = outgoing;
        swapping = false;
        schedule();
      };
    };

    function tick() {
      frame = 0;
      if (disposed || userPaused || document.hidden) return;
      if (!swapping && current.duration && current.currentTime >= current.duration - FADE_MS / 1000) {
        swapping = true;
        const outgoing = current;
        const incoming = next;
        incoming.getAnimations().forEach((item) => item.cancel());
        incoming.style.opacity = '0';
        incoming.currentTime = 0;
        incoming.style.zIndex = '2';
        outgoing.style.zIndex = '1';
        incoming.play().then(() => finishFade(outgoing, incoming)).catch(() => { swapping = false; });
      }
      schedule();
    }

    const start = () => {
      if (disposed) return;
      current.classList.add('is-playing');
      current.play().then(schedule).catch(() => {});
    };

    const playbackChanged = (event: Event) => {
      userPaused = (event as CustomEvent<boolean>).detail;
      if (userPaused) {
        cancelAnimationFrame(frame);
        frame = 0;
        current.pause();
        next.pause();
        animation?.pause();
      } else if (!document.hidden) {
        animation?.play();
        current.play().then(schedule).catch(() => {});
        if (swapping) next.play().catch(() => {});
      }
    };

    const visibilityChanged = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
        current.pause();
        next.pause();
        animation?.pause();
      } else if (!userPaused) {
        animation?.play();
        current.play().then(schedule).catch(() => {});
        if (swapping) next.play().catch(() => {});
      }
    };

    first.addEventListener('loadeddata', start, { once: true });
    window.addEventListener('rosetta-background-playback', playbackChanged);
    document.addEventListener('visibilitychange', visibilityChanged);
    first.preload = 'auto';
    second.preload = 'auto';
    first.src = VIDEO_URL;
    second.src = VIDEO_URL;
    first.load();
    second.load();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      animation?.cancel();
      first.removeEventListener('loadeddata', start);
      window.removeEventListener('rosetta-background-playback', playbackChanged);
      document.removeEventListener('visibilitychange', visibilityChanged);
      first.pause();
      second.pause();
      first.removeAttribute('src');
      second.removeAttribute('src');
      first.load();
      second.load();
    };
  }, [reducedMotion]);

  function togglePlayback() {
    const nextPaused = !paused;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    window.dispatchEvent(new CustomEvent('rosetta-background-playback', { detail: nextPaused }));
  }

  return (
    <>
      <div className="authenticated-video-background" style={{ backgroundImage: `url("${IMAGE_URL}")` }} aria-hidden="true">
        <video ref={firstRef} muted playsInline preload="none" aria-hidden="true" />
        <video ref={secondRef} muted playsInline preload="none" aria-hidden="true" />
        <div className="authenticated-video-shade" />
      </div>
      {!reducedMotion && (
        <button className="background-motion-toggle" type="button" onClick={togglePlayback}>
          {t(paused ? 'shell.resumeMotion' : 'shell.pauseMotion')}
        </button>
      )}
    </>
  );
}



