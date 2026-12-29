// The realistic view: silk, dew, insects, and spiders, all drawn in code with WebGL2.
// It only reads what it is given and never touches the simulation. Its randomness is its own.
import { SPIRAL, FRAME } from "./core.js";
import * as wild from "./wild.js";
import { openStand } from "./stand.js";

const COMMON = `#version 300 es
precision highp float; precision highp sampler2D;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
vec2 hash2(vec2 p){ return vec2(hash(p),hash(p+17.17)); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
`;
const FULL = COMMON + `out vec2 uv; void main(){ vec2 p=vec2(gl_VertexID%2,gl_VertexID/2); uv=p; gl_Position=vec4(p*2.-1.,0,1);} `;

// World space: y down, light from uSun. uView is (scale x, scale y, offset y, offset x).
const WORLD = `uniform vec4 uView; uniform sampler2D uNodes; uniform sampler2D uThreads; uniform vec2 uPixels; uniform vec2 uSun;
vec2 clip(vec2 w){ return vec2((w.x+uView.w)*uView.x, -(w.y+uView.z)*uView.y); }
vec2 node(int i){ return texelFetch(uNodes, ivec2(i,0), 0).xy; }
`;

const BACKGROUND = COMMON + `in vec2 uv; out vec4 o; uniform float uAspect; uniform vec2 uLight; uniform float uPlace;
vec3 leaf(vec2 p){
  float a=noise(p*1.6+3.), b=noise(p*3.1+vec2(9.,2.)), c=noise(vec2(p.x*2.2-p.y*1.3,p.y*.8)+20.);
  vec3 dark=vec3(.006,.014,.009), mid=vec3(.028,.060,.022), warm=vec3(.13,.13,.035);
  vec3 col=mix(dark,mid,smoothstep(.25,.8,a)); return mix(col,warm,smoothstep(.5,.95,b*c*1.7)*.6);
}
// An open gap: pale sky and a far line of trees over a meadow, all well out of focus.
vec3 open(vec2 p){
  float ridge=-.17+.05*noise(vec2(p.x*1.7,3.)), trees=ridge+.035+.10*noise(vec2(p.x*3.1,8.))+.03*noise(vec2(p.x*9.,5.));
  vec3 air=mix(vec3(.135,.150,.115),vec3(.040,.090,.135),smoothstep(-.14,.42,p.y)); air+=vec3(.045,.044,.040)*smoothstep(.45,.85,noise(p*vec2(1.6,4.)+4.));
  vec3 wood=mix(vec3(.050,.078,.050),vec3(.088,.108,.070),noise(p*5.));
  vec3 grass=mix(vec3(.030,.048,.014),vec3(.135,.130,.042),smoothstep(-.5,-.15,p.y))*(.65+.7*noise(vec2(p.x*7.,p.y*3.)));
  return mix(mix(grass,wood,smoothstep(-.03,.02,p.y-ridge)),air,smoothstep(-.035,.035,p.y-trees));
}
// Deep bramble: canes crossing in the dark, with a few berries.
vec3 deep(vec2 p){
  vec3 col=leaf(p*1.5+7.)*.42+vec3(.002,.006,.007);
  for(int i=0;i<9;i++){ vec2 h=hash2(vec2(float(i),41.)); float a=(h.x-.5)*2.6+1.57, off=(h.y-.5)*1.5, wide=.010+.016*hash(vec2(float(i),7.));
    vec2 d=vec2(cos(a),sin(a)); float s=dot(p,d), side=dot(p,vec2(-d.y,d.x))-off-.10*sin(s*2.6+h.x*9.); float body=smoothstep(wide*1.7,wide*.5,abs(side));
    col=mix(col,vec3(.020,.012,.010)+vec3(.050,.040,.022)*smoothstep(-.2,1.,side/wide),body*.8); }
  vec2 g=p/.085, id=floor(g);
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 c=id+vec2(x,y), h=hash2(c+77.); if(noise(c*.45+3.)<.62||hash(c+12.)>.6) continue;
    float e=length((c+.2+.6*h-g)*.085)/(.018+.010*h.x); col=mix(col,mix(vec3(.10,.008,.022),vec3(.022,.008,.030),step(.5,h.y)),smoothstep(1.,.7,e)*.8*smoothstep(.26,.40,length(p))); }
  return col;
}
void main(){
  vec2 p=vec2((uv.x-.5)*uAspect,uv.y-.5);
  vec2 sun=uLight;
  vec3 col=uPlace<.5?open(p):uPlace>1.5?deep(p):leaf(p);
  float shine=uPlace>1.5?.38:1., lights=uPlace<.5?(p.y<-.2?.45:.12):uPlace>1.5?.34:1.;
  float d=length((p-sun)*vec2(.9,1.));
  col+=shine*(vec3(1.,.70,.32)*.26*exp(-d*d*11.)+vec3(.50,.46,.17)*.085*exp(-d*2.6));
  // Out-of-focus points of light, larger and fainter in nearer layers.
  for(int L=0;L<3;L++){
    float cell=.11+.07*float(L); vec2 g=p/cell+float(L)*7.3, id=floor(g);
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 c=id+vec2(x,y); vec2 h=hash2(c+float(L)*31.); float keep=hash(c+5.5+float(L));
      vec2 q=(c+.2+.6*h-g)*cell; vec2 at=p+q;
      float glow=exp(-length(at-sun)*2.6);
      if(keep>(.16+.62*glow)*lights) continue;
      float r=cell*(.26+.3*h.x), e=length(q)/r;
      float disc=smoothstep(1.,.86,e)*(.62+.38*smoothstep(.5,.95,e));
      vec3 tint=mix(vec3(.30,.42,.12),vec3(1.,.74,.36),clamp(h.y*.5+glow,0.,1.));
      col+=tint*disc*(.016+.17*glow)*(.3+.9*h.y)/(1.+.5*float(L));
    }
  }
  o=vec4(col,1);
}`;
// The foliage was drawn once. Here it stirs in the wind, and light shifts between the leaves.
const COPY = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uShift; uniform vec2 uWind; uniform float uTime; uniform float uAspect; uniform vec2 uLight;
void main(){ vec2 p=vec2(uv.x*uAspect,uv.y); float wind=length(uWind), t=uTime;
  vec2 stir=vec2(noise(p*2.2+vec2(t*.55,t*.2))-.5,noise(p*2.2+vec2(7.-t*.3,t*.5))-.5)*vec2(.022,.013)+vec2(noise(p*6.+t*1.3)-.5,noise(p*6.+31.-t*1.1)-.5)*.0045;
  vec2 at=(uv-.5)*.92+.5+uShift+stir*(.25+wind)-vec2(uWind.x,-uWind.y)*.006; vec3 col=texture(uTex,at).rgb;
  vec2 d=p-vec2(.5*uAspect,.5)-uLight; float far=length(d), ang=atan(d.x,-d.y);
  float ray=smoothstep(.42,.85,noise(vec2(ang*5.+t*.06,t*.05+3.))*.6+noise(vec2(ang*13.-t*.09,t*.11+9.))*.4);
  col*=.90+.22*noise(p*2.6-vec2(t*.35*sign(uWind.x+.001),0.)); col+=vec3(1.,.80,.45)*ray*.060*exp(-far*1.7)*smoothstep(.02,.25,far); o=vec4(col,1); }`;
const TWIG_V = COMMON + WORLD + `layout(location=0) in vec4 seg; layout(location=1) in float girth; uniform vec2 uWind; uniform float uTime; out vec2 q0; out vec2 world; out float len; flat out float bent;
void main(){ float wide=abs(girth); vec2 a=seg.xy,d=normalize(seg.zw-a),n=vec2(-d.y,d.x); len=length(seg.zw-a);
  float s=float(gl_VertexID%2),t=float(gl_VertexID/2)*2.-1.; float w=wide*(1.+s*.9);
  world=mix(a-d*wide*.6,seg.zw,s)+n*t*w*2.6;
  // Twigs lean from the web's anchor, which stays put. A negative width marks a stiff one.
  float beat=seg.x*2.1+seg.y; vec2 lean=vec2(uWind.x*(.30+.20*sin(uTime*1.5+beat)+.07*sin(uTime*4.1+beat*2.)),uWind.y*.08); world+=step(0.,girth)*s*lean; q0=vec2(s*len/wide,t*2.6); bent=seg.x*7.+seg.y*3.; gl_Position=vec4(clip(world),0,1); }`;
const TWIG_F = COMMON + `in vec2 q0; in vec2 world; in float len; flat in float bent; out vec4 o; uniform vec2 uSun;
void main(){ vec2 q=q0; float far=smoothstep(0.,12.,q.x); q.y+=far*(.95*sin(q.x*.13+bent)+.45*sin(q.x*.31+bent*2.))-far*.95*sin(bent)*.5; q.y*=1.-.28*smoothstep(.75,1.,sin(q.x*.42+bent*3.));
  float bark=noise(vec2(q.x*2.2,q.y*3.5))*.6+noise(vec2(q.x*9.,q.y*11.))*.4;
  float cap=length(vec2(min(q.x,0.)*1.7,q.y)); float edge=cap+(bark-.5)*.16, a=smoothstep(1.16,.62,edge);
  float rim=smoothstep(.45,1.,edge)*exp(-length(world-uSun)*.8);
  vec3 c=vec3(.012,.010,.007)*(.6+.9*bark)*(1.3-edge)+vec3(.9,.6,.28)*rim*.16; o=vec4(c*a,a); }`;
const SILK_V = COMMON + WORLD + `uniform float uFrost; layout(location=0) in vec3 ids; flat out float kind; flat out float danger; flat out float alive;
out float across; out float along; out vec2 world; flat out vec2 dir; flat out float halfw; flat out float seed;
void main(){ int i=int(ids.x+.5); vec4 t=texelFetch(uThreads,ivec2(i,0),0); kind=t.z; danger=t.x; alive=1.-t.y; seed=ids.x;
  vec2 a=node(int(ids.y+.5)), b=node(int(ids.z+.5)); vec2 d=b-a; float L=max(length(d),1e-5); dir=d/L; vec2 n=vec2(-dir.y,dir.x);
  float s=float(gl_VertexID%2),e=float(gl_VertexID/2)*2.-1.; float px=2./(uPixels.y*uView.y);
  float unit=uPixels.y/1100.; halfw=(kind<.5?1.25:kind<1.5?.85:.62)*unit*(1.+.5*t.w)*(1.+1.2*uFrost); float w=halfw+1.2;
  world=mix(a,b,s)+n*e*w*px; across=e*w; along=s*L; gl_Position=alive<.5?vec4(2,2,2,1):vec4(clip(world),0,1); }`;
const SILK_F = COMMON + `flat in float kind; flat in float danger; flat in float alive; in float across; in float along; in vec2 world;
flat in vec2 dir; flat in float halfw; flat in float seed; out vec4 o; uniform vec2 uSun; uniform float uFrost;
void main(){ float w=max(halfw,.5); float cover=smoothstep(w+.7,w-.7,abs(across))*min(halfw/.5,1.);
  vec2 toSun=uSun-world; float d=length(toSun); vec2 l=toSun/max(d,1e-4);
  // A thin fibre shines where it runs across the line to the light.
  float c=dot(dir,l), side=sqrt(max(1.-c*c,0.)); float glint=pow(side,28.)*1.5+pow(side,5.)*.30;
  float fall=.35+1.5*exp(-d*.75);
  float grain=.72+.56*noise(vec2(along*85.+seed*13.,seed));
  vec3 tint=mix(vec3(.72,.82,.80),vec3(1.,.86,.62),clamp(fall-.35,0.,1.));
  vec3 rainbow=.5+.5*cos(6.283*(vec3(0,.33,.67)+c*1.6+d*1.3)); tint=mix(tint,tint*(.55+.9*rainbow),.28*side);
  float base=kind<.5?.20:kind<1.5?.14:.09;
  vec3 col=tint*(base+glint*fall*(kind<.5?1.:kind<1.5?.95:.8))*grain*(1.+danger*.8);
  // Readability first: threads near breaking turn clearly orange.
  col=mix(col,vec3(1.9,.52,.12),smoothstep(.55,.95,danger));
  // Rime grows along the threads in uneven needles.
  if(uFrost>.01){ float rough=noise(vec2(along*140.+seed*7.,across*1.3+seed)), grown=smoothstep(.75,.25,noise(world*2.2+4.)+.9-1.5*uFrost); cover*=mix(1.,.45+.75*rough,grown); col=mix(col,vec3(.62,.72,.86)*(.45+.55*rough+.5*glint*fall),grown*.85); }
  o=vec4(col*cover,cover*.55); }`;
const DEW_V = COMMON + WORLD + `layout(location=0) in vec4 drop; layout(location=1) in float size; out vec2 q; flat out vec2 center; flat out vec2 sunDir; flat out float near; flat out float rnd; flat out float px;
void main(){ int i=int(drop.x+.5); vec4 t=texelFetch(uThreads,ivec2(i,0),0); vec2 w=mix(node(int(drop.y+.5)),node(int(drop.z+.5)),drop.w); w.y+=size*.35;
  q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; float one=2./(uPixels.y*uView.y); px=size/one; float r=size+one; vec2 p=w+vec2(q.x,-q.y)*r; q*=r/size;
  vec2 c=clip(w); center=c*.5+.5; vec2 s=uSun-w; near=exp(-length(s)*.7); sunDir=normalize(vec2(s.x,-s.y)); rnd=fract(drop.w*91.7+drop.x*.37);
  gl_Position=t.y>.5?vec4(2,2,2,1):vec4(clip(p),0,1); }`;
const DEW_F = COMMON + `in vec2 q; flat in vec2 center; flat in vec2 sunDir; flat in float near; flat in float rnd; flat in float px; out vec4 o; uniform sampler2D uBack; uniform vec2 uShift; uniform float uWet;
void main(){ float r=length(q); float a=smoothstep(1.+.8/px,1.-.8/px,r)*uWet; if(a<=0.) discard; float z=sqrt(max(1.-r*r,0.));
  // A water bead shows the scene behind it upside down.
  vec2 uv=center-q*(.16+.10*(1.-z))+uShift; vec3 back=texture(uBack,clamp(uv,.02,.98)).rgb;
  vec3 col=back*1.7*mix(1.,.22,smoothstep(.55,1.,r));
  float spot=smoothstep(.34,.0,length(q-sunDir*.52)); col+=vec3(1.,.95,.84)*spot*spot*(1.2+7.*near);
  float inner=smoothstep(.75,.1,length(q+sunDir*.50)); col+=vec3(1.,.80,.48)*inner*inner*(.12+1.0*near);
  float edge=smoothstep(.72,.96,r)*max(dot(normalize(q+1e-4),sunDir),0.); col+=vec3(.9,.92,.8)*edge*(.15+.6*near);
  o=vec4(col*a,a); }`;
const DOWN = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uStep; uniform float uCut;
void main(){ vec3 c=vec3(0); for(int y=0;y<2;y++)for(int x=0;x<2;x++) c+=texture(uTex,uv+(vec2(x,y)*2.-1.)*uStep).rgb; c*=.25;
  float m=max(c.r,max(c.g,c.b)); c*=uCut>0.?max(m-uCut,0.)/max(m,1e-4):1.; o=vec4(min(c,vec3(20)),1); }`;
