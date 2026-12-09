/**
 * One WebGL canvas that draws every project image of the Work page.
 *
 * Each image is a finely divided plane, so it can be placed in 3D (carousel),
 * bent and rippled at the edges when the carousel moves, and given a gentle
 * water-like movement inside, with a ripple that follows the mouse on hover.
 * The DOM keeps a real <img> for every card (links, alt text, fallback); while
 * this layer works, those images are hidden and the canvas shows them instead.
 */

export type QuadParams = {
  /** card centre on screen before perspective, CSS px */
  cx: number; cy: number;
  w: number; h: number;
  /** rotation around the vertical axis (rad) and depth (px), CSS conventions */
  rotY: number; z: number;
  /** perspective distance and origin on screen (CSS px) */
  persp: number; ox: number; oy: number;
  radius: number;
  opacity: number;
  /** 0..1 strength of the edge bend / wave (movement) */
  bend: number;
  /** 0..1 hover strength and pointer position inside the card (0..1) */
  hover: number; mx: number; my: number;
};

export type Quad = {
  src: string;
  get: () => QuadParams | null;
  onReady?: (ok: boolean) => void;
};

const VERT = `
attribute vec2 aUv;
uniform vec2 uView;
uniform vec2 uCenter;
uniform vec2 uSize;
uniform float uRotY;
uniform float uZ;
uniform float uPersp;
uniform vec2 uOrigin;
uniform float uBend;
uniform float uTime;
varying vec2 vUv;
varying vec2 vPx;
void main() {
  vUv = aUv;
  vec3 p = vec3((aUv.x - 0.5) * uSize.x, (aUv.y - 0.5) * uSize.y, 0.0);
  // bend into a shallow curve and ripple the edges while moving
  float s = sin(aUv.x * 3.14159);
  p.z += uBend * s * uSize.x * 0.09;
  p.y += uBend * sin(aUv.x * 9.0 + uTime * 5.0) * 6.0 * (abs(aUv.y - 0.5) * 2.0);
  p.x += uBend * sin(aUv.y * 7.0 + uTime * 4.0) * 4.0 * (abs(aUv.x - 0.5) * 2.0);
  // rotateY (CSS convention), then move into place
  float c = cos(uRotY), sn = sin(uRotY);
  vec3 r = vec3(p.x * c + p.z * sn, p.y, -p.x * sn + p.z * c);
  vec3 w = vec3(uCenter.x + r.x - uOrigin.x, uCenter.y + r.y - uOrigin.y, uZ + r.z);
  float k = uPersp / max(uPersp - w.z, 1.0);
  vec2 screen = uOrigin + w.xy * k;
  vPx = (aUv - 0.5) * uSize;
  gl_Position = vec4(screen.x / uView.x * 2.0 - 1.0, 1.0 - screen.y / uView.y * 2.0, 0.0, 1.0);
}`;

const FRAG = `
precision highp float;
uniform sampler2D uTex;
uniform vec2 uSize;
uniform vec2 uImg;
uniform float uRadius;
uniform float uOpacity;
uniform float uTime;
uniform float uHover;
uniform vec2 uMouse;
uniform float uBend;
uniform float uStill;
varying vec2 vUv;
varying vec2 vPx;

float roundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  // object-fit: cover
  vec2 uv = vUv;
  float ra = uSize.x / uSize.y, ia = uImg.x / uImg.y;
  vec2 scale = ra > ia ? vec2(1.0, ia / ra) : vec2(ra / ia, 1.0);
  uv = (uv - 0.5) * scale + 0.5;

  // calm water: slow interfering waves, a little stronger on hover and while moving
  float t = uTime * (1.0 - uStill);
  float amp = 0.0022 + uHover * 0.004 + uBend * 0.012;
  vec2 wave = vec2(
    sin(uv.y * 11.0 + t * 1.3) + sin((uv.x + uv.y) * 7.0 - t * 0.9),
    cos(uv.x * 9.0 - t * 1.1) + sin((uv.x - uv.y) * 8.0 + t * 0.7)
  ) * amp;
  // ripple rings around the pointer
  vec2 d = vUv - uMouse;
  d.x *= ra;
  float dist = length(d);
  float ring = sin(dist * 42.0 - uTime * 5.0) * exp(-dist * 5.0) * uHover * 0.006;
  vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
  vec2 suv = clamp(uv + wave + vec2(dir.x / ra, dir.y) * ring, 0.001, 0.999);

  vec4 col = texture2D(uTex, suv);
  // soft caustic light
  float caustic = (sin((suv.x + suv.y) * 18.0 + t * 1.5) * sin((suv.x - suv.y) * 14.0 - t)) * 0.025 * (0.6 + uHover);
  col.rgb += caustic;

  float edge = roundedBox(vPx, uSize * 0.5, uRadius);
  float a = clamp(0.5 - edge, 0.0, 1.0) * uOpacity;
  gl_FragColor = vec4(col.rgb * a, a);
}`;

type Entry = Quad & { tex: WebGLTexture | null; iw: number; ih: number; state: "loading" | "ok" | "failed" };

