// The voice, as a lit glass ball: calm when idle, it swells with your voice, swirls while thinking and ripples as it speaks.
// Plain WebGL in one small file; without WebGL the CSS gradient behind it stays.
const VERT = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;
uniform vec2 r;uniform float t,l;uniform vec3 a,b,c;
float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f(vec3 p){return n(p)*.6+n(p*2.1+3.)*.28+n(p*4.3+7.)*.12;}
void main(){
vec2 u=(gl_FragCoord.xy*2.-r)/min(r.x,r.y);float ang=atan(u.y,u.x),d=length(u);
float edge=.80+l*.10+(n(vec3(cos(ang)*1.6,sin(ang)*1.6,t*.9))-.5)*(.05+l*.22);
float s=d/edge;float px=2.2/min(r.x,r.y);float m=1.-smoothstep(edge-px,edge+px,d);
float z=sqrt(max(0.,1.-s*s));vec3 q=vec3(u/edge,z);
float w=f(q*1.5+vec3(t*.22,-t*.16,t*.12));float v=f(q*2.2+w*2.4+vec3(-t*.2,t*.26,l*1.5));
vec3 col=mix(a,b,smoothstep(.28,.72,v));col=mix(col,c,smoothstep(.52,.86,w+l*.22)*.85);
float light=max(0.,dot(q,normalize(vec3(-.45,.65,.62))));
col*=.62+.55*light;col+=pow(1.-z,2.6)*vec3(.55,.66,1.)*.75;
col+=pow(light,42.)*.85;col+=smoothstep(.5,1.,1.-length(q.xy-vec2(-.32,.42))*1.7)*.16;
float glow=(1.-m)*exp(-(d-edge)*7.)*(.16+l*.5)*(1.-smoothstep(.84,1.,d));
gl_FragColor=vec4(col*m+b*glow,m+glow);}`;
const LOOK = {
  idle: [[0.13, 0.13, 0.57], [0.42, 0.53, 0.89], [0.96, 0.6, 0.44], 0.55],
  listen: [[0.72, 0.13, 0.05], [0.96, 0.6, 0.44], [1, 0.8, 0.47], 1.2],
  think: [[0.11, 0.11, 0.3], [0.33, 0.38, 0.85], [0.65, 0.73, 0.99], 2.6],
  speak: [[0.2, 0.2, 0.8], [0.51, 0.63, 0.91], [0.93, 0.47, 0.27], 1.3],
};
const calm = matchMedia("(prefers-reduced-motion: reduce)");

export function createOrb(canvas, level = () => 0) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });
  let state = "idle";
  if (!gl) return { set(s) { state = s; } };
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return { set() {} };
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(["r", "t", "l", "a", "b", "c"].map((k) => [k, gl.getUniformLocation(prog, k)]));
  const now = LOOK.idle.slice(0, 3).map((v) => [...v]);
  let speed = LOOK.idle[3], time = 0, loud = 0, last = 0, seen = true;
  canvas.classList.add("lit");

  function draw(ms) {
    requestAnimationFrame(draw);
    // Idle runs at about 24 frames a second to spare the battery.
    if (document.hidden || !seen || ms - last < (state === "idle" ? 40 : 15)) return;
    const dt = Math.min(0.1, (ms - last) / 1000);
    last = ms;
    const want = LOOK[state] || LOOK.idle;
    now.forEach((v, i) => v.forEach((x, j) => { v[j] = x + (want[i][j] - x) * Math.min(1, dt * 5); }));
    speed += (want[3] - speed) * Math.min(1, dt * 4);
    loud += (Math.max(0, Math.min(1, level())) - loud) * Math.min(1, dt * 14);
    if (!calm.matches || !time) time += dt * speed;
    const size = Math.round(Math.min(canvas.clientWidth * Math.min(devicePixelRatio, 2), 520));
    if (size && (canvas.width !== size || canvas.height !== size)) { canvas.width = canvas.height = size; gl.viewport(0, 0, size, size); }
    gl.uniform2f(at.r, canvas.width, canvas.height);
    gl.uniform1f(at.t, time + 4);
    gl.uniform1f(at.l, loud);
    gl.uniform3fv(at.a, now[0]);
    gl.uniform3fv(at.b, now[1]);
    gl.uniform3fv(at.c, now[2]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; }).observe(canvas);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); canvas.classList.remove("lit"); });
  requestAnimationFrame(draw);
  return { set(s) { state = LOOK[s] ? s : "idle"; } };
}
