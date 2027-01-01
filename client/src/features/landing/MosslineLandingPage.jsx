import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import './mossline.css';

const HERO_PLATE_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_031618_8ce6dca1-972d-429d-8d13-bf0691c37848.png&w=2400&q=88';
const ROCK_CUTOUT_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261106_025635_82593f6a-1cf7-41c1-94ac-96fb89ebfd1a.png&w=2400&q=85';
const FLY_IN_VIDEO_URL =
  'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261106_025717_906b686d-9a9a-4dea-bab4-ae2454f8390e.mp4';

const FALLBACK_HERO_URL = '/assets/mossline-hero.png';
const FALLBACK_STATION_URL = '/assets/mossline-station.png';

// Persist the clean text-free final fly-in video frame across route navigations
let cachedFinalFrameBlob = null;

const ROCK_SPECS = [
  { className: 'ml-rock ml-rk1', x: -0.3, y: -0.6, d: 1.3, crop: [30, 200, 260, 295] },
  { className: 'ml-rock ml-rk3', x: 1, y: 0.55, d: 1.8, crop: [895, 240, 265, 270] },
];

const FLOATING_OPTIONS = [
  { id: 'team', slotClass: 'slot-1', title: 'View Team Members' },
  { id: 'project', slotClass: 'slot-2', title: 'View Project Details' },
  { id: 'login', slotClass: 'slot-3', title: 'Login' },
];

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function vis(el, k) {
  if (!el) return;
  el.style.visibility = k > 0.001 ? 'visible' : 'hidden';
}

