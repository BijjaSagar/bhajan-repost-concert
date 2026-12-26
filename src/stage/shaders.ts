export const NOISE = /* glsl */`
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.1+7.)*.3+vn(p*4.3+3.)*.15;}`;
export const HAZE = /* glsl */`
uniform vec3 hazeCol; uniform float hazeAmt;
vec3 haze(vec3 c,vec3 w){float d=distance(w,cameraPosition);float k=(1.-exp(-d*.021))*smoothstep(15.,2.,w.z)*hazeAmt;return c*(1.-k*.6)+hazeCol*k;}`;

/** The whole set in one draw: light baked from the real render, plus live reflections. */
export const setVert = /* glsl */`
attribute vec3 nrm; attribute float mi; attribute vec3 la,lb,lc;
uniform vec3 lo,size; uniform vec4 matA[NM]; uniform vec2 matB[NM]; uniform vec3 S;
varying vec3 vL1,vL2,vL3,vN,vW; varying vec4 vC; varying float vM;
void main(){vec3 p=lo+position*size;vW=p;vN=nrm;int i=int(mi+.5);vC=matA[i];vM=matB[i].x;vL1=la*la*S.x;vL2=lb*lb*S.y;vL3=lc*lc*S.z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
export const setFrag = /* glsl */`
precision highp float; uniform vec3 mixr; uniform vec3 flash; uniform samplerCube env; uniform float envMip;
varying vec3 vL1,vL2,vL3,vN,vW; varying vec4 vC; varying float vM; ${HAZE}
void main(){vec3 V=normalize(cameraPosition-vW);vec3 N=dot(vN,vN)>.05?normalize(vN):normalize(cross(dFdx(vW),dFdy(vW))+vec3(1e-6));if(dot(N,V)<0.)N=-N;float nv=clamp(dot(N,V),0.,1.);
 vec3 dif=max(vL1,0.)*mixr.x+max(vL2,0.)*mixr.y*mix(.1,1.,smoothstep(.1,1.,vW.z))+max(vL3,0.)*mixr.z;dif*=1.-.55*vM;
 float r=vC.a;vec3 e=textureLod(env,reflect(-V,N),sqrt(r)*envMip).rgb;
 vec3 F0=mix(vec3(.04),vC.rgb,vM);vec3 F=F0+(max(vec3(1.-r),F0)-F0)*pow(1.-nv,5.);
 vec3 c=dif+e*F*mix(1.,.35,r)+vC.rgb*flash*max(N.z*.5+.5,0.);
 gl_FragColor=vec4(haze(c,vW),1.);}`;

export const deckVert = /* glsl */`uniform mat4 textureMatrix;varying vec4 vP;varying vec2 vU;varying vec3 vW;
void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vP=textureMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}`;
export const deckFrag = /* glsl */`
precision highp float; uniform vec3 color; uniform sampler2D tDiffuse,ma,mb,mc; uniform vec3 S,mixr; uniform vec3 lp[12],ld[12],lc[12]; uniform float beamAmt;
varying vec4 vP;varying vec2 vU;varying vec3 vW; ${NOISE}${HAZE}
void main(){vec3 V=normalize(cameraPosition-vW);vec3 a=texture2D(ma,vU).rgb,b=texture2D(mb,vU).rgb,c=texture2D(mc,vU).rgb;
 vec3 o=a*a*S.x*mixr.x+b*b*S.y*mixr.y*.4+c*c*S.z*mixr.z;
 for(int i=0;i<12;i++){vec3 L=vW-lp[i];float d=length(L);float k=smoothstep(.9972,.9994,dot(L/d,ld[i]));o+=lc[i]*k*beamAmt*.05;}
 float n=fbm(vec3(vW.xy*3.,1.));vec2 u=vP.xy/vP.w;vec3 r=vec3(0.);float w=0.;float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 for(int i=0;i<13;i++){float t=(float(i)+j)/13.-.5;float g=exp(-t*t*9.);r+=min(texture2D(tDiffuse,u+vec2(t*.010*(n-.2),t*(.018+.05*n))).rgb,vec3(3.))*g;w+=g;}
 r/=w;float F=.05+.75*pow(clamp(1.-V.z,0.,1.),4.);o+=r*F*(.55+.5*n);
 // panel joints of the staging
 vec2 q=abs(fract(vec2(vW.x/2.44+.5,(vW.y-.1)/1.22))-.5);float jn=smoothstep(.4965,.499,max(q.x,q.y));o*=1.-.45*jn;
 gl_FragColor=vec4(haze(o,vW),1.);}`;

export const lawnVert = /* glsl */`varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
export const lawnFrag = /* glsl */`
precision highp float; uniform sampler2D ma,mb,mc; uniform vec3 S,mixr,flash; varying vec3 vW; ${NOISE}${HAZE}
void main(){vec2 u=vec2((vW.x+18.)/36.,(vW.y+24.)/26.);vec2 e=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(0.),vec2(.12,.02),1.-u);float m=e.x*e.y;
 vec3 a=texture2D(ma,u).rgb,b=texture2D(mb,u).rgb,c=texture2D(mc,u).rgb;vec3 o=(a*a*S.x*mixr.x+b*b*S.y*mixr.y*.12+c*c*S.z*mixr.z)*m;
 float n=vn(vec3(vW.xy*vec2(38.,30.),1.))*.6+vn(vec3(vW.xy*90.,4.))*.4;float p=fbm(vec3(vW.xy*.7,2.));o*=(.45+1.1*n)*(.75+.5*p);
 o+=vec3(.012,.03,.006)*flash*n;gl_FragColor=vec4(haze(o,vW),1.);}`;

