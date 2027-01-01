import * as T from 'three'
import {skyDir,skyProjection} from './model.js'
import {terrainLight,terrainDepth} from './contact.js'
import {cloudLight,sunFilter} from './daylight.js'

const currents=`
  uniform highp sampler2DShadow reliefDepth;
  uniform float clock;
  varying vec3 seaShadow;
  float daylight(){
    if(any(greaterThan(abs(seaShadow-.5),vec3(.499))))return 1.;
    return texture(reliefDepth,seaShadow-vec3(0.,0.,.000137));
  }
  varying vec3 pos;
  float hash(vec2 p){
    vec3 q=fract(p.xyx*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float value(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
      mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
  }
  float swell(vec2 p){
    return value(p+vec2(.31,-.56)*clock)+.51*value(p*2.37-.53*clock)+.28*value(p*5.66+.33*clock);
  }`
const waterVert=`uniform mat4 terrainMatrix;
  varying vec3 seaShadow,pos;
  void main(){
    vec4 p=modelMatrix*vec4(position,1.);
    pos=p.xyz;
    seaShadow=.5+.5*(terrainMatrix*p).xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`

export function ocean(clock,sky){
  const m=new T.ShaderMaterial({
    uniforms:{clock,...terrainDepth,...sunFilter,toSun:{value:skyDir},sky:{value:sky}},vertexShader:waterVert,
    fragmentShader:currents+cloudLight+`
    uniform sampler2D sky;
    uniform vec3 toSun;
    ${skyProjection}
    // Resolve sunlit crests in world space. The projected footprint
    // expands quickly towards the horizon, where glints merge into haze.
    float sparkle(vec2 p, float phase){
      vec2 cell=floor(p),f=fract(p)-.5;
      float strength=hash(cell+phase);
      vec2 center=vec2(hash(cell.yx*.7+3.41),hash(cell*.47+1.89))-.5;
      vec2 rel=f-center*.618;
      rel.x+=.129*rel.y;
      rel.y+=sin(clock*3.93+strength*29.)*.082;
      float d=length(rel*vec2(1.,2.09));
      float radius=.018+.089*strength*strength*strength;
      vec2 fw=fwidth(p);
      float size=.327*min(1.,length(fw));
      float lit=1.-smoothstep(.011,radius+size,d);
      float fade=radius/(radius+size*.57);
      // Unresolved glints merge into the sheen of the water. Retain
      // their average luminance instead of flashing single distant cells.
      fade*=mix(1.,fade, smoothstep(.16,1.05,length(fw)));
      return lit*fade*(.237+.763*strength)*(.45+.55*abs(cos(clock*2.88+phase+strength*84.)));
    }

    void main(){
      vec3 d=pos-cameraPosition;
      float dist=length(d);
      vec2 p=pos.xz;
      vec2 wave=vec2(.82*p.x-.57*p.y,.57*p.x+.82*p.y);
      // Wind streaks group the small reflecting facets into long runs.
      // At a grazing angle several wavelets contribute to the same pixel.
      vec2 path=wave*vec2(.0135,.052);
      float cloud=value(p*.0056+clock*.004);
      float spray=value(path+.012*clock+cloud*.61);

      // Intersect the long swells with shorter waves driven across the
      // channel. Break up the reflections where the two crests meet.
      float crossSea=swell(vec2(.78*wave.x+.63*wave.y,.78*wave.y-.63*wave.x)*vec2(.092,.225));
      wave.y+=3.2*(spray-.5)+1.28*(crossSea-.9);
      float chop=swell(wave*vec2(.041,.195)+spray*.32);
      float n=swell(wave*vec2(.284,.858)+chop*.37);
      float t=value(p*.027+clock*.012);
      float footprint=length(fwidth(wave));
      float spread=smoothstep(.935,18.,footprint);
      float wind=smoothstep(.166,.773,.24*chop+.774*spray-.14*t);
      float shoreWind=value(path*.39+2.31);
      float roughness=clamp(.496+.777*wind-.54*cloud+.311*(shoreWind-.5),.17,1.);
      vec2 ray=normalize(d.xz);
      // The rough water broadens the reflected solar disc and stretches
      // it across the bay, especially on the windward faces.
      float alignment=dot(ray,normalize(toSun.xz));
      float axis=max(alignment,0.);
      // Light scattered by wave faces outside the narrow specular lobe.
      float scatter=smoothstep(-.18,.76,alignment);
      float sunTrail=.001+.074*scatter*scatter+1.08*pow(axis,mix(36.,14.,roughness));
      float sun=daylight()*sunshine(pos);
      vec3 waterN=normalize(vec3(.076*(chop-.91),1.,.138*(n-.91)));
      vec3 reflection=reflect(d/dist,waterN);
      float litSky=texture2D(sky,skyUv(reflection)).g;
      vec2 slope=reflection.xz/max(.06,reflection.y);
      float lowCloud=textureLod(cloudCover,cloudUV(pos,slope),4.).r;
      float cumulus=max(smoothstep(.305,.547,litSky),smoothstep(.42,.64,lowCloud)*smoothstep(.06,.23,reflection.y))
        *smoothstep(.009,.046,reflection.y);
      float shafts=smoothstep(.27,.757,value(vec2(3.4*ray.x-5.6*ray.y,cloud*.65-spray*.22)));
      vec2 drift=p+vec2(.093,-.34)*clock+.186*chop;
      float fine=sparkle(drift*vec2(1.34,.23),8.13);
      float medium=sparkle((drift+17.54)*vec2(.673,.121),.941);
      float wide=sparkle((drift+49.61)*vec2(.294,.069),3.7);
      float glare=mix(1.865*fine,medium*1.234,smoothstep(93.,378.,dist));
      glare+=mix(.341*medium,.686*wide,smoothstep(287.,534.,dist));
      float band=smoothstep(.864,1.243,n+.29*wind-.226*cloud+.221*shafts);
      glare*=.024+band*(.047+2.736*shoreWind)*(.29+.923*smoothstep(.073,.84,spray));
      float shimmer=smoothstep(1.241,1.55,chop*.71+.31*n);

      float crest=smoothstep(1.04,1.38,.58*chop+.42*crossSea);
      glare=glare*(.18+.48*crest+.37*smoothstep(.85,1.3,n))+.007*band*chop;

      vec3 blue=vec3(.061,.156,.237);
      vec3 base=mix(vec3(.033,.205,.217),blue,smoothstep(41.,216.,dist+t*64.));
      base*=.378+.29*t+n*.283+.238*chop+.193*wind;
      vec3 swellColor=vec3(.126,.247,.357)*(.912+.155*cloud);
      base=mix(base,swellColor,smoothstep(143.,1608.,dist));
      base+=vec3(.236,.292,.319)*shimmer*(1.-smoothstep(206.,763.,dist));
      float facing=clamp(-d.y/dist,0.,1.);
      float fresnel=.021+.979*pow(1.-facing,5.);
      float gleam=glare*mix(12.73,6.81,spread)*roughness*(.016+2.22*sunTrail+.112*cumulus)
        *(.322+chop*.86)*(.098+1.946*shafts)*(.39+1.31*fresnel);
      base+=sunTrail*vec3(.043,.052,.055)*(.31+.75*roughness)+pow(axis,18.)*vec3(.135,.122,.114)*smoothstep(300.,1706.,dist);
      base+=vec3(.086,.104,.132)*cumulus*(.42+.58*fresnel)*(1.-smoothstep(140.,936.,dist));
      base+=vec3(.024,.034,.036)*wind*spread;

      float white=crest*smoothstep(.94,1.41,n+.18*wind)*(1.-smoothstep(1.7,6.5,footprint));
      base*=.791+.189*crossSea;
      base+=vec3(.627,.793,.874)*white;
      base*=mix(vec3(.612,.688,.777),vec3(1.),sun);
      base+=vec3(1.,1.04,1.13)*mix(.083,1.,sun)*gleam*(1.-smoothstep(337.,1126.,dist));
      base=mix(base,vec3(.415,.567,.771),.51*smoothstep(345.,1724.,dist)+.49*smoothstep(1448.,4842.,dist));
      gl_FragColor=vec4(base,1.);
    }`
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(38000,40000),m)
  mesh.rotation.x=-Math.PI/2
  mesh.position.set(-2100,0,-7800)
  return mesh
}
