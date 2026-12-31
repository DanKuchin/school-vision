/* The school as a model on a table: one cube, 200 cubes, the building, its floors, its graduates and its lines.
   Its floors, cubes and people move, so here the sun and the shadows are live. The rest of the light was measured in Blender (model/web/modelmesh.py).
     const m = await SV.model(E, '3d/model', lut)      E = SV.engine(canvas), lut = the colour table of the model
     m.draw(state, cam, [x, y, w, h])                  state: see START. cam: from SV.view or SV.fit                                       */
(() => {
'use strict'
const SV = window.SV = window.SV || {}
const START = {
  cubes: 0,      // how many of the 200 have arrived (they fall for a while, so 214 = all lie still)
  hop: 1,        // 0 the first cube still stands alone where the front door will be, 1 it lies at the beginning of the first year
  merge: 0,      // 0 three years side by side, 1 pushed together into the shape of the building
  reveal: 99,    // the building stands up to this height in metres, the cubes only above it. 0 = no building
  garden: 1,     // 0 plain base, 1 paving, lawn, fence
  trees: 1,      // 0 flat on the ground, 1 grown
  lift: 0,       // 1 = the floors are lifted apart
  up: null,      // { S1, S2, roof, lid }: 0 to 1, this part rises and disappears, so that we can look and fly into what is below it
  ink: 0,        // 1 = no colour left. It leaves from the roof down
  year: -1,      // 0 to 31.6: how many classes have walked out. 0.5 = the first class is on its way
  people: 1,     // 1 = they are there, 0 = they are gone
  list: null,    // other cubes instead of the 200: x, y, z, turn, three sizes, colour. The planner makes them
  holes: null,   // the edges of empty places, dashed: x, y, z to x, y, z
  tag: 0,        // changes whenever `list` changes, for the shadows
  noon: 0,       // 1 = the sun stands high and the shadows are short
  real: 0        // 1 = the cubes of `list` stand whole beside the finished school
}
const C = 4, SHIFT = [0, 5.8, 5.5, 2.9, 2.6, 0, -.3], EXTRA = [0, 4, 4, 3, 3, 3, 3], AIR = 14                   // the same numbers as in model/kit/maquette.py
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = t => (t = clamp(t), t * t * (3 - 2 * t)), mix = (a, b, t) => a + (b - a) * t

/* the 200 cubes in the order they arrive: the same list as maquette.cubes() */
SV.cubes = () => {
  const out = [], tops = []
  for (let s = 1; s <= 6; s++) {
    const c0 = 12 - 2 * s; let n = 0
    for (let f = 0; f < 3; f++) for (let r = 4; r >= 0; r--) for (const c of [c0 + 1, c0]) {
      let kind = f < 2 || n < 22 ? 0 : n < 25 ? 2 : 1; n++; const front = !r && !f, mine = front && c === 10; if (mine) kind = 3                               // the coral one: first in the first semester, later at the front door. Its seven neighbours close the gap
      const e = [4 + C * c, 27 + C * r, C * f + 2]; out.push({ s, kind, years: [e[0] + SHIFT[s], e[1], e[2]], end: mine ? [16, 27, 2] : front && c > 2 && c < 10 ? [e[0] + C, e[1], e[2]] : e, size: [C, C, C] })
    }
    for (const [c, r] of [[c0 + 1, 2], [c0, 2], [c0, 1], [c0 + 1, 3]].slice(0, EXTRA[s])) { const q = { s, kind: 2, years: [4 + C * c + SHIFT[s], 27 + C * r, 14], fly: 1 }; out.push(q); tops.push(q) }
  }
  const even = x => { const r = Math.round(x), d = Math.abs(x % 1); return d === .5 && r % 2 ? r - 1 : r }                                    // rounds like Python
  tops.sort((a, b) => even(b.years[0] / 6) - even(a.years[0] / 6) || a.years[1] - b.years[1]).forEach((q, k) => { q.end = [36.7 + 3.4 * (4 - (k >> 2)), 6 + C * (k % 4), 3]; q.size = [3.4, C, 6] })
  const i = out.findIndex(q => q.kind === 3), [first] = out.splice(i, 1); out.unshift(first); return out
}

const HEAD = `#version 300 es
precision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;precision highp sampler2DShadow;
`
const LIGHT = `uniform highp sampler2DShadow uShadow;uniform mat4 uL;uniform vec3 uSunDir,uSun;uniform float uTexel,uInk;
float sun(vec3 w,vec3 n){vec4 q=uL*vec4(w+n*.09+uSunDir*.05,1.);vec3 p=q.xyz*.5+.5;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||p.z>1.)return 1.;float a=0.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)a+=texture(uShadow,vec3(p.xy+vec2(x,y)*uTexel*1.4,p.z));return a/9.;}
float ink(float z){return clamp((uInk*24.-(17.-z))/5.5,0.,1.);}
`
const TONE = `uniform sampler3D uLut;vec3 tone(vec3 c){vec3 x=(log2(max(c,1e-6))+10.)/16.;return texture(uLut,clamp(x,0.,1.)*31./32.+.5/32.).rgb;}
`
const OCT = `vec3 oct(vec2 a){vec3 n=vec3(a,1.-abs(a.x)-abs(a.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
`
/* the building and its ground */
const PART_V = HEAD + OCT + `layout(location=0)in vec3 aP;layout(location=2)in vec2 aN;layout(location=3)in vec3 aC;layout(location=4)in uint aK;
uniform mat4 uM;uniform vec3 uLo,uHi,uMove;uniform vec4 uPal[64];uniform float uOpen,uRange,uRise;out vec3 vW,vN,vA,vC,vH;flat out float vT;
void main(){vec4 p=uPal[aK&127u];vH=mix(uLo,uHi,aP);vH.z*=uRise;vW=vH+uMove;vN=oct(aN);vA=aC*aC*uRange*(aK>127u?mix(.16,1.,uOpen):1.);vC=p.rgb;vT=p.a;gl_Position=uM*vec4(vW,1.);}`
const PART_F = HEAD + LIGHT + TONE + `in vec3 vW,vN,vA,vC,vH;flat in float vT;uniform sampler2DArray uTile;uniform vec3 uEye,uPage;uniform vec2 uCut;uniform float uFade,uGlass;out vec4 o;
void main(){if(vH.z>uCut.x)discard;vec3 n=normalize(vN),c=vC,a=abs(n);float i=ink(vH.z);
if(uGlass>0.){vec3 v=normalize(uEye-vW);float f=.05+.95*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);vec3 s=mix(vec3(.42,.46,.44),vec3(.93,.95,.96),clamp(r.z*1.6+.15,0.,1.));o=vec4(mix(tone(mix(vec3(.012,.018,.017),s*.75,f)),uPage,i),mix(mix(.62,.9,f),1.,i)*uFade);return;}
if(vT>0.&&i<1.){float k=floor(vT),s=fract(vT)*10.;if(k>14.){float x=(a.x>.5?vH.y:vH.x)/.24,w=fwidth(x),q=abs(fract(x)-.5);c*=mix(smoothstep(.2,.2+max(w,.12),q)*.62+.5,.93,clamp(w*2.-.4,0.,1.));}else c*=texture(uTile,vec3((a.z>.7?vH.xy:a.x>.7?vH.yz:vH.xz)/s,k-1.)).rgb*1.992;}
float d=max(dot(n,uSunDir),0.);c*=vA+(d>0.&&i<1.?uSun*d*sun(vW,n):vec3(0.));o=vec4(mix(tone(c),uPage,i),uFade);}`
/* cubes: one block, 200 times */
const CUBE_V = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=5)in vec4 iAt;layout(location=6)in vec4 iSize;uniform mat4 uM;uniform vec3 uWood[6];out vec3 vW,vN,vC,vQ;flat out float vK;
void main(){float s=sin(iAt.w),c=cos(iAt.w);vec3 q=aP*iSize.xyz,p=vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z);vN=vec3(aN.x*c-aN.y*s,aN.x*s+aN.y*c,aN.z);vW=p+iAt.xyz;vQ=q+iAt.xyz*1.7;vK=iSize.w;vC=uWood[int(iSize.w+.5)];gl_Position=uM*vec4(vW,1.);}`
const CUBE_F = HEAD + LIGHT + TONE + `in vec3 vW,vN,vC,vQ;flat in float vK;uniform sampler2DArray uTile;uniform vec3 uSky;uniform vec2 uCut;out vec4 o;
void main(){if(vW.z<uCut.x)discard;vec3 n=normalize(vN),a=abs(n),c=vC;if(vK<.5){vec2 t=(a.z>.7?vQ.xy:a.x>.7?vQ.zy:vQ.zx)*.1;c*=mix(vec3(1.),texture(uTile,vec3(t,3.)).rgb*1.992,.8);}
float up=smoothstep(.45,1.,.5+.5*n.z),s=max(dot(n.xy,normalize(uSunDir.xy)),0.);vec3 amb=uSky*mix(vec3(1.39,1.33,1.21)+.38*s,vec3(1.),up);float d=max(dot(n,uSunDir),0.);c*=mix(.9,.95,up)*(amb+(d>0.?uSun*d*sun(vW,n):vec3(0.)));o=vec4(tone(c+mix(.050,.088,up)),1.);}`
/* the table is the page: exactly its colour, only darker where a shadow falls */
const FLOOR_V = HEAD + `layout(location=0)in vec2 aP;uniform mat4 uM;uniform float uZ;out vec3 vW;void main(){vW=vec3(aP,uZ);gl_Position=uM*vec4(vW,1.);}`
const FLOOR_F = HEAD + LIGHT + `in vec3 vW;uniform vec3 uPage,uDark;uniform vec4 uBase;out vec4 o;
void main(){vec2 q=max(max(uBase.xy-vW.xy,vW.xy-uBase.zw),0.);float a=.30*exp(-length(q)/1.1)+.12*exp(-length(q)/5.);float k=(.585*(1.-sun(vW,vec3(0.,0.,1.)))+a)*.62*(1.-ink(-1.));o=vec4(mix(uPage,uDark,k),1.);}`
const PLATE_F = HEAD + LIGHT + TONE + `in vec3 vW;uniform sampler2DArray uTile;uniform vec3 uPage,uC,uSky;out vec4 o;void main(){vec3 c=uC*texture(uTile,vec3(vW.xy/6.,0.)).rgb*1.992;c*=uSky*.985+uSun*uSunDir.z*sun(vW,vec3(0.,0.,1.));o=vec4(mix(tone(c),uPage,ink(0.)),1.);}`
/* only the shape, for the shadows */
const SHAPE_F = `#version 300 es
precision highp float;uniform vec2 uCut;in float vZ;void main(){if(uCut.y>0.?vZ>uCut.x:vZ<uCut.x)discard;}`
const PART_S = HEAD + `layout(location=0)in vec3 aP;uniform mat4 uM;uniform vec3 uLo,uHi,uMove;uniform float uRise;out float vZ;void main(){vec3 h=mix(uLo,uHi,aP);h.z*=uRise;vZ=h.z;gl_Position=uM*vec4(h+uMove,1.);}`
const CUBE_S = HEAD + `layout(location=0)in vec3 aP;layout(location=5)in vec4 iAt;layout(location=6)in vec4 iSize;uniform mat4 uM;out float vZ;void main(){float s=sin(iAt.w),c=cos(iAt.w);vec3 q=aP*iSize.xyz,p=vec3(q.x*c-q.y*s,q.x*s+q.y*c,q.z)+iAt.xyz;vZ=p.z;gl_Position=uM*vec4(p,1.);}`
/* people: aB says which part of the body a corner belongs to. 0 trunk, 1 head, 2 3 legs, 4 5 arms */
const BODY = `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in float aB;layout(location=5)in vec4 iAt;layout(location=6)in vec4 iLook;uniform mat4 uM;
vec3 body(out vec3 n){vec3 p=aP;n=aN;if(aB>1.5){float leg=step(aB,3.5),top=mix(1.36,.86,leg),w=iLook.x*(mod(aB,2.)<.5?1.:-1.)*mix(-.8,1.,leg),s=sin(w),c=cos(w);p.z-=top;p.yz=vec2(p.y*c-p.z*s,p.y*s+p.z*c);p.z+=top;n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);}
p*=iLook.y;float s=sin(-iAt.w),c=cos(-iAt.w);n.xy=vec2(n.x*c-n.y*s,n.x*s+n.y*c);return vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)+iAt.xyz;}
`
const CROWD_V = HEAD + BODY + `uniform vec3 uCloth[24];out vec3 vW,vN,vC;void main(){vec3 n;vW=body(n);vN=n;int k=int(iLook.z+.5);vC=aB<.5||aB>3.5?uCloth[k%12]:aB<1.5?(aP.z>1.60||aN.y<-.3?uCloth[20+k%4]:uCloth[16+k/3%4]):uCloth[12+k/2%4];gl_Position=uM*vec4(vW,1.);}`
const CROWD_F = HEAD + LIGHT + TONE + `in vec3 vW,vN,vC;uniform float uFade;uniform vec3 uSky,uPage;out vec4 o;void main(){vec3 n=normalize(vN);float d=max(dot(n,uSunDir),0.);vec3 c=vC*(uSky*mix(.62,1.,.5+.5*n.z)+(d>0.?uSun*d*sun(vW,n):vec3(0.)));o=vec4(mix(tone(c),uPage,ink(0.)),uFade);}`
const CROWD_S = HEAD + BODY + `out float vZ;void main(){vec3 n;vec3 p=body(n);vZ=p.z;gl_Position=uM*vec4(p,1.);}`
/* lines of constant width on the screen, dashed, because nothing of it is decided */
const LINE_V = HEAD + `layout(location=0)in vec2 aQ;layout(location=5)in vec3 iA;layout(location=6)in vec3 iB;uniform mat4 uM;uniform vec3 uLo,uHi,uEye;uniform vec4 uPx;uniform float uKeep;out vec3 vS;out float vZ,vD,vF;
void main(){vec3 a=mix(uLo,uHi,iA),b=mix(uLo,uHi,iB);vec4 p=uM*vec4(a+normalize(uEye-a)*.3,1.),q=uM*vec4(b+normalize(uEye-b)*.3,1.);vec2 d=(q.xy/q.w-p.xy/p.w)*uPx.xy*.5;float L=max(length(d),1e-4);vec4 r=mix(p,q,aQ.x);vec2 n=vec2(-d.y,d.x)/L,e=d/L*(aQ.x*2.-1.)*.5;float w=uPx.z*.5+.6;
r.xy+=(n*aQ.y*w+e)*2./uPx.xy*r.w;gl_Position=r;vS=vec3(aQ.x*L,aQ.y*w,1.)*r.w;vZ=mix(a.z,b.z,aQ.x);vD=L;vF=max(smoothstep(.8,1.6,L/uPx.w),uKeep);}`
const LINE_F = HEAD + `in vec3 vS;in float vZ,vD,vF;uniform vec4 uPx;uniform vec3 uCol;uniform float uInk,uAll;out vec4 o;
void main(){float s=vS.x/vS.z,y=abs(vS.y/vS.z),n=floor(vD/uPx.w+.5),i=clamp((uInk*24.-(17.-vZ))/5.5,0.,1.);float g=n<1.?1.:smoothstep(-.6,.6,(abs(fract(s/vD*n)-.5)-.20)*vD/n);o=vec4(uCol,clamp(uPx.z*.5+.5-y,0.,1.)*g*i*uAll*vF);}`

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), linear = h => hex(h).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
const PAGE = hex('#F5F2EA'), DARK = hex('#6E6552'), LINE = hex('#4A4B43'), WOOD = ['#E3C79A', '#2C7F77', '#F6EBD6', '#D15836', '#8DB9A9', '#D3C09C'].map(linear).flat()
const CLOTH = ['#E8E2D4', '#7D8E96', '#4F6B73', '#B9AF9B', '#2F5D5A', '#D9CDB4', '#5B5F58', '#9CA79A', '#C7B48C', '#3E4A55', '#A9B7BC', '#EFEBE2',   '#2F3944', '#4A4640', '#6A6D66', '#3A4F66',   '#C99B78', '#E3BD9C', '#8F6246', '#D8AC88',   '#2B2320', '#4B3426', '#6B4A30', '#1F1C1B'].map(linear).flat()
const TILE = { paving: [6, 4.8], grass: [7, 9], model_table: [1, 6], kit_plaster_ext: [1, 6], path: [5, 6], court: [12, 5], wood: [15, 0], model_ramp: [1, 6] }

function block() {                                                                                                                                 // a cube with soft edges, 44 triangles
  const P = [], N = [], h = .5, b = .5 - .0175, S = [-1, 1], tri = (...q) => { for (const p of q) { P.push(...p[0]); N.push(...p[1]) } }
  const quad = (a, b, c, d) => { const u = b[0].map((v, i) => v - a[0][i]), w = c[0].map((v, i) => v - a[0][i]), k = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], n = a[1].map((v, i) => v + b[1][i] + c[1][i]), f = k[0] * n[0] + k[1] * n[1] + k[2] * n[2] < 0; f ? (tri(a, c, b), d && tri(a, d, c)) : (tri(a, b, c), d && tri(a, c, d)) }
  const at = (ax, s, u, v) => { const p = [0, 0, 0], n = [0, 0, 0]; p[ax] = s * h; p[(ax + 1) % 3] = u * b; p[(ax + 2) % 3] = v * b; n[ax] = s; return [p, n] }
  for (let ax = 0; ax < 3; ax++) for (const s of S) {
    quad(at(ax, s, -1, -1), at(ax, s, 1, -1), at(ax, s, 1, 1), at(ax, s, -1, 1))
    const bx = (ax + 1) % 3; for (const t of S) quad(at(ax, s, t, -1), at(ax, s, t, 1), at(bx, t, 1, s), at(bx, t, -1, s))
  }
  for (const x of S) for (const y of S) for (const z of S) quad(at(0, x, y, z), at(1, y, z, x), at(2, z, x, y))
  return [new Float32Array(P), new Float32Array(N)]
}

function person() {                                                                                                                                // 58 triangles, 1.70 m, facing north (+y), quiet: no face
  const P = [], N = [], B = []
  const ring = (z0, r0, z1, r1, n, x, y, part, caps = 3) => {                                                                                      // an upright piece with an oval section
    const q = (z, r, k) => [x + Math.cos(k / n * 6.2832 + .4) * r[0], y + Math.sin(k / n * 6.2832 + .4) * r[1], z]
    for (let k = 0; k < n; k++) {
      const a = q(z0, r0, k), b = q(z0, r0, k + 1), c = q(z1, r1, k + 1), d = q(z1, r1, k), m = p => { const v = [(p[0] - x) / (r0[0] + r1[0]), (p[1] - y) / (r0[1] + r1[1]), .1], l = Math.hypot(...v); return v.map(t => t / l) }
      for (const t of [a, b, c, a, c, d]) { P.push(...t); N.push(...m(t)); B.push(part) }
      if (caps & 1) for (const t of [d, c, [x, y, z1]]) { P.push(...t); N.push(0, 0, 1); B.push(part) }
    }
  }
  ring(.84, [.165, .115], 1.42, [.205, .105], 6, 0, 0, 0); ring(1.45, [.075, .085], 1.60, [.085, .10], 5, 0, .015, 1, 0); ring(1.60, [.085, .10], 1.70, [.045, .055], 5, 0, .015, 1)
  for (const s of [-1, 1]) { ring(0, [.05, .07], .87, [.08, .09], 4, s * .085, 0, s < 0 ? 2 : 3, 0); ring(.72, [.035, .04], 1.38, [.05, .055], 3, s * .235, 0, s < 0 ? 4 : 5, 0) }
  return [new Float32Array(P), new Float32Array(N), new Float32Array(B)]
}

SV.model = async (E, base, lut, signal) => {
  const g = E.g, T2 = g.TEXTURE_2D, [zip, zipped] = await Promise.all([SV.bytes(base + '.bin', signal), SV.bytes(base + '.lines', signal)]), m = await SV.unpack(zip), H = m.head, ends = new Uint16Array(await SV.gunzip(zipped))
  const parts = E.program(PART_V, PART_F), cube = E.program(CUBE_V, CUBE_F), floor = E.program(FLOOR_V, FLOOR_F), PLATE = E.program(FLOOR_V, PLATE_F), partS = E.program(PART_S, SHAPE_F), cubeS = E.program(CUBE_S, SHAPE_F), crowdP = E.program(CROWD_V, CROWD_F), crowdS = E.program(CROWD_S, SHAPE_F), lineP = E.program(LINE_V, LINE_F)
  const buf = (d, t = g.ARRAY_BUFFER, u = g.STATIC_DRAW) => { const b = g.createBuffer(); g.bindBuffer(t, b); g.bufferData(t, d, u); return b }
  const vao = f => { const v = g.createVertexArray(); g.bindVertexArray(v); f(); g.bindVertexArray(null); return v }, attr = (i, n, type, norm, stride = 0, off = 0, step = 0) => { g.enableVertexAttribArray(i); g.vertexAttribPointer(i, n, type, norm, stride, off); if (step) g.vertexAttribDivisor(i, step) }
  const mesh = m => vao(() => { buf(m.position); attr(0, 3, g.UNSIGNED_SHORT, true); buf(m.normal); attr(2, 2, g.BYTE, true); buf(m.colour); attr(3, 3, g.UNSIGNED_BYTE, true); buf(m.kind); g.enableVertexAttribArray(4); g.vertexAttribIPointer(4, 1, g.UNSIGNED_BYTE, 0, 0); buf(m.index, g.ELEMENT_ARRAY_BUFFER) }), school = mesh(m)
  const cubes = SV.cubes(), MOST = 480, inst = new Float32Array(MOST * 8), [bp, bn] = block(); let ib
  const blocks = vao(() => { buf(bp); attr(0, 3, g.FLOAT); buf(bn); attr(1, 3, g.FLOAT); ib = buf(inst, g.ARRAY_BUFFER, g.DYNAMIC_DRAW); attr(5, 4, g.FLOAT, false, 32, 0, 1); attr(6, 4, g.FLOAT, false, 32, 16, 1) })
  const table = vao(() => { buf(new Float32Array([-900, -900, 900, -900, -900, 900, 900, 900])); attr(0, 2, g.FLOAT) }), plateV = vao(() => { buf(new Float32Array([0, 0, 56, 0, 0, 72, 56, 72])); attr(0, 2, g.FLOAT) })
  H.palette[H.names.indexOf('model_table')] = H.palette[H.names.indexOf('model_table')].map(v => v * 1.114)                          // the pattern on the base is a little darker than its paint
  const colours = H => { const p = new Float32Array(256); H.names.forEach((n, i) => { const t = TILE[n]; p.set([...H.palette[i], t ? t[0] + t[1] / 10 % 1 : 0], i * 4) }); return p }, pal = colours(H)
  let inside = null; const furnish = async () => { const q = await SV.unpack(await SV.bytes(base + '_in.bin', signal)); inside = { parts: q.head.parts, vao: mesh(q), pal: colours(q.head) }; last = '' }      // the furniture comes in a file of its own, when the reader starts to scroll
  /* lines: six columns of numbers, one row for each edge */
  const nl = ends.length / 6, ends2 = new Uint16Array(nl * 6); for (let i = 0; i < nl; i++) for (let k = 0; k < 6; k++) ends2[i * 6 + k] = ends[k * nl + i]
  const quad = new Float32Array([0, -1, 1, -1, 0, 1, 1, 1]), drawing = (from, n) => [n, vao(() => { buf(quad); attr(0, 2, g.FLOAT); buf(ends2.subarray(from * 6, (from + n) * 6)); attr(5, 3, g.UNSIGNED_SHORT, true, 12, 0, 1); attr(6, 3, g.UNSIGNED_SHORT, true, 12, 6, 1) })]
  const rounds = H.lines.trees || [nl, 0], lines = [drawing(0, rounds[0]), drawing(rounds[0] + rounds[1], nl - rounds[0] - rounds[1])], circles = drawing(...rounds), EDGES = 600; let hb; const gaps = vao(() => { buf(quad); attr(0, 2, g.FLOAT); hb = buf(new Float32Array(EDGES * 6), g.ARRAY_BUFFER, g.DYNAMIC_DRAW); attr(5, 3, g.FLOAT, false, 24, 0, 1); attr(6, 3, g.FLOAT, false, 24, 12, 1) })       // the short pieces of a circle always stay, other short lines go when they get too small to read
  /* people */
  const [pp, pn, pb] = person(), K = H.crowd, N = K.length / 4, folk = new Float32Array(N * 8), done = new Float32Array(N / 100).fill(-9); let fbuf
  const crowd = vao(() => { buf(pp); attr(0, 3, g.FLOAT); buf(pn); attr(1, 3, g.FLOAT); buf(pb); attr(2, 1, g.FLOAT); fbuf = buf(folk, g.ARRAY_BUFFER, g.DYNAMIC_DRAW); attr(5, 4, g.FLOAT, false, 32, 0, 1); attr(6, 4, g.FLOAT, false, 32, 16, 1) })

  /* shadows: the sun looks at the model from far away */
  const SIZE = 2048, depth = g.createTexture(); g.activeTexture(g.TEXTURE7); g.bindTexture(T2, depth); g.texStorage2D(T2, 1, g.DEPTH_COMPONENT24, SIZE, SIZE)
  for (const [k, v] of [[g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE], [g.TEXTURE_COMPARE_FUNC, g.LEQUAL], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(T2, k, v)
  const fb = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, T2, depth, 0); g.drawBuffers([g.NONE]); g.readBuffer(g.NONE); g.bindFramebuffer(g.FRAMEBUFFER, null)
  let D, X, Y, light, noon = -1
  const sunAt = h => {                                                                                                                            // 0 as on the whole page, 1 high in the sky: short shadows
    if (h === noon) return; noon = h; const a = H.sun.dir, l = Math.hypot(a[0], a[1]), e = mix(Math.atan2(a[2], l), 1.36, h); D = h ? [a[0] / l * Math.cos(e), a[1] / l * Math.cos(e), Math.sin(e)] : a; light = H.sun.light.map(v => v * a[2] / D[2])
    X = [a[1] / l, -a[0] / l, 0]; Y = [X[1] * D[2] - X[2] * D[1], X[2] * D[0] - X[0] * D[2], X[0] * D[1] - X[1] * D[0]].map(v => -v)
  }; sunAt(0)
  const sunView = b => {                                                                                                                          // b = the box that throws and catches shadows
    let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < 8; i++) { const p = [b[i & 1 ? 3 : 0], b[i & 2 ? 4 : 1], b[i & 4 ? 5 : 2]], q = [X, Y, D].map(a => a[0] * p[0] + a[1] * p[1] + a[2] * p[2]); lo = lo.map((v, k) => Math.min(v, q[k])); hi = hi.map((v, k) => Math.max(v, q[k])) }
    const s = [0, 1].map(k => 2 / (hi[k] - lo[k])), z = -2 / (hi[2] - lo[2] + 20)
    return [X[0] * s[0], Y[0] * s[1], D[0] * z, 0, X[1] * s[0], Y[1] * s[1], D[1] * z, 0, X[2] * s[0], Y[2] * s[1], D[2] * z, 0, -(hi[0] + lo[0]) / 2 * s[0], -(hi[1] + lo[1]) / 2 * s[1], -(hi[2] + lo[2]) / 2 * z, 1]
  }
  let L = null, last = ''
  const place = s => {                                                                                                                            // where every cube is now. Returns how many are on the table or in the air
    let n = 0
    if (s.list) { n = Math.min(MOST, s.list.length / 8); g.bindBuffer(g.ARRAY_BUFFER, ib); g.bufferSubData(g.ARRAY_BUFFER, 0, s.list, 0, n * 8); return n }
    if (s.cubes > 0) for (const [i, q] of cubes.entries()) {
      const t = i ? clamp((s.cubes - i) / AIR) : 1; if (t <= 0) continue
      const a = ease(s.merge * 1.5 - (q.fly ? .1 + .3 * (i % 7) / 7 : .5 * Math.abs(q.years[0] - 16) / 40)), fall = (1 - t) * (1 - t) * 26, k = clamp(t * 4), hop = q.fly ? Math.sin(Math.PI * a) * 9 : 0, r = i ? ((i * 137 % 11) - 5) * .0018 * (1 - a) : 0
      if (!i) {                                                                                                                                   // the coral one jumps to the first year, and later comes home along the front
        const h = ease(s.hop), m = ease(s.merge * 1.15 - .08), u = Math.sin(Math.PI * h), v = Math.sin(Math.PI * m), at = k => mix(mix(q.end[k], q.years[k], h), q.end[k], m)
        inst.set([at(0), at(1) - v * 7.5, at(2) + u * 11 + v * 1.2, 0, C * .995, C * .995, C * .995, q.kind], 0); n++; continue
      }
      inst.set([mix(q.years[0], q.end[0], a), mix(q.years[1], q.end[1], a), mix(q.years[2], q.end[2], a) + fall + hop, r, ...q.size.map(v => mix(C, v, a) * k * (s.reveal > 0 ? .985 : .995)), q.kind], n * 8); n++
    }
    if (n) { g.bindBuffer(g.ARRAY_BUFFER, ib); g.bufferSubData(g.ARRAY_BUFFER, 0, inst, 0, n * 8) }
    return n
  }
  /* The way of a class: out of the front door, over the square, through the gate, down the ramp, then straight to its place on the page */
  const WAY = [[17.05, 26.5], [17.05, -2.4], [17.05, -8.4]], TIME = 2.6, height = y => y > -2.4 ? -.02 : y < -8.4 ? -.92 : mix(-.02, -.92, (-2.4 - y) / 6)
  const walk = year => {                                                                                                                          // returns how many people are outside
    let n = 0
    for (let c = 0; c < N / 100; c++) {
      const t = clamp((year - c) / TIME, -.001, 1.02); if (t > 0) n = (c + 1) * 100; if (done[c] === t) continue; done[c] = t
      for (let p = 0; p < 100; p++) {
        const i = c * 100 + p, x = K[i * 4] / 100, y = K[i * 4 + 1] / 100, row = Math.floor(p / 5), side = (p % 5 - 2) * .52 + ((i * 53 % 17) / 17 - .5) * .3, l1 = 28.9, l2 = 34.9, ex = 17.05 + side * 1.6, l3 = Math.hypot(x - ex, y + 8.4), all = l2 + l3
        const s = t * (all + 22) - row * .98 - (i * 31 % 13) / 26; let X_, Y_, h, w = 0
        if (s <= 0) { folk.set([17.05, 30, -5, 0, 0, 0, 0, 0], i * 8); continue }
        if (s >= all) { X_ = x; Y_ = y; h = K[i * 4 + 2] / 100 }
        else {
          if (s < l2) { const k = ease((s - 1.5) / 8); X_ = 17.05 + side * mix(1, 1.6, k); Y_ = 26.5 - s; h = Math.PI }
          else { const k = (s - l2) / l3; X_ = mix(ex, x, k); Y_ = mix(-8.4, y, k); h = Math.atan2(x - ex, y + 8.4); const e = clamp((all - s) / 1.2); let d = K[i * 4 + 2] / 100 - h; d = Math.atan2(Math.sin(d), Math.cos(d)); h += d * (1 - e) }
          w = Math.sin(s * 4.4 + i) * .52 * clamp((all - s) / .8)
        }
        folk.set([X_, Y_, height(Y_), h, w, .94 + (i * 29 % 23) / 23 * .13, K[i * 4 + 3], 1], i * 8)
      }
      g.bindBuffer(g.ARRAY_BUFFER, fbuf); g.bufferSubData(g.ARRAY_BUFFER, c * 3200, folk, c * 800, 800)
    }
    return n
  }
  const move = (name, s) => [0, 0, s.lift * (({ S1: 1, S2: 2, roof: 3 })[name] || 0) * H.step + (name === 'lid' ? s.lift * H.lid : 0) - (/^y\d/.test(name) ? H.letters : 0) + ease(s.up?.[name] || 0) * 14]
  const run = (P, name, s) => {
    const own = name.endsWith('_in'), r = own ? inside?.parts[name] : H.parts[name]; if (!r) return; if (own) { g.bindVertexArray(inside.vao); if (P === parts) g.uniform4fv(P.u('uPal'), inside.pal) }
    g.uniform3fv(P.u('uMove'), move(name.replace(/_(glass|in)$/, ''), s)); g.uniform1f(P.u('uRise'), name === 'trees' ? Math.max(s.trees, .001) : 1); g.drawElements(g.TRIANGLES, r[1], g.UNSIGNED_INT, r[0] * 4); E.drawn += r[1] / 3
    if (own) { g.bindVertexArray(school); if (P === parts) g.uniform4fv(P.u('uPal'), pal) }
  }
  const HOUSE = ['G', 'S1', 'S2', 'roof', 'hall', 'lid'], there = (s, p) => 1 - ease(((s.up?.[p] || 0) - .35) / .6), open = s => s.lift > .004 || HOUSE.some(p => s.up?.[p] > .004), floors = s => open(s) ? HOUSE.flatMap(p => [p, p + '_in']) : HOUSE      // furniture is only drawn while the house is open

  const shadows = (s, n, k) => {
    const box = s.year >= 0 ? [-20, -80, -1, 60, 76, 16] : [-3, -3, -1, 59, 75, s.list ? 48 : 16 + s.lift * 29], key = [s.tag, s.noon, s.garden > .5, s.trees, s.reveal, s.lift, s.cubes, s.merge, s.hop, s.year, s.people > .5, ...HOUSE.map(p => s.up?.[p] || 0)].join(); if (key === last) return; last = key
    L = sunView(box); g.bindFramebuffer(g.FRAMEBUFFER, fb); g.viewport(0, 0, SIZE, SIZE); g.clearDepth(1); g.clear(g.DEPTH_BUFFER_BIT); g.enable(g.DEPTH_TEST); g.disable(g.CULL_FACE); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(1.5, 3)
    g.useProgram(partS.p); g.uniformMatrix4fv(partS.u('uM'), false, L); g.uniform3fv(partS.u('uLo'), H.lo); g.uniform3fv(partS.u('uHi'), H.hi); g.bindVertexArray(school); g.uniform2f(partS.u('uCut'), 99, 1); run(partS, 'base', s); if (s.garden > .5) run(partS, 'site', s); if (s.trees > .02) run(partS, 'trees', s)
    if (s.reveal > 0) { g.uniform2f(partS.u('uCut'), s.reveal, 1); floors(s).forEach(p => there(s, p.replace('_in', '')) > .5 && run(partS, p, s)) }
    if (n) { g.useProgram(cubeS.p); g.uniformMatrix4fv(cubeS.u('uM'), false, L); g.uniform2f(cubeS.u('uCut'), s.reveal > 0 && !s.real ? s.reveal : -9, -1); g.bindVertexArray(blocks); g.drawArraysInstanced(g.TRIANGLES, 0, bp.length / 3, n) }
    if (k && s.people > .5) { g.useProgram(crowdS.p); g.uniformMatrix4fv(crowdS.u('uM'), false, L); g.uniform2f(crowdS.u('uCut'), 99, 1); g.bindVertexArray(crowd); g.drawArraysInstanced(g.TRIANGLES, 0, pp.length / 3, k) }
    g.disable(g.POLYGON_OFFSET_FILL); g.bindVertexArray(null); g.bindFramebuffer(g.FRAMEBUFFER, null)
  }
  const use = (P, cam, s) => {
    g.useProgram(P.p); g.uniformMatrix4fv(P.u('uM'), false, cam.M); g.activeTexture(g.TEXTURE0); g.bindTexture(T2, depth); g.uniform1i(P.u('uShadow'), 0); g.uniformMatrix4fv(P.u('uL'), false, L); g.uniform3fv(P.u('uSunDir'), D); g.uniform3fv(P.u('uSun'), light); g.uniform1f(P.u('uTexel'), 1 / SIZE)
    g.uniform3fv(P.u('uPage'), PAGE); g.uniform3fv(P.u('uSky'), H.sky); g.uniform1f(P.u('uInk'), s.ink); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_3D, lut); g.uniform1i(P.u('uLut'), 1); g.activeTexture(g.TEXTURE2); g.bindTexture(g.TEXTURE_2D_ARRAY, E.tiles); g.uniform1i(P.u('uTile'), 2); return P
  }
  const blend = on => { on ? g.enable(g.BLEND) : g.disable(g.BLEND); g.blendFuncSeparate(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA, g.ONE, g.ONE_MINUS_SRC_ALPHA) }

  const draw = (state, cam, view) => {
    const s = { ...START, ...state }, n = s.reveal < 14 || s.real ? place(s) : 0, k = s.year >= 0 && s.people > 0 ? walk(s.year) : 0; sunAt(s.noon); shadows(s, n, k); g.viewport(...view); g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE); g.depthFunc(g.LESS); blend(false)
    let P = use(floor, cam, s); g.uniform1f(P.u('uZ'), -.92); g.uniform3fv(P.u('uDark'), DARK); g.uniform4f(P.u('uBase'), -2.4, -2.4, 58.4, 74.4); g.bindVertexArray(table); g.drawArrays(g.TRIANGLE_STRIP, 0, 4)
    if (s.garden < 1) { P = use(PLATE, cam, s); g.uniform1f(P.u('uZ'), -.0205); g.uniform3fv(P.u('uC'), H.palette[H.names.indexOf('model_table')]); g.bindVertexArray(plateV); g.drawArrays(g.TRIANGLE_STRIP, 0, 4) }
    const building = () => { P = use(parts, cam, s); g.uniform3fv(P.u('uLo'), H.lo); g.uniform3fv(P.u('uHi'), H.hi); g.uniform1f(P.u('uRange'), H.range); g.uniform4fv(P.u('uPal'), pal); g.uniform3fv(P.u('uEye'), cam.eye); g.uniform1f(P.u('uOpen'), clamp(Math.max(s.lift, ...Object.values(s.up || {})) * 3)); g.uniform1f(P.u('uFade'), 1); g.uniform1f(P.u('uGlass'), 0); g.uniform2f(P.u('uCut'), 99, 1); g.bindVertexArray(school) }
    building(); run(P, 'base', s)
    if (s.year >= 0 && s.people > 0) { blend(s.people < 1); g.uniform1f(P.u('uFade'), s.people); run(P, 'ramp', s); blend(false); g.uniform1f(P.u('uFade'), 1) }
    if (s.cubes > 1 && s.merge < .5) for (let y = 1; y < 4; y++) { const a = clamp((s.cubes - [0, 0, 68, 134][y]) / 24) * (1 - ease(s.merge * 3)); if (a > 0) { blend(a < 1); g.uniform1f(P.u('uFade'), a); run(P, 'y' + y, s) } }
    if (s.garden > 0) { blend(s.garden < 1); g.uniform1f(P.u('uFade'), s.garden); run(P, 'site', s) }
    blend(false); g.uniform1f(P.u('uFade'), 1)
    if (s.trees > .02 && s.ink < .96) { blend(s.ink > .55); g.uniform1f(P.u('uFade'), 1 - ease((s.ink - .55) / .4)); run(P, 'trees', s); blend(false); g.uniform1f(P.u('uFade'), 1) }
    if (s.reveal > 0) {
      g.uniform2f(P.u('uCut'), s.reveal, 1)
      for (const p of floors(s)) {
        const a = there(s, p.replace('_in', '')); if (a <= 0) continue; if (a >= 1) { run(P, p, s); continue }
        g.uniform1f(P.u('uFade'), a); g.colorMask(false, false, false, false); run(P, p, s); g.colorMask(true, true, true, true); g.depthFunc(g.LEQUAL); blend(true); run(P, p, s); blend(false); g.depthFunc(g.LESS); g.uniform1f(P.u('uFade'), 1)
      }
    }
    if (n) { P = use(cube, cam, s); g.uniform3fv(P.u('uWood'), WOOD); g.uniform2f(P.u('uCut'), s.reveal > 0 && !s.real ? s.reveal : -9, 1); g.bindVertexArray(blocks); g.drawArraysInstanced(g.TRIANGLES, 0, bp.length / 3, n); E.drawn += n * bp.length / 9 }
    if (k) { P = use(crowdP, cam, s); g.uniform3fv(P.u('uCloth'), CLOTH); g.uniform1f(P.u('uFade'), s.people); g.bindVertexArray(crowd); const go = () => g.drawArraysInstanced(g.TRIANGLES, 0, pp.length / 3, k); if (s.people < 1) { g.colorMask(false, false, false, false); go(); g.colorMask(true, true, true, true); g.depthFunc(g.LEQUAL); blend(true) } go(); blend(false); g.depthFunc(g.LESS); E.drawn += k * pp.length / 9 }
    if (s.reveal > 0) { building(); g.uniform2f(P.u('uCut'), s.reveal, 1); g.uniform1f(P.u('uGlass'), 1); blend(true); g.depthMask(false); HOUSE.forEach(p => { const a = there(s, p); if (a > 0) { g.uniform1f(P.u('uFade'), a); run(P, p + '_glass', s) } }); g.depthMask(true); blend(false) }
    const px = s.px || 1, small = view[2] / px < 600, pen = (lo, hi, ink, thick, dash) => { P = lineP; g.useProgram(P.p); g.uniformMatrix4fv(P.u('uM'), false, cam.M); g.uniform3fv(P.u('uLo'), lo); g.uniform3fv(P.u('uHi'), hi); g.uniform3fv(P.u('uEye'), cam.eye); g.uniform4f(P.u('uPx'), view[2], view[3], thick * px, dash * px); g.uniform3fv(P.u('uCol'), LINE); g.uniform1f(P.u('uInk'), ink); g.uniform1f(P.u('uAll'), 1); g.disable(g.CULL_FACE); g.depthMask(false); g.depthFunc(g.LEQUAL); blend(true) }
    if (s.holes?.length) { pen([0, 0, 0], [1, 1, 1], 2, small ? 1.25 : 1.7, small ? 5.5 : 8.5); const n = Math.min(EDGES, s.holes.length / 6); g.bindBuffer(g.ARRAY_BUFFER, hb); g.bufferSubData(g.ARRAY_BUFFER, 0, s.holes, 0, n * 6); g.uniform1f(P.u('uKeep'), 1); g.bindVertexArray(gaps); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, n); blend(false); g.depthMask(true); g.depthFunc(g.LESS); E.drawn += n * 2 }
    if (s.ink > .01) {
      pen(H.lo, H.hi, s.ink, small ? .85 : 1.15, small ? 5.5 : 8.5); for (const [q, v] of [...lines, circles]) if (q) { g.uniform1f(P.u('uKeep'), v === circles[1] ? 1 : 0); g.bindVertexArray(v); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, q) } blend(false); g.depthMask(true); g.depthFunc(g.LESS); E.drawn += nl * 2
    }
    g.bindVertexArray(null)
  }
  return { draw, furnish, head: H, cubes, people: N }
}
})()
