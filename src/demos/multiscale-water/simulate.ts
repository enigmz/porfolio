/**
 * Realtime stand-in for Wretborn, Stomakhin & Batty 2026
 * “A unified multi-scale method for simulating two-phase immiscible flows”.
 *
 * Full two-field pressure projection is not viable in the browser here.
 * This keeps the paper’s visual model:
 *   1. massful particles (size independent of the grid)
 *   2. rasterized submerged phase fraction α
 *   3. classify stratified (grid-resolved sheet) vs dispersed (sub-grid spray)
 *   4. hybrid closure — FLIP lock when α is high, quadratic air drag when low
 */

export type SceneKind = "waterfall" | "geyser";

export type SimParams = {
  emitRate: number;
  dispersedThreshold: number;
  coupling: number;
  airDrag: number;
  wind: number;
};

export const CAPACITY = 11000;

export const CLIFF = {
  xMin: -3.35,
  xMax: 3.35,
  yMin: 0,
  yMax: 8.12,
  zMin: -5.4,
  zMax: 0.06,
};

export const POOL_Y = 0.3;
export const GEYSER_WELL = 0.55;

const NX = 20;
const NY = 32;
const NZ = 28;
const H = 0.46;
const ORIGIN_X = -4.6;
const ORIGIN_Y = -0.5;
const ORIGIN_Z = -5.8;
const CELL = NX * NY * NZ;
const GRAVITY = -9.4;
const MAX_LIFE = 14;