const UP = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform vec2 uStep;
void main(){ vec3 c=texture(uTex,uv).rgb*4.; for(int i=0;i<4;i++){ vec2 d=vec2(i%2,i/2)*2.-1.; c+=texture(uTex,uv+d*uStep).rgb*2.; c+=texture(uTex,uv+(i<2?vec2(d.x,0):vec2(0,d.x))*uStep*1.4).rgb; } o=vec4(c/16.,1); }`;
const FINISH = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uTex; uniform sampler2D uGlow; uniform sampler2D uFog; uniform float uBloom; uniform float uTime; uniform vec2 uPixels; uniform vec3 uTint; uniform vec4 uHaze; uniform float uChill; uniform float uDry;
void main(){ vec2 c=uv-.5; float r=length(c*vec2(uPixels.x/uPixels.y,1.)); vec2 px=1./uPixels; vec3 col=texture(uTex,uv).rgb;
  // Only the far corners go soft, so both webs stay sharp.
  if(r>1.){ float soft=smoothstep(1.0,1.2,r)*2.; vec3 blur=vec3(0); for(int i=0;i<8;i++){ float a=float(i)*.7854; blur+=textureLod(uTex,uv+vec2(cos(a),sin(a))*px*soft,0.).rgb; } col=mix(col,blur/8.,smoothstep(1.0,1.12,r)); }
  // From inside the leaf the web is only a blur. uHaze: how much, then the place that stays sharp.
  if(uHaze.x>.001){ vec2 from=(uv-uHaze.yz)*vec2(uPixels.x/uPixels.y,1.); float far=smoothstep(.10,.30,length(from))*uHaze.x; vec3 fog=vec3(0); float spin=hash(gl_FragCoord.xy)*.5;
    for(int i=0;i<20;i++){ float f=(float(i)+.5)/20., a=float(i)*2.39996+spin; fog+=min(textureLod(uFog,uv+vec2(cos(a),sin(a))*sqrt(f)*vec2(uPixels.y/uPixels.x,1.)*.016*far,0.).rgb,vec3(.55)); } col=mix(col,fog/20.,smoothstep(0.,.25,far))*(1.-.42*far); }
  col+=texture(uGlow,uv).rgb*uBloom; col=mix(col,dot(col,vec3(.3,.55,.15))*vec3(1.15,1.24,1.36)+vec3(.016,.020,.028),uChill);
  // Drought turns the greens to straw.
  if(uDry>.001){ float green=smoothstep(.0,.35,(col.g-max(col.r*.92,col.b))/max(col.g,.002)); col=mix(col,dot(col,vec3(.35,.60,.05))*vec3(1.55,1.02,.46)+vec3(.006,.003,0.),uDry*(.35+.65*green)); }
  col*=uTint; col*=1.-.55*smoothstep(.55,1.25,r); col*=1.25;
  col=(col*(2.51*col+.03))/(col*(2.43*col+.59)+.14); col=pow(clamp(col,0.,1.),vec3(1./2.2));
  float g=hash(gl_FragCoord.xy*.731+uTime)-.5; col+=g*.032*(1.-.5*col.g); o=vec4(col,1); }`;

// Shapes for insects and spiders. Local space: x forward, y sideways, z toward the viewer,
// measured in body radii. Each pixel marches a ray through these solids.
const SOLID = COMMON + `
float ell(vec3 p, vec3 r){ float a=length(p/r), b=length(p/(r*r)); return a*(a-1.)/max(b,1e-4); }
float cap(vec3 p, vec3 a, vec3 b, float r, float s){ vec3 d=b-a; float h=clamp(dot(p-a,d)/dot(d,d),0.,1.); return length(p-a-d*h)-mix(r,s,h); }
float blend(float a, float b, float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,s,-s,c); }
float noise3(vec3 p){ return mix(noise(p.xy+floor(p.z)*17.),noise(p.xy+floor(p.z)*17.+17.),smoothstep(0.,1.,fract(p.z))); }
vec2 near(vec2 a, vec2 b){ return a.x<b.x?a:b; }
`;

// Things carried by the wind. Each has a fixed random home that slides with uDrift and wraps
// around the picture, then swirls. Its blur along the path comes from where it was a moment ago.
const FLOW = `uniform vec2 uDrift; uniform vec2 uWind; uniform float uTime; uniform vec2 uLayer; uniform vec2 uHalf;
vec2 swirl(vec2 p, float t, float id){ float gust=.35+length(uWind);
  vec2 a=vec2(sin(p.y*2.3+t*1.1+id*.7)+.5*sin(p.y*5.1-t*1.9+id*1.9), cos(p.x*1.9-t*.9+id*1.3)+.5*cos(p.x*4.3+t*1.6+id*.4)); return a*.075*gust; }
vec2 place(float id, float depth, float ago, vec2 room){ vec2 h=hash2(vec2(id*.173,id*.619+3.1));
  vec2 p=(fract(h+uDrift*depth/room)-.5)*room; vec2 back=uWind*depth*ago; return p-back+swirl(p-back,uTime-ago,id)*depth-vec2(uView.w,uView.z); }
`;
// Pollen. uLayer.y is 0 behind the webs and 1 in front. The webs are in focus, so grains
// far from them spread into soft discs that are wider and fainter.
const POLLEN_V = COMMON + WORLD + FLOW + `out vec2 q; flat out float soft; flat out float ring; flat out vec3 lit;
void main(){ float id=float(gl_InstanceID)+uLayer.x; float r=hash(vec2(id*.37,7.7)), f=hash(vec2(id*.91,2.3)), big=hash(vec2(id*.53,4.9));
  bool close=uLayer.y>.5; float depth=close?mix(1.,2.5,r*r*r):mix(.3,1.,sqrt(r)); vec2 room=uHalf*2.+.8;
  vec2 w=place(id,depth,0.,room), from=place(id,depth,.040,room);
  float one=2./(uPixels.y*uView.y), grain=(.0042+.0050*big*big)*depth, blur=close?.058*pow(depth-1.,1.4):.010*(1.-depth);
  float size=max(grain+blur,one*1.2); vec2 path=w-from; float trail=length(path); vec2 d=trail>1e-5?path/trail:vec2(1,0); float reach=size+trail*.5;
  soft=clamp(1.-blur/size*.55,.45,1.); ring=.6*smoothstep(.75,.95,blur/size);
  float spread=pow(grain/size,1.55)*pow(size/reach,.7), sun=exp(-length(uSun-w)*.55);
  // Grains turn as they fly, and flash when they catch the light.
  float flash=pow(.5+.5*sin(uTime*(1.5+4.*f)+id*2.4),5.);
  lit=mix(vec3(.80,.86,.58),vec3(1.,.80,.42),clamp(sun*1.5+.25*f,0.,1.))*(.55+2.6*sun)*(.65+1.3*flash)*spread*1.9;
  q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; vec2 p=(w+from)*.5+(d*q.x*reach+vec2(-d.y,d.x)*q.y*size); gl_Position=vec4(clip(p),0,1); }`;
const POLLEN_F = COMMON + `in vec2 q; flat in float soft; flat in float ring; flat in vec3 lit; out vec4 o;
void main(){ float e=length(q), a=smoothstep(1.,1.-soft,e); a*=mix(1.,.55+.6*smoothstep(.4,.9,e),ring); o=vec4(lit*a,min(.5,dot(lit,vec3(.12)))*a); }`;

// Dandelion seeds and small leaves, always behind the webs and a little out of focus,
// so nobody takes one for a bug.
const DRIFT_V = COMMON + WORLD + FLOW + `out vec2 q; flat out float leafy; flat out vec4 look; flat out float sun; flat out float blur;
void main(){ float id=float(gl_InstanceID)*3.7+uLayer.x; leafy=float(gl_InstanceID<int(uLayer.y)); float r=hash(vec2(id*.37,7.7)), f=hash(vec2(id*.91,2.3));
  float depth=mix(.5,.85,r); vec2 room=uHalf*2.+1.4; vec2 w=place(id,depth,0.,room); w.x+=leafy*.06*sin(uTime*1.3+id); float wind=length(uWind);
  float turn=leafy>.5?id+uDrift.x*(1.5+2.*f)+.7*sin(uTime*1.7+id):uWind.x*.45+.22*sin(uTime*1.1+id);
  float flip=leafy>.5?sin(uTime*(1.1+1.6*f+wind)+id*2.):1.; look=vec4(r,f,flip,id); float size=(leafy>.5?.105:.080)*(.75+.5*f)*(.6+.5*depth);
  blur=(leafy>.5?.16:.055)*(1.7-depth); sun=exp(-length(uSun-w)*.5);
  q=(vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*1.25; float c=cos(turn), n=sin(turn); gl_Position=vec4(clip(w+mat2(c,n,-n,c)*q*size),0,1); }`;
