// Shaders for the single-player day: branches, leaves, the curled leaf she hides in, and the bird.
// scene.js compiles them. Everything is drawn in code.

export const BRANCH_V = world => world + `layout(location=0) in vec4 seg; layout(location=1) in vec4 shape; out vec2 q; out vec2 at; flat out float len; flat out vec4 form; flat out vec2 axis;
void main(){ vec2 a=seg.xy, e=seg.zw-a; len=length(e); axis=e/max(len,1e-4); vec2 n=vec2(-axis.y,axis.x); form=shape; float wide=max(shape.x,shape.y)*1.25;
  q=vec2(mix(-wide,len+wide,float(gl_VertexID%2)),(float(gl_VertexID/2)*2.-1.)*wide); at=a+axis*q.x+n*q.y; gl_Position=vec4(clip(at),0,1); }`;
export const BRANCH_F = common => common + `in vec2 q; in vec2 at; flat in float len; flat in vec4 form; flat in vec2 axis; out vec4 o; uniform vec2 uSun; uniform vec2 uPixels; uniform vec4 uView; uniform float uSnow;
float fbm(vec2 p){ return noise(p)*.5+noise(p*2.1+7.)*.27+noise(p*4.3+3.)*.23; }
void main(){ float one=2./(uPixels.y*uView.y), h=clamp(q.x/max(len,1e-4),0.,1.), r=mix(form.x,form.y,h), s=form.z+q.x;
  float bump=(fbm(vec2(s*9.,form.w))-.5)*.42+.20*smoothstep(.78,.95,noise(vec2(s*3.1,form.w+9.))); r*=1.+bump;
  vec2 off=vec2(q.x-clamp(q.x,0.,len),q.y); float d=length(off)/r, a=smoothstep(1.+one/r,1.-one/r,d); if(a<=.003) discard;
  float up=clamp(q.y/r,-1.,1.), z=sqrt(max(1.-min(d*d,1.),0.)), turn=asin(up);
  // Bark: long ridges that wander, cracks across them, and pale lichen.
  float ridge=fbm(vec2(s*7.+form.w,turn*3.4+2.*noise(vec2(s*4.,form.w)))), crack=smoothstep(.56,.40,fbm(vec2(s*26.,turn*7.+form.w))), fine=noise(vec2(s*120.,turn*26.));
  vec2 n2=vec2(-axis.y,axis.x)*up+axis*(ridge-.5)*.5; vec3 n=normalize(vec3(n2+(vec2(fine,ridge)-.5)*.5,z+.12));
  vec2 to=uSun-at; float near=exp(-length(to)*.42); vec3 l=normalize(vec3(normalize(to)*.9,.42));
  float lit=max(dot(n,l),0.), rim=pow(1.-z,2.5)*max(dot(normalize(n2+1e-4),l.xy),0.);
  vec3 bark=mix(vec3(.040,.027,.017),vec3(.150,.108,.070),ridge)*(1.-.62*crack)*(.75+.5*fine);
  float lichen=smoothstep(.60,.72,fbm(vec2(s*5.+30.,turn*1.7+form.w*3.)))*smoothstep(.35,.6,fine*.5+ridge*.6); bark=mix(bark,vec3(.24,.27,.17),lichen*.6);
  float moss=smoothstep(.1,-.75,n2.y)*smoothstep(.48,.66,fbm(vec2(s*3.+11.,form.w*7.))); bark=mix(bark,vec3(.055,.085,.018)*(.6+.9*fine),moss*.85);
  vec3 c=bark*(vec3(.30,.36,.38)*(.55+.45*z)+vec3(2.1,1.5,.9)*lit*(.35+.85*near))+vec3(1.,.70,.35)*rim*near*.38;
  if(uSnow>.01){ float cap=smoothstep(.55-.85*uSnow,.0-.85*uSnow,n2.y+.25*(fbm(vec2(s*6.,form.w+3.))-.5))*uSnow; c=mix(c,vec3(.80,.86,.95)*(.62+.45*z+.5*lit)*(.93+.14*fine),cap); }
  o=vec4(c*a,a); }`;

