import RAPIER from '@dimforge/rapier3d-compat';
import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import {
  appearanceFactor,
  createCellHullVertices,
  frustumHalfSize,
  laneOffset,
  seededRandom,
  type Lane,
} from './geometry';
import type { SceneSettings } from './settings';

export interface CellData {
  x: number;
  y: number;
  z: number;
  scale: number;
  rx?: number;
  ry?: number;
  rz?: number;
  phase: number;
  pace: number;
  tint?: number;
  spin?: number;
  lane?: Lane;
}

interface Pose {
  position: Vector3;
  rotation: Quaternion;
}

export interface PhysicsRecord {
  body: RAPIER.RigidBody;
  data: CellData;
  kind: 'hero' | 'cell' | 'small';
  collider: RAPIER.Collider | null;
  active: boolean;
  scale: number;
  colliderScale: number;
  previous: Pose;
  current: Pose;
  rendered: Pose;
  aimSeed: number;
  hasHitHero: boolean;
  aimOffset: { x: number; y: number };
  targetHero: boolean;
  lastHit: number;
  passedHero: boolean;
}

const FIXED_TIMESTEP = 1 / 90;
let rapierInitPromise: Promise<void> | null = null;

export function initPhysicsEngine(): Promise<void> {
  if (!rapierInitPromise) {
    rapierInitPromise = RAPIER.init();
  }
  return rapierInitPromise;
}

function createPose(): Pose {
  return { position: new Vector3(), rotation: new Quaternion() };
}

function syncPoseFromBody(record: PhysicsRecord, pose: Pose) {
  const translation = record.body.translation();
  const rotation = record.body.rotation();
  pose.position.set(translation.x, translation.y, translation.z);
  pose.rotation.set(rotation.x, rotation.y, rotation.z, rotation.w);
}

/**
 * Rapier3D physics simulation for the hero red blood cell, streaming RBCs,
 * and background micro-cells with collision response and spring-damped hero return.
 */
export class BloodPhysics {
  settings: SceneSettings;
  aspect: number;
  random = seededRandom(1938);
  world: RAPIER.World;
  events: RAPIER.EventQueue;
  colliderRecords = new Map<number, PhysicsRecord>();
  accumulator = 0;
  time = 0;
  recycleCount = 0;
  heroHitCount = 0;
  heroLargeHitCount = 0;
  impactPulse = 0;
  heroAnchor = { x: 0, y: 0, z: 1.8 };
  heroRestRotation = new Quaternion();
  heroRotationError = new Quaternion();
  heroInverseRotation = new Quaternion();
  lastSpread: number;

  hero: PhysicsRecord;
  cells: PhysicsRecord[];
  smallCells: PhysicsRecord[];
  records: PhysicsRecord[];

  private tempLinDelta = new Vector3();
  private tempAngDelta = new Vector3();
  private tempPrevLin = new Vector3();
  private tempPrevAng = new Vector3();

  constructor(settings: SceneSettings, cellData: CellData[], smallData: CellData[], aspect = 16 / 9) {
    this.settings = settings;
    this.aspect = aspect;
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    this.world.timestep = FIXED_TIMESTEP;
    this.world.numSolverIterations = 6;
    this.world.maxCcdSubsteps = 4;
    this.events = new RAPIER.EventQueue(true);
    this.lastSpread = settings.flow.spread;

    this.hero = this.createBody({ x: 0, y: 0, z: 1.8, scale: 1, phase: 0, pace: 1 }, 'hero');
    this.cells = cellData.map((data, index) => this.createBody(data, 'cell', index));
    this.smallCells = smallData.map((data, index) => this.createBody(data, 'small', index));
    this.records = [...this.cells, ...this.smallCells];

    this.sync('all');
    for (const record of this.records) {
      this.setFlowVelocity(record);
      this.snap(record);
    }
  }