export function MosslineLandingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeOption, setActiveOption] = useState(null);
  const [transitionTarget, setTransitionTarget] = useState(null);
  const [plateSrc, setPlateSrc] = useState(HERO_PLATE_URL);
  const [returnToDock] = useState(() => {
    if (location.state?.returnToDock) return true;
    try {
      return window.sessionStorage.getItem('ml_return_to_dock') === '1';
    } catch {
      return false;
    }
  });

  const rootRef = useRef(null);
  const returnToDockRef = useRef(returnToDock);
  const navTimerRef = useRef(0);
  const storyRef = useRef(null);
  const camRef = useRef(null);
  const plateRef = useRef(null);
  const fallbackStationRef = useRef(null);
  const canvasRef = useRef(null);
  const videoRef = useRef(null);
  const fogRef = useRef(null);
  const dockLayerRef = useRef(null);
  const dockRef = useRef(null);
  const progRef = useRef(null);
  const titleRef = useRef(null);
  const scrollCueRef = useRef(null);
  const rockRefs = useRef([]);
  const optionSlotRefs = useRef([]);
  const optionBtnRefs = useRef([]);

  // Immediately restore scroll position before paint when returning from /team or /project
  useLayoutEffect(() => {
    if (!returnToDockRef.current) return;
    const story = storyRef.current;
    if (!story) return;
    const total = Math.max(0, story.offsetHeight - window.innerHeight);
    window.scrollTo({ top: total, behavior: 'instant' });
    try {
      window.sessionStorage.removeItem('ml_return_to_dock');
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const pv = videoRef.current;
    const cv = canvasRef.current;
    const story = storyRef.current;
    if (!pv || !cv || !story) return undefined;

    const cctx = cv.getContext('2d');
    const grab = document.createElement('canvas');
    grab.width = 1600;
    grab.height = 900;
    const gctx = grab.getContext('2d');

    const FPS = 24;
    let NF = 121;
    let frames = [];
    let want = 0;
    let shown = -1;
    let busy = false;
    let videoFailed = false;
    let disposed = false;
    let rafId = 0;
    let seekIndex = 0;

    let mx = 0;
    let my = 0;
    let sx = 0;
    let sy = 0;
    let sp = returnToDockRef.current ? 1 : 0;
    let last = window.performance.now();

    function sizeCv() {
      const d = Math.min(window.devicePixelRatio || 1, 1.5);
      cv.width = Math.round(cv.clientWidth * d);
      cv.height = Math.round(cv.clientHeight * d);
      shown = -1;
    }

    function nearest(i) {
      for (let k = 0; k < NF; k += 1) {
        if (frames[i - k]) return i - k;
        if (frames[i + k]) return i + k;
      }
      return -1;
    }

    function drawWant() {
      if (busy || disposed || !cctx) return;
      const j = nearest(want);
      if (j < 0 || j === shown) return;
      busy = true;
      window
        .createImageBitmap(frames[j])
        .then((bm) => {
          if (disposed) {
            bm.close();
            return;
          }
          const r = Math.max(cv.width / bm.width, cv.height / bm.height);
          const w = bm.width * r;
          const h = bm.height * r;
          cctx.drawImage(bm, (cv.width - w) / 2, (cv.height - h) / 2, w, h);
          bm.close();
          shown = j;
          busy = false;
          if (nearest(want) !== shown) drawWant();
        })
        .catch(() => {
          busy = false;
        });
    }

    function grabIndex(index, quality = 0.86) {
      if (disposed || !gctx || videoFailed || frames[index]) return;
      try {
        gctx.drawImage(pv, 0, 0, 1600, 900);
        grab.toBlob(
          (b) => {
            if (disposed || !b) return;
            frames[index] = b;
            if (index === NF - 1) cachedFinalFrameBlob = b;
            drawWant();
          },
          'image/jpeg',
          quality
        );
      } catch {
        videoFailed = true;
      }
    }

    const onSeeked = () => {
      if (disposed || !gctx || videoFailed) return;
      if (seekIndex >= NF) return;
      grabIndex(seekIndex, seekIndex === 0 || seekIndex === NF - 1 ? 0.92 : 0.86);
      seekIndex += 1;
      if (seekIndex < NF) {
        pv.currentTime = Math.min(seekIndex / FPS, Math.max(0, pv.duration - 0.005));
      }
    };

    const onTimeUpdate = () => {
      if (disposed || videoFailed || !Number.isFinite(pv.duration) || pv.duration <= 0) return;
      if (pv.currentTime >= pv.duration - 0.14) {
        grabIndex(NF - 1, 0.92);
      }
    };

    const onEnded = () => {
      if (disposed || videoFailed) return;
      grabIndex(NF - 1, 0.92);
    };

    function capture() {
      if (disposed || !gctx || !Number.isFinite(pv.duration) || pv.duration <= 0) return;
      NF = Math.max(2, Math.round(pv.duration * FPS));
      frames = new Array(NF);

      // When returning to the dock, seed the cached final frame immediately and prioritize fetching the end frame
      if (returnToDockRef.current) {
        if (cachedFinalFrameBlob) {
          frames[NF - 1] = cachedFinalFrameBlob;
          want = NF - 1;
          drawWant();
        }
        const grabEnd = () => {
          pv.removeEventListener('seeked', grabEnd);
          if (disposed || videoFailed) return;
          grabIndex(NF - 1, 0.94);
          want = NF - 1;
          drawWant();
        };
        if (!cachedFinalFrameBlob) {
          pv.addEventListener('seeked', grabEnd);
          pv.currentTime = Math.max(0, pv.duration - 0.04);
        }
      }

      // Capture frame 0 up front for clean resting hand-off
      if (!returnToDockRef.current) grabIndex(0, 0.92);

      if (!('requestVideoFrameCallback' in pv)) {
        seekIndex = 0;
        pv.addEventListener('seeked', onSeeked);
        pv.currentTime = 0;
        return;
      }

      const onFrame = (_now, m) => {
        if (disposed || videoFailed) return;
        const i = Math.min(NF - 1, Math.round(m.mediaTime * FPS));
        if (i > 0) grabIndex(i, i === NF - 1 ? 0.92 : 0.86);
        if (!pv.ended) {
          pv.requestVideoFrameCallback(onFrame);
        } else {
          grabIndex(NF - 1, 0.92);
        }
      };

      if (!returnToDockRef.current) {
        pv.playbackRate = 1.75;
        pv.requestVideoFrameCallback(onFrame);
        pv.play().catch(() => {
          // Fallback to seek capture if autoplay is blocked
          seekIndex = 0;
          pv.addEventListener('seeked', onSeeked);
          pv.currentTime = 0;
        });
      }
    }

    const onLoadedData = () => capture();
    const onVideoError = () => {
      videoFailed = true;
    };

    if (pv.readyState >= 2) capture();
    else pv.addEventListener('loadeddata', onLoadedData, { once: true });
    pv.addEventListener('error', onVideoError, { once: true });
    pv.addEventListener('timeupdate', onTimeUpdate);
    pv.addEventListener('ended', onEnded);

    const onResize = () => {
      sizeCv();
      drawWant();
    };

    const onPointerMove = (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
    };

    sizeCv();
    if (returnToDockRef.current && cachedFinalFrameBlob) {
      frames = new Array(NF);
      frames[NF - 1] = cachedFinalFrameBlob;
      want = NF - 1;
      drawWant();
    }
    window.addEventListener('resize', onResize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    function frame(now) {
      if (disposed) return;
      const dt = Math.min(64, now - last);
      last = now;

      const r = story.getBoundingClientRect();
      const tot = Math.max(1, story.offsetHeight - window.innerHeight);
      const p = clamp(-r.top / tot);
      sp += (p - sp) * (1 - Math.pow(0.86, dt / 16.7));
      if (Math.abs(p - sp) < 0.0002) sp = p;

      sx += (mx - sx) * 0.06;
      sy += (my - sy) * 0.06;

      // Scrub the entire video all the way to the true final frame (0.03 -> 0.88)
      const vp = ease(seg(sp, 0.03, 0.88));
      want = vp >= 0.995 ? NF - 1 : Math.round(vp * (NF - 1));
      if (!videoFailed) drawWant();

      if (camRef.current) {
        camRef.current.style.transform = `translate3d(${-sx * 16}px,${-sy * 10 + (1 - vp) * window.innerHeight * 0.04}px,0) scale(${1 + 0.02 * (1 - vp)})`;
      }

      const plate = plateRef.current;
      const fallbackStation = fallbackStationRef.current;
      if (returnToDockRef.current && (shown >= NF - 1 || sp < 0.85)) {
        returnToDockRef.current = false;
      }
      if (returnToDockRef.current) {
        if (plate) {
          plate.style.opacity = '0';
          vis(plate, 0);
        }
        if (fallbackStation) fallbackStation.style.opacity = '0';
      } else if (videoFailed || shown < 0) {
        if (plate) {
          const fadeOut = videoFailed ? seg(sp, 0.06, 0.84) : 0;
          plate.style.opacity = String(1 - fadeOut);
          vis(plate, 1 - fadeOut);
        }
        if (fallbackStation) {
          const stOp = videoFailed ? ease(seg(sp, 0.12, 0.86)) : 0;
          fallbackStation.style.opacity = String(stOp);
        }
      } else {
        const ho = shown === 0 ? seg(sp, 0.04, 0.09) : 1;
        if (plate) {
          plate.style.opacity = String(1 - ho);
          vis(plate, 1 - ho);
        }
        if (fallbackStation) fallbackStation.style.opacity = '0';
      }

      // Subtle fog bank drifting through mid-transition
      const fg = ease(seg(sp, 0.44, 0.56));
      const fgOut = seg(sp, 0.72, 0.82);
      const fgVis = fg * (1 - fgOut);
      if (fogRef.current) {
        vis(fogRef.current, fgVis);
        fogRef.current.style.opacity = String(fgVis);
        fogRef.current.style.transform = `translate3d(${(fg - 1) * 18 + sx * -10}vw,${sy * -6}px,0)`;
      }

      // Floating side rocks react strongly to cursor parallax and fly past on scroll
      const fp = seg(sp, 0.03, 0.28);
      const fe = fp * fp;
      ROCK_SPECS.forEach((spec, idx) => {
        const el = rockRefs.current[idx];
        if (!el) return;
        const s = 1 + fe * 1.6 * spec.d;
        el.style.transform = `translate3d(${spec.x * fp * 70 + sx * -24 * spec.d}vw,${spec.y * fp * 60 + sy * -16 * spec.d}vh,0) scale(${s})`;
        el.style.filter = `blur(${fe * 5 * spec.d}px)`;
        el.style.visibility = fp >= 1 ? 'hidden' : 'visible';
      });

      // Reveal three floating glassmorphism options in the open upper-left sky on the final frame
      const dockVis = seg(sp, 0.82, 0.88);
      vis(dockLayerRef.current, dockVis);
      if (dockRef.current) {
        dockRef.current.style.transform = `translate3d(${sx * -14}px,${sy * -8}px,0)`;
      }
      FLOATING_OPTIONS.forEach((_opt, i) => {
        const slot = optionSlotRefs.current[i];
        if (!slot) return;
        const k = ease(seg(sp, 0.84 + i * 0.025, 0.94 + i * 0.025));
        slot.style.opacity = String(k);
        slot.style.transform = `translate3d(${(1 - k) * -20}px,${(1 - k) * 26}px,0)`;
        slot.style.filter = `blur(${(1 - k) * 8}px)`;
      });

      // Fade and lift the opening Rosetta Rx title & bottom-right scroll cue as user scrolls
      const titleFade = ease(seg(sp, 0.02, 0.18));
      if (titleRef.current) {
        const op = 1 - titleFade;
        vis(titleRef.current, op);
        titleRef.current.style.opacity = String(op);
        titleRef.current.style.transform = `translate3d(-50%, ${-titleFade * 36}px, 0) translate3d(${sx * -10}px, ${sy * -6}px, 0)`;
        titleRef.current.style.filter = `blur(${titleFade * 6}px)`;
      }
      const cueFade = ease(seg(sp, 0.008, 0.09));
      if (scrollCueRef.current) {
        const op = 1 - cueFade;
        vis(scrollCueRef.current, op);
        scrollCueRef.current.style.opacity = String(op);
        scrollCueRef.current.style.transform = `translate3d(0, ${cueFade * 10}px, 0)`;
      }

      if (progRef.current) {
        progRef.current.style.transform = `scaleX(${sp})`;
      }

      rafId = window.requestAnimationFrame(frame);
    }

    rafId = window.requestAnimationFrame(frame);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      pv.removeEventListener('loadeddata', onLoadedData);
      pv.removeEventListener('error', onVideoError);
      pv.removeEventListener('timeupdate', onTimeUpdate);
      pv.removeEventListener('ended', onEnded);
      pv.removeEventListener('seeked', onSeeked);
      pv.pause();
    };
  }, []);

  const handleOptionPointerMove = (idx, e) => {
    const btn = optionBtnRefs.current[idx];
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    btn.style.transform = `perspective(900px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-2px)`;
  };

  const handleOptionPointerLeave = (idx) => {
    const btn = optionBtnRefs.current[idx];
    if (!btn) return;
    btn.style.transform = '';
  };

  const handlePlateError = () => {
    if (plateSrc !== FALLBACK_HERO_URL) {
      setPlateSrc(FALLBACK_HERO_URL);
    }
  };

  useEffect(() => () => {
    if (navTimerRef.current) window.clearTimeout(navTimerRef.current);
  }, []);

  const handleOptionClick = (optId, e) => {
    if (transitionTarget) return;
    setActiveOption(optId);
    const rect = e.currentTarget.getBoundingClientRect();
    const tx = `${Math.round(rect.left + rect.width / 2)}px`;
    const ty = `${Math.round(rect.top + rect.height / 2)}px`;
    if (rootRef.current) {
      rootRef.current.style.setProperty('--tx', tx);
      rootRef.current.style.setProperty('--ty', ty);
    }
    try {
      window.sessionStorage.setItem('ml_return_to_dock', '1');
    } catch {
      // ignore storage errors
    }
    setTransitionTarget(optId);
    const dest = optId === 'login' ? '/login' : optId === 'team' ? '/team' : '/project';
    navTimerRef.current = window.setTimeout(() => {
      window.scrollTo(0, 0);
      navigate(dest, { state: { seamless: true } });
    }, 440);
  };

  const handleScrollDown = () => {
    const story = storyRef.current;
    if (!story) return;
    const total = Math.max(0, story.offsetHeight - window.innerHeight);
    window.scrollTo({ top: Math.round(total * 0.94), behavior: 'smooth' });
  };

  return (
    <div
      ref={rootRef}
      className={`mossline-root${returnToDock ? ' is-returning-dock' : ''}${transitionTarget ? ` is-transitioning to-${transitionTarget}` : ''}`}
    >
      <section className="ml-story" ref={storyRef}>
        <div className="ml-stage">
          <div className="ml-cam" ref={camRef}>
            <canvas ref={canvasRef} />
            <img
              ref={plateRef}
              className="ml-plate"
              src={plateSrc}
              alt="Floating mossy island suspended in drifting clouds"
              referrerPolicy="no-referrer"
              onError={handlePlateError}
            />
            <img
              ref={fallbackStationRef}
              className="ml-fallback-station"
              src={FALLBACK_STATION_URL}
              alt="Mossy hillside rock mound with ferns and solar weather station"
            />
            <div className="ml-mist" />
          </div>

          <video
            ref={videoRef}
            muted
            playsInline
            preload="auto"
            crossOrigin="anonymous"
            src={FLY_IN_VIDEO_URL}
            style={{
              position: 'absolute',
              width: '2px',
              height: '2px',
              opacity: 0,
              pointerEvents: 'none',
            }}
          />

          <div className="ml-fog" ref={fogRef}>
            <i className="f0" />
            <i className="f1" />
            <i className="f2" />
          </div>

          {/* Floating side stones with cursor parallax */}
          {ROCK_SPECS.map((rock, idx) => {
            const [rx, ry, rw, rh] = rock.crop;
            return (
              <div
                key={rock.className}
                className={rock.className}
                ref={(el) => {
                  rockRefs.current[idx] = el;
                }}
              >
                <div className="ml-bob">
                  <img
                    src={ROCK_CUTOUT_URL}
                    alt=""
                    referrerPolicy="no-referrer"
                    style={{
                      width: `${(1200 / rw) * 100}%`,
                      left: `${(-rx / rw) * 100}%`,
                      top: `${(-ry / rh) * 100}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}

          {/* Three unlinked floating glassmorphism options in the misty upper-left sky */}
          <div className="ml-dock-layer" ref={dockLayerRef}>
            <div className="ml-dock" ref={dockRef} role="group" aria-label="Options">
              {FLOATING_OPTIONS.map((opt, idx) => (
                <div
                  key={opt.id}
                  className={`ml-glass-slot ${opt.slotClass}`}
                  ref={(el) => {
                    optionSlotRefs.current[idx] = el;
                  }}
                >
                  <div className="ml-glass-float">
                    <button
                      type="button"
                      className={`ml-glass-btn${activeOption === opt.id ? ' is-active' : ''}`}
                      aria-pressed={activeOption === opt.id}
                      ref={(el) => {
                        optionBtnRefs.current[idx] = el;
                      }}
                      onPointerMove={(e) => handleOptionPointerMove(idx, e)}
                      onPointerLeave={() => handleOptionPointerLeave(idx)}
                      onClick={(e) => handleOptionClick(opt.id, e)}
                    >
                      <span className="ml-glass-title">{opt.title}</span>
                      <span className="ml-glass-arrow" aria-hidden="true">
                        ›
                      </span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Centered hero wordmark floating in the misty sky above the middle rock */}
          <h1 className="ml-hero-title" ref={titleRef}>
            Rosetta Rx
          </h1>

          {/* Quiet scroll-down cue in the bottom-right corner */}
          <button
            type="button"
            className="ml-scroll-cue"
            ref={scrollCueRef}
            onClick={handleScrollDown}
            aria-label="Scroll down to explore Rosetta Rx"
          >
            <span>Scroll down</span>
            <span className="ml-scroll-arrow" aria-hidden="true">↓</span>
          </button>

          <div className="ml-prog">
            <i ref={progRef} />
          </div>
        </div>
      </section>
      <div className="ml-veil" aria-hidden="true" />
    </div>
  );
}