// Newly hatched spiders, a few pixels wide: a golden body with a dark patch, and eight busy legs. more: phase, how fast it steps, tone.
export const YOUNG_V = world => world + `layout(location=0) in vec4 at; layout(location=1) in vec4 more; out vec2 q; flat out vec4 how; flat out float fine; flat out vec2 toward;
void main(){ q=(vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*3.; float c=cos(at.z), s=sin(at.z); vec2 p=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*at.w; how=more; fine=2./(uPixels.y*uView.y)/max(at.w,1e-4); vec2 to=normalize(uSun-at.xy); toward=vec2(to.x*c+to.y*s,-to.x*s+to.y*c); gl_Position=vec4(clip(at.xy+p),0,1); }`;
export const YOUNG_F = common => common + `in vec2 q; flat in vec4 how; flat in float fine; flat in vec2 toward; out vec4 o; uniform float uTime;
float leg(vec2 p, vec2 a, vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); }
vec4 ball(vec2 p, vec2 r){ vec2 u=p/r; float d=length(u); return vec4(u,sqrt(max(1.-d*d,0.)),smoothstep(1.+fine/r.y,1.-fine/r.y,d)); }
void main(){ vec3 l=normalize(vec3(toward,.7)); float legs=9.; vec2 m=vec2(q.x,abs(q.y)); float side=q.y>0.?0.:1.6;
  for(int i=0;i<4;i++){ float f=float(i), k=.22*how.y*sin(uTime*13.+how.x+f*2.3+side); vec2 a=vec2(.62-.16*f,.18), b=vec2(1.12-.62*f+k*.5,.98), c=vec2(1.75-1.08*f+k,1.75-.12*abs(f-1.5)); legs=min(legs,min(leg(m,a,b),leg(m,b,c))); }
  float wide=max(.055,fine*.6), la=smoothstep(wide+fine,wide-fine*.2,legs)*.85; vec4 o4=vec4(vec3(.42,.26,.10)*la,la);
  vec4 head=ball(q-vec2(.62,0.),vec2(.46,.38)), tail=ball(q-vec2(-.42,0.),vec2(.88,.74));
  vec3 gold=mix(vec3(1.05,.66,.12),vec3(1.10,.80,.26),how.z), tone=mix(gold,vec3(.06,.035,.02),smoothstep(.62,.38,length((q-vec2(-.68,0.))*vec2(1.2,1.5))));
  float hl=max(dot(head.xyz,l),0.), tl=max(dot(tail.xyz,l),0.); vec3 hc=vec3(.62,.38,.12)*(.35+1.0*hl), tc=tone*(.38+1.05*tl)+vec3(.5)*pow(tl,18.)*.5;
  o4=mix(o4,vec4(hc,1.),head.w); o4=mix(o4,vec4(tc,1.),tail.w); if(o4.a<.004) discard; o=o4; }`;

// A loose thread: where it starts, how long, and which way. more: phase, brightness, and whether the wind bows it.
export const THREAD_V = world => world + `layout(location=0) in vec4 at; layout(location=1) in vec4 more; out vec2 q; out vec2 w; flat out vec4 how; flat out float fine; flat out float len;
void main(){ float wide=.02+at.z*.24*more.z; q=vec2(float(gl_VertexID%2)*at.z,(float(gl_VertexID/2)*2.-1.)*wide); len=at.z; how=more; float c=cos(at.w), s=sin(at.w); w=at.xy+vec2(q.x*c-q.y*s,q.x*s+q.y*c); fine=2./(uPixels.y*uView.y); gl_Position=vec4(clip(w),0,1); }`;
export const THREAD_F = common => common + `in vec2 q; in vec2 w; flat in vec4 how; flat in float fine; flat in float len; out vec4 o; uniform vec2 uSun; uniform float uTime;
void main(){ float x=q.x/max(len,1e-4), bow=how.z*len*x*(.13*sin(x*4.2+uTime*1.6+how.x)+.05*sin(x*9.-uTime*2.7+how.x*2.)), a=smoothstep(fine*1.15,0.,abs(q.y-bow))*how.y*mix(1.,1.-.65*x,how.z);
  if(a<.004) discard; float sun=exp(-length(uSun-w)*.6), glint=.35+.65*noise(vec2(q.x*26.+how.x*5.,uTime*.8)); vec3 c=vec3(.85,.86,.80)*(.45+1.5*sun)*glint+vec3(.10); o=vec4(c*a,a*.6); }`;