const DRIFT_F = COMMON + `in vec2 q; flat in float leafy; flat in vec4 look; flat in float sun; flat in float blur; out vec4 o;
void main(){
  if(leafy>.5){
    // A curled leaf, seen from a changing side, glowing where light comes through it.
    float face=max(abs(look.z),.16), curl=.16*look.z*(1.-q.x*q.x); vec2 p=vec2(q.x,(q.y-curl)/face);
    float half_=.44*(1.-p.x*p.x)*(1.+.35*p.x); float a=smoothstep(blur,-blur,(abs(p.y)-half_)*face)*smoothstep(1.05,.92,abs(q.x));
    float stem=smoothstep(.05+blur*.3,0.,abs(q.y-curl))*smoothstep(-1.25,-1.1,q.x)*smoothstep(-.8,-.95,q.x); a=max(a,stem*.7);
    float vein=smoothstep(.07,.0,abs(p.y))+.45*smoothstep(.16,.0,abs(fract(p.x*3.5-abs(p.y)*1.6)-.5));
    vec3 tone=mix(vec3(.10,.17,.035),vec3(.42,.22,.05),look.x); float through=.75+3.2*sun*(.55+.45*face);
    vec3 col=tone*through*(1.-.30*vein)*(.8+.4*noise(p*5.+look.w)); o=vec4(col*a,a)*.88; return; }
  // A seed under its parachute of fine hairs.
  vec2 hub=vec2(0.,.12), v=q-hub; float e=length(v), up=-v.y/max(e,1e-3), ang=atan(v.x,-v.y);
  float cells=ang*8.3, hair=smoothstep(.30+blur*2.,.0,abs(fract(cells)-.5)*min(e*2.4,1.))*smoothstep(-.12,.12,up);
  float tip=.86+.10*hash(vec2(floor(cells),look.w)); float a=hair*smoothstep(tip,tip-.25,e)*.42;
  a+=smoothstep(.17+blur,.0,abs(e-tip+.05))*smoothstep(.0,.35,up)*.13;
  float stalk=smoothstep(.022+blur*.6,.0,abs(q.x))*step(.12,q.y)*smoothstep(.95,.85,q.y)*.55;
  float seed=smoothstep(1.+blur*4.,1.-blur*4.,length((q-vec2(0.,.90))/vec2(.05,.15)));
  vec3 col=vec3(1.,.95,.80)*(.20+1.5*sun); o=vec4(col*(a+stalk*.6),(a+stalk)*.55); o=mix(o,vec4(vec3(.12,.075,.03)*(.4+1.6*sun),1.),seed*.85);
}`;

const BUG_V = COMMON + WORLD + `uniform float uBake; layout(location=0) in vec4 at; layout(location=1) in vec4 what;
out vec2 q; flat out vec3 light; flat out float glow; flat out float one; flat out vec4 info; flat out float cocoon; out vec2 world;
void main(){ float E=what.x<.5?4.4:what.x<1.5?3.9:what.x<2.5?2.9:what.x<3.5?3.4:what.x<5.5?3.3:4.3; q=(vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*E; info=vec4(what.x,min(what.y,1.),what.zw); cocoon=max(what.y-1.,0.);
  float c=cos(at.z), s=sin(at.z); mat2 m=mat2(c,s,-s,c); world=at.xy+m*q*at.w; one=2./(uPixels.y*uView.y)/at.w;
  vec2 to=uSun-at.xy; glow=exp(-length(to)*.45); light=normalize(vec3(transpose(m)*normalize(to)*.85,.42)); gl_Position=vec4(clip(world),0,1); if(uBake>0.){ gl_Position=vec4(q/E,0,1); one=2.*E/uBake; } }`;

