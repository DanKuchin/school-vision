/* A small WebGL2 engine for one job: drawing rooms whose light was measured in Blender. No library.
   Everything is attached to the global SV, as plain scripts, so the page also opens from a folder without a server. */
(() => {
'use strict'
const SV = window.SV = window.SV || {}

/* ---------- files: from a server with fetch, from a folder through small .js files that carry the same bytes ---------- */
const local = location.protocol === 'file:', waiting = {}
SV.arrived = (name, b64) => { const f = waiting[name]; delete waiting[name]; if (f) f(b64) }
SV.bytes = async (url, signal) => {
  if (!local) { const r = await fetch(url, { signal }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer() }
  const b64 = await new Promise((ok, no) => { waiting[url] = ok; const s = document.createElement('script'); s.src = url + '.js'; s.onload = () => s.remove(); s.onerror = () => no(new Error(url)); document.head.append(s) })
  const t = atob(b64), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer
}
SV.picture = async (url, signal) => createImageBitmap(new Blob([await SV.bytes(url, signal)]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
const gunzip = SV.gunzip = buf => new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()

/* ---------- light meshes (see model/web/lightmesh.py for the format) ---------- */
SV.unpack = async zipped => {
  const buf = await gunzip(zipped), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), b = new Uint8Array(buf, 4 + n), v = H.v, o = H.off
  const un = (i, w, wide, T) => {
    const out = new T(v * w), p = o[i], q = p + v * w
    for (let c = 0; c < w; c++) for (let k = 0, a = 0, at = c * v; k < v; k++) { const x = wide ? b[p + at + k] | b[q + at + k] << 8 : b[p + at + k]; a += x & 1 ? -(x + 1 >> 1) : x >> 1; out[k * w + c] = a }
    return out
  }
  const m = H.t * 3, p = o[5], index = new Uint32Array(m); let top = 0
  for (let i = 0; i < m; i++) { const x = b[p + i] | b[p + m + i] << 8 | b[p + 2 * m + i] << 16; index[i] = top - x; if (!x) top++ }
  let base = null
  if (H.base) { const [w, h] = H.base, n = w * h, q = o[6]; base = new Float32Array(n); for (let k = 0, a = 0; k < n; k++) { const x = b[q + k] | b[q + n + k] << 8; a = a + (x & 1 ? -(x + 1 >> 1) : x >> 1) & 65535; base[k] = (a / 65535) ** 2 * H.range } }
  return { head: H, base, position: un(0, 3, 1, Uint16Array), normal: un(1, 2, 0, Int8Array), light: un(2, 2, 1, Uint16Array), colour: un(3, 3, 0, Uint8Array), kind: un(4, 1, 0, Uint8Array), index }
}

/* ---------- camera: the same as in Blender, so the live view and the picture lie exactly on each other ---------- */
SV.view = ({ eye, at, lens, shift = [0, 0], ratio = 0, focus = [.5, .5], contain = 0, near = .05, far = 400 }, aspect) => {
  // Blender measures lens and shift on the width of the picture. The picture has the shape `ratio`; on a screen of another shape it is cropped
  // round `focus`, exactly like CSS object-fit: cover with object-position (contain = 1: like object-fit: contain). So the live view and the picture lie on each other on every screen.
  const R = ratio || aspect, f = 2 * lens / 36, q = R / aspect, kx = Math.max(1, q) ** (1 - contain) * Math.min(1, q) ** contain, ky = Math.max(1, 1 / q) ** (1 - contain) * Math.min(1, 1 / q) ** contain, ox = (kx - 1) * (1 - 2 * focus[0]), oy = (ky - 1) * (2 * focus[1] - 1)
  const fx = f * kx, fy = f * R * ky, sx = 2 * shift[0] * kx - ox, sy = 2 * shift[1] * R * ky - oy
  const P = [fx, 0, 0, 0, 0, fy, 0, 0, sx, sy, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]
  let z = [eye[0] - at[0], eye[1] - at[1], eye[2] - at[2]]; const l = Math.hypot(...z); z = z.map(q => q / l)
  let x = [-z[1], z[0], 0]; const m = Math.hypot(...x) || 1; x = x.map(q => q / m); const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]], d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const V = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d(x, eye), -d(y, eye), -d(z, eye), 1]
  return { eye, P, V, M: SV.mul(P, V), x, y, z, fx, fy, sx, sy }
}
SV.mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o }