export const LEAF_V = world => world + `layout(location=0) in vec4 at; layout(location=1) in vec4 look; uniform vec2 uWind; uniform float uTime; out vec2 q; out vec2 w; flat out vec4 how; flat out float fine; flat out vec2 toward;
void main(){ float beat=look.y*6.3, sway=(1.-look.z)*(.10*sin(uTime*1.7+beat)+.05*sin(uTime*4.3+beat*2.))*(.18+length(uWind)*1.2)+uWind.x*.22*(1.-look.z);
  float t=at.z+sway, c=cos(t), s=sin(t); q=vec2(float(gl_VertexID%2)*1.36-.18,(float(gl_VertexID/2)*2.-1.)*.62); how=look; fine=2./(uPixels.y*uView.y)/at.w;
  vec2 p=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*at.w; w=at.xy+p; vec2 to=normalize(uSun-w); toward=vec2(to.x*c+to.y*s,-to.x*s+to.y*c); gl_Position=vec4(clip(w),0,1); }`;
// look: color from green to autumn brown, a random phase, how curled it is, and which part to draw.
export const LEAF_F = common => common + `in vec2 q; in vec2 w; flat in vec4 how; flat in float fine; flat in vec2 toward; out vec4 o; uniform vec2 uSun; uniform float uFrost;
vec3 rime(vec3 c, vec2 p, float edge, float rib){ if(uFrost<.01) return c; float g=noise(p*34.)*.5+noise(p*80.)*.5, on=smoothstep(.95,.30,g+.55-.72*uFrost-.35*edge-.25*rib); return mix(c,vec3(.50,.59,.70)*(.35+.75*g+.25*edge),on*.80*smoothstep(0.,.3,uFrost)); }
float edgeAt(float x){ return .46*pow(max(sin(3.1416*pow(clamp(x,0.,1.),.72)),0.),.85); }
void main(){ float near=exp(-length(uSun-w)*.5), curl=how.z; vec2 p=q;
  float stem=smoothstep(.016+fine,.016-fine,abs(p.y+.10*p.x*p.x))*step(-.17,p.x)*step(p.x,.05);
  if(curl>.5){
    // The hiding place: a dry leaf rolled into a tube, open at the lower end.
    float half_=(.13+.13*smoothstep(0.,.60,p.x)-.07*smoothstep(.70,1.05,p.x))*smoothstep(-.03,.22,p.x), wob=(noise(vec2(p.x*9.,how.y*9.))-.5)*.05, y=p.y+.05*sin(p.x*4.); half_+=wob;
    bool front=how.w>.5; float lip=.80+.55*p.y+.035*sin(p.y*23.+1.)+.07*(noise(p*9.)-.5), end=front?lip:1.02+.30*p.y+.05*sin(p.y*19.+2.)+.05*(noise(p*11.+4.)-.5);
    float a=smoothstep(fine,-fine,abs(y)-half_)*smoothstep(fine,-fine,p.x-end); if(front&&p.x<.02) a=0.; if(a<=.003&&stem<.01) discard;
    float up=clamp(y/max(half_,.01),-1.,1.), z=sqrt(1.-up*up*.98); vec3 n=normalize(vec3(0.,up,z)), l=normalize(vec3(toward,.5));
    float turn=asin(up), vein=smoothstep(.10,.0,abs(turn-.25))+.6*smoothstep(.12,.0,abs(fract(p.x*6.+abs(turn-.25)*1.1)-.5)), wrinkle=noise(vec2(p.x*22.,turn*5.))*.6+noise(vec2(p.x*50.,turn*14.))*.4;
    vec3 tone=mix(vec3(.13,.065,.022),vec3(.34,.19,.065),wrinkle)*(1.-.35*vein); float seam=smoothstep(.10,.0,abs(turn+.55+.1*sin(p.x*8.)));
    float glow=(.25+1.1*near)*(front?.55:.25); vec3 c=tone*(vec3(.34,.38,.38)+vec3(1.9,1.3,.75)*max(dot(n,l),0.)*(.4+.8*near)+vec3(1.4,.62,.16)*glow)*(1.-.55*seam);
    if(!front){ float inside=smoothstep(.45,.75,p.x); c=mix(c,tone*(.16+.30*(1.-z)+.25*smoothstep(.85,1.05,p.x)),inside); c+=vec3(.55,.24,.06)*pow(1.-z,2.)*inside*near*.5; }
    else { float rim=smoothstep(.05,.0,end-p.x); c=mix(c,c*1.8+vec3(.07,.035,.01),rim); }
    c=rime(c,p*1.3,1.-z,vein);
    o=vec4(c*a,a)+vec4(vec3(.05,.03,.015)*stem,stem)*(1.-a); return; }
  float teeth=.022*abs(fract(p.x*13.)-.5)*step(.08,p.x), half_=edgeAt(p.x)-teeth, bow=.05*sin(p.x*3.)*(how.y-.5)*2., y=p.y-bow, a=smoothstep(fine,-fine,abs(y)-half_)*step(0.,p.x)*step(p.x,1.);
  float bitten=length(p-vec2(.35+.5*how.y,(how.y>.5?1.:-1.)*edgeAt(.35+.5*how.y)))-.10*step(.62,fract(how.y*7.)); a*=smoothstep(-fine,fine,bitten); a=max(a,stem); if(a<=.003) discard;
  float rib=smoothstep(.020,.004,abs(y)*(1.+.4*p.x)), side=smoothstep(.09,.02,abs(fract((p.x-abs(y)*.75)*7.5)-.5))*.55, web=noise(p*46.)*.5+noise(p*90.)*.5;
  vec3 tone=mix(vec3(.050,.105,.018),vec3(.30,.13,.028),smoothstep(.35,1.,how.x+.35*(noise(p*5.+how.y*20.)-.5))); tone*=.72+.5*web;
  float flip=y>0.?1.:-1.; vec3 n=normalize(vec3(.12*(web-.5),flip*(.34+.25*sin(p.x*22.)*side),1.)), l=normalize(vec3(toward,.55));
  float through=smoothstep(.15,1.,near)*(.8-.5*rib-.25*side); vec3 c=tone*(vec3(.40,.48,.46)+vec3(1.6,1.2,.7)*max(dot(n,l),0.)*(.35+.6*near))+tone*vec3(1.9,2.4,.5)*through*1.5;
  c+=vec3(.55,.55,.42)*pow(max(dot(n,normalize(l+vec3(0,0,1))),0.),26.)*.16; c=mix(c,c*1.35+vec3(.012,.014,.004),rib*.6); c=rime(c,p+how.y*9.,smoothstep(.10,.0,half_-abs(y)),rib); o=vec4(c*a,a); }`;