const BUG_F = SOLID + `in vec2 q; in vec2 world; flat in vec3 light; flat in float glow; flat in float one; flat in vec4 info; flat in float cocoon; out vec4 o; uniform float uTime;
// info: kind, held (0 flying to 1 stuck), a random phase, owner. The cocoon value is how much is wrapped.
float open, kick; uniform float uFrost;
// A Chinese mantis seen from the side: folded wings, a raised neck, and spined forelegs that shoot out. info.z is the strike.
vec2 mantis(vec3 p){
  if(info.x>6.5) p.y=-p.y; float hit=clamp(info.z,0.,1.), thin=max(.050,one*.45), walk=sin(uTime*2.4), sway=.05*sin(uTime*2.4); vec3 m=vec3(p.xy,abs(p.z));
  float wing=blend(cap(p,vec3(.05,.0,0.),vec3(-1.5,.10,0.),.27,.33),cap(p,vec3(-1.5,.10,0.),vec3(-3.35,.42,0.),.33,.07),.12); vec2 d=vec2(wing,10.);
  d=near(d,vec2(cap(p,vec3(-.2,.22,0.),vec3(-2.7,.52,0.),.24,.12)+.014*sin(p.x*13.),12.));
  vec3 neck=vec3(1.62+.25*hit,-1.12+.20*hit+sway,0.); d=near(d,vec2(blend(cap(p,vec3(.05,0.,0.),vec3(.45,-.22,0.),.24,.17),cap(p,vec3(.4,-.18,0.),neck,.125,.15),.10),11.));
  vec3 h=p-neck-vec3(.20,-.20,0.); h.xy=rot(.55)*h.xy; d=near(d,vec2(blend(ell(h,vec3(.17,.20,.27)),cap(h,vec3(0.,.05,0.),vec3(.03,.32,0.),.12,.05),.08),11.)); d=near(d,vec2(ell(vec3(h.xy,abs(h.z))-vec3(-.02,-.13,.20),vec3(.115,.15,.12)),13.));
  d=near(d,vec2(cap(m,neck+vec3(.28,-.38,.08),neck+vec3(1.35,-1.02+sway,.35),thin*.7,thin*.35),12.));
  // Forelegs: folded as if in prayer, then thrown forward.
  for(int i=0;i<2;i++){ float f=float(i); vec3 a=neck+vec3(-.10-.08*f,.16,.12), b=mix(vec3(1.62-.22*f,-.12+.06*f,.20),vec3(2.35,-.62+.18*f,.16),hit)+vec3(0.,sway,0.), c=mix(vec3(2.42-.20*f,-.92+.10*f,.24),vec3(3.25,-.30+.20*f,.18),hit)+vec3(0.,sway,0.), e=mix(vec3(1.86-.20*f,-.34+.08*f,.24),vec3(3.72,.12+.12*f,.10),hit)+vec3(0.,sway,0.);
    vec3 z=vec3(p.xy,i==0?p.z:-p.z); float spine=.030*abs(fract(z.x*7.)-.5); d=near(d,vec2(min(cap(z,a,b,.085,.075),min(cap(z,b,c,.150,.075)-spine,cap(z,c,e,.060,.018))),11.)); }
  for(int i=0;i<2;i++){ float f=float(i), g=(i==0?walk:-walk)*.16; vec3 z=vec3(p.xy,i==0?p.z:-p.z);
    vec3 a=vec3(.18,.10,.12), b=vec3(.78+g,-.42,.40), c=vec3(1.22+g*1.8,1.25-.12*max(g*6.,0.),.30); d=near(d,vec2(min(cap(z,a,b,thin*1.3,thin),cap(z,b,c,thin,thin*.6)),12.));
    a=vec3(-.25,.14,.12); b=vec3(-.95-g,-.55,.42); c=vec3(-1.62-g*1.8,1.32-.12*max(-g*6.,0.),.30); d=near(d,vec2(min(cap(z,a,b,thin*1.5,thin),cap(z,b,c,thin,thin*.6)),12.)); }
  return d; }
vec2 beetle(vec3 p){
  vec3 m=vec3(p.x,abs(p.y),p.z);
  vec3 h=vec3(.42,.12,.22), w=m-h; w.xy=rot(open*.85)*w.xy; w.xz=rot(open*.30)*w.xz; w+=h;
  float shell=ell(w-vec3(-.32,0,.04),vec3(1.08,.80,.60));
  shell=max(shell,-w.y+.012)+.010*cos(w.y*34.)*smoothstep(.1,-.4,w.x-.4);
  vec2 d=vec2(shell,1.);
  d=near(d,vec2(ell(p-vec3(-.30,0,-.12),vec3(.98,.66,.40)),2.));
  d=near(d,vec2(ell(p-vec3(.70,0,.04),vec3(.36,.62,.42)),1.5));
  d=near(d,vec2(blend(ell(p-vec3(1.05,0,0.),vec3(.26,.34,.25)),ell(m-vec3(1.10,.24,.08),vec3(.11,.11,.11)),.05),2.));
  for(int i=0;i<3;i++){ float f=float(i), k=kick*sin(uTime*(17.+f*5.)+f*2.1+info.z*6.+step(0.,p.y)*1.7);
    vec3 a=vec3(.62-.42*f,.35,-.12), b=a+vec3(.34-.38*f+.16*k,.66,.08), c=b+vec3(.20-.34*f+.30*k,.52,-.30);
    d=near(d,vec2(min(cap(m,a,b,.085,.065),cap(m,b,c,.055,.028)),3.)); }
  d=near(d,vec2(min(cap(m,vec3(1.16,.16,.02),vec3(1.42,.46,.06),.035,.03),cap(m,vec3(1.42,.46,.06),vec3(1.62,.52,.04),.07,.05)),3.));
  return d; }
vec2 moth(vec3 p){
  vec3 m=vec3(p.x,abs(p.y),p.z); float fur=(noise3(p*13.)-.5)*.10;
  float b=blend(ell(p-vec3(.22,0,.05),vec3(.46,.38,.38)),cap(p,vec3(-.05,0,0),vec3(-1.15,kick*.12*sin(uTime*9.),-.05),.30,.10),.16)+fur;
  b+=.018*sin(p.x*21.)*smoothstep(-.1,-.4,p.x);
  vec2 d=vec2(b,4.);
  d=near(d,vec2(ell(p-vec3(.72,0,.04),vec3(.20,.22,.20))+fur*.6,4.));
  d=near(d,vec2(ell(m-vec3(.80,.16,.08),vec3(.10,.10,.10)),5.));
  d=near(d,vec2(cap(m,vec3(.86,.08,.10),vec3(1.42,.62,.12),.045,.02),6.));
  return d; }
vec2 gnat(vec3 p){
  vec3 m=vec3(p.x,abs(p.y),p.z);
  vec2 d=vec2(blend(ell(p-vec3(.05,0,.15),vec3(.46,.38,.44)),cap(p,vec3(-.25,0,.08),vec3(-1.75,0,-.10),.21,.09)+.02*sin(p.x*15.),.12),7.);
  d=near(d,vec2(ell(p-vec3(.58,0,.02),vec3(.22,.22,.22)),7.)); d=near(d,vec2(ell(m-vec3(.63,.15,.05),vec3(.15,.14,.16)),5.));
  float thin=max(.045,one*.42);
  for(int i=0;i<3;i++){ float f=float(i), k=kick*sin(uTime*(21.+f*4.)+f*2.6+info.z*9.);
    vec3 a=vec3(.25-.25*f,.24,-.1), b=a+vec3(.45-.62*f+.2*k,.95,.25), c=b+vec3(.25-.75*f+.35*k,1.05,-.5);
    d=near(d,vec2(min(cap(m,a,b,thin*1.2,thin),cap(m,b,c,thin,thin*.7)),3.)); }
  d=near(d,vec2(cap(m,vec3(.72,.08,.05),vec3(1.35,.50,.10),thin,thin*.6),3.));
  return d; }
vec2 butterfly(vec3 p){
  vec3 m=vec3(p.x,abs(p.y),p.z);
  float b=blend(ell(p-vec3(.22,0,.05),vec3(.36,.20,.22)),cap(p,vec3(0),vec3(-1.05,kick*.10*sin(uTime*9.),-.04),.15,.06),.10)+(noise3(p*15.)-.5)*.04;
  vec2 d=vec2(b,2.); d=near(d,vec2(ell(p-vec3(.62,0,.04),vec3(.15,.15,.15)),2.)); d=near(d,vec2(ell(m-vec3(.68,.10,.08),vec3(.07,.07,.07)),5.));
  float thin=max(.024,one*.42); d=near(d,vec2(min(cap(m,vec3(.70,.05,.08),vec3(1.42,.46,.12),thin,thin*.8),ell(m-vec3(1.45,.48,.12),vec3(.07,.05,.05))),3.));
  return d; }
vec2 wasp(vec3 p){
  vec3 m=vec3(p.x,abs(p.y),p.z); float curl=kick*.22*sin(uTime*7.); vec3 t=p-vec3(-1.02,0,0); t.y+=curl*max(-t.x,0.);
  vec2 d=vec2(ell(p-vec3(.30,0,.05),vec3(.50,.40,.40)),2.); d=near(d,vec2(ell(p-vec3(.92,0,.02),vec3(.24,.34,.28)),8.)); d=near(d,vec2(ell(m-vec3(.98,.24,.08),vec3(.13,.13,.17)),5.));
  d=near(d,vec2(blend(ell(t-vec3(-.15,0,0),vec3(.88,.42,.40)),cap(t,vec3(-.8,0,0),vec3(-1.28,0,-.02),.16,.015),.12)+.012*sin(t.x*17.),8.)); d=near(d,vec2(cap(p,vec3(-.12,0,0),vec3(-.42,0,0),.10,.09),2.));
  float thin=max(.045,one*.42);
  for(int i=0;i<3;i++){ float f=float(i), k=kick*sin(uTime*(19.+f*4.)+f*2.3+info.z*7.); vec3 a=vec3(.52-.26*f,.28,-.1), b=a+vec3(.30-.42*f+.18*k,.72,.18), c=b+vec3(.18-.46*f+.3*k,.66,-.42); d=near(d,vec2(min(cap(m,a,b,thin*1.5,thin*1.1),cap(m,b,c,thin,thin*.7)),9.)); }
  d=near(d,vec2(min(cap(m,vec3(1.05,.12,.10),vec3(1.38,.34,.14),thin,thin),cap(m,vec3(1.38,.34,.14),vec3(1.66,.78,.10),thin,thin*.8)),3.)); return d; }
// A mud dauber: black, with a long yellow thread of a waist and yellow legs that trail in flight.
vec2 dauber(vec3 p){
  vec3 m=vec3(p.x,abs(p.y),p.z);
  vec2 d=vec2(ell(p-vec3(.42,0,.05),vec3(.46,.30,.32)),2.); d=near(d,vec2(ell(p-vec3(.98,0,.02),vec3(.20,.29,.24)),2.)); d=near(d,vec2(ell(m-vec3(1.03,.20,.06),vec3(.11,.12,.16)),5.));
  d=near(d,vec2(cap(p,vec3(0,0,0),vec3(-.95,0,-.10),.045,.05),9.)); d=near(d,vec2(blend(ell(p-vec3(-1.35,0,-.14),vec3(.42,.24,.25)),cap(p,vec3(-1.5,0,-.15),vec3(-1.86,0,-.20),.12,.015),.10),2.));
  float thin=max(.040,one*.42);
  for(int i=0;i<3;i++){ float f=float(i), k=.05*sin(uTime*6.+f*2.); vec3 a=vec3(.62-.24*f,.20,-.14), b=a+vec3(-.10-.30*f,.40+.05*f+k,-.05), c=b+vec3(-.55-.22*f,.02+k,-.20); d=near(d,vec2(cap(m,a,b,thin*1.4,thin),2.)); d=near(d,vec2(cap(m,b,c,thin*1.1,thin*.7),9.)); }
  d=near(d,vec2(min(cap(m,vec3(1.10,.10,.10),vec3(1.40,.26,.14),thin,thin),cap(m,vec3(1.40,.26,.14),vec3(1.66,.62,.10),thin,thin*.7)),2.)); return d; }
vec2 map(vec3 p){ if(info.x>5.5) return mantis(p); if(info.x>4.5) return dauber(p); return info.x<.5?gnat(p):info.x<1.5?moth(p):info.x<2.5?beetle(p):info.x<3.5?butterfly(p):wasp(p); }

float tri(vec2 p, vec2 a, vec2 b, vec2 c){ vec2 e=b-a,f=c-b,g=a-c,v=p-a,w=p-b,x=p-c;
  vec2 i=v-e*clamp(dot(v,e)/dot(e,e),0.,1.), j=w-f*clamp(dot(w,f)/dot(f,f),0.,1.), k=x-g*clamp(dot(x,g)/dot(g,g),0.,1.);
  float s=sign(e.x*g.y-e.y*g.x); vec2 d=min(min(vec2(dot(i,i),s*(v.x*e.y-v.y*e.x)),vec2(dot(j,j),s*(w.x*f.y-w.y*f.x))),vec2(dot(k,k),s*(x.x*g.y-x.y*g.x))); return -sqrt(d.x)*sign(d.y); }
vec4 over(vec4 a, vec4 b){ return a+b*(1.-a.a); }
vec4 flatpart(vec4 under, vec3 col, float d, float a){ float c=smoothstep(one*.8,-one*.8,d)*a; return over(vec4(col*c,c),under); }

// Orange wings with dark veins, and a dark edge with pale spots.
vec3 scales(vec2 m, float d){
  vec2 h=m-vec2(.10,.0); float ang=atan(h.x+.35,h.y), reach=length(h);
  float vein=smoothstep(.15,.05,abs(fract(ang*3.7)-.5))*smoothstep(.25,.6,reach), edge=smoothstep(-.34,-.25,d+(noise(m*7.)-.5)*.07);
  vec3 c=mix(vec3(.80,.20,.02),vec3(1.05,.46,.07),noise(m*vec2(5.,9.))*.7+.3*smoothstep(2.4,.3,reach));
  c=mix(c,vec3(.028,.018,.014),max(vein*.88,edge)); float spot=length(vec2(d+.14,(fract(ang*8.)-.5)*.42));
  return mix(c,vec3(.95,.90,.80),smoothstep(.075,.045,spot)*edge); }
vec4 painted(){
  vec4 r=vec4(0); vec2 m=vec2(q.x,abs(q.y));
  // Slow, uneven beats: the wings close over the back and open flat again.
  float beat=info.y<.5?.34+.66*abs(cos(uTime*5.5+info.z*6.+.6*sin(uTime*1.9))):.86-.30*kick*abs(sin(uTime*13.+info.z*6.));
  m.y=.06+(m.y-.06)/beat; float rough=(noise(m*8.)-.5)*.05;
  float hind=tri(m,vec2(.0,.10),vec2(-.30,1.65),vec2(-1.25,1.05))-.36+rough, fore=tri(m,vec2(.32,.10),vec2(1.10,2.70),vec2(-.20,2.05))-.17+rough;
  vec3 lit=vec3(.45,.47,.42)*.6+vec3(1.15,.90,.62)*(.36+.55*glow); lit*=.72+.28*beat;
  r=flatpart(r,scales(m,hind)*lit*.9,hind,.98); r.rgb*=1.-.40*smoothstep(.20,-.02,fore)*step(0.,fore)*r.a;
  r=flatpart(r,scales(m,fore)*lit,fore,.98); float rim=smoothstep(-.06,0.,fore)*step(fore,one); r.rgb+=vec3(1.,.72,.40)*rim*glow*.45*r.a; return r; }

vec4 wings(){
  if(info.x>5.5) return vec4(0);
  if(info.x>2.5&&info.x<3.5) return painted();
  vec4 r=vec4(0); vec2 m=vec2(q.x,abs(q.y)); float sunlit=.35+.75*glow;
  if(info.x>3.5){ // Narrow amber wings: a smear in flight, buzzing in bursts when stuck.
    float still=info.y, buzz=still<.5?.55:.10*kick*sin(uTime*70.); vec2 w=rot(mix(.55,1.05,still)+buzz*sin(uTime*63.))*(m-vec2(.30,.20)); float d=(length((w-vec2(-.05,1.20))/vec2(mix(.62,.34,still),1.28))-1.)*.4;
    float vein=smoothstep(.07,.0,abs(fract(w.x*4.6+w.y*.5)-.5)-.02)*.6; vec3 film=mix(vec3(.62,.36,.12),.5+.5*cos(6.283*(vec3(0,.33,.67)+w.y*.6+w.x)),.22); return flatpart(r,(film*(.9-.5*vein))*sunlit,d,mix(.26,.52+.25*vein,still)); }
  if(info.x>1.5){ if(open<.02) return r;
    // Hind wings beat too fast to see, so they are a faint smear.
    vec2 w=rot(-.25)*(m-vec2(.25,.25)); float d=length((w-vec2(-.15,1.0))/vec2(.62,1.25))-1.; float streak=.6+.4*noise(vec2(atan(w.x,w.y)*16.,uTime*40.));
    return flatpart(r,vec3(.85,.72,.50)*sunlit,d,.26*streak*open); }
  if(info.x<.5){ float spread=mix(1.,.45,info.y); vec2 w=rot(mix(.25,1.05,info.y))*(m-vec2(.05,.18)); float d=(length((w-vec2(0,1.15))/vec2(.42,1.2))-1.)*.42;
    float vein=smoothstep(.06,.0,abs(fract(w.x*4.+w.y*.35)-.5)-.02)*.5; vec3 film=.5+.5*cos(6.283*(vec3(0,.33,.67)+w.y*.7+w.x*.9+info.z));
    if(info.y<.5){ vec2 v=rot(sin(uTime*60.)*.5)*(m-vec2(.05,.18)); float e=(length((v-vec2(0,1.15))/vec2(.75,1.2))-1.)*.6; return flatpart(r,vec3(.8,.85,.8)*sunlit,e,.22); }
    return flatpart(r,(mix(vec3(.75),film,.45)*.8+vein*.2)*sunlit,d,.34+.3*vein+.3*smoothstep(-.10,0.,d)*spread); }
  // Moth wings: patterned scales with the light showing through.
  float beat=info.y<.5?.70+.30*sin(uTime*46.+info.z*6.):.80+.20*kick*sin(uTime*31.+info.z*6.); m.y=.12+(m.y-.12)/beat; float rough=(noise(m*9.)-.5)*.05;
  float hind=tri(m,vec2(.05,.10),vec2(-.45,1.75),vec2(-1.25,1.05))-.24+rough, fore=tri(m,vec2(.35,.12),vec2(.80,2.55),vec2(-.42,1.85))-.14+rough;
  vec2 h=m-vec2(.2,.1); float reach=length(h*vec2(.8,1.)); float grain=noise(m*24.)*.6+noise(m*vec2(60.,18.))*.4;
  float vein=smoothstep(.10,.02,abs(fract(atan(h.x+.2,h.y)*4.2)-.5));
  float band=smoothstep(.12,.0,abs(reach-1.25-.10*sin(m.x*7.)))+smoothstep(.10,.0,abs(reach-1.95-.07*sin(m.x*9.)))*.9;
  vec3 base=mix(vec3(.30,.20,.11),vec3(.62,.48,.30),smoothstep(.3,.8,grain+.15*sin(reach*5.))); base=mix(base,vec3(.10,.055,.03),clamp(band,0.,1.)*.8); base*=1.-.25*vein;
  float eye=length((m-vec2(.12,1.62))*vec2(1.,1.1)); vec3 fc=mix(base,vec3(.05,.03,.02),smoothstep(.24,.20,eye)); fc=mix(fc,vec3(.85,.62,.30),smoothstep(.15,.12,eye)); fc=mix(fc,vec3(.03),smoothstep(.075,.05,eye));
  vec3 lit=vec3(.45,.47,.42)*.55+vec3(1.1,.84,.55)*(.30+.45*glow);
  r=flatpart(r,mix(base,vec3(.66,.42,.22),.35)*lit*.85,hind,.97); r.rgb*=1.-.45*smoothstep(.22,-.02,fore)*step(0.,fore)*r.a;
  r=flatpart(r,fc*lit,fore,.98); float rim=smoothstep(-.07,0.,fore)*step(fore,one); r.rgb+=vec3(1.,.75,.42)*rim*glow*.5*r.a; return r; }

vec3 skin(float id, vec3 p, vec3 n, out float gloss, out float fuzz){
  gloss=.5; fuzz=0.;
  if(id>9.5){ float y=info.x>6.5?-p.y:p.y, grain=noise(vec2(p.x*5.,y*26.))*.6+noise(p.xy*14.)*.4; gloss=.22;
    // Tan, with a green stripe along the edge of the folded wings.
    if(id<10.5){ float low=y-.10-.09*max(-p.x-.4,0.); return mix(mix(vec3(.20,.125,.055),vec3(.40,.27,.13),grain),vec3(.085,.20,.030),smoothstep(.10,.19,low)); }
    if(id>12.5){ gloss=1.2; return mix(vec3(.20,.19,.07),vec3(.02),smoothstep(.10,.04,length(p.xy-floor(p.xy*4.+.5)/4.))*.4); } return id<11.5?mix(vec3(.17,.125,.05),vec3(.34,.27,.115),grain):mix(vec3(.15,.095,.04),vec3(.28,.18,.08),grain); }
  if(id<1.8){ float f=clamp(n.z,0.,1.); vec3 c=mix(vec3(.55,.20,.05),mix(vec3(.05,.22,.10),vec3(.04,.12,.20),smoothstep(.75,1.,f)),smoothstep(.25,.75,f)); gloss=id<1.2?1.:.85; return c*(.85+.3*noise(p.xy*18.)); }
  if(id<2.5) return vec3(.030,.026,.024);
  if(id<3.5){ gloss=.6; return vec3(.055,.035,.022); }
  if(id<4.5){ gloss=.05; fuzz=1.; return mix(vec3(.34,.23,.13),vec3(.70,.57,.38),noise3(p*vec3(5.,16.,16.))); }
  if(id<5.5){ gloss=1.3; return info.x<.5?vec3(.20,.03,.015):vec3(.02,.015,.015); }
  if(id<6.5){ gloss=.1; return vec3(.50,.36,.20); }
  if(id>8.5){ gloss=.8; return vec3(.62,.34,.05); }
  if(id>7.5){ gloss=1.; float band=smoothstep(-.15,.25,sin((p.x+.12*abs(p.y))*13.+.6)); return p.x>.6?mix(vec3(.72,.42,.04),vec3(.02),smoothstep(.02,.10,p.x-.98)*.8):mix(vec3(.018,.014,.012),vec3(.86,.50,.035),band); }
  gloss=.5; fuzz=.3; return mix(vec3(.10,.075,.045),vec3(.24,.18,.09),smoothstep(-.2,.6,sin(p.x*15.))); }

void main(){
  // Struggling comes in bursts, with rests between them. A negative phase means it is sitting quietly.
  kick=info.z<0.?0.:info.y*smoothstep(.1,.7,sin(uTime*1.7+info.z*12.)); open=info.x>1.5&&info.x<2.5?1.-smoothstep(0.,1.,info.y):0.;
  vec4 col=wings()*(1.-smoothstep(.1,.9,cocoon)); kick*=1.-cocoon;
  vec3 ro=vec3(q,2.2); float t=0., closest=9.; vec2 hit=vec2(9.,0.);
  for(int i=0;i<44;i++){ hit=map(ro-vec3(0,0,t)); if(hit.x<closest) closest=hit.x; if(hit.x<.004||t>3.6) break; t+=hit.x*.82; }
  float cover=smoothstep(one*1.1,0.,closest);
  if(cover>0.){ vec3 p=ro-vec3(0,0,min(t,3.6)); vec2 e=vec2(max(.012,one*.4),0.); if(hit.x>.05) p.z=0.;
    vec3 n=vec3(1e-5); for(int i=0;i<4;i++){ vec3 k=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=k*map(p+k*e.x*.7).x; } n=normalize(n);
    float id=map(p).y, gloss, fuzz; vec3 base=skin(id,p,n,gloss,fuzz);
    float ndl=max(dot(n,light),0.), wrap=max((dot(n,light)+.4)/1.4,0.), edge=1.-clamp(n.z,0.,1.);
    vec3 sun=vec3(1.45,1.02,.60)*(.62+.62*glow), sky=vec3(.30,.36,.34)*(.55+.45*n.z);
    vec3 c=base*(sky*1.25+sun*mix(ndl,wrap,fuzz));
    vec3 hv=normalize(light+vec3(0,0,1)); float sp=pow(max(dot(n,hv),0.),mix(18.,130.,min(gloss,1.)));
    c+=sun*sp*gloss*1.1; vec3 r=reflect(vec3(0,0,-1),n); c+=mix(vec3(.02,.035,.02),vec3(.55,.52,.40),smoothstep(-.2,.9,dot(r.xy,normalize(light.xy))))*gloss*(.06+.5*pow(edge,3.));
    c+=sun*pow(edge,2.5)*max(dot(n.xy,normalize(light.xy)),0.)*(.35+.9*fuzz);
    if(uFrost>.01){ float ice=smoothstep(.75,.35,noise3(p*7.+2.)+.9-1.5*uFrost)*(.45+.55*n.z); c=mix(c,vec3(.55,.64,.76)*(.35+.75*ndl+.25*noise(p.xy*40.)),ice*.75); }
    col=over(vec4(c*cover,cover),col); }
  // Silk wound around a bug, from tail to head as the spider works.
  if(cocoon>0.){ vec3 R=info.x<.5?vec3(-.55,1.55,.60):info.x<1.5?vec3(-.15,1.30,.72):info.x<2.5?vec3(.05,1.50,1.05):info.x<3.5?vec3(-.05,1.45,.85):vec3(-.55,1.75,.70);
    vec2 c=(q-vec2(R.x,0.))/R.yz; float sweep=smoothstep(-.10,.10,cocoon*2.4-1.2-c.x);
    float turns=max(smoothstep(.30,.06,abs(fract((q.x+q.y*.55)*6.5)-.5)),smoothstep(.28,.06,abs(fract((q.x*.9-q.y*.6)*7.5)-.5)));
    vec3 n=normalize(vec3(c.x*.6,c.y,sqrt(max(1.-dot(c,c),0.))+.15)); float a=smoothstep(one,-one,(length(c)-1.)*R.z)*sweep*(.62+.36*turns);
    vec3 silk=vec3(.80,.79,.70)*(.28+.9*max(dot(n,light),0.))*(.55+.55*turns)*(.75+.5*glow); col=over(vec4(silk*a,a),col); }
  // A thin tint in the owner's color, so you can tell whose insect it is.
  vec3 team=info.w<.5?vec3(.20,.62,1.3):info.w<1.5?vec3(1.3,.60,.14):vec3(.55,.62,.45); float halo=exp(-max(closest,0.)*2.6)*(1.-info.y)*.085;
  float gap=1.-col.a; col.rgb+=team*halo*gap; if(col.a+halo<.004) discard; o=col; }`;

