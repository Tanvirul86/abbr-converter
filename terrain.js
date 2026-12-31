// 3D contour terrain behind the header. Draws only while something is changing.
// Without WebGL2 the header keeps its contours.svg background.
(()=>{
const canvas = document.getElementById('terrain');
const gl = canvas.getContext('webgl2', {antialias:true, alpha:false, powerPreference:'low-power'});
if(!gl){ canvas.remove(); return; }

// Height field: ridged value noise, low on the left where the title sits
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => {
    const i = Math.floor(x), j = Math.floor(y);
    let u = x - i, v = y - j;
    u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
    return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v;
};
const height = (x, z) => {
    let h = 0, amp = .55, f = .34;
    const wx = x + noise(x * .4 + 9, z * .4) * 1.4, wz = z + noise(x * .4, z * .4 + 5) * 1.4;
    for(let o = 0; o < 4; o++){
        const r = 1 - Math.abs(noise(wx * f + 31.7 * o, wz * f + 17.3) * 2 - 1);
        h += r * r * amp; amp *= .42; f *= 2.05;
    }
    const peak = 1.5 * Math.exp(-(((x - 4.6) / 2.6) ** 2 + ((z + 8.5) / 2.8) ** 2)) + .7 * Math.exp(-(((x + 7) / 2.6) ** 2 + ((z + 12) / 3) ** 2));
    return h * (1.05 + peak) + peak * .75;
};

const NX = 360, NZ = 220, X0 = -15, X1 = 15, Z0 = 2, Z1 = -17;
const data = new Float32Array((NX + 1) * (NZ + 1) * 5), index = new Uint32Array(NX * NZ * 6);
const H = new Float32Array((NX + 1) * (NZ + 1)), dx = (X1 - X0) / NX, dz = (Z1 - Z0) / NZ;
for(let j = 0, n = 0; j <= NZ; j++) for(let i = 0; i <= NX; i++) H[n++] = height(X0 + i * dx, Z0 + j * dz);
for(let j = 0, n = 0, k = 0; j <= NZ; j++) for(let i = 0; i <= NX; i++, n++){
    const a = Math.max(i - 1, 0), b = Math.min(i + 1, NX), c = Math.max(j - 1, 0), d = Math.min(j + 1, NZ), w = NX + 1;
    data.set([X0 + i * dx, H[n], Z0 + j * dz, (H[j * w + b] - H[j * w + a]) / ((b - a) * dx), (H[d * w + i] - H[c * w + i]) / ((d - c) * dz)], n * 5);
    if(i < NX && j < NZ){ index.set([n, n + 1, n + w, n + 1, n + w + 1, n + w], k); k += 6; }
}

const program = (vs, fs) => {
    const p = gl.createProgram();
    for(const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]){
        const s = gl.createShader(type);
        gl.shaderSource(s, '#version 300 es\nprecision highp float;\n' + src); gl.compileShader(s); gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'pos'); gl.bindAttribLocation(p, 1, 'slope');
    gl.linkProgram(p);
    return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
};
const sky = `
uniform float night;
vec3 skyAt(float y){
    vec3 dawn = mix(vec3(.93,.63,.27), mix(vec3(.36,.40,.29), vec3(.055,.125,.105), smoothstep(.25,.95,y)), smoothstep(-.06,.27,y));
    vec3 dark = mix(vec3(.17,.27,.27), vec3(.018,.040,.042), smoothstep(-.05,.6,y));
    return mix(dawn, dark, night);
}`;
const land = program(`
in vec3 pos; in vec2 slope;
uniform float aspect; uniform vec2 look;
out vec3 P; out vec2 G; out float D;
void main(){
    P = pos; G = slope;
    vec3 q = pos - vec3(look.x * .35, 3.1 + look.y * .12, 3.4);
    float a = .20, c = cos(a), s = sin(a);
    q = vec3(q.x, c * q.y - s * q.z, s * q.y + c * q.z);
    D = -q.z;
    float f = aspect < 1.4 ? 1.9 : 1.05 * aspect;
    gl_Position = vec4(q.x * f / aspect, q.y * f - .30 * D, -1.004 * q.z - .2, D);
}`, sky + `
in vec3 P; in vec2 G; in float D;
uniform vec3 sun; out vec4 color;
float line(float v, float w){ float d = fwidth(v); return (1. - smoothstep(w * .5, w * .5 + 1., abs(fract(v - .5) - .5) / d)) * (1. - smoothstep(.25, .7, d)); }
void main(){
    vec3 n = normalize(vec3(-G.x, 1., -G.y));
    float l = max(dot(n, normalize(sun)), 0.);
    vec3 low = mix(vec3(.055,.105,.060), vec3(.030,.055,.050), night);
    vec3 high = mix(vec3(.30,.33,.15), vec3(.11,.17,.155), night);
    vec3 base = mix(low, high, smoothstep(.2, 2.6, P.y));
    vec3 lamp = mix(vec3(1.55,1.02,.42), vec3(.55,.78,.80), night);
    vec3 c = base * (.55 + .5 * n.y) + base * lamp * l * 2.3 + lamp * pow(l, 5.) * .20;
    float minor = line(P.y * 9., 1.), major = line(P.y * 1.8, 1.8);
    c += mix(vec3(.80,.76,.42), vec3(.45,.72,.68), night) * (minor * .16 + major * .34) * (.35 + l);
    float fog = 1. - exp(-pow(max(D - 5., 0.) / 11., 1.7));
    color = vec4(mix(c, skyAt(.03), fog * .86), 1.);
}`);
const back = program(`
in vec3 pos; out vec2 uv;
void main(){ uv = pos.xy; gl_Position = vec4(pos.xy, .9999, 1.); }`, sky + `
in vec2 uv; uniform vec2 res; out vec4 color;
float h(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23))) * 43758.5); }
void main(){
    vec3 c = skyAt((uv.y - .12) * .95);
    float glow = exp(-length((uv - vec2(.52,.10)) * vec2(1.0,3.4)) * 2.4);
    c += mix(vec3(.55,.30,.08), vec3(.05,.10,.10), night) * glow;
    vec2 cell = floor(gl_FragCoord.xy / 3.);
    c += night * step(.9975, h(cell)) * h(cell + 7.) * .7 * smoothstep(.2,.7,uv.y);
    color = vec4(c, 1.);
}`);
if(!land || !back){ canvas.remove(); return; }

const buffer = (target, values) => { gl.bindBuffer(target, gl.createBuffer()); gl.bufferData(target, values, gl.STATIC_DRAW); };
const landVao = gl.createVertexArray(); gl.bindVertexArray(landVao);
buffer(gl.ARRAY_BUFFER, data); buffer(gl.ELEMENT_ARRAY_BUFFER, index);
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
const backVao = gl.createVertexArray(); gl.bindVertexArray(backVao);
buffer(gl.ARRAY_BUFFER, new Float32Array([-1,-1,0, 3,-1,0, -1,3,0]));
gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
const u = (p, name) => gl.getUniformLocation(p, name);
const U = {aspect:u(land,'aspect'), look:u(land,'look'), sun:u(land,'sun'), night:u(land,'night'), night2:u(back,'night')};

// Eased state: sun rises on load, follows the pointer, and sets in dark mode
const still = matchMedia('(prefers-reduced-motion: reduce)');
const goal = {x:0, y:0, rise:1, night:0}, now = {x:0, y:0, rise:0, night:0};
const isDark = () => +document.body.classList.contains('dark');
goal.night = now.night = isDark();
let queued = false, last = 0;
const wake = () => { if(!queued){ queued = true; last = 0; requestAnimationFrame(draw); } };
function draw(t){
    queued = false;
    const dt = last ? Math.min((t - last) / 1000, .05) : .016;
    last = t;
    let moving = false;
    for(const k in goal){
        now[k] += (goal[k] - now[k]) * (still.matches ? 1 : 1 - Math.exp(-dt * (k === 'rise' ? 2.2 : 3.5)));
        if(Math.abs(goal[k] - now[k]) > .002){ moving = true; } else { now[k] = goal[k]; }
    }
    const aspect = canvas.width / canvas.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(land); gl.bindVertexArray(landVao);
    gl.uniform1f(U.aspect, aspect); gl.uniform2f(U.look, now.x, now.y); gl.uniform1f(U.night, now.night);
    gl.uniform3f(U.sun, -.85 + now.x * .5, .06 + now.rise * .42 - now.y * .12, -.30);
    gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(back); gl.bindVertexArray(backVao); gl.uniform1f(U.night2, now.night);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if(moving){ queued = true; requestAnimationFrame(draw); }
}
new ResizeObserver(() => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, canvas.clientWidth * ratio);
    canvas.height = Math.max(1, canvas.clientHeight * ratio);
    wake();
}).observe(canvas);
new MutationObserver(() => { goal.night = isDark(); wake(); }).observe(document.body, {attributes:true, attributeFilter:['class']});
document.querySelector('.header').addEventListener('pointermove', e => {
    if(e.pointerType !== 'mouse' || still.matches){ return; }
    goal.x = e.clientX / innerWidth * 2 - 1; goal.y = e.clientY / canvas.clientHeight * 2 - 1; wake();
});
canvas.addEventListener('webglcontextlost', () => canvas.remove());
})();