function idx(ix: number, iy: number, iz: number) {
  return ix + NX * (iy + NY * iz);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export class MultiscaleFlow {
  readonly px = new Float32Array(CAPACITY);
  readonly py = new Float32Array(CAPACITY);
  readonly pz = new Float32Array(CAPACITY);
  readonly vx = new Float32Array(CAPACITY);
  readonly vy = new Float32Array(CAPACITY);
  readonly vz = new Float32Array(CAPACITY);
  readonly radius = new Float32Array(CAPACITY);
  readonly life = new Float32Array(CAPACITY);
  readonly alive = new Uint8Array(CAPACITY);
  readonly dispersed = new Uint8Array(CAPACITY);

  readonly frac = new Float32Array(CELL);
  readonly mass = new Float32Array(CELL);
  readonly mx = new Float32Array(CELL);
  readonly my = new Float32Array(CELL);
  readonly mz = new Float32Array(CELL);
  readonly gx = new Float32Array(CELL);
  readonly gy = new Float32Array(CELL);
  readonly gz = new Float32Array(CELL);
  readonly ax = new Float32Array(CELL);
  readonly ay = new Float32Array(CELL);
  readonly az = new Float32Array(CELL);

  scene: SceneKind = "waterfall";
  time = 0;
  aliveCount = 0;
  stratifiedCount = 0;
  dispersedCount = 0;
  private cursor = 0;

  reset(scene: SceneKind) {
    this.scene = scene;
    this.time = 0;
    this.cursor = 0;
    this.alive.fill(0);
    this.frac.fill(0);
    this.ax.fill(0);
    this.ay.fill(0);
    this.az.fill(0);
    this.aliveCount = 0;
    this.stratifiedCount = 0;
    this.dispersedCount = 0;
    if (scene === "geyser") {
      for (let i = 0; i < 900; i += 1) this.seedPlume(i / 900);
      return;
    }
    for (let i = 0; i < 2200; i += 1) this.seedFall(i / 2200);
  }

  private seedFall(t: number) {
    const i = this.takeSlot();
    const drop = t * 8.05;
    const x = (hash(t * 91.7) - 0.5) * 2.05;
    const y = 8.2 - drop;
    const z = 0.22 + drop * 0.38 + (hash(t * 17.3) - 0.5) * 0.12;
    const speed = Math.sqrt(Math.max(0.4, 2 * 9.4 * drop));
    this.px[i] = x;
    this.py[i] = Math.max(POOL_Y + 0.05, y);
    this.pz[i] = z;
    this.vx[i] = (hash(t * 4.2) - 0.5) * 0.25;
    this.vy[i] = y <= POOL_Y + 0.2 ? 0 : -speed;
    this.vz[i] = 1.35 + Math.min(2.2, drop * 0.28);
    this.radius[i] = 0.062 + hash(t * 11.1) * 0.02;
    this.life[i] = t * 2.2;
    this.alive[i] = 1;
    this.dispersed[i] = drop > 3.2 && hash(t * 3.9) > 0.55 ? 1 : 0;
  }

  private seedPlume(t: number) {
    const i = this.takeSlot();
    const ang = t * 41.7;
    const height = 0.7 + t * 8.2;
    const spread = 0.08 + t * 1.35;
    this.px[i] = Math.cos(ang) * spread * (0.25 + hash(t * 8.1));
    this.py[i] = height;
    this.pz[i] = Math.sin(ang) * spread * (0.25 + hash(t * 5.4));
    this.vx[i] = Math.cos(ang) * (0.5 + t * 2.1);
    this.vy[i] = 12.2 - t * 5.4;
    this.vz[i] = Math.sin(ang) * (0.5 + t * 2.1);
    this.radius[i] = hash(t * 19) > 0.14 ? 0.04 + hash(t * 3) * 0.018 : 0.085;
    this.life[i] = t * 1.8;
    this.alive[i] = 1;
    this.dispersed[i] = t > 0.22 ? 1 : 0;
  }

  private takeSlot() {
    for (let n = 0; n < CAPACITY; n += 1) {
      const i = (this.cursor + n) % CAPACITY;
      if (!this.alive[i]) {
        this.cursor = (i + 1) % CAPACITY;
        return i;
      }
    }
    let oldest = 0;
    let best = -1;
    for (let i = 0; i < CAPACITY; i += 1) {
      if (this.life[i] > best) {
        best = this.life[i];
        oldest = i;
      }
    }
    return oldest;
  }

  step(dt: number, params: SimParams) {
    const clamped = Math.min(0.033, Math.max(0.004, dt));
    this.time += clamped;
    this.emit(clamped, params);
    this.rasterize();
    this.forces(clamped, params);
    this.integrate(clamped);
    this.classify(params.dispersedThreshold);
  }

  private spawn(burst = 0) {
    const i = this.takeSlot();
    this.alive[i] = 1;
    this.life[i] = 0;
    this.dispersed[i] = 0;

    if (this.scene === "waterfall") {
      const u = Math.random() + Math.random() - 1;
      this.px[i] = u * 1.12;
      this.py[i] = 8.22 + Math.random() * 0.08;
      this.pz[i] = 0.14 + Math.random() * 0.22;
      this.vx[i] = (Math.random() - 0.5) * 0.18;
      this.vy[i] = -0.55 - Math.random() * 0.25;
      this.vz[i] = 1.85 + Math.random() * 0.45;
      this.radius[i] = 0.058 + Math.random() * 0.022;
      return;
    }

    const ang = Math.random() * Math.PI * 2;
    const r = Math.random() ** 0.65 * 0.32;
    const pulse = burst > 0.2;
    const mixAir = Math.random() > 0.1;
    const speed = (pulse ? 13.5 : 6.2) + Math.random() * (pulse ? 4.2 : 1.6);
    this.px[i] = Math.cos(ang) * r;
    this.py[i] = 0.42 + Math.random() * 0.18;
    this.pz[i] = Math.sin(ang) * r;
    this.vx[i] = Math.cos(ang) * (0.6 + Math.random() * 1.4);
    this.vy[i] = speed;
    this.vz[i] = Math.sin(ang) * (0.6 + Math.random() * 1.4);
    this.radius[i] = mixAir ? 0.042 + Math.random() * 0.02 : 0.09 + Math.random() * 0.03;
  }

  private emit(dt: number, params: SimParams) {
    let rate = params.emitRate;
    if (this.scene === "geyser") {
      const phase = this.time % 3.4;
      rate *= phase < 1.45 ? 3.1 : 0.48;
    }
    const want = rate * dt;
    const n = (want | 0) + (Math.random() < want % 1 ? 1 : 0);
    const burst = this.scene === "geyser" ? (this.time % 3.4 < 1.45 ? 1 : 0) : 0;
    for (let k = 0; k < n; k += 1) this.spawn(burst);
  }

  private splat(x: number, y: number, z: number, amount: number, wx: number, wy: number, wz: number) {
    const gx = (x - ORIGIN_X) / H;
    const gy = (y - ORIGIN_Y) / H;
    const gz = (z - ORIGIN_Z) / H;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const z0 = Math.floor(gz);
    if (x0 < 0 || y0 < 0 || z0 < 0 || x0 >= NX - 1 || y0 >= NY - 1 || z0 >= NZ - 1) return;

    const fx = gx - x0;
    const fy = gy - y0;
    const fz = gz - z0;
    const add = (ix: number, iy: number, iz: number, w: number) => {
      if (w <= 1e-6) return;
      const i = idx(ix, iy, iz);
      this.frac[i] += amount * w;
      this.mass[i] += amount * w;
      this.mx[i] += wx * w;
      this.my[i] += wy * w;
      this.mz[i] += wz * w;
    };
    add(x0, y0, z0, (1 - fx) * (1 - fy) * (1 - fz));
    add(x0 + 1, y0, z0, fx * (1 - fy) * (1 - fz));
    add(x0, y0 + 1, z0, (1 - fx) * fy * (1 - fz));
    add(x0, y0, z0 + 1, (1 - fx) * (1 - fy) * fz);
    add(x0 + 1, y0 + 1, z0, fx * fy * (1 - fz));
    add(x0 + 1, y0, z0 + 1, fx * (1 - fy) * fz);
    add(x0, y0 + 1, z0 + 1, (1 - fx) * fy * fz);
    add(x0 + 1, y0 + 1, z0 + 1, fx * fy * fz);
  }

  private rasterize() {
    this.frac.fill(0);
    this.mass.fill(0);
    this.mx.fill(0);
    this.my.fill(0);
    this.mz.fill(0);

    const cellVol = H * H * H;
    for (let i = 0; i < CAPACITY; i += 1) {
      if (!this.alive[i]) continue;
      const vol = this.radius[i] ** 3 * 4.2;
      this.splat(this.px[i], this.py[i], this.pz[i], vol / cellVol, this.vx[i] * vol, this.vy[i] * vol, this.vz[i] * vol);
    }

    for (let i = 0; i < CELL; i += 1) {
      const m = this.mass[i];
      if (m > 1e-8) {
        this.gx[i] = this.mx[i] / m;
        this.gy[i] = this.my[i] / m;
        this.gz[i] = this.mz[i] / m;
      } else {
        this.gx[i] = 0;
        this.gy[i] = 0;
        this.gz[i] = 0;
      }
      this.frac[i] = clamp(this.frac[i], 0, 1.35);
    }
  }

  private sample(field: Float32Array, x: number, y: number, z: number) {
    const gx = (x - ORIGIN_X) / H;
    const gy = (y - ORIGIN_Y) / H;
    const gz = (z - ORIGIN_Z) / H;
    const x0 = clamp(Math.floor(gx), 0, NX - 2);
    const y0 = clamp(Math.floor(gy), 0, NY - 2);
    const z0 = clamp(Math.floor(gz), 0, NZ - 2);
    const fx = clamp(gx - x0, 0, 1);
    const fy = clamp(gy - y0, 0, 1);
    const fz = clamp(gz - z0, 0, 1);
    const c000 = field[idx(x0, y0, z0)];
    const c100 = field[idx(x0 + 1, y0, z0)];
    const c010 = field[idx(x0, y0 + 1, z0)];
    const c110 = field[idx(x0 + 1, y0 + 1, z0)];
    const c001 = field[idx(x0, y0, z0 + 1)];
    const c101 = field[idx(x0 + 1, y0, z0 + 1)];
    const c011 = field[idx(x0, y0 + 1, z0 + 1)];
    const c111 = field[idx(x0 + 1, y0 + 1, z0 + 1)];
    const c00 = lerp(c000, c100, fx);
    const c10 = lerp(c010, c110, fx);
    const c01 = lerp(c001, c101, fx);
    const c11 = lerp(c011, c111, fx);
    return lerp(lerp(c00, c10, fy), lerp(c01, c11, fy), fz);
  }

  private forces(dt: number, params: SimParams) {
    const wind = params.wind;
    for (let i = 0; i < CELL; i += 1) {
      const a = clamp(this.frac[i], 0, 1);
      this.ax[i] = lerp(this.ax[i], wind + this.gx[i] * a * 0.22, 0.18);
      this.ay[i] = lerp(this.ay[i], this.gy[i] * a * 0.28, 0.16);
      this.az[i] = lerp(this.az[i], this.gz[i] * a * 0.2, 0.16);
      this.ax[i] *= 0.985;
      this.ay[i] *= 0.985;
      this.az[i] *= 0.985;
    }

    const pic = clamp(params.coupling, 0, 1);
    const drag = params.airDrag;
    const thresh = params.dispersedThreshold;

    for (let i = 0; i < CAPACITY; i += 1) {
      if (!this.alive[i]) continue;
      const x = this.px[i];
      const y = this.py[i];
      const z = this.pz[i];
      const alpha = this.sample(this.frac, x, y, z);
      const ugx = this.sample(this.gx, x, y, z);
      const ugy = this.sample(this.gy, x, y, z);
      const ugz = this.sample(this.gz, x, y, z);
      const airx = this.sample(this.ax, x, y, z);
      const airy = this.sample(this.ay, x, y, z);
      const airz = this.sample(this.az, x, y, z);

      this.vy[i] += GRAVITY * dt;

      if (this.scene === "waterfall" && y > 7.4 && z < 1.1) {
        this.vz[i] = Math.max(this.vz[i], 1.7);
      }

      const stratified = alpha >= thresh;
      if (stratified) {
        const mix = 0.12 + pic * 0.42;
        this.vx[i] = lerp(this.vx[i], ugx, mix);
        this.vz[i] = lerp(this.vz[i], ugz, mix);
        if (this.scene === "waterfall" && y < 1.35) {
          this.vy[i] = lerp(this.vy[i], ugy, mix * 0.65);
          const pack = (alpha - 0.62) * 1.15;
          this.vx[i] -= (this.sample(this.frac, x + H, y, z) - this.sample(this.frac, x - H, y, z)) * pack;
          this.vz[i] -= (this.sample(this.frac, x, y, z + H) - this.sample(this.frac, x, y, z - H)) * pack;
        }
      } else {
        const rx = this.vx[i] - airx;
        const ry = this.vy[i] - airy;
        const rz = this.vz[i] - airz;
        const rel = Math.hypot(rx, ry, rz);
        const cd = drag * (0.12 + 0.55 * rel) * dt;
        this.vx[i] -= rx * cd;
        this.vy[i] -= ry * cd;
        this.vz[i] -= rz * cd;
        const n = hash(i * 17.13 + this.time * 9.1);
        this.vx[i] += (n - 0.5) * 1.8 * dt;
        this.vz[i] += (hash(i * 31.7 + this.time * 7.4) - 0.5) * 1.8 * dt;
      }
    }
  }

  private integrate(dt: number) {
    const cliff = CLIFF;
    for (let i = 0; i < CAPACITY; i += 1) {
      if (!this.alive[i]) continue;
      this.px[i] += this.vx[i] * dt;
      this.py[i] += this.vy[i] * dt;
      this.pz[i] += this.vz[i] * dt;
      this.life[i] += dt;

      if (this.scene === "waterfall") {
        const inside =
          this.px[i] > cliff.xMin &&
          this.px[i] < cliff.xMax &&
          this.py[i] < cliff.yMax &&
          this.py[i] > cliff.yMin &&
          this.pz[i] < cliff.zMax &&
          this.pz[i] > cliff.zMin;
        if (inside) {
          this.pz[i] = cliff.zMax + 0.08;
          this.vz[i] = Math.max(Math.abs(this.vz[i]) * 0.4, 1.2);
          if (this.py[i] > cliff.yMax - 0.2) {
            this.py[i] = cliff.yMax + 0.05;
          }
        }
        if (this.py[i] < POOL_Y) {
          this.py[i] = POOL_Y;
          this.vy[i] *= -0.12;
          this.vx[i] *= 0.78;
          this.vz[i] *= 0.55;
          if (Math.abs(this.vy[i]) < 0.4) this.vy[i] = 0;
          if (this.life[i] > 6.5) this.alive[i] = 0;
        }
      } else if (this.py[i] < 0.08 && this.vy[i] < 0) {
        this.alive[i] = 0;
        continue;
      }

      if (
        this.life[i] > MAX_LIFE ||
        this.py[i] < -0.6 ||
        this.py[i] > 16 ||
        Math.abs(this.px[i]) > 9 ||
        this.pz[i] > 14 ||
        this.pz[i] < -7
      ) {
        this.alive[i] = 0;
      }
    }
  }

  private classify(threshold: number) {
    let alive = 0;
    let stratified = 0;
    let dispersed = 0;
    for (let i = 0; i < CAPACITY; i += 1) {
      if (!this.alive[i]) {
        this.dispersed[i] = 0;
        continue;
      }
      alive += 1;
      const alpha = this.sample(this.frac, this.px[i], this.py[i], this.pz[i]);
      const isDispersed = alpha < threshold;
      this.dispersed[i] = isDispersed ? 1 : 0;
      if (isDispersed) dispersed += 1;
      else stratified += 1;
    }
    this.aliveCount = alive;
    this.stratifiedCount = stratified;
    this.dispersedCount = dispersed;
  }
}