  private createBody(data: CellData, kind: 'hero' | 'cell' | 'small', index = 0): PhysicsRecord {
    const isHero = kind === 'hero';
    const rotation = new Quaternion().setFromEuler(
      new Euler(data.rx ?? data.phase, data.ry ?? data.phase * 0.7, data.rz ?? data.phase),
    );
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(data.x * this.settings.flow.spread, data.y * this.settings.flow.spread, data.z)
      .setRotation(rotation)
      .setCanSleep(false)
      .setCcdEnabled(true)
      .setAngularDamping(isHero ? 0 : 0.22)
      .setLinearDamping(0);

    return {
      body: this.world.createRigidBody(bodyDesc),
      data,
      kind,
      collider: null,
      active: true,
      scale: 1,
      colliderScale: 0,
      previous: createPose(),
      current: createPose(),
      rendered: createPose(),
      aimSeed: seededRandom(index * 119 + 37)(),
      hasHitHero: false,
      aimOffset: {
        x: Math.cos(data.phase * 1.7) * 0.95,
        y: Math.sin(data.phase * 1.7) * 0.7,
      },
      targetHero: false,
      lastHit: -10,
      passedHero: Boolean(data.lane && data.z > 3.3),
    };
  }

  private snap(record: PhysicsRecord) {
    syncPoseFromBody(record, record.current);
    record.previous.position.copy(record.current.position);
    record.previous.rotation.copy(record.current.rotation);
    record.rendered.position.copy(record.current.position);
    record.rendered.rotation.copy(record.current.rotation);
  }

  private isPeripheral(record: PhysicsRecord): boolean {
    return Boolean(record.data.lane && record.data.lane.coverage < this.settings.flow.edgeCoverage);
  }

  setAspect(aspect: number) {
    this.aspect = Math.max(0.1, aspect);
  }

  distribute() {
    for (const record of this.records) {
      if (!record.data.lane || !record.active) continue;
      const pos = record.body.translation();
      const target = this.streamPosition(record, pos.z);
      record.body.setTranslation(target, true);
      this.setFlowVelocity(record);
      this.snap(record);
    }
  }

  private streamPosition(record: PhysicsRecord, z: number) {
    const { flow, camera, cell } = this.settings;
    if (record.targetHero && z < this.heroAnchor.z - 1) {
      const dir = MathUtils.degToRad(flow.direction);
      const dz = this.heroAnchor.z - z;
      return {
        x: this.heroAnchor.x + record.aimOffset.x - Math.cos(dir) * dz * 0.09,
        y: this.heroAnchor.y + record.aimOffset.y - Math.sin(dir) * dz * 0.09,
        z,
      };
    }

    const lane = record.data.lane!;
    const offset = laneOffset(
      lane,
      this.time,
      flow,
      this.isPeripheral(record) || record.hasHitHero || record.passedHero,
    );
    const frustum = frustumHalfSize(camera, this.aspect, z);
    const push = MathUtils.smoothstep(z, 2, 12) * cell.radius * record.scale * 1.35;
    return {
      x: offset.x * frustum.width + Math.sign(lane.outerX) * push,
      y: offset.y * frustum.height + Math.sign(lane.outerY) * push,
      z,
    };
  }

  private scaleFor(record: PhysicsRecord): number {
    const { flow, particles } = this.settings;
    if (record.kind === 'hero') return flow.heroScale;
    if (record.kind === 'small') return record.data.scale * particles.smallSize;
    return record.data.scale * (1 + ((record.data.tint ?? 0.5) - 0.5) * flow.sizeVariation);
  }

  private updateShape(record: PhysicsRecord, scale: number) {
    const vertices = createCellHullVertices(this.settings.cell, Math.max(Math.min(record.scale, 0.015), scale));
    if (record.collider) {
      record.collider.setShape(new RAPIER.ConvexPolyhedron(vertices));
    } else {
      const desc = RAPIER.ColliderDesc.convexHull(vertices);
      if (!desc) throw new Error('Could not create a cell collision hull');
      record.collider = this.world.createCollider(desc, record.body);
      this.colliderRecords.set(record.collider.handle, record);
      if (record.kind === 'hero') {
        record.collider.setActiveEvents(RAPIER.ActiveEvents.COLLISION_EVENTS);
      }
    }

    record.colliderScale = scale;
    record.collider.setMass(record.kind === 'hero' ? this.settings.physics.heroMass : Math.max(0.003, scale ** 3));
    record.collider.setContactSkin(Math.min(0.012, this.settings.cell.radius * scale * 0.008));
    this.applyContactSettings(record);
  }