export class LiquidLayer {
  private gl: WebGLRenderingContext;
  private prog: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private grid: { buf: WebGLBuffer; idx: WebGLBuffer; count: number };
  private quads = new Set<Entry>();
  private raf = 0;
  private start = performance.now();
  private still: boolean;
  /** screen rect the layer may draw in (the Work section), CSS px */
  clip: () => DOMRect | null = () => null;

  static create(canvas: HTMLCanvasElement, still: boolean): LiquidLayer | null {
    const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true });
    if (!gl) return null;
    try {
      return new LiquidLayer(canvas, gl, still);
    } catch {
      return null;
    }
  }

  private constructor(private canvas: HTMLCanvasElement, gl: WebGLRenderingContext, still: boolean) {
    this.gl = gl;
    this.still = still;
    const sh = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      return s;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FRAG));
    gl.bindAttribLocation(p, 0, "aUv");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("link");
    this.prog = p;
    for (const n of ["uView", "uCenter", "uSize", "uRotY", "uZ", "uPersp", "uOrigin", "uBend", "uTime", "uTex", "uImg", "uRadius", "uOpacity", "uHover", "uMouse", "uStill"])
      this.u[n] = gl.getUniformLocation(p, n);

    // 24 x 24 grid of vertices
    const N = 24;
    const verts: number[] = [];
    for (let y = 0; y <= N; y++) for (let x = 0; x <= N; x++) verts.push(x / N, y / N);
    const idx: number[] = [];
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const a = y * (N + 1) + x, b = a + 1, c = a + N + 1, d = c + 1;
        idx.push(a, b, c, b, d, c);
      }
    const buf = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const ib = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.grid = { buf, idx: ib, count: idx.length };

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  add(q: Quad): () => void {
    const e: Entry = { ...q, tex: null, iw: 1, ih: 1, state: "loading" };
    this.quads.add(e);
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (!this.quads.has(e)) return;
      const gl = this.gl;
      try {
        const tex = gl.createTexture()!;
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        e.tex = tex;
        e.iw = img.naturalWidth;
        e.ih = img.naturalHeight;
        e.state = "ok";
        e.onReady?.(true);
      } catch {
        // e.g. an image host without CORS: keep the normal <img> visible
        e.state = "failed";
        e.onReady?.(false);
      }
    };
    img.onerror = () => { e.state = "failed"; e.onReady?.(false); };
    img.src = q.src;
    return () => {
      this.quads.delete(e);
      if (e.tex) this.gl.deleteTexture(e.tex);
    };
  }

  private loop() {
    this.raf = requestAnimationFrame(this.loop);
    const gl = this.gl;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth, vh = window.innerHeight;
    const W = Math.round(vw * dpr), H = Math.round(vh * dpr);
    if (this.canvas.width !== W || this.canvas.height !== H) { this.canvas.width = W; this.canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const clip = this.clip();
    if (!clip || clip.bottom <= 0 || clip.top >= vh) return;
    gl.enable(gl.SCISSOR_TEST);
    const top = Math.max(0, clip.top), bottom = Math.min(vh, clip.bottom);
    gl.scissor(0, Math.round((vh - bottom) * dpr), W, Math.round((bottom - top) * dpr));

    gl.useProgram(this.prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.grid.buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.grid.idx);
    const t = (performance.now() - this.start) / 1000;
    const u = this.u;
    gl.uniform2f(u.uView, vw, vh);
    gl.uniform1f(u.uTime, t);
    gl.uniform1f(u.uStill, this.still ? 1 : 0);
    gl.uniform1i(u.uTex, 0);

    // draw far cards first
    const list: { e: Entry; p: QuadParams }[] = [];
    for (const e of this.quads) {
      if (e.state !== "ok") continue;
      const p = e.get();
      if (!p || p.opacity <= 0.001) continue;
      const reach = Math.max(p.w, p.h);
      if (p.cy + reach < top - 200 || p.cy - reach > bottom + 200) continue;
      list.push({ e, p });
    }
    list.sort((a, b) => a.p.z - b.p.z);
    for (const { e, p } of list) {
      gl.bindTexture(gl.TEXTURE_2D, e.tex);
      gl.uniform2f(u.uCenter, p.cx, p.cy);
      gl.uniform2f(u.uSize, p.w, p.h);
      gl.uniform1f(u.uRotY, p.rotY);
      gl.uniform1f(u.uZ, p.z);
      gl.uniform1f(u.uPersp, p.persp);
      gl.uniform2f(u.uOrigin, p.ox, p.oy);
      gl.uniform1f(u.uBend, this.still ? 0 : p.bend);
      gl.uniform2f(u.uImg, e.iw, e.ih);
      gl.uniform1f(u.uRadius, p.radius);
      gl.uniform1f(u.uOpacity, p.opacity);
      gl.uniform1f(u.uHover, this.still ? 0 : p.hover);
      gl.uniform2f(u.uMouse, p.mx, p.my);
      gl.drawElements(gl.TRIANGLES, this.grid.count, gl.UNSIGNED_SHORT, 0);
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    for (const e of this.quads) if (e.tex) this.gl.deleteTexture(e.tex);
    this.quads.clear();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
