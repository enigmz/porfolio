"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const TRAIL = 10;
const VERT = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;
const FRAG = `
precision highp float;
uniform vec2 uTrail[${TRAIL}];
uniform float uSize[${TRAIL}];
uniform vec2 uRes;
uniform float uTime;
uniform float uAlpha;

void main() {
  vec2 p = gl_FragCoord.xy;
  p.y = uRes.y - p.y;

  float field = 0.0;
  for (int i = 0; i < ${TRAIL}; i++) {
    vec2 d = p - uTrail[i];
    float r = uSize[i];
    field += (r * r) / (dot(d, d) + 18.0);
  }

  field *= 1.0 + 0.04 * sin(uTime * 2.8 + field * 10.0);

  float blob = smoothstep(0.45, 1.05, field);
  float rim = smoothstep(0.32, 0.52, field) * (1.0 - smoothstep(0.78, 1.25, field));
  vec3 core = vec3(0.78, 0.96, 1.0);
  vec3 gold = vec3(1.0, 0.84, 0.46);
  vec3 col = mix(gold, core, blob);
  float alpha = (blob * 0.28 + rim * 0.7) * uAlpha;
  gl_FragColor = vec4(col * alpha, alpha);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function hotTarget(node: EventTarget | null) {
  if (!(node instanceof Element)) return false;
  return Boolean(
    node.closest(
      "a, button, label, summary, input, select, textarea, [role='button'], [role='link']",
    ),
  );
}

export default function LiquidCursor() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pathname = usePathname();
  const disabled = pathname.startsWith("/three/planet-coaster");

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || disabled) {
      document.documentElement.classList.remove("liquid-cursor-on");
      return;
    }

    const fine = window.matchMedia("(pointer: fine)");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fine.matches || reduce.matches) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
    });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uTrail = gl.getUniformLocation(program, "uTrail[0]");
    const uSize = gl.getUniformLocation(program, "uSize[0]");
    const uRes = gl.getUniformLocation(program, "uRes");
    const uTime = gl.getUniformLocation(program, "uTime");
    const uAlpha = gl.getUniformLocation(program, "uAlpha");

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const trail = Array.from({ length: TRAIL }, () => ({ x: 0, y: 0 }));
    const sizes = new Float32Array(TRAIL);
    const points = new Float32Array(TRAIL * 2);
    const mouse = { x: 0, y: 0, hot: false, inside: false, seeded: false };
    let alpha = 0;
    let hover = 0;
    let frame = 0;
    let running = true;

    const root = document.documentElement;
    root.classList.add("liquid-cursor-on");

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(uRes, canvas.width, canvas.height);
    };

    const onMove = (event: PointerEvent) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      mouse.x = event.clientX * dpr;
      mouse.y = event.clientY * dpr;
      mouse.hot = hotTarget(event.target);
      mouse.inside = true;
      if (!mouse.seeded) {
        for (const point of trail) {
          point.x = mouse.x;
          point.y = mouse.y;
        }
        mouse.seeded = true;
      }
    };

    const onLeave = () => {
      mouse.inside = false;
      mouse.hot = false;
    };

    const tick = (now: number) => {
      if (!running) return;
      frame = requestAnimationFrame(tick);

      const targetHover = mouse.hot ? 1 : 0;
      hover += (targetHover - hover) * 0.12;
      const targetAlpha = mouse.inside && mouse.seeded ? 1 : 0;
      alpha += (targetAlpha - alpha) * 0.12;
      if (alpha < 0.004 && !mouse.inside) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return;
      }

      const follow = 0.28 + hover * 0.06;
      trail[0].x += (mouse.x - trail[0].x) * follow;
      trail[0].y += (mouse.y - trail[0].y) * follow;
      for (let i = 1; i < TRAIL; i += 1) {
        const lag = 0.36 - i * 0.012;
        trail[i].x += (trail[i - 1].x - trail[i].x) * lag;
        trail[i].y += (trail[i - 1].y - trail[i].y) * lag;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const head = (7 + hover * 2) * dpr;
      for (let i = 0; i < TRAIL; i += 1) {
        const t = i / (TRAIL - 1);
        points[i * 2] = trail[i].x;
        points[i * 2 + 1] = trail[i].y;
        sizes[i] = (head * (1 - t * 0.55) + 1.5 * dpr) * alpha;
      }

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2fv(uTrail, points);
      gl.uniform1fv(uSize, sizes);
      gl.uniform1f(uTime, now * 0.001);
      gl.uniform1f(uAlpha, alpha);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    frame = requestAnimationFrame(tick);

    return () => {
      running = false;
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", onLeave);
      root.classList.remove("liquid-cursor-on");
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buffer);
    };
  }, [disabled]);

  if (disabled) return null;

  return (
    <canvas
      ref={canvasRef}
      className="liquid-cursor"
      aria-hidden
      tabIndex={-1}
    />
  );
}