  private applyContactSettings(record: PhysicsRecord) {
    if (!record.collider) return;
    const { physics } = this.settings;
    record.collider.setRestitution(physics.restitution);
    record.collider.setFriction(physics.friction);
    record.collider.setSensor(!physics.enabled || (record.kind === 'hero' && !physics.heroCollisions));
  }

  sync(changeKey: string) {
    const { flow, physics, particles } = this.settings;
    const rebuildHull =
      changeKey === 'all' ||
      [
        'cell.radius',
        'cell.thickness',
        'cell.dent',
        'cell.rim',
        'cell.asymmetry',
        'flow.heroScale',
        'flow.sizeVariation',
        'particles.smallSize',
      ].includes(changeKey);
    const spreadRatio = flow.spread / this.lastSpread;

    for (const record of [this.hero, ...this.records]) {
      const isActive =
        record.kind === 'hero' ||
        (!flow.single &&
          (record.kind === 'cell'
            ? this.cells.indexOf(record) < flow.count
            : this.smallCells.indexOf(record) < particles.smallCount));
      if (isActive && !record.active) this.recycle(record);
      record.active = isActive;
      record.body.setEnabled(isActive);

      if (record.kind !== 'hero' && spreadRatio !== 1 && !record.data.lane) {
        const pos = record.body.translation();
        record.body.setTranslation({ x: pos.x * spreadRatio, y: pos.y * spreadRatio, z: pos.z }, true);
        this.snap(record);
      }

      record.scale = this.scaleFor(record);
      record.targetHero =
        record.kind === 'cell' &&
        !record.hasHitHero &&
        !record.passedHero &&
        !this.isPeripheral(record) &&
        record.aimSeed < physics.heroTargeting;

      if (rebuildHull || !record.collider) {
        const factor =
          record.kind === 'hero' ? 1 : appearanceFactor(record.body.translation().z, physics.appearance);
        this.updateShape(record, record.scale * Math.max(0.015, factor));
      }
      this.applyContactSettings(record);
    }

    this.lastSpread = flow.spread;
    const anchor = { x: 0, y: 0, z: 1.8 };
    const resetHero =
      changeKey === 'all' || changeKey === 'flow.single' || changeKey.startsWith('flow.heroTilt');
    this.heroAnchor = anchor;
    this.heroRestRotation.setFromEuler(
      new Euler(
        MathUtils.degToRad(flow.heroTiltX),
        MathUtils.degToRad(flow.heroTiltY),
        MathUtils.degToRad(flow.heroTiltZ),
      ),
    );

    if (resetHero) {
      this.hero.body.setTranslation(anchor, true);
      this.hero.body.setRotation(this.heroRestRotation, true);
      this.hero.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      this.hero.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
      this.snap(this.hero);
    }

    if (changeKey === 'physics.heroMass' && this.hero.collider) {
      this.hero.collider.setMass(physics.heroMass);
    }
  }