const SPIDER_V = COMMON + WORLD + `uniform float uBake; uniform vec4 uAt; out vec2 q; flat out vec3 light; flat out float glow; flat out float one;
void main(){ q=(vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*3.5; float c=cos(uAt.z), s=sin(uAt.z); mat2 m=mat2(c,s,-s,c); one=2./(uPixels.y*uView.y)/uAt.w;
  vec2 to=uSun-uAt.xy; glow=exp(-length(to)*.45); light=normalize(vec3(transpose(m)*normalize(to)*.85,.42)); gl_Position=vec4(clip(uAt.xy+m*q*uAt.w),0,1); if(uBake>0.){ gl_Position=vec4(q/3.5,0,1); one=7./uBake; } }`;
const SPIDER_F = SOLID + `uniform float uFrost;
// uTeam: 0 and 1 are cross orbweavers, 2 is Portia, 3 a spinybacked orbweaver, 4 a yellow garden spider.
#define HUNTER (uTeam>1.5&&uTeam<2.5)
#define SPINY (uTeam>2.5&&uTeam<3.5)
#define GARDEN (uTeam>3.5)
in vec2 q; flat in vec3 light; flat in float glow; flat in float one; out vec4 o; uniform vec2 uFeet[8]; uniform float uTeam; uniform float uTime;
// Portia: a boxy front with big forward eyes, a slim abdomen, and ragged tufts that pass for litter.
vec2 hunter(vec3 p){ vec3 m=vec3(p.x,abs(p.y),p.z); float rag=noise3(p*8.)-.5, tuft=.07*smoothstep(.35,.8,noise(p.xy*7.));
  float a=blend(ell(p-vec3(-.80,0,.16),vec3(.74,.44,.42)),ell(m-vec3(-.62,.34,.34),vec3(.20,.13,.16)),.14)-tuft+rag*.05; vec2 d=vec2(a,1.);
  float h=blend(ell(p-vec3(.30,0,.10),vec3(.60,.46,.40)),ell(p-vec3(.66,0,.16),vec3(.34,.42,.32)),.14)+rag*.03; d=near(d,vec2(h,2.));
  d=near(d,vec2(ell(m-vec3(.97,.13,.24),vec3(.10,.125,.125)),4.)); d=near(d,vec2(ell(m-vec3(.88,.34,.26),vec3(.07,.075,.075)),4.)); d=near(d,vec2(ell(m-vec3(.44,.38,.36),vec3(.06,.06,.06)),4.));
  return near(d,vec2(cap(m,vec3(.88,.16,-.02),vec3(1.24,.12,-.05),.10,.09)-tuft*.6,3.)); }
// A hard shell, wider than it is long, with six spines.
vec2 spiny(vec3 p){ vec3 m=vec3(p.x,abs(p.y),p.z);
  float a=blend(ell(p-vec3(-.42,0,.24),vec3(.60,.98,.30)),ell(m-vec3(-.80,.42,.24),vec3(.34,.42,.24)),.16); vec2 d=vec2(a+(noise3(p*9.)-.5)*.02,1.);
  float s=min(cap(m,vec3(-.32,.82,.24),vec3(-.24,1.42,.26),.15,.02),min(cap(m,vec3(-.84,.66,.24),vec3(-1.22,1.08,.28),.14,.02),cap(m,vec3(-.98,.28,.26),vec3(-1.46,.40,.32),.13,.02))); d=near(d,vec2(s,5.));
  d=near(d,vec2(ell(p-vec3(.36,0,.04),vec3(.34,.32,.26)),2.)); d=near(d,vec2(ell(m-vec3(.64,.08,.14),vec3(.05,.05,.05)),4.)); return near(d,vec2(cap(m,vec3(.60,.14,-.05),vec3(.84,.18,-.05),.06,.04),3.)); }
// A long oval with two humps in front, and a silvery head.
vec2 garden(vec3 p){ vec3 m=vec3(p.x,abs(p.y),p.z); float breath=1.+.012*sin(uTime*1.8);
  float a=blend(ell(p-vec3(-1.02,0,.24),vec3(1.16,.64,.56)*breath),ell(m-vec3(-.22,.36,.38),vec3(.24,.22,.24)),.20); vec2 d=vec2(a+(noise3(p*9.)-.5)*.014,1.);
  d=near(d,vec2(ell(p-vec3(.46,0,.03),vec3(.46,.36,.26))+(noise3(p*19.)-.5)*.016,2.)); d=near(d,vec2(ell(m-vec3(.86,.08,.14),vec3(.05,.05,.05)),4.)); return near(d,vec2(cap(m,vec3(.80,.16,-.05),vec3(1.16,.24,-.05),.07,.05),3.)); }
vec2 body(vec3 p){ if(HUNTER) return hunter(p); if(SPINY) return spiny(p); if(GARDEN) return garden(p); vec3 m=vec3(p.x,abs(p.y),p.z); float breath=1.+.012*sin(uTime*2.1);
  float a=blend(ell(p-vec3(-.78,0,.24),vec3(.92,.76,.68)*breath),ell(m-vec3(-.35,.40,.42),vec3(.32,.30,.26)),.22);
  vec2 d=vec2(a+(noise3(p*11.)-.5)*.018,1.);
  d=near(d,vec2(blend(ell(p-vec3(.36,0,.02),vec3(.52,.40,.32)),ell(p-vec3(.72,0,.04),vec3(.24,.26,.24)),.16)+(noise3(p*17.)-.5)*.014,2.));
  d=near(d,vec2(ell(m-vec3(.90,.08,.18),vec3(.055,.055,.055)),4.)); d=near(d,vec2(ell(m-vec3(.84,.20,.14),vec3(.045,.045,.045)),4.));
  d=near(d,vec2(cap(m,vec3(.85,.16,-.05),vec3(1.22,.24,-.05),.075,.05),3.)); return d; }
vec2 legs(vec3 p, out float along){ float best=9.; along=0.;
  for(int i=0;i<8;i++){ float side=i<4?1.:-1., f=float(i%4); vec3 hip=vec3(.58-.17*f,.30*side,.0); vec3 foot=vec3(uFeet[i],-.12);
    vec2 d=foot.xy-hip.xy; float L=length(d); vec3 knee=vec3(hip.xy+d*.42,.30+.42*max(0.,1.-L*.22)), ankle=vec3(hip.xy+d*.80,.08);
    if(length(p.xy-clamp(p.xy,min(hip.xy,foot.xy)-.3,max(hip.xy,foot.xy)+.3))>.3) continue;
    float a=cap(p,hip,knee,.105,.085), b=cap(p,knee,ankle,.080,.050), c=cap(p,ankle,foot,.048,max(.022,one*.4)); float n=min(a,min(b,c)); if(HUNTER) n-=.045*smoothstep(.45,.8,noise(p.xy*9.+float(i)*3.));
    if(n<best){ best=n; along=clamp(length(p.xy-hip.xy)/max(L,.1),0.,1.); } }
  return vec2(best,3.); }
float reachof; vec2 map(vec3 p){ return near(body(p),legs(p,reachof)); }
void main(){ vec3 ro=vec3(q,1.6); float t=0., closest=9.; vec2 hit=vec2(9.,0.);
  for(int i=0;i<40;i++){ hit=map(ro-vec3(0,0,t)); closest=min(closest,hit.x); if(hit.x<.004||t>2.4) break; t+=hit.x*.85; }
  float cover=smoothstep(max(one*1.1,.022),.0045,closest); if(cover<=0.) discard; vec3 p=ro-vec3(0,0,min(t,2.4)); if(hit.x>.05) p.z=0.;
  vec2 e=vec2(max(.014,one*.4),0.); vec3 n=vec3(1e-5); for(int i=0;i<4;i++){ vec3 k=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=k*map(p+k*e.x*.7).x; } n=normalize(n);
  float id=map(p).y; float along=reachof, own=min(uTeam,1.); vec3 dark=mix(vec3(.050,.055,.065),vec3(.085,.040,.016),own), mid=mix(vec3(.085,.115,.16),vec3(.33,.125,.030),own), pale=vec3(.62,.56,.42); vec3 base; float gloss=.35;
  if(id<1.5){ vec2 s=vec2(p.x+.78,abs(p.y)); float leaf=smoothstep(.06,-.05,s.y-(.42-.30*smoothstep(-.6,.8,-s.x)+.06*sin(s.x*17.)));
    base=mix(mid,dark,leaf*.75)*(.75+.5*noise(p.xy*14.)); float spots=9.;
    for(int i=0;i<4;i++) spots=min(spots,length((s-vec2(.42-.22*float(i),0.))*vec2(1.,1.4))-.060+.010*float(i));
    spots=min(spots,length((s-vec2(.20,.17))*vec2(1.3,1.))-.075); base=mix(base,pale,smoothstep(.03,-.02,spots)); }
  else if(id<2.5) base=mix(mid,dark,.35+.4*noise(p.xy*9.))*.9;
  else if(id<3.5){ float ring=smoothstep(-.25,.25,sin(along*19.)); base=mix(dark*1.1,mix(mid,pale,.18),ring); gloss=.45; }
  else { base=vec3(.01); gloss=1.6; }
  if(SPINY){ vec2 s=vec2(p.x+.42,abs(p.y)); if(id<1.5){ float spots=9.;
      for(int i=0;i<5;i++){ float y=.22*float(i); spots=min(spots,length((s-vec2(.40-.42*y*y,y))*vec2(1.2,1.))-.062); spots=min(spots,length((s-vec2(-.50+.30*y*y,y*.95+.09))*vec2(1.2,1.))-.055); }
      spots=min(spots,length(s-vec2(.02,.20))-.05); spots=min(spots,length(s-vec2(-.20,.13))-.04);
      base=mix(vec3(.60,.55,.36),vec3(.62,.35,.05),smoothstep(.35,.95,length(s*vec2(1.3,.85)))*.75)*(.86+.28*noise(p.xy*8.)); base=mix(base,vec3(.015),smoothstep(.02,-.015,spots)); gloss=.8; }
    else if(id>4.5){ base=mix(vec3(.62,.035,.015),vec3(.05,.008,.006),smoothstep(.95,1.5,length(vec2(p.x+.42,p.y)))); gloss=.9; }
    else if(id<2.5){ base=vec3(.022,.018,.016); gloss=.9; } else if(id<3.5) base=mix(vec3(.020,.017,.016),vec3(.20,.045,.02),smoothstep(.5,.9,sin(along*17.))*.7); }
  if(GARDEN){ vec2 s=vec2(p.x+1.02,abs(p.y)); vec3 black=vec3(.020,.017,.013), gold=vec3(.88,.60,.05);
    if(id<1.5){ float side=0., pair=9.; vec2 jag=vec2(noise(p.xy*7.)-.5,noise(p.xy*7.+9.)-.5)*.13; for(int i=0;i<4;i++){ vec2 e=(s+jag-vec2(.70-.46*float(i),.46-.05*abs(float(i)-1.2)))/vec2(.175,.27-.025*float(i)); side=max(side,smoothstep(1.12,.86,length(e))); } for(int i=0;i<4;i++) pair=min(pair,length((s-vec2(.50-.36*float(i),.085))*vec2(.75,1.))-.052+.006*float(i));
      base=mix(black,gold,max(side,smoothstep(.02,-.015,pair))*(.8+.3*noise(p.xy*9.))); base=mix(base,vec3(.55,.52,.38),smoothstep(.84,1.02,s.x)*.7); gloss=.5; }
    else if(id<2.5){ base=mix(vec3(.16,.15,.13),vec3(.50,.50,.47),smoothstep(.25,.7,noise(p.xy*vec2(26.,11.)))); gloss=.25; }
    else if(id<3.5){ base=mix(vec3(.46,.14,.022),black,smoothstep(.34,.42,along)); base=mix(base,gold*.6,smoothstep(.75,.95,sin(along*21.))*step(.42,along)*.55); gloss=.6; } }
  if(HUNTER&&id<3.5){ float mott=noise(p.xy*6.)*.6+noise(p.xy*17.)*.4, white=smoothstep(.60,.72,noise(p.xy*4.+5.))*(id<2.5?1.:.5); base=mix(vec3(.050,.034,.022),vec3(.27,.19,.115),mott); if(id>2.5) base=mix(base*.7,base*1.25,smoothstep(-.3,.3,sin(along*13.))); base=mix(base,vec3(.58,.53,.44),white*.75); gloss=.10; }
  float ndl=max((dot(n,light)+.2)/1.2,0.), edge=1.-clamp(n.z,0.,1.); vec3 sun=vec3(1.45,1.02,.60)*(.62+.62*glow), sky=vec3(.32,.38,.37)*(.55+.45*n.z);
  vec3 c=base*(sky*1.35+sun*ndl); c+=sun*pow(max(dot(n,normalize(light+vec3(0,0,1))),0.),40.)*gloss*.5; c+=sun*pow(edge,2.5)*max(dot(n.xy,normalize(light.xy)),0.)*.5*(id<2.5?1.:.6);
  if(uFrost>.01){ float ice=smoothstep(.75,.35,noise3(p*6.)+.9-1.4*uFrost); c=mix(c,vec3(.55,.64,.76)*(.30+.8*ndl+.25*noise(p.xy*38.)),ice*.65); }
  o=vec4(c*cover,cover); }`;

