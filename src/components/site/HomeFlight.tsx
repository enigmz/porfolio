"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three/webgpu";

const ROCKS = 560;

function scrollProgress() {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 1) return 0;
  return Math.min(1, Math.max(0, window.scrollY / max));
}

export default function HomeFlight() {
  const mountRef = useRef<HTMLDivElement>(null);
  const distRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGPURenderer | null = null;
    let disposed = false;
    let progress = 0;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05070c);
    scene.fog = new THREE.FogExp2(0x05070c, 0.018);

    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 240);

    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.4, 1.4, 18),
      new THREE.Vector3(1.8, 1.1, 4),
      new THREE.Vector3(-2.4, 1.8, -16),
      new THREE.Vector3(3.2, 0.6, -42),
      new THREE.Vector3(-1.6, 2.0, -72),
      new THREE.Vector3(1.2, 1.1, -108),
      new THREE.Vector3(0.2, 0.8, -148),
    ]);

    const camPos = new THREE.Vector3();
    const camTan = new THREE.Vector3();
    const look = new THREE.Vector3();
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const origin = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const normal = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const away = new THREE.Vector3();
    const up = new THREE.Vector3(0, 1, 0);

    scene.add(new THREE.AmbientLight(0x6b7c99, 0.55));
    const key = new THREE.DirectionalLight(0xe2e8f0, 1.6);
    key.position.set(8, 14, 6);
    scene.add(key);
    const cyan = new THREE.PointLight(0x5ce1ff, 90, 70);
    cyan.position.set(0, 4, 8);
    scene.add(cyan);
    const ember = new THREE.PointLight(0xfb923c, 70, 80);
    ember.position.set(0, 2, -140);
    scene.add(ember);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.09, 14, 96),
      new THREE.MeshStandardMaterial({
        color: 0x082f49,
        emissive: new THREE.Color(0x38bdf8),
        emissiveIntensity: 3.4,
        metalness: 0.2,
        roughness: 0.25,
      }),
    );
    ring.position.set(2.2, 1.4, 2);
    ring.rotation.y = 0.55;
    ring.rotation.x = -0.18;
    scene.add(ring);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        emissive: new THREE.Color(0x7dd3fc),
        emissiveIntensity: 2.8,
        metalness: 0.3,
        roughness: 0.2,
      }),
    );
    core.position.set(2.4, 1.5, 2);
    scene.add(core);

    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(1.1, 0.28, 120, 16),
      new THREE.MeshStandardMaterial({
        color: 0x1e1b4b,
        emissive: new THREE.Color(0x6366f1),
        emissiveIntensity: 1.6,
        metalness: 0.45,
        roughness: 0.3,
      }),
    );
    knot.position.set(-1.2, 1.4, -70);
    scene.add(knot);

    const star = new THREE.Mesh(
      new THREE.IcosahedronGeometry(2.4, 2),
      new THREE.MeshStandardMaterial({
        color: 0xffedd5,
        emissive: new THREE.Color(0xfdba74),
        emissiveIntensity: 2.2,
        metalness: 0.15,
        roughness: 0.4,
      }),
    );
    star.position.set(0.2, 0.9, -148);
    scene.add(star);

    const geometry = new THREE.IcosahedronGeometry(1, 0);
    const material = new THREE.MeshStandardMaterial({
      metalness: 0.55,
      roughness: 0.42,
    });
    const rocks = new THREE.InstancedMesh(geometry, material, ROCKS);
    rocks.frustumCulled = false;
    scene.add(rocks);

    type Rock = {
      x: number;
      y: number;
      z: number;
      nx: number;
      ny: number;
      nz: number;
      bx: number;
      by: number;
      bz: number;
      radius: number;
      angle: number;
      scale: number;
      spin: number;
      tilt: number;
    };
    const catalog: Rock[] = [];

    for (let i = 0; i < ROCKS; i += 1) {
      const t = Math.pow(Math.random(), 0.72) * 0.96 + 0.02;
      const radius = 3.4 + Math.random() * 14;
      const angle = Math.random() * Math.PI * 2;
      const scale = 0.12 + Math.random() * 0.55;
      path.getPointAt(t, origin);
      path.getTangentAt(t, tangent).normalize();
      normal.crossVectors(tangent, up).normalize();
      if (normal.lengthSq() < 0.001) normal.set(1, 0, 0);
      binormal.crossVectors(tangent, normal).normalize();
      catalog.push({
        x: origin.x,
        y: origin.y,
        z: origin.z,
        nx: normal.x,
        ny: normal.y,
        nz: normal.z,
        bx: binormal.x,
        by: binormal.y,
        bz: binormal.z,
        radius,
        angle,
        scale,
        spin: (Math.random() - 0.5) * 0.6,
        tilt: Math.random() * Math.PI,
      });
      color.setHSL(0.52 + Math.random() * 0.1, 0.25 + Math.random() * 0.25, 0.28 + Math.random() * 0.22);
      rocks.setColorAt(i, color);
    }
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;

    const place = (rock: Rock, time: number, focus: THREE.Vector3, out: THREE.Object3D) => {
      const wobble = reduce ? 0 : Math.sin(time * 0.35 + rock.tilt) * 0.35;
      const rad = rock.radius + wobble;
      out.position.set(
        rock.x + rock.nx * Math.cos(rock.angle) * rad + rock.bx * Math.sin(rock.angle) * rad,
        rock.y + rock.ny * Math.cos(rock.angle) * rad + rock.by * Math.sin(rock.angle) * rad,
        rock.z + rock.nz * Math.cos(rock.angle) * rad + rock.bz * Math.sin(rock.angle) * rad,
      );
      const dist = out.position.distanceTo(focus);
      if (dist < 3.4 && dist > 0.0001) {
        away.copy(out.position).sub(focus).divideScalar(dist);
        out.position.addScaledVector(away, (3.4 - dist) * 0.9);
      }
      out.rotation.set(rock.tilt + time * rock.spin, time * rock.spin * 0.7, rock.angle);
      out.scale.setScalar(rock.scale);
      out.updateMatrix();
    };

    const timer = new THREE.Timer();
    const repulsion = new THREE.Vector3();

    const onResize = () => {
      if (!renderer) return;
      const width = mount.clientWidth;
      const height = mount.clientHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    };

    const onPointer = (event: PointerEvent) => {
      mouse.tx = (event.clientX / window.innerWidth) * 2 - 1;
      mouse.ty = -(event.clientY / window.innerHeight) * 2 + 1;
    };

    const resizeObserver = new ResizeObserver(onResize);

    const init = async () => {
      renderer = new THREE.WebGPURenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      await renderer.init();
      if (disposed) {
        renderer.dispose();
        return;
      }
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.domElement.style.display = "block";
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      mount.appendChild(renderer.domElement);
      onResize();
      resizeObserver.observe(mount);
      window.addEventListener("pointermove", onPointer, { passive: true });

      renderer.setAnimationLoop(() => {
        if (document.hidden) return;
        timer.update();
        const time = timer.getElapsed();
        const target = reduce ? 0 : scrollProgress();
        progress += (target - progress) * (reduce ? 1 : 0.055);
        mouse.x += (mouse.tx - mouse.x) * 0.06;
        mouse.y += (mouse.ty - mouse.y) * 0.06;

        const t = THREE.MathUtils.clamp(progress, 0, 1);
        path.getPointAt(t, camPos);
        path.getTangentAt(t, camTan);
        look.copy(camPos).add(camTan);
        camera.position.copy(camPos);
        camera.position.x += mouse.x * 1.1;
        camera.position.y += mouse.y * 0.55;
        camera.lookAt(look);

        repulsion.copy(camPos).addScaledVector(camTan, 6);
        repulsion.x += mouse.x * 4;
        repulsion.y += mouse.y * 2;

        for (let i = 0; i < ROCKS; i += 1) {
          place(catalog[i], time, repulsion, dummy);
          rocks.setMatrixAt(i, dummy.matrix);
        }
        rocks.instanceMatrix.needsUpdate = true;

        ring.rotation.z = time * 0.08;
        core.rotation.y = time * 0.15;
        knot.rotation.x = time * 0.12;
        knot.rotation.y = time * 0.08;
        star.rotation.y = time * 0.05;

        cyan.position.copy(camPos).addScaledVector(camTan, 8);
        renderer?.render(scene, camera);

        if (distRef.current) {
          distRef.current.textContent = String(Math.round(t * 100)).padStart(2, "0");
        }
      });
    };

    void init().catch((error) => {
      console.error(error);
    });

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointer);
      if (renderer) {
        renderer.setAnimationLoop(null);
        renderer.domElement.remove();
        renderer.dispose();
      }
      geometry.dispose();
      material.dispose();
      rocks.dispose();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      core.geometry.dispose();
      (core.material as THREE.Material).dispose();
      knot.geometry.dispose();
      (knot.material as THREE.Material).dispose();
      star.geometry.dispose();
      (star.material as THREE.Material).dispose();
    };
  }, []);

  return (
    <div className="home-flight" aria-hidden>
      <div ref={mountRef} className="absolute inset-0" />
      <div className="home-flight-vignette" />
      <p className="home-flight-hud">
        Scroll to explore
        <span>
          DIST <span ref={distRef}>00</span> / 100
        </span>
      </p>
    </div>
  );
}