  private restoreHero() {
    const { heroReturn, heroDamping } = this.settings.physics;
    const body = this.hero.body;
    const pos = body.translation();
    const lin = body.linvel();
    const rot = body.rotation();
    const ang = body.angvel();

    const dx = this.heroAnchor.x - pos.x;
    const dy = this.heroAnchor.y - pos.y;
    const dz = this.heroAnchor.z - pos.z;

    this.heroInverseRotation.set(rot.x, rot.y, rot.z, rot.w).invert();
    const err = this.heroRotationError.copy(this.heroRestRotation).multiply(this.heroInverseRotation).normalize();
    if (err.w < 0) err.set(-err.x, -err.y, -err.z, -err.w);

    const vecLen = Math.hypot(err.x, err.y, err.z);
    const angle = 2 * Math.atan2(vecLen, err.w);
    const axisScale = vecLen > 1e-8 ? angle / vecLen : 2;

    if (
      Math.hypot(dx, dy, dz) < 15e-5 &&
      angle < 15e-5 &&
      Math.hypot(lin.x, lin.y, lin.z) < 0.001 &&
      Math.hypot(ang.x, ang.y, ang.z) < 0.001
    ) {
      body.setTranslation(this.heroAnchor, false);
      body.setRotation(this.heroRestRotation, false);
      body.setLinvel({ x: 0, y: 0, z: 0 }, false);
      body.setAngvel({ x: 0, y: 0, z: 0 }, false);
      return;
    }

    const stiffness = heroReturn * heroReturn;
    const damping = 2 * heroDamping * heroReturn;
    body.setLinvel(
      {
        x: lin.x + (dx * stiffness - lin.x * damping) * FIXED_TIMESTEP,
        y: lin.y + (dy * stiffness - lin.y * damping) * FIXED_TIMESTEP,
        z: lin.z + (dz * stiffness - lin.z * damping) * FIXED_TIMESTEP,
      },
      true,
    );
    body.setAngvel(
      {
        x: ang.x + (err.x * axisScale * stiffness - ang.x * damping) * FIXED_TIMESTEP,
        y: ang.y + (err.y * axisScale * stiffness - ang.y * damping) * FIXED_TIMESTEP,
        z: ang.z + (err.z * axisScale * stiffness - ang.z * damping) * FIXED_TIMESTEP,
      },
      true,
    );
  }

  private flowVelocity(record: PhysicsRecord) {
    const { flow, particles } = this.settings;
    const isSmall = record.kind === 'small';
    const speedZ = (isSmall ? particles.smallSpeed : flow.speed) * 3.6 * record.data.pace;
    const dir = MathUtils.degToRad(flow.direction);
    const phase = record.data.phase;
    const swirl = flow.swirl;
    const turb = isSmall ? particles.turbulence * 0.3 : flow.turbulence;
    const pos = record.body.translation();

    const pullX = Math.max(0, Math.abs(pos.x) - 10 * flow.spread) * -Math.sign(pos.x) * 0.65;
    const pullY = Math.max(0, Math.abs(pos.y) - 7 * flow.spread) * -Math.sign(pos.y) * 0.65;

    const vel = {
      x:
        Math.cos(dir) * speedZ * 0.09 +
        Math.sin(this.time * 0.4 + phase) * swirl * 0.42 +
        Math.sin(this.time * 0.8 + phase * 2) * turb * 0.2 +
        pullX,
      y:
        Math.sin(dir) * speedZ * 0.09 +
        Math.cos(this.time * 0.32 + phase) * swirl * 0.3 +
        Math.cos(this.time * 0.7 + phase * 2) * turb * 0.16 +
        pullY,
      z: speedZ,
    };

    if (record.data.lane && !record.targetHero && speedZ > 0.01) {
      const lane = record.data.lane;
      const offset = laneOffset(
        lane,
        this.time,
        flow,
        this.isPeripheral(record) || record.hasHitHero || record.passedHero,
      );
      const frustum = frustumHalfSize(this.settings.camera, this.aspect, pos.z);
      const target = this.streamPosition(record, pos.z);
      const s = MathUtils.clamp((pos.z - 2) / 10, 0, 1);
      const pushDeriv = ((6 * s * (1 - s)) / 10) * speedZ * this.settings.cell.radius * record.scale * 1.35;

      return {
        x:
          offset.dx * frustum.width -
          offset.x * frustum.tangent * this.aspect * speedZ +
          (target.x - pos.x) * 0.55 +
          Math.sign(lane.outerX) * pushDeriv,
        y:
          offset.dy * frustum.height -
          offset.y * frustum.tangent * speedZ +
          (target.y - pos.y) * 0.55 +
          Math.sign(lane.outerY) * pushDeriv,
        z: speedZ * (1 + Math.sin(this.time * 0.29 + phase) * flow.chaos * 0.14),
      };
    }

    if (record.targetHero && speedZ > 0.01 && pos.z < this.heroAnchor.z - 0.5) {
      const heroPos = this.hero.body.translation();
      const tti = Math.max((heroPos.z - pos.z) / speedZ, 0.4);
      const vx = (heroPos.x + record.aimOffset.x - pos.x) / tti;
      const vy = (heroPos.y + record.aimOffset.y - pos.y) / tti;
      vel.x = MathUtils.lerp(vel.x, MathUtils.clamp(vx, -speedZ * 0.8, speedZ * 0.8), 0.92);
      vel.y = MathUtils.lerp(vel.y, MathUtils.clamp(vy, -speedZ * 0.8, speedZ * 0.8), 0.92);
    }

    return vel;
  }