// A stand-in: a small picture of a creature, placed on its spot and turned its way.
const SPRITE_V = COMMON + WORLD + `uniform vec2 uAt; uniform vec4 uAxes; out vec2 uv; void main(){ uv=vec2(gl_VertexID%2,gl_VertexID/2); vec2 q=uv*2.-1.; gl_Position=vec4(clip(uAt+uAxes.xy*q.x+uAxes.zw*q.y),0,1); }`;
const SPRITE_F = COMMON + `in vec2 uv; out vec4 o; uniform sampler2D uTex; void main(){ o=texture(uTex,uv); if(o.a+o.r+o.g+o.b<.004) discard; }`;
/** The program for a single kind of creature. The full ones hold every kind, which small graphics chips struggle to compile. */
function sources(name) {
  const [what, n] = name.split(" ");
  if (what === "spider") return [SPIDER_V, SPIDER_F.replace("uniform float uTeam;", `const float uTeam=${n}.;`)];
  if (what === "insect") return [BUG_V.replace("flat out vec4 info;", "flat out vec4 told;").replace("info=vec4(", "told=vec4("), BUG_F.replace("flat in vec4 info;", `flat in vec4 told;\n#define info vec4(${n}.,told.yzw)\n`)];
  return [wild.BIRD_V(COMMON + WORLD), wild.BIRD_F(SOLID)];
}
const REACH = [4.4, 3.9, 2.9, 3.4, 3.3, 3.3, 4.3, 4.3];

