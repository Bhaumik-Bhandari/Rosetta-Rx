/**
 * @file client/src/features/visuals3d/capsuleMesh.js - Builds a rounded capsule mesh.
 * @owner A
 * @author A (written with ChatGPT)
 * @explain Hemisphere and cylinder rings form a smooth capsule. Each vertex includes a normal and a material colour for lighting.
 * @dependsOn none
 * @usedBy CapsuleScene.jsx
 * @contract none
 * @status real
 */
export function capsuleMesh(segments = 48, rings = 16) {
  const radius = 0.32;
  const half = 0.55;
  const profile = [];
  for (let i = 0; i <= rings; i += 1) {
    const angle = -Math.PI / 2 + i * Math.PI / (2 * rings);
    profile.push([-half + radius * Math.sin(angle), radius * Math.cos(angle), Math.sin(angle), Math.cos(angle)]);
  }
  profile.push([-0.012, radius, 0, 1], [0.012, radius, 0, 1]);
  for (let i = 0; i <= rings; i += 1) {
    const angle = i * Math.PI / (2 * rings);
    profile.push([half + radius * Math.sin(angle), radius * Math.cos(angle), Math.sin(angle), Math.cos(angle)]);
  }
  const vertices = [];
  function vertex(ring, angle) {
    const [x, r, nx, nr] = ring;
    const y = Math.cos(angle);
    const z = Math.sin(angle);
    const color = x < 0 ? [0.06, 0.51, 0.47] : [0.86, 0.91, 0.88];
    vertices.push(x, r * y, r * z, nx, nr * y, nr * z, ...color);
  }
  for (let i = 0; i < profile.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = j * 2 * Math.PI / segments;
      const b = (j + 1) * 2 * Math.PI / segments;
      vertex(profile[i], a); vertex(profile[i + 1], a); vertex(profile[i + 1], b);
      vertex(profile[i], a); vertex(profile[i + 1], b); vertex(profile[i], b);
    }
  }
  return new Float32Array(vertices);
}