  private setFlowVelocity(record: PhysicsRecord) {
    record.body.setLinvel(this.flowVelocity(record), true);
    const rotRate = record.kind === 'small' ? this.settings.particles.smallRotation : this.settings.flow.rotation;
    const phase = record.data.phase;
    record.body.setAngvel(
      {
        x: Math.sin(phase) * rotRate,
        y: Math.cos(phase) * rotRate * 0.7,
        z: Math.sin(phase * 2) * rotRate * 0.55,
      },
      true,
    );
  }

  private recycle(record: PhysicsRecord) {
    const { flow } = this.settings;
    const rand = this.random;
    record.hasHitHero = false;
    record.passedHero = false;
    record.targetHero =
      record.kind === 'cell' && !this.isPeripheral(record) && record.aimSeed < this.settings.physics.heroTargeting;

    const z = -58 - rand() * 5;
    const dir = MathUtils.degToRad(flow.direction);
    const dz = this.heroAnchor.z - z;
    const angle = rand() * Math.PI * 2;
    const rad = this.settings.cell.radius * flow.heroScale * (0.25 + rand() * 0.55);
    record.aimOffset.x = Math.cos(angle) * rad;
    record.aimOffset.y = Math.sin(angle) * rad * 0.8;

    const fallbackX =
      this.heroAnchor.x +
      (record.targetHero ? record.aimOffset.x + (rand() - 0.5) : (rand() - 0.5) * 23 * flow.spread) -
      (record.targetHero ? Math.cos(dir) * dz * 0.09 : 0);
    const fallbackY =
      this.heroAnchor.y +
      (record.targetHero ? record.aimOffset.y + (rand() - 0.5) : (rand() - 0.5) * 15 * flow.spread) -
      (record.targetHero ? Math.sin(dir) * dz * 0.09 : 0);

    record.body.setTranslation(
      record.data.lane ? this.streamPosition(record, z) : { x: fallbackX, y: fallbackY, z },
      true,
    );
    record.body.setRotation(
      new Quaternion().setFromEuler(new Euler(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI)),
      true,
    );
    this.setFlowVelocity(record);
    this.snap(record);
    this.recycleCount++;
  }