/** Open the realistic view on a canvas. Throws if this browser or graphics chip cannot run it. */
export function openScene(canvas, { maxNodes, maxThreads }, { nature = false, lean = false } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl || gl.isContextLost()) throw new Error("the graphics are not available");
  const wide = gl.getExtension("EXT_color_buffer_float");
  if (!wide && !gl.getExtension("EXT_color_buffer_half_float")) throw new Error("this graphics chip cannot draw high-range color");
  const options = { dew: true, glow: true, density: Math.min(devicePixelRatio || 1, 2) };

  /** Start compiling without waiting. `get` waits if it has to. */
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  const later = (vs, fs) => {
    const p = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; }); let done = null;
    gl.linkProgram(p);
    return { ready: () => done || !parallel || gl.getProgramParameter(p, parallel.COMPLETION_STATUS_KHR), get() {
      if (done) return done;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(parts.map(s => gl.getShaderInfoLog(s)).join(" ") || gl.getProgramInfoLog(p) || "a drawing program failed");
      const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
      return done = { p, u };
    } };
  };
  const program = (vs, fs) => later(vs, fs).get();
  const P = { back: program(FULL, BACKGROUND), copy: program(FULL, COPY), twig: program(TWIG_V, TWIG_F), silk: program(SILK_V, SILK_F), dew: program(DEW_V, DEW_F),
    pollen: program(POLLEN_V, POLLEN_F), drift: program(DRIFT_V, DRIFT_F), down: program(FULL, DOWN), up: program(FULL, UP), finish: program(FULL, FINISH) };
  if (nature) Object.assign(P, { branch: program(wild.BRANCH_V(COMMON + WORLD), wild.BRANCH_F(COMMON)), leaf: program(wild.LEAF_V(COMMON + WORLD), wild.LEAF_F(COMMON)), shade: program(wild.SHADE_V(COMMON + WORLD), wild.SHADE_F(COMMON)), young: program(wild.YOUNG_V(COMMON + WORLD), wild.YOUNG_F(COMMON)), thread: program(wild.THREAD_V(COMMON + WORLD), wild.THREAD_F(COMMON)) });

  const texture = (w, h, format, filter) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  };
  const target = (w, h, format = lean && wide ? gl.R11F_G11F_B10F : gl.RGBA16F) => {
    const t = texture(w, h, format, gl.LINEAR), f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error("could not create a drawing surface");
    return { t, f, w, h };
  };
  const drop = x => { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); };
  const bind = (unit, t, loc) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(loc, unit); };

  const nodeTex = texture(maxNodes, 1, gl.RGBA32F, gl.NEAREST), threadTex = texture(maxThreads, 1, gl.RGBA32F, gl.NEAREST);
  if (lean) P.sprite = program(SPRITE_V, SPRITE_F); else { P.bug = program(BUG_V, BUG_F); P.spider = program(SPIDER_V, SPIDER_F); if (nature) P.bird = program(...sources("bird")); }

  const nodeData = new Float32Array(maxNodes * 4), threadData = new Float32Array(maxThreads * 4);
  const empty = gl.createVertexArray();
  const instanced = sizes => {
    const vao = gl.createVertexArray(), buf = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b) * 4;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); let at = 0;
    sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); gl.vertexAttribDivisor(i, 1); at += n * 4; });
    // Reuses its memory from frame to frame, and asks for more only when a list outgrows it.
    let room = new Float32Array(0);
    return { vao, count: 0, set(list) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); if (list.length > room.length) { room = new Float32Array(Math.ceil(list.length * 1.5)); gl.bufferData(gl.ARRAY_BUFFER, room.byteLength, gl.DYNAMIC_DRAW); } room.set(list); gl.bufferSubData(gl.ARRAY_BUFFER, 0, room, 0, list.length); this.count = list.length * 4 / stride; } };
  };
  const twigs = instanced([4, 1]), silk = instanced([3]), dew = instanced([4, 1]), bugs = instanced([4, 4]), wood = instanced([4, 4]), leaves = instanced([4, 4]), nook = instanced([4, 4]), lip = instanced([4, 4]), brood = instanced([4, 4]), loose = instanced([4, 4]);
  /** Branches, their leaves, and the curled leaf she hides in, for the single-player day. */
  const grow = scenery => { if (scenery.place !== undefined && scenery.place !== place) { place = scenery.place; shone[0] = 9; } wood.set(scenery.branches.flat()); leaves.set(scenery.leaves.flat()); nook.set([...scenery.nook, 0]); lip.set([...scenery.nook, 1]); };

  /** Move the bush's leaves, as they fall and grow back. */
  const leaf = list => leaves.set(list.flat());

  /** Lay out silk, dew, and twigs for freshly built webs. `hubs` are the web centers. */
  function dress(web, hubs, seed, perches = [], bare = false) {
    const lines = [], drops = [], wood = [];
    // Visual randomness only, unrelated to the core's seed.
    let r = seed * 7919 % 2147483647 || 1; const rnd = () => (r = r * 48271 % 2147483647) / 2147483647;
    for (let i = 0; i < web.threadCount; i++) {
      const a = web.a(i), b = web.b(i), kind = web.kind(i); if (kind === 5) continue; lines.push(i, a, b); if (web.dry?.(i)) continue;
      const L = Math.hypot(web.x(b) - web.x(a), web.y(b) - web.y(a)), gap = kind === SPIRAL ? 0.028 : kind === FRAME ? 0.10 : 0.085;
      for (let s = rnd() * gap; s < L; s += gap * (0.55 + 0.9 * rnd())) drops.push(i, a, b, s / L, (kind === SPIRAL ? 0.0052 : 0.0040) + 0.0095 * rnd() ** 5);
    }
    if (!bare) for (let i = 0; i < web.nodeCount; i++) if (web.pinned(i)) {
      const x = web.x(i), y = web.y(i), hub = hubs.reduce((p, q) => Math.abs(q[0] - x) < Math.abs(p[0] - x) ? q : p);
      // Twigs between the webs grow up or down, never toward the other player.
      const inner = hubs.length > 1 && Math.abs(x) < Math.abs(hub[0]);
      const turn = inner ? (y < hub[1] ? -1 : 1) * Math.PI / 2 + (rnd() - 0.5) * 0.5 : Math.atan2(y - hub[1], x - hub[0]) + (rnd() - 0.5) * 0.9, long = 2 + rnd();
      wood.push(x, y, x + Math.cos(turn) * (long + 9), y + Math.sin(turn) * (long + 9), 0.03 + 0.025 * rnd());
    }
    for (const [x, y, x2, y2, wide] of perches) wood.push(x, y, x2, y2, -wide);
    silk.set(lines); dew.set(drops); twigs.set(wood);
  }

  let scene, back, stirred, fog, glow = [], shone = [0, 0], place = 1; // 0 is an open gap, 1 a hedge, 2 deep bramble
  const sun = [0, 0];
  // Where the light sits in the frame: horizontal and vertical share of its height, from the middle.
  const LIGHT = [0, 0.43];
  function resize(half) {
    const w = Math.max(2, Math.round(canvas.clientWidth * options.density)), h = Math.max(2, Math.round(canvas.clientHeight * options.density));
    sun[0] = LIGHT[0] * 2 * half; sun[1] = -LIGHT[1] * 2 * half;
    if (scene?.w === w && scene?.h === h) { if (Math.hypot(LIGHT[0] - shone[0], LIGHT[1] - shone[1]) > 0.012) paint(); return; }
    if (scene) [scene, back, stirred, fog, ...glow].forEach(drop);
    canvas.width = w; canvas.height = h;
    scene = target(w, h); back = target(Math.ceil(w / 3), Math.ceil(h / 3)); stirred = target(back.w, back.h); fog = target(Math.ceil(w / 4), Math.ceil(h / 4)); glow = [];
    for (let k = 1, gw = w, gh = h; k <= 6; k++) { gw = Math.max(1, gw >> 1); gh = Math.max(1, gh >> 1); glow.push(target(gw, gh)); }
    paint();
  }
  // The leaves and lights are costly, so they are drawn once per window size, or when the light has moved, and stirred in COPY.
  function paint() {
    const w = scene.w, h = scene.h; shone = [...LIGHT];
    gl.bindFramebuffer(gl.FRAMEBUFFER, back.f); gl.viewport(0, 0, back.w, back.h); gl.disable(gl.BLEND);
    gl.useProgram(P.back.p); gl.uniform1f(P.back.u.uAspect, w / h); gl.uniform2fv(P.back.u.uLight, LIGHT); gl.uniform1f(P.back.u.uPlace, place); full();
  }
  const full = () => { gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  let view = [1, 1, 0, 0], sway = [0, 0];
  function upload(web, level) {
    for (let i = 0; i < web.nodeCount; i++) { nodeData[i * 4] = web.x(i); nodeData[i * 4 + 1] = web.y(i); }
    for (let i = 0; i < web.threadCount; i++) { threadData[i * 4] = web.danger(i); threadData[i * 4 + 1] = web.broken(i) ? 1 : 0; threadData[i * 4 + 2] = web.kind(i); threadData[i * 4 + 3] = level(i); }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, nodeTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, maxNodes, 1, gl.RGBA, gl.FLOAT, nodeData);
    gl.bindTexture(gl.TEXTURE_2D, threadTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, maxThreads, 1, gl.RGBA, gl.FLOAT, threadData);
  }
  function use(q, time) {
    gl.useProgram(q.p); gl.uniform4fv(q.u.uView, view); gl.uniform2f(q.u.uPixels, scene.w, scene.h); gl.uniform2fv(q.u.uSun, sun);
    if (q.u.uNodes) bind(0, nodeTex, q.u.uNodes); if (q.u.uThreads) bind(1, threadTex, q.u.uThreads);
    if (q.u.uBack) { bind(2, back.t, q.u.uBack); gl.uniform2fv(q.u.uShift, sway); }
    if (q.u.uTime) gl.uniform1f(q.u.uTime, time); if (q.u.uWet) gl.uniform1f(q.u.uWet, wet);
    if (q.u.uSnow) gl.uniform1f(q.u.uSnow, snowy); if (q.u.uFrost) gl.uniform1f(q.u.uFrost, frosty); if (q.u.uWind) gl.uniform2fv(q.u.uWind, wind); if (q.u.uDrift) gl.uniform2fv(q.u.uDrift, drift);
  }
  // On phones, creatures are painted into small pictures. See stand.js.
  let shadeReady = false; const met = new Set(), stand = lean ? openStand(gl, { sprite: P.sprite, make: sources, later, use, target, bind, mark: name => { if (!met.has(name)) { met.add(name); options.mark?.(`first ${name}`); } }, step: name => options.step?.(name) }) : null;
  const setSpider = s => q => { gl.uniform4f(q.u.uAt, s.x, s.y, s.angle, s.size); gl.uniform2fv(q.u["uFeet[0]"], s.feet); full(); };
  const setBug = b => q => { bugs.set([b.x, b.y, b.angle, b.size, b.kind, b.held, b.phase, b.side]); gl.bindVertexArray(bugs.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, 1); };
  const setBird = b => q => { gl.uniform4fv(q.u.uAt, b.at); gl.uniform4fv(q.u.uPose, b.pose); full(); };
  if (stand) stand.prepare([...[1, 3, 4, 2].map(n => [`spider ${n}`, setSpider({ x: 0, y: 0, angle: 0, size: 0.08, feet: new Float32Array(16) })]), ...[0, 1, 2, 3, 4, 5, 6, 7].map(n => [`insect ${n}`, setBug({ x: 0, y: 0, angle: 0, size: 0.06, kind: n, held: 0.5, phase: 0.4, side: 2 })]), ["bird", setBird({ at: [0, 0, 0.2, 1], pose: [1, 0, 0, 1] })]]);
  const turn = a => [[Math.cos(a), Math.sin(a)], [-Math.sin(a), Math.cos(a)]], feet = new WeakMap();
  function cast(spiders, insects, bird) {
    const list = spiders.map(s => {
      // Repaint her while her legs move, and only now and then while she rests.
      const old = feet.get(s) ?? feet.set(s, new Float32Array(16)).get(s); let moved = 0; for (let i = 0; i < 16; i++) { moved = Math.max(moved, Math.abs(old[i] - s.feet[i])); old[i] = s.feet[i]; }
      const [along, down] = turn(s.angle); return { layer: 0, key: s, name: `spider ${s.team}`, size: 224, urge: moved > 0.004 ? 1 : 0.12, at: [s.x, s.y], along, down, reach: 3.5 * s.size, set: setSpider(s) }; });
    insects.forEach((b, i) => { const [along, down] = turn(b.angle), big = b.kind > 5; list.push({ layer: 1, key: b.key ?? `insect ${i}`, name: `insect ${b.kind}`, size: big ? 320 : b.kind === 3 || b.kind === 5 ? 192 : 144, urge: b.phase < 0 && b.held >= 1 ? 0.06 : big ? 1 : b.held >= 1 ? 0.35 : 0.5, at: [b.x, b.y], along, down, reach: REACH[b.kind] * b.size, set: setBug(b) }); });
    if (bird) { const [along, down] = turn(bird.pose[1]); list.push({ layer: 2, key: "bird", name: "bird", size: 320, urge: bird.pose[0] > 0.5 ? 2 : 0.3, at: [bird.at[0], bird.at[1]], along: along.map(v => v * bird.at[3]), down, reach: 3.6 * bird.at[2], set: setBird(bird) }); }
    return list;
  }

  function many(q, set, time) { if (!set.count) return; use(q, time); gl.bindVertexArray(set.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, set.count); }

  let wind = [0, 0], drift = [0, 0], wet = 1, dust = 1, snowy = 0, frosty = 0;
  const FAR = 430, CLOSE = 75, LEAVES = 5, SEEDS = 6;
  /** Pollen behind or in front of the webs. */
  function pollen(near, time, half, aspect) {
    use(P.pollen, time); gl.uniform2f(P.pollen.u.uLayer, near ? 1000 : 0, near ? 1 : 0); gl.uniform2f(P.pollen.u.uHalf, half * aspect, half);
    gl.bindVertexArray(empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round((near ? CLOSE : FAR) * dust));
  }
  function drifters(time, half, aspect) {
    use(P.drift, time); gl.uniform2f(P.drift.u.uLayer, 40, LEAVES); gl.uniform2f(P.drift.u.uHalf, half * aspect, half);
    gl.bindVertexArray(empty); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LEAVES + SEEDS);
  }

  /**
   * Draw one frame. `half` is half the visible height in world units and `center` its middle.
   * insects: { x, y, angle, size, kind, held, phase, side }. spiders: { x, y, angle, size, team, feet }.
   * air: { drift, speed }, how far the pollen has blown and how fast it moves, in world units.
   */
  function draw({ web, level = () => 0, insects = [], spiders = [], time, half, center = [0, 0], air = null, sky = null, bird = null, shade = null, young = [], threads = [], trim = [], snow = 0, chill = 0, frost = 0, dry = 0 }) {
    if (sky) { LIGHT[0] = sky.light[0]; LIGHT[1] = sky.light[1]; } wet = sky?.wet ?? 1; snowy = snow; frosty = frost;
    resize(half); time %= 1000; wind = air?.speed ?? [0, 0]; drift = air?.drift ?? [0, 0]; dust = air?.dust ?? 1; const aspect = scene.w / scene.h; view = [1 / (half * aspect), 1 / half, -center[1], -center[0]];
    if (web) upload(web, level);
    const actors = stand ? cast(spiders, insects, bird) : []; if (stand) stand.update(actors, time); const act = layer => { for (const c of actors) if (c.layer === layer) stand.draw(c); };
    // The background is soft, so it's stirred at a third of the size and then enlarged.
    gl.bindFramebuffer(gl.FRAMEBUFFER, stirred.f); gl.viewport(0, 0, stirred.w, stirred.h); gl.disable(gl.BLEND);
    gl.useProgram(P.copy.p); bind(0, back.t, P.copy.u.uTex); gl.uniform2fv(P.copy.u.uShift, sway); gl.uniform2fv(P.copy.u.uWind, wind); gl.uniform1f(P.copy.u.uTime, time); gl.uniform1f(P.copy.u.uAspect, aspect); gl.uniform2fv(P.copy.u.uLight, LIGHT); full();
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, stirred.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.f); gl.blitFramebuffer(0, 0, stirred.w, stirred.h, 0, 0, scene.w, scene.h, gl.COLOR_BUFFER_BIT, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, scene.f); gl.viewport(0, 0, scene.w, scene.h);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (air) { drifters(time, half, aspect); pollen(false, time, half, aspect); }
    if (nature) { many(P.branch, wood, time); many(P.leaf, leaves, time); many(P.leaf, nook, time); }
    if (web) { many(P.twig, twigs, time); many(P.silk, silk, time); if (options.dew && wet > 0.01) many(P.dew, dew, time); }
    if (nature && trim.length) { loose.set(trim.flat()); many(P.thread, loose, time); }
    if (stand) { act(0); act(1); } else for (const s of spiders) {
      use(P.spider, time); gl.uniform4f(P.spider.u.uAt, s.x, s.y, s.angle, s.size); gl.uniform1f(P.spider.u.uTeam, s.team);
      gl.uniform2fv(P.spider.u["uFeet[0]"], s.feet); full();
    }
    if (!stand) bugs.set(insects.flatMap(b => [b.x, b.y, b.angle, b.size, b.kind, b.held, b.phase, b.side])); if (!stand) many(P.bug, bugs, time);
    if (nature) { many(P.leaf, lip, time); loose.set(threads.flat()); many(P.thread, loose, time); brood.set(young.flat()); many(P.young, brood, time); }
    if (stand) act(2); else if (bird) { use(P.bird, time); gl.uniform4fv(P.bird.u.uAt, bird.at); gl.uniform4fv(P.bird.u.uPose, bird.pose); full(); }
    if (stand && !shadeReady) { shadeReady = true; shade ??= { at: [99, 99, 0.01, 0], deep: 0 }; } // its first use can hold up a phone too
    if (shade) { use(P.shade, time); gl.uniform4fv(P.shade.u.uAt, shade.at); gl.uniform1f(P.shade.u.uDeep, shade.deep); full(); }
    if (air) pollen(true, time, half, aspect);
    gl.disable(gl.BLEND);
    // A small, soft copy for the view from inside the leaf. The first bloom surface is free until the bloom starts.
    if (sky?.haze?.[0] > 0.001) { for (const [a, b] of [[scene, glow[0]], [glow[0], fog], [fog, glow[2]]]) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, a.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, b.f); gl.blitFramebuffer(0, 0, a.w, a.h, 0, 0, b.w, b.h, gl.COLOR_BUFFER_BIT, gl.LINEAR); }
      // Spread it once more, so that a few samples leave no ghosts of the threads.
      gl.useProgram(P.up.p); for (const [a, b] of [[glow[2], glow[1]], [glow[1], fog]]) { gl.bindFramebuffer(gl.FRAMEBUFFER, b.f); gl.viewport(0, 0, b.w, b.h); bind(0, a.t, P.up.u.uTex); gl.uniform2f(P.up.u.uStep, 1 / a.w, 1 / a.h); full(); } }
    const bloom = options.glow;
    if (bloom) {
      let from = scene; gl.useProgram(P.down.p);
      glow.forEach((g, k) => { gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, g.w, g.h); bind(0, from.t, P.down.u.uTex);
        gl.uniform2f(P.down.u.uStep, 0.5 / from.w, 0.5 / from.h); gl.uniform1f(P.down.u.uCut, k ? 0 : 0.75); full(); from = g; });
      gl.useProgram(P.up.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      for (let k = glow.length - 1; k > 0; k--) { const g = glow[k - 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, g.f); gl.viewport(0, 0, g.w, g.h);
        bind(0, glow[k].t, P.up.u.uTex); gl.uniform2f(P.up.u.uStep, 1 / glow[k].w, 1 / glow[k].h); full(); }
      gl.disable(gl.BLEND);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, scene.w, scene.h); gl.useProgram(P.finish.p);
    bind(0, scene.t, P.finish.u.uTex); bind(1, glow[0].t, P.finish.u.uGlow); bind(2, fog.t, P.finish.u.uFog); gl.uniform1f(P.finish.u.uBloom, bloom ? 0.32 : 0);
    gl.uniform3fv(P.finish.u.uTint, sky?.tint ?? [1, 1, 1]); const hz = sky?.haze ?? [0, 0, 0]; gl.uniform4f(P.finish.u.uHaze, hz[0], (hz[1] + view[3]) * view[0] * 0.5 + 0.5, 0.5 - (hz[2] + view[2]) * view[1] * 0.5, 0);
    gl.uniform1f(P.finish.u.uChill, chill); gl.uniform1f(P.finish.u.uDry, dry); gl.uniform1f(P.finish.u.uTime, time % 97); gl.uniform2f(P.finish.u.uPixels, scene.w, scene.h); full();
  }

  return {
    options, dress, draw, grow, leaf,
    /** Slight parallax: x and y from -1 to 1. */
    look(x, y) { sway = [x * -0.01, y * 0.01]; },
    lost: () => gl.isContextLost(),
    /** Whether every creature's program is ready to use. */
    prepared: () => !stand || stand.ready,
    /** Time whole frames, including waiting for the graphics chip to finish. */
    bench(args, frames = 60) {
      const pixel = new Uint8Array(4), times = [];
      for (let i = 0; i < frames; i++) { const t = performance.now(); draw({ ...args, time: args.time + i / 60 }); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); times.push(performance.now() - t); }
      times.sort((a, b) => a - b);
      return { size: `${scene.w}x${scene.h}`, median: +times[frames >> 1].toFixed(2), slowest: +times[frames - 1].toFixed(2), drops: dew.count, threads: silk.count, glError: gl.getError() };
    },
  };
}

