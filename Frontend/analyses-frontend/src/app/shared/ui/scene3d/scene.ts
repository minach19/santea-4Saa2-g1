import { Part, modelFor } from './models';

const VERTEX = `attribute vec3 p;attribute vec3 n;uniform mat4 m;uniform mat4 v;varying vec3 N;varying vec3 P;
void main(){vec4 w=m*vec4(p,1.);N=mat3(m)*n;P=w.xyz;gl_Position=v*w;}`;
/* Studio : une lumière principale, un panneau lumineux reflété, un contour cyan. */
const FRAGMENT = `precision mediump float;varying vec3 N;varying vec3 P;uniform vec4 c;uniform float g;uniform float z;
void main(){vec3 n=normalize(gl_FrontFacing?N:-N),e=normalize(vec3(0.,0.,z)-P),l=normalize(vec3(-.45,.8,.75)),h=normalize(l+e),r=reflect(-e,n);
float d=.34+.72*smoothstep(-.35,1.,dot(n,l)),f=pow(1.-max(dot(n,e),0.),3.),s=pow(max(dot(n,h),0.),70.);
float w=smoothstep(.3,.42,r.y)*smoothstep(.95,.8,r.y)*smoothstep(-.75,-.6,r.x)*smoothstep(.12,-.02,r.x);
vec3 k=c.rgb*d+c.rgb*g+mix(vec3(.05,.22,.3),vec3(.55,.93,1.),smoothstep(-.4,.8,r.y))*f*.7+vec3(1.)*(s*.7+w*.13);
float a=clamp(mix(c.a,1.,f*.75)+(s+w*.16)*(1.-c.a),0.,1.);gl_FragColor=vec4(min(k,1.)*a,a);}`;

interface Ready extends Part {
  buffers: [WebGLBuffer, WebGLBuffer, WebGLBuffer];
  count: number;
  rgb: [number, number, number];
}
const FOV = 0.46;