  private tick() {
    const { physics, flow, particles } = this.settings;
    const dragAlpha = 1 - Math.exp(-physics.drag * FIXED_TIMESTEP);
    const angAlpha = 1 - Math.exp(-0.55 * FIXED_TIMESTEP);

    this.restoreHero();
    const prevHeroLin = this.hero.body.linvel();
    const prevHeroAng = this.hero.body.angvel();
    this.tempPrevLin.set(prevHeroLin.x, prevHeroLin.y, prevHeroLin.z);
    this.tempPrevAng.set(prevHeroAng.x, prevHeroAng.y, prevHeroAng.z);

    this.hero.previous.position.copy(this.hero.current.position);
    this.hero.previous.rotation.copy(this.hero.current.rotation);

    for (const record of this.records) {
      if (!record.active) continue;
      const pos = record.body.translation();
      const frustum = frustumHalfSize(this.settings.camera, this.aspect, pos.z);
      if (record.data.lane && pos.z > this.heroAnchor.z + 1.5) {
        record.passedHero = true;
        record.targetHero = false;
      }

      if (
        pos.z > 20 + this.settings.cell.radius * record.scale ||
        Math.abs(pos.x) > Math.max(40, frustum.width * 1.6) ||
        Math.abs(pos.y) > Math.max(30, frustum.height * 1.6)
      ) {
        this.recycle(record);
      }

      record.previous.position.copy(record.current.position);
      record.previous.rotation.copy(record.current.rotation);

      const lin = record.body.linvel();
      const targetVel = this.flowVelocity(record);
      record.body.setLinvel(
        {
          x: MathUtils.lerp(lin.x, targetVel.x, dragAlpha),
          y: MathUtils.lerp(lin.y, targetVel.y, dragAlpha),
          z: MathUtils.lerp(lin.z, targetVel.z, dragAlpha),
        },
        true,
      );

      const ang = record.body.angvel();
      const rotRate = record.kind === 'small' ? particles.smallRotation : flow.rotation;
      const phase = record.data.phase;
      record.body.setAngvel(
        {
          x: MathUtils.lerp(ang.x, Math.sin(phase) * rotRate, angAlpha),
          y: MathUtils.lerp(ang.y, Math.cos(phase) * rotRate * 0.7, angAlpha),
          z: MathUtils.lerp(ang.z, Math.sin(phase * 2) * rotRate * 0.55, angAlpha),
        },
        true,
      );

      const factor = appearanceFactor(record.body.translation().z, physics.appearance);
      const targetScale = record.scale * Math.max(0.015, factor);
      if (
        Math.abs(targetScale - record.colliderScale) > Math.max(0.001, record.scale * 0.045) ||
        (factor === 1 && record.colliderScale !== record.scale)
      ) {
        this.updateShape(record, targetScale);
      }
    }

    this.impactPulse *= Math.exp(-0.042222222222222223);
    this.world.step(this.events);

    let hitHero = false;
    const heroHandle = this.hero.collider?.handle;
    this.events.drainCollisionEvents((handleA, handleB, started) => {
      if (!started || !physics.enabled || !physics.heroCollisions || heroHandle === undefined) return;
      const otherHandle = handleA === heroHandle ? handleB : handleB === heroHandle ? handleA : -1;
      const other = this.colliderRecords.get(otherHandle);
      if (!other || other.kind === 'hero' || this.time - other.lastHit < 0.5) return;
      other.hasHitHero = true;
      other.targetHero = false;
      other.lastHit = this.time;
      this.heroHitCount++;
      if (other.kind === 'cell') this.heroLargeHitCount++;
      hitHero = true;
    });

    if (hitHero) {
      const nextLin = this.hero.body.linvel();
      const nextAng = this.hero.body.angvel();
      const scale = physics.heroImpact;
      this.tempLinDelta
        .set(nextLin.x - this.tempPrevLin.x, nextLin.y - this.tempPrevLin.y, nextLin.z - this.tempPrevLin.z)
        .multiplyScalar(scale);
      this.tempAngDelta
        .set(nextAng.x - this.tempPrevAng.x, nextAng.y - this.tempPrevAng.y, nextAng.z - this.tempPrevAng.z)
        .multiplyScalar(scale);

      this.impactPulse = Math.min(
        1,
        Math.max(this.impactPulse, this.tempLinDelta.length() * 2 + this.tempAngDelta.length()),
      );
      this.tempLinDelta.add(this.tempPrevLin).clampLength(0, 2.5);
      this.tempAngDelta.add(this.tempPrevAng).clampLength(0, 2.2);
      this.hero.body.setLinvel(this.tempLinDelta, true);
      this.hero.body.setAngvel(this.tempAngDelta, true);
    }

    this.time += FIXED_TIMESTEP;
    syncPoseFromBody(this.hero, this.hero.current);
    for (const record of this.records) {
      if (record.active) syncPoseFromBody(record, record.current);
    }
  }

  step(deltaSeconds: number) {
    this.accumulator += Math.min(Math.max(deltaSeconds, 0), 0.1);
    while (this.accumulator + 1e-10 >= FIXED_TIMESTEP) {
      this.tick();
      this.accumulator = Math.max(0, this.accumulator - FIXED_TIMESTEP);
    }

    const alpha = this.accumulator / FIXED_TIMESTEP;
    for (const record of [this.hero, ...this.records]) {
      if (!record.active) continue;
      record.rendered.position.lerpVectors(record.previous.position, record.current.position, alpha);
      record.rendered.rotation.slerpQuaternions(record.previous.rotation, record.current.rotation, alpha);
    }
  }

  dispose() {
    this.events.free();
    this.world.free();
  }
}
