/**
 * @file client/src/features/visuals3d/CapsuleScene.jsx - Renders a lit capsule with WebGL.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain The scene rotates gently while visible. Rendering failures fall back to the static illustration.
 * @dependsOn WebGL, capsuleMesh.js and CapsuleFallback.jsx
 * @usedBy MedicineIllustration.jsx
 * @contract none
 * @status real
 */
import { useEffect, useRef, useState } from 'react';
import { capsuleMesh } from './capsuleMesh.js';
import { CapsuleFallback } from './CapsuleFallback.jsx';

const vertexSource = `
attribute vec3 position;
attribute vec3 normal;
attribute vec3 color;
uniform float angle;
uniform float aspect;
varying vec3 vNormal;
varying vec3 vColor;
void main() {
  float c = cos(angle), s = sin(angle);
  mat3 ry = mat3(c,0.,-s, 0.,1.,0., s,0.,c);
  float zc = cos(0.42), zs = sin(0.42);
  mat3 rz = mat3(zc,zs,0., -zs,zc,0., 0.,0.,1.);
  vec3 p = rz * ry * position;
  vNormal = rz * ry * normal;
  vColor = color;
  gl_Position = vec4(p.x * 2.8 / aspect, p.y * 2.8, -p.z * 0.1, 3.7 - p.z);
}`;
const fragmentSource = `
precision mediump float;
varying vec3 vNormal;
varying vec3 vColor;
void main() {
  vec3 n = normalize(vNormal);
  vec3 l = normalize(vec3(-0.45, 0.8, 1.0));
  float diffuse = max(dot(n, l), 0.0);
  float shine = pow(max(dot(n, normalize(l + vec3(0.,0.,1.))), 0.0), 32.0);
  float rim = pow(1.0 - max(n.z, 0.0), 3.0);
  gl_FragColor = vec4(vColor * (0.36 + 0.64 * diffuse) + 0.32 * shine + 0.10 * rim, 1.0);
}`;

function shader(gl, type, source) {
  const result = gl.createShader(type);
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    gl.deleteShader(result);
    throw new Error('Shader unavailable');
  }
  return result;
}

export default function CapsuleScene() {
  const canvas = useRef(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = canvas.current;
    let gl, program, buffer, vs, fs, frame;
    try {
      gl = element.getContext('webgl', { alpha: true, antialias: true });
      if (!gl) throw new Error('WebGL unavailable');
      vs = shader(gl, gl.VERTEX_SHADER, vertexSource);
      fs = shader(gl, gl.FRAGMENT_SHADER, fragmentSource);
      program = gl.createProgram();
      gl.attachShader(program, vs); gl.attachShader(program, fs); gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Program unavailable');
      gl.useProgram(program);
      const mesh = capsuleMesh();
      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
      for (const [name, offset] of [['position', 0], ['normal', 12], ['color', 24]]) {
        const location = gl.getAttribLocation(program, name);
        gl.enableVertexAttribArray(location);
        gl.vertexAttribPointer(location, 3, gl.FLOAT, false, 36, offset);
      }
      const angle = gl.getUniformLocation(program, 'angle');
      const aspect = gl.getUniformLocation(program, 'aspect');
      gl.enable(gl.DEPTH_TEST);
      gl.clearColor(0, 0, 0, 0);
      function draw(time) {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        const width = Math.max(1, Math.round(element.clientWidth * ratio));
        const height = Math.max(1, Math.round(element.clientHeight * ratio));
        if (element.width !== width || element.height !== height) { element.width = width; element.height = height; }
        gl.viewport(0, 0, width, height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1f(angle, 0.45 + Math.sin(time / 3500) * 0.48);
        gl.uniform1f(aspect, width / height);
        gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 9);
        if (!document.hidden) frame = window.requestAnimationFrame(draw);
      }
      const resume = () => {
        window.cancelAnimationFrame(frame);
        if (!document.hidden) frame = window.requestAnimationFrame(draw);
      };
      const lost = (event) => { event.preventDefault(); setFailed(true); };
      document.addEventListener('visibilitychange', resume);
      element.addEventListener('webglcontextlost', lost);
      resume();
      return () => {
        window.cancelAnimationFrame(frame);
        document.removeEventListener('visibilitychange', resume);
        element.removeEventListener('webglcontextlost', lost);
        gl.deleteBuffer(buffer); gl.deleteProgram(program); gl.deleteShader(vs); gl.deleteShader(fs);
      };
    } catch {
      if (gl) {
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
        if (vs) gl.deleteShader(vs);
        if (fs) gl.deleteShader(fs);
      }
      setFailed(true);
      return undefined;
    }
  }, []);
  return failed ? <CapsuleFallback /> : <canvas ref={canvas} className="capsule-art" aria-hidden="true" />;
}