/** Rendu WebGL d'un objet : un seul contexte, réutilisé de page en page. Ne calcule rien hors de l'écran. */
export class Scene {
  readonly canvas = document.createElement('canvas');
  private readonly gl: WebGLRenderingContext | null;
  private program!: WebGLProgram;
  private parts: Ready[] = [];
  private model = modelFor('');
  private id = '';
  private frame = 0;
  private visible = false;
  private aim: [number, number] = [0, 0];
  private turn: [number, number] = [0, 0];
  private last = 0;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly stop = new AbortController();
  private readonly seen = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; this.wake(); });
  private readonly sized = new ResizeObserver(() => { this.fit(); this.draw(performance.now()); });

  constructor() {
    this.canvas.className = 'scene-3d';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.gl = this.canvas.getContext('webgl', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!this.gl) return;
    this.prepare(this.gl);
    const { signal } = this.stop;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); cancelAnimationFrame(this.frame); this.frame = 0; this.parts = []; }, { signal });
    this.canvas.addEventListener('webglcontextrestored', () => { this.prepare(this.gl!); const id = this.id; this.id = ''; this.show(id); }, { signal });
    document.addEventListener('visibilitychange', () => this.wake(), { signal });
    this.calm.addEventListener('change', () => this.wake(), { signal });
    addEventListener('pointermove', (e) => {
      if (!this.visible || e.pointerType === 'touch') return;
      const r = this.canvas.getBoundingClientRect(), clamp = (x: number) => Math.max(-1, Math.min(1, x));
      this.aim = [clamp((e.clientY - r.top - r.height / 2) / 420), clamp((e.clientX - r.left - r.width / 2) / 620)];
    }, { signal, passive: true });
    this.seen.observe(this.canvas);
    this.sized.observe(this.canvas);
  }

  get supported(): boolean {
    return !!this.gl;
  }

  show(id: string): void {
    const gl = this.gl;
    if (!gl || id === this.id) return;
    this.id = id;
    for (const p of this.parts) p.buffers.forEach((b) => gl.deleteBuffer(b));
    this.model = modelFor(id);
    this.parts = this.model.parts.map((p) => {
      const fill = (target: number, data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, data, gl.STATIC_DRAW); return b; };
      const v = parseInt(p.color.slice(1), 16);
      return { ...p, count: p.geometry.indices.length, rgb: [(v >> 16) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255],
        buffers: [fill(gl.ARRAY_BUFFER, new Float32Array(p.geometry.positions)), fill(gl.ARRAY_BUFFER, new Float32Array(p.geometry.normals)), fill(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(p.geometry.indices))] };
    });
    this.fit();
    this.draw(performance.now());
    this.wake();
  }

  destroy(): void {
    this.stop.abort();
    cancelAnimationFrame(this.frame);
    this.seen.disconnect();
    this.sized.disconnect();
    this.canvas.remove();
    this.gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private prepare(gl: WebGLRenderingContext): void {
    const program = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.bindAttribLocation(program, 1, 'n');
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.program = program;
  }

  private fit(): void {
    const ratio = Math.min(2, devicePixelRatio || 1), w = Math.round(this.canvas.clientWidth * ratio), h = Math.round(this.canvas.clientHeight * ratio);
    if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
  }

  private wake(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (!this.visible || document.hidden || !this.parts.length) return;
    this.last = performance.now();
    if (this.calm.matches) this.draw(0);
    else this.frame = requestAnimationFrame(this.loop);
  }

  private readonly loop = (now: number): void => {
    this.frame = requestAnimationFrame(this.loop);
    const k = 1 - Math.exp(-Math.min(0.1, (now - this.last) / 1000) * 5);
    this.last = now;
    this.turn = [this.turn[0] + (this.aim[0] - this.turn[0]) * k, this.turn[1] + (this.aim[1] - this.turn[1]) * k];
    this.draw(now);
  };

  private draw(now: number): void {
    const gl = this.gl, { width, height } = this.canvas;
    if (!gl || !this.parts.length || !width || !height || gl.isContextLost()) return;
    const t = this.calm.matches ? 0.4 : (performance.timeOrigin + now) / 1000 % 36000, { tilt, spin, extent } = this.model, at = (n: string) => gl.getUniformLocation(this.program, n);
    const f = 1 / Math.tan(FOV / 2), aspect = width / height, z = Math.max(extent[1], extent[0] / aspect) * 1.16 * f + 0.5;
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const near = 0.5, far = z + 6, q = (far + near) / (near - far);
    gl.uniformMatrix4fv(at('v'), false, [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, q, -1, 0, 0, -z * q + (2 * far * near) / (near - far), z]);
    gl.uniform1f(at('z'), z);
    // rotation : axe propre de l'objet, puis inclinaison, puis souris
    const own = spin ? t * spin : tilt[1] + 0.34 * Math.sin(t * 0.7), rx = tilt[0] + this.turn[0] * 0.5 + 0.05 * Math.sin(t * 0.9), ry = this.turn[1] * 0.7;
    const [co, so, cz, sz, cx, sx, cy, sy] = [Math.cos(own), Math.sin(own), Math.cos(tilt[2]), Math.sin(tilt[2]), Math.cos(rx), Math.sin(rx), Math.cos(ry), Math.sin(ry)];
    const spinAll = (x: number, y: number, w: number): number[] => {
      [x, w] = [x * co + w * so, w * co - x * so];
      [x, y] = [x * cz - y * sz, x * sz + y * cz];
      [y, w] = [y * cx - w * sx, y * sx + w * cx];
      return [x * cy + w * sy, y, w * cy - x * sy];
    };
    const axes = [spinAll(1, 0, 0), spinAll(0, 1, 0), spinAll(0, 0, 1)];
    const paint = (p: Ready) => {
      const { move = [0, 0, 0], scale = 1 } = p.motion?.(t) ?? {}, o = spinAll(move[0], move[1], move[2]);
      gl.uniformMatrix4fv(at('m'), false, [...axes.flatMap((a) => [a[0] * scale, a[1] * scale, a[2] * scale, 0]), o[0], o[1], o[2], 1]);
      gl.uniform4f(at('c'), p.rgb[0], p.rgb[1], p.rgb[2], p.alpha ?? 1);
      gl.uniform1f(at('g'), typeof p.glow === 'function' ? p.glow(t) : (p.glow ?? 0));
      gl.bindBuffer(gl.ARRAY_BUFFER, p.buffers[0]);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, p.buffers[1]);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, p.buffers[2]);
      gl.drawElements(gl.TRIANGLES, p.count, gl.UNSIGNED_SHORT, 0);
    };
    gl.depthMask(true);
    this.parts.filter((p) => (p.alpha ?? 1) >= 1).forEach(paint);
    gl.depthMask(false); // le verre se superpose sans masquer ce qu'il contient
    this.parts.filter((p) => (p.alpha ?? 1) < 1).forEach(paint);
    gl.depthMask(true);
  }
}