export const ledVert = /* glsl */`varying vec2 vU;varying vec3 vW;void main(){vU=uv;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const ledFrag = /* glsl */`
precision highp float; uniform sampler2D a,b; uniform float wipe,gain; varying vec2 vU; varying vec3 vW;
void main(){float e=1.-pow(1.-wipe,3.);vec3 c=vU.x<e?texture2D(b,vU).rgb:texture2D(a,vU).rgb;c=pow(max(c,0.),vec3(2.2))*gain;
 if(wipe<1.)c+=vec3(.9)*smoothstep(.012,0.,abs(vU.x-e));gl_FragColor=vec4(c,1.);}`;

/** A beam is a flat strip that always faces the viewer along a fixed axis, so both edges are true straight lines. */
export const beamVert = /* glsl */`
attribute vec3 o,d,col;attribute vec3 k; varying vec2 vQ;varying vec3 vC,vW;varying float vA;
void main(){float s=position.y*k.x;vec3 P=o+d*s;vec3 sd=normalize(cross(d,cameraPosition-o)+vec3(1e-5));float r=.09+s*k.y;P+=sd*position.x*r*1.5;
 vQ=vec2(position.x*1.5,position.y);vC=col;vA=k.z*.17/(.17+r);vW=P;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`;
export const beamFrag = /* glsl */`
precision highp float; uniform float amt,time,floorZ; varying vec2 vQ;varying vec3 vC,vW;varying float vA; ${NOISE}
void main(){float x=abs(vQ.x);float g=exp(-x*x*3.4)*.75+exp(-x*x*16.)*.45;g*=smoothstep(1.5,1.05,x);float n=fbm(vec3(vW*.55+vec3(time*.12,-time*.05,time*.03)));
 float a=g*vA*amt*(.4+1.15*n)*pow(clamp(1.-vQ.y,0.,1.),.9)*smoothstep(floorZ,floorZ+.9,vW.z)*smoothstep(.6,2.5,distance(vW,cameraPosition));gl_FragColor=vec4(vC*a,1.);}`;

export const lensVert = /* glsl */`attribute vec3 o,d,col;varying vec3 vC;varying vec2 vQ;varying float vF;
void main(){vec4 m=viewMatrix*vec4(o+d*.03,1.);float f=max(dot(d,normalize(cameraPosition-o)),0.);vF=f;m.xy+=position.xy*(.13+.5*pow(f,8.));vC=col;vQ=position.xy;gl_Position=projectionMatrix*m;}`;
export const lensFrag = /* glsl */`precision highp float;uniform float amt;varying vec3 vC;varying vec2 vQ;varying float vF;
void main(){float r=length(vQ);float c=smoothstep(.34,.2,r)*(.25+vF)*2.4+exp(-r*r*7.)*vF*.9;c*=smoothstep(1.,.7,r);gl_FragColor=vec4((vC*.75+.25*dot(vC,vec3(.4)))*c*amt,1.);}`;

/** Sparks and firework stars: real ballistic paths, drawn as thin motion streaks. */
const STREAK = /* glsl */`
uniform vec2 res;
vec4 streak(vec3 a,vec3 b,vec2 q,float px,out float ok){vec4 A=projectionMatrix*viewMatrix*vec4(a,1.),B=projectionMatrix*viewMatrix*vec4(b,1.);ok=step(.1,min(A.w,B.w));
 vec2 s=(A.xy/A.w-B.xy/B.w)*res;float l=length(s);vec2 t=l>1e-3?s/l:vec2(0,1);vec2 n=vec2(-t.y,t.x);vec4 P=mix(B,A,q.y);vec2 off=(n*q.x*px+t*(q.y*2.-1.)*px*.5)/res;P.xy+=off*P.w;return P;}`;
export const sparkVert = /* glsl */`
attribute vec4 r;attribute vec3 r2; uniform float t; uniform vec4 win[8]; uniform vec3 base[4]; varying float vI,vX; ${STREAK}
void main(){int f=int(r2.y+.5);float T=2.2;float a=mod(t+r.x*T,T);float born=t-a;vI=0.;vX=position.x;gl_Position=vec4(2.,2.,2.,1.);
 float h=0.;for(int i=0;i<8;i++){vec4 w=win[i];if(int(w.z+.5)==f&&w.w>0.&&born>=w.x&&born<=w.y)h=w.w*min(1.,(born-w.x)/.2+.3);}
 if(h<=0.)return;float v=sqrt(19.6*h)*(.5+.5*r.y);float life=(.55+.75*r2.x)*v/9.8;if(a>life)return;
 vec3 d=vec3((r.z-.5)*.24*1.5,(r.w-.5)*.24,1.);vec3 g=vec3(0,0,-4.9);float b=max(a-.045,0.);vec3 o=base[f];float ok;
 gl_Position=streak(o+d*v*a+g*a*a,o+d*v*b+g*b*b,vec2(position.x,position.y),max(1.1,res.y*.0011),ok);vI=pow(clamp(1.-a/life,0.,1.),.7)*ok;}`;
export const sparkFrag = /* glsl */`precision highp float;varying float vI,vX;void main(){float k=vI;gl_FragColor=vec4(vec3(2.6*k,1.7*k*k+.1*k,.8*k*k*k)*(1.-vX*vX*.6)*step(.001,k),1.);}`;
export const shellVert = /* glsl */`
attribute vec4 r;attribute float slot; uniform float t; uniform vec4 sh[5]; uniform vec4 sc[5]; varying vec3 vC;varying float vX; ${STREAK}
vec3 at(vec3 o,vec3 d,float R,float a){return o+d*R*(1.-exp(-2.1*a))-vec3(0,0,1.15*a*a);}
void main(){int i=int(slot+.5);vec4 s=sh[i];float a=t-sc[i].w;vX=position.x;vC=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);if(a<0.||a>3.2||s.w<=0.)return;
 float life=1.5+1.2*r.w;float f=pow(clamp(1.15-a/life,0.,1.),1.4);if(f<=.01)return;if(a>1.)f*=.45+.55*step(0.,sin(a*38.+r.w*60.));
 float R=s.w*(.82+.18*fract(r.w*7.));float tail=.05+.22*exp(-a*1.5);float ok;gl_Position=streak(at(s.xyz,r.xyz,R,a),at(s.xyz,r.xyz,R,max(a-tail,0.)),position.xy,max(1.2,res.y*.0013),ok);
 vC=mix(sc[i].rgb,vec3(1.,.95,.85),max(0.,1.-a*3.))*f*2.6*ok*(.25+.75*position.y);}`;
export const shellFrag = /* glsl */`precision highp float;varying vec3 vC;varying float vX;void main(){gl_FragColor=vec4(vC*(1.-vX*vX*.6),1.);}`;

export const smokeVert = /* glsl */`attribute vec4 o;attribute float sd;uniform float time;varying vec2 vQ;varying vec3 vW;varying float vS,vZ;
void main(){vec3 c=o.xyz;c.x+=sin(time*.05+sd*9.)*1.2;vec4 m=viewMatrix*vec4(c,1.);vZ=-m.z;m.xy+=position.xy*vec2(o.w,o.w*.36);vQ=position.xy;vS=sd;vW=c+vec3(position.x*o.w,0.,position.y*o.w*.36);gl_Position=projectionMatrix*m;}`;
export const smokeFrag = /* glsl */`precision highp float;uniform float time,amt;uniform vec3 colA,colB;varying vec2 vQ;varying vec3 vW;varying float vS,vZ; ${NOISE}
void main(){float r=dot(vQ,vQ);float n=fbm(vec3(vQ*vec2(2.6,1.3)+vS*17.,time*.09+vS*5.));float a=smoothstep(1.,0.,r)*smoothstep(.32,.8,n)*amt*smoothstep(3.,8.,vZ);vec3 c=mix(colA,colB,smoothstep(-6.,6.,vW.x+3.*sin(vS*20.)));gl_FragColor=vec4(c*a,a*.5);}`;

export const skyFrag = /* glsl */`precision highp float;varying vec3 vW;uniform vec3 flash;void main(){vec3 d=normalize(vW-cameraPosition);float h=clamp(d.z,0.,1.);vec3 c=mix(vec3(.022,.010,.050),vec3(.004,.004,.020),sqrt(h));gl_FragColor=vec4(c+flash*.05*(1.-h),1.);}`;

export const outVert = /* glsl */`varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const outFrag = /* glsl */`precision highp float;uniform sampler2D tDiffuse;uniform float fade,time;varying vec2 vU;
void main(){vec3 x=texture2D(tDiffuse,vU).rgb;float g=dot(x,vec3(.2126,.7152,.0722));x=max(mix(vec3(g),x,1.12),0.);
 x=clamp(x*(1.5562*x+.03)/(x*(1.5066*x+.59)+.14),0.,1.);vec2 q=vU-.5;x*=1.-dot(q,q)*.45;x=pow(x,vec3(1./2.2));
 float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);gl_FragColor=vec4(x*fade+(n-.5)/160.,1.);}`;