// A robin, about as big beside the web as a real one. Local space: x toward its beak, y down.
export const BIRD_V = world => world + `uniform float uBake; uniform vec4 uAt; uniform vec4 uPose; out vec2 q; out vec2 w; flat out float fine; flat out vec3 light; flat out float sunny;
void main(){ q=(vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.)*3.6; vec2 p=vec2(q.x*uAt.w,q.y); float c=cos(uPose.y), s=sin(uPose.y); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); w=uAt.xy+p*uAt.z; fine=2./(uPixels.y*uView.y)/uAt.z;
  vec2 to=uSun-uAt.xy; sunny=exp(-length(to)*.4); vec2 t=normalize(to); t=vec2(t.x*c+t.y*s,-t.x*s+t.y*c); light=normalize(vec3(t.x*uAt.w,t.y,.55)); gl_Position=vec4(clip(w),0,1); if(uBake>0.){ gl_Position=vec4(q/3.6,0,1); fine=7.2/uBake; } }`;
export const BIRD_F = solid => solid + `in vec2 q; in vec2 w; flat in float fine; flat in vec3 light; flat in float sunny; out vec4 o; uniform vec4 uPose; uniform float uTime;
// uPose: 0 perched to 1 flying, lean of the body, turn of the head, wing beat.
float fly; vec3 body(vec3 p){ p.xy=rot(mix(.62,.10,fly))*p.xy; return p; }
vec3 skull(vec3 p){ p-=mix(vec3(.72,-.98,0.),vec3(1.05,-.26,0.),fly); p.xy=rot(-uPose.z*.35)*p.xy; p.xz=rot(uPose.z*.55)*p.xz; return p; }
vec2 bird(vec3 p){ vec3 b=body(p), h=skull(p); 
  float trunk=blend(ell(b,vec3(1.02,.70,.64)),ell(p-mix(vec3(.50,-.52,0.),vec3(.72,-.16,0.),fly),vec3(.52,.55,.50)),.45); trunk=blend(trunk,ell(h,vec3(.46,.42,.42)),.30);
  vec2 d=vec2(trunk,1.);
  d=near(d,vec2(cap(h,vec3(.36,.04,0.),vec3(.74,.10,0.),.085,.012),2.)); vec3 eye=vec3(h.x,h.y,abs(h.z)); d=near(d,vec2(ell(eye-vec3(.20,-.07,.355),vec3(.082,.085,.06)),3.));
  vec3 t=b-vec3(-1.45,.05,0.); d=near(d,vec2(ell(t,vec3(.82,.10,.17)),4.));
  if(fly<.5){ vec3 g=b-vec3(-.30,-.03,.46); g.xy=rot(-.10)*g.xy; d=near(d,vec2(ell(g,vec3(.98,.40,.20)),5.));
    for(int i=0;i<2;i++){ float f=float(i)*.26; vec3 a=vec3(.02+f,.55,.12-f), k=vec3(.10+f,1.02,.14-f); d=near(d,vec2(min(cap(p,a,k,.055,.035),min(cap(p,k,k+vec3(.24,.05,0.),.034,.02),cap(p,k,k+vec3(-.14,.05,0.),.034,.02))),6.)); } }
  return d; }
vec3 plumage(float id, vec3 p){ vec3 b=body(p), h=skull(p); float barb=noise(vec2(b.x*7.+b.y*3.,b.y*32.))*.5+noise(b.xy*vec2(16.,60.))*.5;
  vec3 back=mix(vec3(.115,.085,.050),vec3(.20,.155,.095),barb), belly=mix(vec3(.52,.48,.40),vec3(.74,.70,.60),barb), red=mix(vec3(.62,.17,.035),vec3(.86,.31,.07),barb);
  if(id<1.5){ float low=smoothstep(-.12,.30,b.y+.10*(barb-.5)); vec3 c=mix(back,belly,low);
    // The orange runs from the face down over the breast.
    float face=smoothstep(.62,.48,length((h.xy-vec2(.26,.16))*vec2(.95,1.))), chest=smoothstep(.80,.60,length((p.xy-mix(vec2(.78,-.42),vec2(1.0,.02),fly))*vec2(1.,.82))); float orange=max(face,chest)*smoothstep(-.42,-.12,h.y+.35*step(.45,-h.x+.2));
    c=mix(c,vec3(.34,.36,.37)*(.7+.5*barb),smoothstep(.95,.70,length(p.xy-vec2(.72,-.42)))*(1.-orange)*.55*step(.05,-b.y+.3)); return mix(c,red,orange); }
  if(id<2.5) return vec3(.045,.036,.030); if(id<3.5) return vec3(.006); if(id<4.5) return back*.62;
  if(id<5.5){ float vane=smoothstep(.12,.02,abs(fract((b.y+.35)*7.+b.x*.9)-.5)); return mix(back*.95,vec3(.045,.034,.022),vane*.75); } return vec3(.16,.085,.050); }
void main(){ fly=uPose.x; vec4 col=vec4(0.); vec3 sun=vec3(1.7,1.2,.72)*(.45+.8*sunny), sky=vec3(.36,.42,.44);
  if(fly>.5){ // Spread wings, blurred by the speed of the beat.
    for(int k=0;k<2;k++){ float side=k==0?-1.:1., beat=sin(uPose.w+(k==0?.0:.25)), lift=mix(-1.,1.,beat*.5+.5); vec2 m=q-vec2(.25,-.15); m.x+=side*.25; float span=2.7*(.55+.45*abs(lift)); vec2 v=vec2(m.y*-sign(lift+.01)/span,(m.x+.42*m.y*-sign(lift+.01))/1.05);
      float chord=.74*sqrt(max(1.-pow(clamp(v.x,0.,1.),2.4),0.))*(.75+.25*smoothstep(0.,.3,v.x)), tip=.035*abs(fract(v.x*9.)-.5), a=smoothstep(.10,-.16,abs(v.y+.30*v.x*v.x)-chord+tip)*smoothstep(-.02,.10,v.x)*smoothstep(1.03,.70,v.x);
      float quill=.30*smoothstep(.30,.0,abs(fract((v.y*.8+v.x*.9)*7.)-.5))+.45*smoothstep(.1,-.6,v.y); vec3 c=mix(vec3(.20,.15,.09),vec3(.055,.040,.026),quill*.7+.3*v.x)*(sky+sun*.55); a*=.74; col=col*(1.-a)+vec4(c*a,a); } }
  vec3 ro=vec3(q,1.8); float t=0., closest=9.; vec2 hit=vec2(9.,0.); for(int i=0;i<56;i++){ hit=bird(ro-vec3(0,0,t)); closest=min(closest,hit.x); if(hit.x<.004||t>3.2) break; t+=hit.x*.85; }
  float cover=smoothstep(fine*1.2,0.,closest); if(cover>0.){ vec3 p=ro-vec3(0,0,min(t,3.2)); if(hit.x>.05) p.z=0.; vec2 e=vec2(max(.008,fine*.5),0.);
    vec3 n=vec3(1e-5); for(int i=0;i<4;i++){ vec3 k=vec3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.; n+=k*bird(p+k*e.x*.7).x; } n=normalize(n); float id=bird(p).y; vec3 b=body(p);
    n=normalize(n+.22*(vec3(noise(b.xy*vec2(18.,52.)),noise(b.xy*vec2(22.,40.)+9.),.5)-.5)*(id<2.||id>3.5?1.:0.)); vec3 base=plumage(id,p);
    float soft=max((dot(n,light)+.35)/1.35,0.), edge=1.-clamp(n.z,0.,1.); vec3 c=base*(sky*(.55+.45*n.z)*(1.-.35*smoothstep(-.2,.9,n.y))+sun*soft);
    c+=sun*pow(edge,3.)*max(dot(n.xy,light.xy),0.)*.28; if(id>2.5&&id<3.5) c+=vec3(2.6)*smoothstep(.972,.992,dot(n,normalize(vec3(light.xy*.6,.8)))); if(id<2.5&&id>1.5) c+=vec3(.3)*pow(max(dot(n,normalize(light+vec3(0,0,1))),0.),30.);
    col=col*(1.-cover)+vec4(c*cover,cover); }
  if(col.a<.004) discard; o=col; }`;

// The shadow that sweeps over as a bird comes in.
export const SHADE_V = world => world + `uniform vec4 uAt; out vec2 q; void main(){ q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; float c=cos(uAt.w), s=sin(uAt.w); vec2 p=q*uAt.z; gl_Position=vec4(clip(uAt.xy+vec2(p.x*c-p.y*s,p.x*s+p.y*c)),0,1); }`;
export const SHADE_F = common => common + `in vec2 q; out vec4 o; uniform float uDeep; void main(){ vec2 p=q*vec2(1.,1.); float body=length(p*vec2(1.5,4.2)), w=length((vec2(p.x+.28*p.y*p.y+.02,p.y))*vec2(4.6,1.15)), tail=length((p-vec2(-.5,0.))*vec2(2.8,5.));
  float a=max(max(smoothstep(1.,.15,body),smoothstep(1.,.2,w)),smoothstep(1.,.2,tail)); o=vec4(0.,0.,0.,a*uDeep); }`;