/* ---------- surfaces: pattern layer, its size in metres, shine at a flat angle, blur of the reflection ---------- */
const LAYER = ['plaster', 'terrazzo', 'clay', 'oak', 'concrete', 'paver', 'grass', 'fabric', 'felt', 'rubber', 'soil', 'court']
const SURFACE = {
  plaster: ['plaster', 2, 0, 0], terrazzo: ['terrazzo', 1.2, .75, 2.6], clay: ['clay', 2, .3, 3.6], oak: ['oak', 1, .25, 3.5], oak_r: ['oak', -1, .25, 3.5], concrete: ['concrete', 2.4, .1, 4], paver: ['paver', 2.4, 0, 0], grass: ['grass', 3, 0, 0], fabric: ['fabric', .25, 0, 0],
  felt: ['felt', .6, 0, 0], rubber: ['rubber', 1.2, .12, 4], soil: ['soil', 1, 0, 0], court: ['court', 2, 0, 0], metal: [null, 1, .4, 3], gloss: [null, 1, .8, 1.5], matte: [null, 1, .1, 4], leaf: [null, 1, .1, 4], lamp: [null, 1, 0, 0]
}

const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;
`
const TONE = `uniform sampler3D uLut;
vec3 tone(vec3 c){vec3 x=(log2(max(c,1e-6))+10.)/16.;return texture(uLut,clamp(x,0.,1.)*31./32.+.5/32.).rgb;}
`
const ROOM_V = COMMON + `layout(location=0)in vec3 aP;layout(location=1)in vec2 aT;layout(location=2)in vec2 aN;layout(location=3)in vec3 aC;layout(location=4)in uint aK;
uniform mat4 uM;uniform vec3 uLo,uHi;out vec3 vW;out vec2 vT;out vec3 vN;out vec3 vC;flat out uint vK;
void main(){vec3 n=vec3(aN,1.-abs(aN.x)-abs(aN.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);vN=n;vW=mix(uLo,uHi,aP);vK=aK;vT=aT;vec3 c=aC*aC;vC=aK>127u?c:c*8.;gl_Position=uM*vec4(vW,1.);}`
const ROOM_F = COMMON + TONE + `in vec3 vW;in vec2 vT;in vec3 vN;in vec3 vC;flat in uint vK;uniform sampler2D uY,uBase,uTint,uProbe;uniform sampler2DArray uTile;uniform vec3 uEye,uB0,uB1,uBc;uniform vec4 uS[24];uniform float uShine,uTop,uAll;uniform vec3 uClip;out vec4 o;
vec3 lit(vec2 t){float y=texture(uY,t).g;vec2 q=(texture(uTint,t).rg-.5)*.25+.33333;vec3 c=vec3(q.x,1.-q.x-q.y,q.y);return c*(texture(uBase,t).r*y*y*4./dot(c,vec3(.2126,.7152,.0722)));}
void main(){if(vW.z>uTop)discard;float q=-9.;if(uClip.y<90.){vec3 d=max(uB0-vW,vW-uB1);q=max(d.x,d.y);if(q>uClip.x||q<-uClip.z&&vW.z>uClip.y)discard;}bool big=vK>127u;vec4 s=uS[vK&127u];vec3 n=normalize(gl_FrontFacing?vN:-vN),a=abs(n),c=big?vC*lit(vT):vC;if(uClip.x<9.&&q>-.2&&c.r+c.g+c.b<.006)discard;
vec2 uv=a.z>.7?vW.xy:a.x>.7?vW.yz:vW.xz;if(!big&&vT.x+vT.y>0.)uv=vT*32.7675;
if(s.x>=0.)c*=texture(uTile,vec3((s.y<0.?uv.yx:uv)/abs(s.y),s.x)).rgb*1.992;
if(s.z>0.&&uShine>0.){vec3 v=normalize(uEye-vW),r=reflect(-v,n),w=max((uB1-vW)/r,(uB0-vW)/r),h=normalize(vW+r*min(w.x,min(w.y,w.z))-uBc);vec2 e=vec2(atan(h.x,h.y)*.15915494+.5,.5-asin(clamp(h.z,-1.,1.))*.31830989);
vec3 p=textureLod(uProbe,e,s.w).rgb;c+=(.04+.96*s.z*pow(1.-max(dot(n,v),0.),5.))*p*p*8.*uShine;}
o=vec4(tone(c),uAll);}`       // uClip, while we look in from above: nothing further outside the walls than x, and nothing that hangs higher than y, except within z of a wall. What stands against a wall and never got any light is the back of something: that stays out too

/* What stands outside the windows: one wide picture, laid on the ground and on an upright ring around the building, so it shifts as you walk */
const OUT_V = COMMON + `out vec2 vS;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vS=p;gl_Position=vec4(p,1.,1.);}`
const OUT_F = COMMON + `in vec2 vS;uniform sampler2D uOut;uniform vec3 uEye,uX,uY,uZ,uAt;uniform vec4 uF,uR;uniform float uFar,uAll;out vec4 o;
void main(){vec3 d=normalize(uX*(vS.x+uF.z)/uF.x+uY*(vS.y+uF.w)/uF.y-uZ),q=uEye-uAt;float a=dot(d.xy,d.xy),b=dot(q.xy,d.xy),t=(-b+sqrt(max(b*b-a*(dot(q.xy,q.xy)-uFar*uFar),0.)))/max(a,1e-5);
if(d.z<0.)t=min(t,uEye.z/-d.z);vec3 h=q+d*t;vec2 e=vec2(atan(h.x,h.y),atan(h.z,length(h.xy)))*57.2957795;vec2 c=vec2((e.x-uR.x)/(uR.y-uR.x),(uR.w-e.y)/(uR.w-uR.z)),k=vec2(textureSize(uOut,0));vec2 g=vec2(length(vec2(dFdx(d.x),dFdy(d.x))),length(vec2(dFdx(d.z),dFdy(d.z))))*57.3*k/vec2(uR.y-uR.x,uR.w-uR.z);o=vec4(textureLod(uOut,clamp(c,.0005,.9995),clamp(log2(max(g.x,g.y))-.3,0.,3.)).rgb,uAll);}`

/* ---------- the drawing itself ---------- */
SV.engine = canvas => {
  const g = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }); if (!g) return null
  const aniso = g.getExtension('EXT_texture_filter_anisotropic')
  const program = (v, f) => {
    const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); g.attachShader(p, q) }
    g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p) || g.getAttachedShaders(p).map(q => g.getShaderInfoLog(q)).join())
    const u = {}; return { p, u: n => n in u ? u[n] : (u[n] = g.getUniformLocation(p, n)) }
  }
  const T2 = g.TEXTURE_2D, TA = g.TEXTURE_2D_ARRAY
  const texture = (image, { mip = false, wrap = false } = {}) => { const t = g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(T2, t); g.texImage2D(T2, 0, g.RGB8, g.RGB, g.UNSIGNED_BYTE, image); if (mip) g.generateMipmap(T2)
    g.texParameteri(T2, g.TEXTURE_MIN_FILTER, mip ? g.LINEAR_MIPMAP_LINEAR : g.LINEAR); g.texParameteri(T2, g.TEXTURE_WRAP_S, wrap ? g.REPEAT : g.CLAMP_TO_EDGE); g.texParameteri(T2, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t }
  const pixels = image => { const c = document.createElement('canvas'); c.width = image.width; c.height = image.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(image, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }
  const E = { g, program, texture, room: program(ROOM_V, ROOM_F), out: program(OUT_V, OUT_F), none: g.createVertexArray(), drawn: 0 }
  g.pixelStorei(g.UNPACK_COLORSPACE_CONVERSION_WEBGL, g.NONE)

  E.table = lut => {                                                                                                                              // a colour table: how light becomes the colours of the finished pictures
    const L = pixels(lut), t = g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(g.TEXTURE_3D, t); g.texImage3D(g.TEXTURE_3D, 0, g.RGBA8, 32, 32, 32, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(L.buffer))
    for (const w of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R]) g.texParameteri(g.TEXTURE_3D, w, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_3D, g.TEXTURE_MIN_FILTER, g.LINEAR); return t
  }
  E.shared = async (lut, tiles) => {
    E.lut = E.table(lut)
    const n = tiles.height / tiles.width, D = pixels(tiles), a = g.createTexture(); g.bindTexture(TA, a); g.texImage3D(TA, 0, g.RGBA8, tiles.width, tiles.width, n, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(D.buffer)); g.generateMipmap(TA)
    g.texParameteri(TA, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); if (aniso) g.texParameterf(TA, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, g.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); E.tiles = a
  }
  const soft = m => { const t = g.createTexture(), [w, h] = m.head.base; g.activeTexture(g.TEXTURE7); g.bindTexture(T2, t); g.texImage2D(T2, 0, g.R16F, w, h, 0, g.RED, g.FLOAT, m.base); g.texParameteri(T2, g.TEXTURE_MIN_FILTER, g.LINEAR); g.texParameteri(T2, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(T2, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); return t }
  const buffer = (target, data) => { const b = g.createBuffer(); g.bindBuffer(target, b); g.bufferData(target, data, g.STATIC_DRAW); return b }
  E.mesh = m => {
    const vao = g.createVertexArray(), all = []; g.bindVertexArray(vao)
    const at = (i, data, n, type, norm, int) => { all.push(buffer(g.ARRAY_BUFFER, data)); g.enableVertexAttribArray(i); int ? g.vertexAttribIPointer(i, n, type, 0, 0) : g.vertexAttribPointer(i, n, type, norm, 0, 0) }
    at(0, m.position, 3, g.UNSIGNED_SHORT, true); at(1, m.light, 2, g.UNSIGNED_SHORT, true); at(2, m.normal, 2, g.BYTE, true); at(3, m.colour, 3, g.UNSIGNED_BYTE, true); at(4, m.kind, 1, g.UNSIGNED_BYTE, false, true)
    const thin = m.head.kinds.map(k => k === 'leaf' || k === 'fabric'), index = new Uint32Array(m.index.length), of = i => thin[m.kind[m.index[i]] & 127]; let solid = 0; for (let i = 0; i < index.length; i += 3) if (!of(i)) { index[solid++] = m.index[i]; index[solid++] = m.index[i + 1]; index[solid++] = m.index[i + 2] }
    for (let i = 0, k = solid; i < index.length; i += 3) if (of(i)) { index[k++] = m.index[i]; index[k++] = m.index[i + 1]; index[k++] = m.index[i + 2] }      // leaves and cloth come last: they are seen from both sides
    all.push(buffer(g.ELEMENT_ARRAY_BUFFER, index)); g.bindVertexArray(null)
    const S = new Float32Array(96); m.head.kinds.forEach((k, i) => { const [l, size, shine, blur] = SURFACE[k] || SURFACE.matte; S.set([l ? LAYER.indexOf(l) : -1, size, shine, blur], i * 4) })
    return { vao, count: index.length, solid, head: m.head, S, free() { all.forEach(b => g.deleteBuffer(b)); g.deleteVertexArray(vao) } }
  }
  const bind = (P, unit, target, tex, name) => { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(target, tex); g.uniform1i(P.u(name), unit) }
  E.drawRoom = (r, cam, { shine = 1, all = 1, top = 99, clip = null } = {}) => {
    const P = E.room, h = r.mesh.head; g.useProgram(P.p); bind(P, 0, T2, r.y, 'uY'); bind(P, 1, T2, r.base, 'uBase'); bind(P, 5, T2, r.tint, 'uTint'); bind(P, 2, T2, r.probe, 'uProbe'); bind(P, 3, TA, E.tiles, 'uTile'); bind(P, 4, g.TEXTURE_3D, E.lut, 'uLut')
    g.uniformMatrix4fv(P.u('uM'), false, cam.M); g.uniform3fv(P.u('uLo'), h.lo); g.uniform3fv(P.u('uHi'), h.hi); g.uniform3fv(P.u('uEye'), cam.eye); g.uniform4fv(P.u('uS'), r.mesh.S)
    const b = h.probe; g.uniform3fv(P.u('uB0'), b.lo); g.uniform3fv(P.u('uB1'), b.hi); g.uniform3fv(P.u('uBc'), b.at); g.uniform1f(P.u('uShine'), shine); g.uniform1f(P.u('uTop'), top); g.uniform1f(P.u('uAll'), all)
    const e = cam.eye, out = clip && (clip.out || e[0] < b.lo[0] || e[1] < b.lo[1] || e[0] > b.hi[0] || e[1] > b.hi[1]); g.uniform3f(P.u('uClip'), out ? .02 : 99, clip ? clip.low : 99, clip ? clip.edge : 0)      // the backs of the walls and the floors next door never got any light: they stay out until we are in
    g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE); g.bindVertexArray(r.mesh.vao); const go = () => { g.drawElements(g.TRIANGLES, r.mesh.solid, g.UNSIGNED_INT, 0); if (r.mesh.count > r.mesh.solid) { g.disable(g.CULL_FACE); g.drawElements(g.TRIANGLES, r.mesh.count - r.mesh.solid, g.UNSIGNED_INT, r.mesh.solid * 4); g.enable(g.CULL_FACE) } }
    if (all < 1) { g.colorMask(false, false, false, false); go(); g.colorMask(true, true, true, true); g.depthFunc(g.LEQUAL); g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA); go(); g.disable(g.BLEND); g.depthFunc(g.LESS) } else go()      // first only the depth: then nothing behind the front surface shines through
    g.bindVertexArray(null); E.drawn += r.mesh.count / 3
  }
  E.drawOutside = (r, cam, all = 1) => {
    const P = E.out, w = r.mesh.head.outside; if (!w || !r.outside) return
    g.useProgram(P.p); bind(P, 0, T2, r.outside, 'uOut'); g.uniform3fv(P.u('uEye'), cam.eye); g.uniform3fv(P.u('uX'), cam.x); g.uniform3fv(P.u('uY'), cam.y); g.uniform3fv(P.u('uZ'), cam.z); g.uniform3fv(P.u('uAt'), w.at)
    g.uniform4f(P.u('uF'), cam.fx, cam.fy, cam.sx, cam.sy); g.uniform4f(P.u('uR'), ...w.az, ...w.el); g.uniform1f(P.u('uFar'), w.far || 16); g.uniform1f(P.u('uAll'), all); if (all < 1) { g.enable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA) }
    g.disable(g.CULL_FACE); g.enable(g.DEPTH_TEST); g.depthFunc(g.LEQUAL); g.depthMask(false); g.bindVertexArray(E.none); g.drawArrays(g.TRIANGLES, 0, 3); g.bindVertexArray(null); g.depthMask(true); g.depthFunc(g.LESS); g.disable(g.BLEND)
  }
  E.loadRoom = async (base, signal) => {                                                                                                          // big steps, and between them a pause until nothing moves on the page
    const rest = () => SV.quiet ? SV.quiet() : 0, [bin, y, c, p] = await Promise.all([SV.bytes(base + '.bin', signal), ...['.y.webp', '.c.webp', '.r.webp'].map(e => SV.picture(base + e, signal))]); await rest()
    const m = await SV.unpack(bin), w = m.head.outside && await SV.picture(base + '.o.webp', signal); await rest(); const r = { mesh: E.mesh(m), base: soft(m) }; await rest()
    r.y = texture(y, { mip: true }); await rest(); r.tint = texture(c); r.probe = texture(p, { mip: true, wrap: true }); r.outside = w && texture(w, { mip: true, wrap: m.head.outside.az[1] - m.head.outside.az[0] > 359 }); for (const i of [y, c, p, w]) i?.close?.()
    r.free = () => { r.mesh.free(); for (const k of ['y', 'tint', 'base', 'probe', 'outside']) if (r[k]) g.deleteTexture(r[k]) }; return r
  }
  return E
}
})()