/** A spider that walks where it is told, planting its feet as it goes. Purely visual. */
export function openSpider(team, size = 0.085) {
  // Garden spiders rest with their legs in pairs, in an X, and the third pair is short. Spinybacks have short legs.
  const REST = team === 4 ? [[2.45, 1.15], [2.05, 1.60], [-0.30, 1.15], [-2.35, 1.55]] : team === 3 ? [[1.35, 0.60], [0.85, 1.10], [-0.10, 1.30], [-1.15, 1.25]] : [[1.95, 0.75], [1.05, 1.45], [-0.35, 1.55], [-1.75, 1.05]];
  const rest = [...REST, ...REST.map(([x, y]) => [x, -y])];
  const s = { x: 0, y: 0, angle: Math.PI / 2, size, team, feet: new Float32Array(16) };
  const planted = rest.map(() => ({ x: 0, y: 0, from: [0, 0], to: [0, 0], t: 1 }));
  const place = ([x, y]) => { const c = Math.cos(s.angle), n = Math.sin(s.angle); return [s.x + (x * c - y * n) * size, s.y + (x * n + y * c) * size]; };
  const local = () => planted.forEach((f, i) => { const c = Math.cos(s.angle), n = Math.sin(s.angle), dx = (f.x - s.x) / size, dy = (f.y - s.y) / size; s.feet[i * 2] = dx * c + dy * n; s.feet[i * 2 + 1] = -dx * n + dy * c; });
  s.jump = (x, y) => { s.x = x; s.y = y; s.angle = Math.PI / 2; planted.forEach((f, i) => { [f.x, f.y] = place(rest[i]); f.t = 1; }); local(); };
  /** `face` fixes the way she looks. `grip` moves a foot to the silk nearest it. */
  s.walk = (x, y, dt, speed = 1.5, face = null, grip = null) => {
    const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy), step = Math.min(d, speed * dt);
    if (d > 1e-4) { s.x += dx / d * step; s.y += dy / d * step; }
    // Face the way it walks; at rest, hang head down as orb-weavers do.
    const want = face ?? (d > 0.06 ? Math.atan2(dy, dx) : Math.PI / 2), turn = Math.atan2(Math.sin(want - s.angle), Math.cos(want - s.angle));
    s.angle += turn * Math.min(1, dt * 7);
    planted.forEach((f, i) => {
      const [hx, hy] = grip ? grip(...place(rest[i])) : place(rest[i]);
      if (f.t >= 1) { const off = Math.hypot(hx - f.x, hy - f.y) / size, busy = planted[(i + 4) % 8].t < 1 || planted[i ^ 1].t < 1; if (off > 1.6 || (off > 0.45 && !busy)) { f.from = [f.x, f.y]; f.t = 0; } }
      if (f.t < 1) { f.t = Math.min(1, f.t + dt * 9); const k = f.t * f.t * (3 - 2 * f.t); f.x = f.from[0] + (hx - f.from[0]) * k; f.y = f.from[1] + (hy - f.from[1]) * k; }
    });
    local();
  };
  s.jump(0, 0);
  return s;
}
