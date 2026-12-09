"use client";

import { useEffect, useRef } from "react";

/**
 * Smoky cursor trail: a soft white core with a #D9FF3F glow that drifts and fades.
 *
 * How it works: a small off-screen buffer (a quarter of the screen size) keeps the
 * trail from frame to frame. Each frame the buffer is pushed along a slowly moving
 * swirl field, faded a little, and the latest mouse movement is painted into it as
 * a soft capsule. A second pass draws the buffer onto a full-screen canvas.
 *
 * The canvas ignores the mouse (pointer-events: none), so clicks and text selection
 * are untouched. It is off on touch screens and when reduced motion is requested,
 * and it stops drawing when the mouse has been still for a few seconds.
 */

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

const SIM = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uRes;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uRadius;
uniform float uStrength;
uniform float uTime;
uniform float uDt;

float hash(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float field(vec2 p) {
  return vnoise(p) * 0.6 + vnoise(p * 2.3 + 11.7) * 0.4;
}
// Swirl direction: rotated gradient of a scalar field, so the smoke curls instead of spreading out.
vec2 swirl(vec2 p) {
  float e = 0.05;
  float dx = field(p + vec2(e, 0.0)) - field(p - vec2(e, 0.0));
  float dy = field(p + vec2(0.0, e)) - field(p - vec2(0.0, e));
  return vec2(dy, -dx) / (2.0 * e);
}

void main() {
  float aspect = uRes.x / uRes.y;
  vec2 q = vec2(vUv.x * aspect, vUv.y);

  vec2 s1 = swirl(q * 2.5 + vec2(uTime * 0.07, uTime * 0.05));
  vec2 s2 = swirl(q * 5.0 - vec2(uTime * 0.05, uTime * 0.08));
  vec2 a = vUv - vec2(s1.x / aspect, s1.y) * uDt * 0.07;
  vec2 b = vUv - vec2(s2.x / aspect, s2.y) * uDt * 0.12;
  vec4 c = 0.5 * (texture2D(uPrev, a) + texture2D(uPrev, b));

  // fade: mostly proportional, plus a small constant so it always reaches zero
  c = max(c * (1.0 - uDt * 1.8) - uDt * 0.35, 0.0);

  // paint the latest movement as a soft capsule from the previous to the current point
  vec2 pa = q - uFrom;
  vec2 ba = uTo - uFrom;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  float d = length(pa - ba * h);
  float glow = smoothstep(uRadius, 0.0, d);
  float core = pow(glow, 5.0);
  c.r = max(c.r, glow * uStrength);
  c.g = max(c.g, core * uStrength);

  gl_FragColor = c;
}`;

const SHOW = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec3 uGlow;
uniform vec3 uCore;
uniform float uMaxAlpha;
void main() {
  vec4 c = texture2D(uTex, vUv);
  float a = clamp(c.r * 0.85 + c.g, 0.0, 1.0) * uMaxAlpha;
  vec3 col = mix(uGlow, uCore, clamp(c.g * 1.6, 0.0, 1.0));
  gl_FragColor = vec4(col * a, a);
}`;

const DARK = { glow: [0xd9 / 255, 1, 0x3f / 255], core: [1, 1, 1], alpha: 0.9 };
const LIGHT = { glow: [0xb5 / 255, 0xd6 / 255, 0x1a / 255], core: [0x4d / 255, 0x6b / 255, 0], alpha: 0.8 };
const SIM_SCALE = 0.25;
const IDLE_MS = 3500;

type GL = WebGLRenderingContext | WebGL2RenderingContext;

function compile(gl: GL, vs: string, fs: string) {
  const p = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, "aPos");
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "link");
  const u = (n: string) => gl.getUniformLocation(p, n);
  return { p, u };
}

export function CursorTrail() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | null = null;

    const sync = () => {
      const want = fine.matches && !reduced.matches;
      if (want && !stop) stop = start(canvas);
      if (!want && stop) { stop(); stop = null; }
    };
    sync();
    fine.addEventListener("change", sync);
    reduced.addEventListener("change", sync);
    return () => {
      fine.removeEventListener("change", sync);
      reduced.removeEventListener("change", sync);
      stop?.();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      className="cursor-trail pointer-events-none fixed inset-0 z-[90] h-full w-full"
    />
  );
}

