import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './team.css';

const VID = {
  g1: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261210_113606_23be2f95-3130-4f2e-ba84-21d610cf8952.mp4',
  g2: 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20261210_113151_7ee811ce-1673-47d8-97b5-b6120e23307d.mp4',
};

// Final requested horizontal order: Kratos, Pixel, Oni, Drip, Orbit
const TEAM_FIGURES = [
  {
    id: 'kratos',
    name: 'KRATOS',
    color: '#5CE1FF',
    w: 391,
    h: 481,
    pedHeight: '38px',
    staticImg: '/assets/kratos-figure.png',
    v: null,
  },
  {
    id: 'pixel',
    name: 'PIXEL',
    color: '#8D4EF0',
    x: 422.6,
    y: 284.4,
    w: 177.1,
    h: 267.9,
    pedHeight: '42px',
    v: { src: 'g1', mode: 'green', x0: 1103, qw: 551, vh: 946, vw: 2206, l: -0.1002, t: -0.2211, w: 1.2204, h: 1.3851 },
    img: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261210_105503_3fcda68c-c1e3-45ae-aa46-4f8cce8b5ad4.01522dc8ce8e38fde9f917e9af6fbeb76e18a84d315dec32b21151b9279f6c43.png&w=3200&q=85',
  },
  {
    id: 'oni',
    name: 'ONI',
    color: '#E02F3C',
    x: 1198.8,
    y: 337.9,
    w: 188.5,
    h: 335.3,
    pedHeight: '54px',
    isCenter: true,
    v: { src: 'g1', mode: 'green', x0: 1654, qw: 552, vh: 946, vw: 2206, l: -0.1366, t: -0.1819, w: 1.389, h: 1.3383 },
    img: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261210_105502_31c72211-e232-403b-9bd2-1f232903570d.92caa445d2e165a3d401d7c8c91400c21c6f54a3047ea3527dc82c04eb32a2b8.png&w=3200&q=85',
  },
  {
    id: 'drip',
    name: 'DRIP',
    color: '#F2A900',
    x: 1370,
    y: 284.4,
    w: 144.4,
    h: 255.9,
    pedHeight: '42px',
    v: { src: 'g2', mode: 'magenta', x0: 1654, qw: 552, vh: 946, vw: 2206, l: -0.0994, t: -0.1236, w: 1.2925, h: 1.2499 },
    img: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261210_105615_a3dd4095-5167-43dd-825e-786c64cd4c6e.3aa0610c6d840667f645be06310b8fd2775081fa1ad6724446392eec3cac962e.png&w=3200&q=85',
  },
  {
    id: 'orbit',
    name: 'ORBIT',
    color: '#3D82FF',
    x: 1067.4,
    y: 284.1,
    w: 139.4,
    h: 245.9,
    pedHeight: '38px',
    v: { src: 'g2', mode: 'magenta', x0: 1103, qw: 551, vh: 946, vw: 2206, l: -0.1062, t: -0.129, w: 1.2897, h: 1.2553 },
    img: 'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261210_105455_63fc8712-5cad-428b-80ea-bbd106535d89.e1b6a4847c4ad019dd1b6492727956b0a1318736f831b7a22e547298fbd7ebf2.png&w=3200&q=85',
  },
];

const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0,1);}';
const FS =
  'precision mediump float;varying vec2 uv;uniform sampler2D t;uniform vec2 off;uniform float mode;void main(){vec3 c=texture2D(t,vec2(off.x+uv.x*off.y,uv.y)).rgb;float d;if(mode<.5){d=c.g-max(c.r,c.b);}else{d=min(c.r,c.b)-c.g;}float a=1.-smoothstep(.10,.30,d);if(mode<.5){c.g=min(c.g,max(c.r,c.b)*.96);}else{float s=max(0.,d);c.r-=s*.9;c.b-=s*.9;}gl_FragColor=vec4(c*a,a);}';

const FRAME_SLOTS = 72;

export function TeamMembersPage() {
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  const [spinningId, setSpinningId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const rootRef = useRef(null);
  const bgRef = useRef(null);
  const lineupRef = useRef(null);
  const figRefs = useRef({});
  const bodyRefs = useRef({});
  const leaveTimerRef = useRef(0);
  const turntableRef = useRef(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // Create WebGL chroma-key turntable controller once per mount
  useEffect(() => {
    const vids = {};
    const caches = {};
    let activeFig = null;
    let gl = null;
    let sw2 = null;
    let mode2 = 0;
    let off2 = null;
    let cv = null;
    let cv2 = null;
    let c2 = null;
    let prog = null;
    let tex = null;
    let vid = null;
    let raf = 0;
    let drag = null;
    let pos = 0;
    let vel = 0;
    let live = false;
    let moved = false;
    let disposed = false;

    function getVideo(srcKey) {
      if (vids[srcKey]) return vids[srcKey];
      const el = document.createElement('video');
      el.crossOrigin = 'anonymous';
      el.muted = true;
      el.loop = true;
      el.playsInline = true;
      el.preload = 'auto';
      el.src = VID[srcKey];
      vids[srcKey] = el;
      return el;
    }

    function setupCanvas(fig) {
      cv = document.createElement('canvas');
      cv.className = 'tt';
      cv.width = fig.v.qw;
      cv.height = fig.v.vh;
      gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, preserveDrawingBuffer: true });
      if (!gl) {
        sw2 = cv.getContext('2d', { willReadFrequently: true });
        mode2 = fig.v.mode === 'green' ? 0 : 1;
        off2 = [fig.v.x0, fig.v.qw, fig.v.vh];
      } else {
        const compile = (type, src) => {
          const shader = gl.createShader(type);
          gl.shaderSource(shader, src);
          gl.compileShader(shader);
          return shader;
        };
        prog = gl.createProgram();
        gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
        gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
        gl.linkProgram(prog);
        gl.useProgram(prog);

        const buf = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
        const loc = gl.getAttribLocation(prog, 'p');
        gl.enableVertexAttribArray(loc);
        gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

        tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.uniform2f(gl.getUniformLocation(prog, 'off'), fig.v.x0 / fig.v.vw, fig.v.qw / fig.v.vw);
        gl.uniform1f(gl.getUniformLocation(prog, 'mode'), fig.v.mode === 'green' ? 0 : 1);
      }

      cv2 = document.createElement('canvas');
      cv2.className = 'tt';
      cv2.width = fig.v.qw;
      cv2.height = fig.v.vh;
      c2 = cv2.getContext('2d');
      cv2.style.visibility = 'hidden';

      const posStyle = {
        left: `${fig.v.l * 100}%`,
        top: `${fig.v.t * 100}%`,
        width: `${fig.v.w * 100}%`,
        height: `${fig.v.h * 100}%`,
      };
      Object.assign(cv.style, posStyle);
      Object.assign(cv2.style, posStyle);
    }

    function renderFrame() {
      if (!vid || !cv) return;
      if (!gl) {
        if (!sw2 || !off2) return;
        sw2.drawImage(vid, off2[0], 0, off2[1], off2[2], 0, 0, cv.width, cv.height);
        const im = sw2.getImageData(0, 0, cv.width, cv.height);
        const d = im.data;
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i];
          const g = d[i + 1];
          const b = d[i + 2];
          const k = mode2 ? Math.min(r, b) - g : g - Math.max(r, b);
          let a = 1 - Math.min(1, Math.max(0, (k - 25) / 52));
          a = a * a * (3 - 2 * a);
          if (mode2) {
            const s = Math.max(0, k) * 0.9;
            d[i] = r - s;
            d[i + 2] = b - s;
          } else {
            d[i + 1] = Math.min(g, Math.max(r, b) * 0.96);
          }
          d[i + 3] = a * 255;
        }
        sw2.putImageData(im, 0, 0);
        return;
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vid);
      gl.viewport(0, 0, cv.width, cv.height);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function onFrame(_now, meta) {
      if (disposed || !activeFig || !vid || vid.paused) return;
      renderFrame();
      const dur = vid.duration || 1;
      const cache = caches[activeFig.id];
      const slot = Math.floor((((meta && meta.mediaTime) || vid.currentTime) / dur) * FRAME_SLOTS) % FRAME_SLOTS;
      pos = slot;
      if (!live) {
        live = true;
        setSpinningId(activeFig.id);
      }
      if (cache && !cache[slot] && typeof window.createImageBitmap === 'function' && cv) {
        window
          .createImageBitmap(cv)
          .then((bm) => {
            if (disposed) {
              bm.close();
              return;
            }
            cache[slot] = bm;
          })
          .catch(() => {});
      }
      if ('requestVideoFrameCallback' in vid) {
        vid.requestVideoFrameCallback(onFrame);
      } else {
        raf = window.requestAnimationFrame(() => onFrame());
      }
    }

    function nearest(k) {
      if (!activeFig) return null;
      const cache = caches[activeFig.id];
      if (!cache) return null;
      const idx = ((k % FRAME_SLOTS) + FRAME_SLOTS) % FRAME_SLOTS;
      for (let d = 0; d < FRAME_SLOTS / 2; d += 1) {
        if (cache[(idx + d) % FRAME_SLOTS]) return cache[(idx + d) % FRAME_SLOTS];
        if (cache[(idx - d + FRAME_SLOTS) % FRAME_SLOTS]) return cache[(idx - d + FRAME_SLOTS) % FRAME_SLOTS];
      }
      return null;
    }

    function drawCached() {
      if (!c2 || !cv2) return;
      const k = Math.floor(pos);
      const fr = pos - k;
      const a = nearest(k);
      const b = nearest(k + 1);
      if (!a) return;
      c2.clearRect(0, 0, cv2.width, cv2.height);
      c2.globalAlpha = 1;
      c2.drawImage(a, 0, 0);
      if (b && b !== a && fr > 0.04) {
        c2.globalAlpha = fr;
        c2.drawImage(b, 0, 0);
        c2.globalAlpha = 1;
      }
    }

    function resumePlayback() {
      if (disposed || !activeFig || !vid) return;
      const dur = vid.duration || 1;
      const t = ((((pos % FRAME_SLOTS) + FRAME_SLOTS) % FRAME_SLOTS) / FRAME_SLOTS) * dur;
      const done = () => {
        vid.removeEventListener('seeked', done);
        if (disposed || !activeFig || drag) return;
        vid.play().catch(() => {});
        const showLive = () => {
          if (disposed || !activeFig || !cv || !cv2) return;
          cv.style.visibility = '';
          cv2.style.visibility = 'hidden';
        };
        if ('requestVideoFrameCallback' in vid) {
          vid.requestVideoFrameCallback(() => {
            showLive();
            onFrame();
          });
        } else {
          window.setTimeout(() => {
            showLive();
            onFrame();
          }, 60);
        }
      };
      vid.addEventListener('seeked', done);
      vid.currentTime = t;
    }

    function coast() {
      if (disposed || !activeFig || drag) return;
      if (Math.abs(vel) > 0.03) {
        pos += vel;
        vel *= 0.93;
        drawCached();
        raf = window.requestAnimationFrame(coast);
      } else {
        resumePlayback();
      }
    }

    function stop() {
      window.cancelAnimationFrame(raf);
      if (vid) vid.pause();
      setSpinningId(null);
      setIsDragging(false);
      if (cv) cv.remove();
      if (cv2) cv2.remove();
      if (gl) {
        const lose = gl.getExtension('WEBGL_lose_context');
        if (lose) lose.loseContext();
      }
      cv = null;
      cv2 = null;
      c2 = null;
      gl = null;
      sw2 = null;
      prog = null;
      tex = null;
      activeFig = null;
      drag = null;
      moved = false;
    }

    function start(fig) {
      stop();
      if (disposed || !fig || !fig.v) return;
      const host = bodyRefs.current[fig.id];
      if (!host) return;
      activeFig = fig;
      live = false;
      moved = false;
      caches[fig.id] = caches[fig.id] || [];
      vid = getVideo(fig.v.src);
      setupCanvas(fig);
      host.appendChild(cv);
      host.appendChild(cv2);

      const beginPlay = () => {
        if (disposed || activeFig !== fig) return;
        vid.currentTime = 0;
        vid
          .play()
          .then(() => {
            if (disposed || activeFig !== fig) return;
            if ('requestVideoFrameCallback' in vid) vid.requestVideoFrameCallback(onFrame);
            else onFrame();
          })
          .catch(() => {});
      };

      if (vid.readyState >= 2) beginPlay();
      else vid.addEventListener('loadeddata', beginPlay, { once: true });

      const onDown = (e) => {
        e.stopPropagation();
        if (!caches[fig.id] || !caches[fig.id].length || !cv || !cv2) return;
        drag = { x: e.clientX, p: pos, lx: e.clientX, t: window.performance.now() };
        vel = 0;
        moved = false;
        vid.pause();
        window.cancelAnimationFrame(raf);
        cv.style.visibility = 'hidden';
        cv2.style.visibility = '';
        drawCached();
        if (e.target.setPointerCapture) {
          try {
            e.target.setPointerCapture(e.pointerId);
          } catch {
            // ignore pointer capture failure
          }
        }
        setIsDragging(true);
      };

      const onMove = (e) => {
        if (!drag || !cv2) return;
        e.stopPropagation();
        const w = Math.max(1, cv2.getBoundingClientRect().width);
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 3) moved = true;
        pos = drag.p - (dx / w) * FRAME_SLOTS * 0.8;
        const now = window.performance.now();
        vel = (-(e.clientX - drag.lx) / w) * FRAME_SLOTS * 0.8 * Math.min(1, 16 / Math.max(4, now - drag.t));
        drag.lx = e.clientX;
        drag.t = now;
        drawCached();
      };

      const onUp = (e) => {
        if (!drag) return;
        if (e) e.stopPropagation();
        drag = null;
        setIsDragging(false);
        raf = window.requestAnimationFrame(coast);
      };

      [cv, cv2].forEach((canvasEl) => {
        canvasEl.addEventListener('pointerdown', onDown);
        canvasEl.addEventListener('pointermove', onMove);
        canvasEl.addEventListener('pointerup', onUp);
        canvasEl.addEventListener('pointercancel', onUp);
      });
    }

    function prefetch(fig) {
      if (!fig || !fig.v) return;
      const el = getVideo(fig.v.src);
      if (el.readyState < 2) el.load();
    }

    turntableRef.current = {
      start,
      stop,
      prefetch,
      wasMoved: () => moved,
      resetMoved: () => {
        moved = false;
      },
    };

    return () => {
      disposed = true;
      stop();
      Object.values(vids).forEach((vEl) => {
        vEl.pause();
        vEl.removeAttribute('src');
        vEl.load();
      });
      Object.values(caches).forEach((cacheArr) => {
        cacheArr.forEach((bm) => {
          if (bm && typeof bm.close === 'function') bm.close();
        });
      });
      turntableRef.current = null;
    };
  }, []);

  // Layered parallax for diorama depth (background moves opposite foreground pedestals)
  useEffect(() => {
    let mx = 0;
    let my = 0;
    let sx = 0;
    let sy = 0;
    let rafId = 0;

    const onPointerMove = (e) => {
      mx = e.clientX / window.innerWidth - 0.5;
      my = e.clientY / window.innerHeight - 0.5;
      if (selectedId === 'kratos') {
        const kratosBody = bodyRefs.current.kratos;
        if (kratosBody) {
          kratosBody.style.setProperty('--tilt-x', `${(mx * 18).toFixed(2)}deg`);
          kratosBody.style.setProperty('--tilt-y', `${(-my * 12).toFixed(2)}deg`);
        }
      }
    };

    const tick = () => {
      sx += (mx - sx) * 0.06;
      sy += (my - sy) * 0.06;
      if (lineupRef.current) {
        lineupRef.current.style.setProperty('--px', `${(-sx * 16).toFixed(2)}px`);
        lineupRef.current.style.setProperty('--py', `${(-sy * 8).toFixed(2)}px`);
      }
      if (bgRef.current) {
        bgRef.current.style.setProperty('--bpx', `${(sx * 14).toFixed(2)}px`);
        bgRef.current.style.setProperty('--bpy', `${(sy * 8).toFixed(2)}px`);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [selectedId]);

  // Smoothly glide the focused figure and its pedestal to center of viewport
  const positionFocus = useCallback((id) => {
    TEAM_FIGURES.forEach((fig) => {
      const el = figRefs.current[fig.id];
      if (!el) return;
      if (!id || fig.id !== id) {
        el.style.setProperty('--fx', '0px');
        el.style.setProperty('--fy', '0px');
        el.style.setProperty('--fs', '1');
        return;
      }
      const rect = el.getBoundingClientRect();
      const baseW = rect.width || 1;
      const baseH = rect.height || 1;
      const targetH = Math.min(window.innerHeight * 0.72, 600);
      const scale = Math.min(Math.max(targetH / baseH, 1.1), (window.innerWidth * 0.56) / baseW);
      const curCenterX = rect.left + rect.width / 2;
      const curBottomY = rect.bottom;
      const destCenterX = window.innerWidth / 2;
      const destBottomY = window.innerHeight * 0.88;
      const prevFx = parseFloat(el.style.getPropertyValue('--fx')) || 0;
      const prevFy = parseFloat(el.style.getPropertyValue('--fy')) || 0;
      const fx = prevFx + (destCenterX - curCenterX);
      const fy = prevFy + (destBottomY - curBottomY);
      el.style.setProperty('--fx', `${fx.toFixed(1)}px`);
      el.style.setProperty('--fy', `${fy.toFixed(1)}px`);
      el.style.setProperty('--fs', scale.toFixed(3));
    });
  }, []);

  const closeFocus = useCallback(() => {
    if (turntableRef.current) turntableRef.current.stop();
    const kratosBody = bodyRefs.current.kratos;
    if (kratosBody) {
      kratosBody.style.setProperty('--tilt-x', '0deg');
      kratosBody.style.setProperty('--tilt-y', '0deg');
    }
    setSelectedId(null);
    positionFocus(null);
  }, [positionFocus]);

  useEffect(() => {
    if (!selectedId) {
      positionFocus(null);
      return undefined;
    }
    const fig = TEAM_FIGURES.find((f) => f.id === selectedId);
    positionFocus(selectedId);
    const timer = window.setTimeout(() => {
      if (fig && fig.v && turntableRef.current) turntableRef.current.start(fig);
    }, 300);

    const onResize = () => positionFocus(selectedId);
    const onKeyDown = (e) => {
      if (e.key === 'Escape') closeFocus();
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedId, positionFocus, closeFocus]);

  useEffect(() => () => {
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
  }, []);

  const handleBack = () => {
    if (leaving) return;
    if (turntableRef.current) turntableRef.current.stop();
    try {
      window.sessionStorage.setItem('ml_return_to_dock', '1');
    } catch {
      // ignore storage errors
    }
    setLeaving(true);
    leaveTimerRef.current = window.setTimeout(() => {
      navigate('/', { state: { seamless: true, returnToDock: true } });
    }, 360);
  };

  const handleStageClick = (e) => {
    if (!selectedId) return;
    if (turntableRef.current && turntableRef.current.wasMoved()) {
      turntableRef.current.resetMoved();
      return;
    }
    if (e.target === e.currentTarget || e.target === lineupRef.current) {
      closeFocus();
    }
  };

  const handleFigureClick = (fig, e) => {
    e.stopPropagation();
    if (turntableRef.current && turntableRef.current.wasMoved()) {
      turntableRef.current.resetMoved();
      return;
    }
    if (selectedId === fig.id) {
      closeFocus();
    } else {
      setSelectedId(fig.id);
    }
  };

  return (
    <div
      ref={rootRef}
      className={`team-root${selectedId ? ' is-focus' : ''}${isDragging ? ' is-dragging' : ''}${leaving ? ' is-leaving' : ''}`}
    >
      <div className="team-bg-scene" ref={bgRef} aria-hidden="true">
        <img src="/assets/team-moss-bg.jpg" alt="" />
      </div>
      <div className="team-bg-scrim" aria-hidden="true" />
      <div className="team-mist" aria-hidden="true" />
      <div className="team-floor-depth" aria-hidden="true" />

      <button type="button" className="team-icon-btn team-back-btn" onClick={handleBack} aria-label="Back">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>

      <button type="button" className="team-icon-btn team-close-btn" onClick={closeFocus} aria-label="Close">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>

      <header className="team-header">
        <h1 className="team-title">Dead Coders Society</h1>
        <span className="team-title-rule" aria-hidden="true" />
      </header>

      <main className="team-stage" onClick={handleStageClick}>
        <div className="team-lineup" ref={lineupRef}>
          {TEAM_FIGURES.map((fig) => {
            const isSelected = selectedId === fig.id;
            const isSpin = spinningId === fig.id;
            const isStatic = Boolean(fig.staticImg);
            return (
              <button
                key={fig.id}
                type="button"
                ref={(el) => {
                  figRefs.current[fig.id] = el;
                }}
                className={`team-fig${fig.isCenter ? ' is-center' : ''}${isStatic ? ' is-static' : ''}${isSelected ? ' is-selected' : ''}${isSpin ? ' is-spin' : ''}`}
                style={{
                  '--fig-color': fig.color,
                  '--fig-ratio': `${fig.w} / ${fig.h}`,
                  '--ped-h': fig.pedHeight,
                }}
                aria-label={fig.name}
                onPointerEnter={() => {
                  if (fig.v && turntableRef.current) turntableRef.current.prefetch(fig);
                }}
                onClick={(e) => handleFigureClick(fig, e)}
              >
                <div
                  className="team-fig-body"
                  ref={(el) => {
                    bodyRefs.current[fig.id] = el;
                  }}
                >
                  <div className="team-fig-crop">
                    {isStatic ? (
                      <img src={fig.staticImg} alt={fig.name} draggable={false} />
                    ) : (
                      <img
                        src={fig.img}
                        alt={fig.name}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        style={{
                          width: `${(1600 / fig.w) * 100}%`,
                          height: `${(900 / fig.h) * 100}%`,
                          left: `${(-fig.x / fig.w) * 100}%`,
                          top: `${(-fig.y / fig.h) * 100}%`,
                        }}
                      />
                    )}
                  </div>
                </div>

                {isStatic ? (
                  <div className="team-pedestal">
                    <div className="team-pedestal-top">
                      <span className="team-fig-contact" aria-hidden="true" />
                    </div>
                    <div className="team-pedestal-base">
                      <span className="team-fig-name">{fig.name}</span>
                    </div>
                    <span className="team-pedestal-shadow" aria-hidden="true" />
                  </div>
                ) : (
                  <span className="team-builtin-shadow" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </main>

      <div className="team-veil" aria-hidden="true" />
    </div>
  );
}