/** Starts the effect on the canvas and returns a function that tears it down. */
function start(canvas: HTMLCanvasElement): (() => void) | null {
  const opts: WebGLContextAttributes = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };
  const gl2 = canvas.getContext("webgl2", opts);
  const ctx: GL | null = gl2 || canvas.getContext("webgl", opts);
  if (!ctx) return null;
  const gl: GL = ctx;

  // Prefer half-float buffers for smooth fades; fall back to 8-bit.
  let internal: number = gl.RGBA;
  let texType: number = gl.UNSIGNED_BYTE;
  if (gl2 && gl2.getExtension("EXT_color_buffer_float")) {
    internal = gl2.RGBA16F;
    texType = gl2.HALF_FLOAT;
  }

  let sim: ReturnType<typeof compile>, show: ReturnType<typeof compile>;
  try {
    sim = compile(gl, VERT, SIM);
    show = compile(gl, VERT, SHOW);
  } catch {
    return null;
  }

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.disable(gl.BLEND);

  type Target = { tex: WebGLTexture; fb: WebGLFramebuffer };
  let targets: Target[] = [];
  let simW = 1;
  let simH = 1;

  const makeTarget = (w: number, h: number): Target => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, gl.RGBA, texType, null);
    const fb = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb };
  };

  const resize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr * 0.5);
    canvas.height = Math.round(h * dpr * 0.5);
    simW = Math.max(2, Math.round(w * SIM_SCALE));
    simH = Math.max(2, Math.round(h * SIM_SCALE));
    for (const t of targets) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    targets = [makeTarget(simW, simH), makeTarget(simW, simH)];
    if (internal !== gl.RGBA && gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      internal = gl.RGBA;
      texType = gl.UNSIGNED_BYTE;
      resize();
    }
  };
  resize();

  // Positions are in "height = 1" units, with y pointing up, matching the shader.
  const target = { x: 0, y: 0 };
  const smooth = { x: 0, y: 0 };
  let prev = { x: 0, y: 0 };
  let speed = 0;
  let hasPointer = false;
  let inside = false;
  let lastMove = 0;
  let raf = 0;
  let last = 0;
  let time = 0;

  const toUnits = (cx: number, cy: number) => ({ x: cx / window.innerHeight, y: 1 - cy / window.innerHeight });

  const onMove = (e: PointerEvent) => {
    if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
    const p = toUnits(e.clientX, e.clientY);
    target.x = p.x;
    target.y = p.y;
    if (!hasPointer || !inside) {
      // jump without painting a streak across the screen
      smooth.x = prev.x = p.x;
      smooth.y = prev.y = p.y;
      hasPointer = true;
    }
    inside = true;
    lastMove = performance.now();
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  };
  const onLeave = () => { inside = false; };

  function frame(now: number) {
    const dt = last ? Math.min((now - last) / 1000, 1 / 20) : 1 / 60;
    last = now;
    time += dt;

    const k = 1 - Math.exp(-dt * 22);
    prev = { x: smooth.x, y: smooth.y };
    smooth.x += (target.x - smooth.x) * k;
    smooth.y += (target.y - smooth.y) * k;
    const moved = Math.hypot(smooth.x - prev.x, smooth.y - prev.y);
    speed += (moved / dt - speed) * (1 - Math.exp(-dt * 6));

    // the glow at the cursor fades out half a second after the mouse stops
    const still = Math.max(0, 1 - (now - lastMove) / 500);
    const strength = inside ? Math.min(1, 0.35 + speed * 0.9) * still : 0;
    const radius = 0.034 + Math.min(speed, 2.5) * 0.026;

    // 1) advance the trail buffer
    const [src, dst] = targets;
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, simW, simH);
    gl.useProgram(sim.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(sim.u("uPrev"), 0);
    gl.uniform2f(sim.u("uRes"), simW, simH);
    gl.uniform2f(sim.u("uFrom"), prev.x, prev.y);
    gl.uniform2f(sim.u("uTo"), smooth.x, smooth.y);
    gl.uniform1f(sim.u("uRadius"), radius);
    gl.uniform1f(sim.u("uStrength"), strength);
    gl.uniform1f(sim.u("uTime"), time);
    gl.uniform1f(sim.u("uDt"), dt);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    targets = [dst, src];

    // 2) draw it on screen in the theme's colours
    const light = document.documentElement.dataset.theme === "light";
    const pal = light ? LIGHT : DARK;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(show.p);
    gl.bindTexture(gl.TEXTURE_2D, dst.tex);
    gl.uniform1i(show.u("uTex"), 0);
    gl.uniform3fv(show.u("uGlow"), pal.glow);
    gl.uniform3fv(show.u("uCore"), pal.core);
    gl.uniform1f(show.u("uMaxAlpha"), pal.alpha);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // sleep once the mouse has been still long enough for the trail to fade out
    if (now - lastMove > IDLE_MS) { raf = 0; return; }
    raf = requestAnimationFrame(frame);
  }

  const onVisibility = () => {
    if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
  };

  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("blur", onLeave);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("blur", onLeave);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVisibility);
    for (const t of targets) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
}
