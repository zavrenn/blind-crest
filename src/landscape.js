import * as T from 'three'
import {slip} from './race.js'
import {terrainLight,bikeDepth,shadowDisk,sunShadows} from './contact.js'
import {FINISH,CREST,smooth,point,width,resurfaced,crossingAt,roadRelief,urban,wooded,junctionClearance} from './track.js'
import {racingLine,pace} from './course/line.js'
import {roadLip,levelPath} from './verge.js'
import {grid,Batch} from './geometry.js'
import {bankVertex,fieldColours,bankStrips,bankScale,bankOffset} from './terrain.js'
import {paintMask} from './markings.js'

function asphalt(maps,junction) {
  const [[first,a],[second,b],[last,c]]=resurfaced
  const mat=new T.MeshStandardMaterial({map:maps.road,normalMap:maps.roadN,
    normalScale:new T.Vector2(.508,.508),roughness:.799,vertexColors:true})
  const count=bikeDepth.lights.value.length,reach=6.2
  const solo=mat.clone()
  // Most road sections are clear of rivals. Keep the player's contact
  // in both shaders and switch before a rival can shade either edge.
  function roadMaterial(from,length,rivals){
    const radius=length*.5+reach+.02
    for(const b of rivals){
      const d=b.s-from-length*.5
      if(Math.abs(d-Math.round(d/FINISH)*FINISH)<=radius)return mat
    }
    return solo
  }
  const array=type=>({value:Array.from({length:count},()=>new type())})
  const riders=array(T.Vector4),treads=array(T.Vector4),bases=array(T.Vector2),loads=array(T.Vector2)
  const knees=array(T.Vector3),pipes=array(T.Vector3),cans=array(T.Vector3),angles={value:new Float32Array(count)}
  const twin={value:-1},leftPipe={value:new T.Vector3()},leftCan={value:new T.Vector3()}
  const raceLines={value:new T.Vector2(0,FINISH)}
  function track(race,contacts){
    raceLines.value.set(race.event?.from??0,race.event?.to??FINISH)
    for(let i=0;i<count;i++){
      const b=race.rivals[i]??race.player
      const {rear,front,slider,pipe,can,lean}=contacts[i]
      riders.value[i].set(b.x,b.s,b.wheelLift,Math.sin(lean))
      angles.value[i]=b.vx/Math.max(1,b.v)+slip(b)
      treads.value[i].set(rear.x,rear.y,front.x,front.y)
      bases.value[i].set(-rear.z,-front.z)
      loads.value[i].set(b.patchRear,b.patchFront)
      knees.value[i].copy(slider)
      pipes.value[i].copy(pipe)
      cans.value[i].copy(can)
      if(contacts[i].leftCan){
        twin.value=i
        leftPipe.value.copy(contacts[i].leftPipe)
        leftCan.value.copy(contacts[i].leftCan)
      }
    }
  }
  mat.onBeforeCompile=shader=>shade(shader,0)
  solo.onBeforeCompile=shader=>shade(shader,count-1)
  function shade(shader,firstRider){
    shader.skyNormal='vNormal'
    shader.uniforms.shadowDisk={value:shadowDisk}
    shader.uniforms.raceLines=raceLines
    shader.uniforms.junction=junction
    Object.assign(shader.uniforms,bikeDepth,{broad:{value:maps.broad},patches:{value:maps.damage},riders,treads,bases,loads,angles,knees,pipes,cans,twin,leftPipe,leftCan})
    shader.vertexShader=`uniform mat4 lights[${count}]; uniform vec3 tiles[${count}]; varying vec3 rays[${count}]; attribute vec3 crossing; attribute vec2 trajectory; varying vec2 pathWear; varying vec3 service;\n`+shader.vertexShader.replace(
      '#include <project_vertex>',`
        #include <project_vertex>
        service=crossing;pathWear=trajectory;
        vec4 world=modelMatrix*vec4(transformed,1.);
        for(int i=0;i<${count};i++)rays[i]=(lights[i]*world).xyz*vec3(.25,.25,.5)+vec3(tiles[i].xy,.5);
      `)
    shader.fragmentShader=`uniform highp sampler2DShadow motorDepth; varying vec2 pathWear;
      uniform vec2 shadowDisk,raceLines;
      varying vec3 rays[${count}]; uniform vec3 tiles[${count}];
      varying vec3 service;
      uniform sampler2D broad, patches;
      ${paintMask}
      uniform vec4 riders[${count}],treads[${count}];
      uniform vec2 bases[${count}],loads[${count}];
      uniform vec3 knees[${count}],pipes[${count}],cans[${count}];
      uniform float angles[${count}];
      uniform int twin;
      uniform vec3 leftPipe,leftCan;
      // Fraction of the diffuse sky obscured by the exhaust. Evaluate
      // the solid angle along the pipe in the local plane of the road.
      float occludePipe(vec2 p,vec3 a,vec3 b){
        vec2 axis=b.xz-a.xz;
        float t=clamp(dot(p-a.xz,axis)/dot(axis,axis),0.,1.);
        vec3 q=mix(a,b,t);
        float h=max(q.y,.058);
        vec2 d=p-q.xz;
        float r=mix(.042,.065,t);
        return r*r/(h*h+dot(d,d));
      }
      vec2 riderOffset(vec2 p,int index){
        vec2 delta=p-riders[index].xy;
        delta.y-=round(delta.y/${FINISH.toFixed(1)})*${FINISH.toFixed(1)};
        delta.x-=angles[index]*delta.y;
        return delta;
      }
      float hash21(vec2 v) {
        vec3 q=fract(v.xyx*vec3(.1031,.103,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noiseRoad(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),
                   mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
      }
      `+shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',sunShadows(false)).replace('#include <map_fragment>',`
      // Metre coordinates. An old, sun-bleached course of chippings
      // shows between the darker wheel tracks and newer repairs.
      vec2 p=vMapUv*3.4;
      float x=p.x,y=p.y;
      float paintOffset=(.122*sin(.39*y-1.46)+.071*cos(.195*y))*(1.-smoothstep(58.,346.,y));
      float lane=abs(x+paintOffset+.018*sin(y*.47)+.023*sin(y*.118)+.016*noiseRoad(p*.97)-.01);
      float verge=vColor.r;
      float edgeDistance=vColor.g-abs(x);
      float bend=.151*sin(.121*y)+.082*cos(.054*y)+.319*(noiseRoad(vec2(y*.057,sign(x)+8.))-.5);
      float traffic=noiseRoad(vec2(x*.83,y*.051));
      float gauge=noiseRoad(vec2(y*.035,sign(x)+5.));
      float rut=abs(abs(lane-.496*vColor.g-bend)-.653-.194*gauge);
      // Drivers spread out across the lane on open stretches. Keep the
      // polishing broken up instead of drawing two continuous mirrors.
      float track=(1.-smoothstep(.037,.398+.071*sin(.166*y)+.194*traffic,rut))*(.26+.79*traffic);
      float age=noiseRoad(p*vec2(.201,.0146)+.364);
      float wash=noiseRoad(p*vec2(.63,.137));
      float laid=noiseRoad(p*vec2(1.24,.51));
      float wave=noiseRoad(p*vec2(3.78,2.07));
      float chip=noiseRoad(p*14.);
      float coarse=noiseRoad(p*vec2(78.,61.));
      vec2 warp=vec2(.285*wash+.118*wave,.264*laid+.085*chip);
      vec3 bed=texture2D(broad,(p+.379*warp)/13.4,-.53).rgb;
      float grit=texture2D(patches,(p+warp*.46)/3.93,-.5).r;
      float rough=texture2D(patches,p*vec2(.426,.105)+warp*.041,-.38).r;
      float variation=.19*(wave-.5)+.061*(chip-.5)+.28*(grit-.066)+.009*(coarse-.5);
      float crack=.176*(laid-.5)+variation+.099*(rough-.066);
      // Full-width resurfacing, lane repairs and service trenches. Vary
      // each cut and let the oldest edges crumble beyond the saw marks.
      float lipWear=(laid-.5)*.671+.285*(wave-.5)+.251*(wash-.5)+.6*crack;
      // Short pothole repairs cluster on old pavement. Keep the cuts
      // within their own stretch of road, including worn and angled lips.
      float slice=y+.189*x+lipWear;
      float row=floor((slice+11.)/22.);
      float lengthSeed=hash21(vec2(row,31.59)),widthSeed=hash21(vec2(row,2.7));
      float seal=hash21(vec2(row,74.4));
      float halfY=.373+4.172*lengthSeed*lengthSeed;
      float across=5.54*hash21(vec2(row,11.03))-2.77;
      vec2 rect=vec2(x-across,mod(slice+11.,22.)-11.+(8.-halfY)*(widthSeed*2.-1.));
      rect.x+=.081*rect.y*(seal-.32);
      rect.y-=rect.x*(.41*seal-.012);
      vec2 size=vec2(.417+widthSeed*widthSeed*1.927,halfY);
      vec2 lip=abs(rect)-size+.317;
      float patchEdge=length(max(lip,0.))+min(max(lip.x,lip.y),0.)-.317
        +crack*(.62+1.93*seal)+(.085+seal*.274)*(wash-.5);
      patchEdge+=11.*step(.52,hash21(vec2(row,7.4)));
      // The raised repair across the crown follows the arch.
      float pitch=abs(y-${(CREST-.76).toFixed(2)}+variation+.117*x)-3.79;
      patchEdge=min(patchEdge,pitch);
      float cutout=1.-smoothstep(-.068,.085,patchEdge);
      float joint=1.-smoothstep(.003,.043,abs(patchEdge));
      // Saw cuts reach the verge. A second, shorter patch surrounds
      // the casting. Both settle with the backfill under the wheels.
      float distanceToCut=abs(service.y)+service.z;
      float casing=max(abs(service.x)-.408,distanceToCut-.364);
      float crossingEdge=min(distanceToCut-.451-.142*wash,casing-.293)+.74*crack;
      float crossing=1.-smoothstep(-.039,.069,crossingEdge);
      float sealant=1.-smoothstep(.009,.071,abs(crossingEdge));
      float reach=y+5.33*sin(y*.048)+7.41*cos(y*.031)+.143*x;
      float run=floor((reach+13.)/81.);
      float side=hash21(vec2(run,15.3));
      float route=hash21(vec2(run,64.1));
      float dist=mod(reach+13.,81.)+.55*lipWear;
      float id=hash21(vec2(run+83.,41.1));
      float trenchX=(side>.51?-x:x)-1.08-route*1.39+.243*(wash-.53)+.121*(laid-.5);
      float trenchY=abs(dist-33.-9.*(side-.5))-4.-23.*route;
      float cut=max(abs(trenchX)-.254-.633*id+variation,trenchY);
      float site=smoothstep(.21,.57,route);
      float trench=(1.-smoothstep(-.126,.141,cut))*site;
      float join=(1.-smoothstep(.001,.033,abs(cut)))*site;
      float fresh=max(trench*(.39+.548*id),cutout*(1.-seal));
      fresh=max(fresh,.807*(1.-smoothstep(-.086,.126,pitch)));
      fresh=max(fresh,.81*crossing);

      // New chippings end at the edge of each roller pass. The join
      // wanders around the centre marks and splits in the older surface.
      float seamX=x+.207+.078*sin(y*.157)+.153*(wash-.46)+.47*crack;
      float stepY=y-.29*x+.469*sin(x*2.34+wash)+1.19*lipWear;
      float edgeCut=min(abs(stepY-${first})-${a},abs(stepY-${second})-${b});
      float taper=smoothstep(-.039,.072,seamX);
      float sealEdge=min(edgeCut+1.74*taper,abs(y+.14*x+lipWear-${last})-${c});
      float repair=1.-smoothstep(-.217,.348,sealEdge);
      fresh=max(fresh,repair*(.514+.429*taper));

      // A separate band of broken stone comes through on the older
      // lane, with a second narrower and much darker patch over the top.
      float lateral=y+.218*x+variation;
      float old=max(abs(x+1.473)-1.058,abs(lateral-1045.63)-16.05)+crack*1.325+.18*(wash-.48);
      float over=max(abs(x+1.741+.034*sin(y*1.876)+.132*(wash-.5))-.397,abs(lateral-1058.743)-2.362)+crack*.915;
      // Long rectangular reinstatement outside the garage on Main Road.
      over=min(over,max(abs(x+1.97)-.825,abs(y-27510.72)-5.72)+.55*crack);
      float worn=1.-smoothstep(-.033,.044,old);
      fresh=mix(fresh,.911,1.-smoothstep(-.023,.026,over));
      float saw=max(max(joint,join),1.-smoothstep(.005,.051,min(abs(over),abs(old))));
      saw=max(saw,1.-smoothstep(.004,.046,abs(sealEdge)));
      saw=max(saw,repair*(1.-smoothstep(.003,.034,abs(seamX))));
      saw*=.43+1.07*smoothstep(.25,.721,wave+.5*(chip-.5));
      float rural=1.-vColor.b;
      float edgeBand=edgeDistance+.32*crack+.19*(laid-.5)-vColor.b*(.52+.51*wash);
      float curb=vColor.b*verge*(1.-smoothstep(-.024,.127,edgeBand));
      fresh=max(fresh,.9*curb);
      // Different batches of chip seal run down either side of the
      // crown. At the outside edge rain rinses the tar off pale stone.
      float seam=smoothstep(-.095,.072,seamX);
      float course=noiseRoad(vec2(seam*3.8+.763,(y+3.37*x)/59.));
      float drain=1.-smoothstep(.119,.66+.53*wash,edgeDistance+.086*(laid-.5));
      float shoulderWear=rural*verge*drain*(1.-.73*fresh);
      float loose=smoothstep(.097,.917,.41*age+.782*wash+grit-.196*track-.39*fresh+.132*rural+.22*shoulderWear);
      float breakUp=.026+.268*wash*wash+.056*sin(1.164*y)+.096*age;
      float lipWidth=edgeDistance+.069*(chip-.5)+variation+.32*(grit-.052)-breakUp;
      float rubble=verge*(1.-smoothstep(-.136,.178,lipWidth));
      float binder=noiseRoad(vec2(y*.032+seam*.71,3.873+x*.057))-.5;
      // Raised stones shed their binder first. Where that film
      // breaks up, a pale, matte bed borders darker islands of tar.
      // Stretch along the paths travelled by the tyres.
      float loss=noiseRoad(p*vec2(2.73,.448)+warp*1.39);
      float weather=.37*wash+.246*laid+.27*loss+.097*wave
        +.085*(chip-.4)+.57*(grit-.063)+.318*(rough-.065);
      float stripped=smoothstep(.546,.672,weather+.102*age-.113*track);
      float tar=1.-smoothstep(.274,.396,weather+.054*age-.036*track);
      float dried=(stripped-.301)*(.33+.48*rural+.27*age)*(1.-.63*fresh);
      float surface=mix(.066,.099,age)+.002*rural+.026*binder;
      surface-=.004*smoothstep(550.,624.,y)*(1.-smoothstep(690.,756.,y));
      surface*=1.+.149*(wash-.5)+.107*(laid-.5)+(.176+.178*rural)*(course-.5)
        -(.123+.149*age+.103*(wave-.5))*track-.128*saw;
      surface=mix(surface,.041+.076*id+.017*(wash-.5)-.012*track,trench*.798);
      surface=mix(surface,.046+.082*seal+.028*(laid-.5)-.016*track,cutout*clamp(.787-.099*seal+.341*(wash-.5),.48,.94));
      surface=mix(surface,.041+.028*wash+.013*(1.-taper)+.016*laid-.017*track,repair*(.91-.419*cutout));
      surface=mix(surface,.068+.015*(chip-.44),1.-smoothstep(-.061,.061,pitch));
      surface=mix(surface,.119+.043*(laid-.5)+.013*(wave-.5),worn);
      surface=mix(surface,.043+.037*wash,1.-smoothstep(-.014,.021,over));
      surface=mix(surface,.032+.044*laid+.013*wave-.014*track,crossing);
      surface*=1.+.154*dried-.191*(tar-.104)*(.48+.48*rural);
      // Match the angular size of aggregate and broken flint at speed.
      // Scans at two scales carry both the dark cracks and pale chips.
      vec2 grainUv=(p+vec2(.418*sin(y*.118)+.739*sin(y*.051),0.)+.16*warp)/3.85;
      vec2 rockUv=mat2(.577,.817,-.817,.577)*p/2.126;
      vec3 a=texture2D(map,grainUv,-.71).rgb;
      vec3 flecks=texture2D(map,rockUv,-.68).rgb;
      float wear=flecks.g,small=a.g;
      // The longitudinal crack in the aggregate scan continues through old
      // sections only. On sealed ground keep the finer turned aggregate.
      float fracture=(1.-smoothstep(.043,.085,small))*smoothstep(.54,.867,wash-.27*fresh);
      float fill=(1.-smoothstep(.032,.086,small))*(1.-fracture);
      float sand=mix(wear,mix(small,wear,fill),.255+.538*loose);
      surface=mix(surface,.042+.031*laid+.014*grit,curb);
      float polished=track*(.67+.49*wash-.431*fresh)*(.66+.52*loss);
      // Loss of binder exposes broad, uneven patches of stone. The
      // trafficked strips and younger surface hold the fines longer.
      float openStone=smoothstep(.272,.771,.63*wash+.34*laid+.28*wave+.21*chip-.24*track-.19*fresh-.238);
      float finish=mix(.45,.224,polished)*(.57+.092*rural+.283*openStone+.16*binder+.169*dried-.124*tar)
        +.18*shoulderWear;
      float mica=max(.0,sand-.162)*finish;
      vec3 flint=mix(flecks,a,.255+.538*loose);
      float scatter=finish*smoothstep(.177,.298,max(flint.g,bed.g*.827));
      float gritLight=(sand-.111)*9.26+(bed.g-.128)*3.421+3.367*(grit-.068)+.461*(coarse-.5);
      // The roller and traffic bed the aggregate down. Exposed faces
      // remain brightest on loose verges and in torn patches.
      float grain=clamp(1.+gritLight*finish*(.379+.063*rural+.158*loose+.165*worn-.104*fresh),.24,2.88);
      vec3 stone=mix(vec3(.938,.998,1.059),vec3(1.064,1.,.895),
        .478*worn+.259*course+.126*age+.142*loose+.415*shoulderWear);
      surface+=shoulderWear*(.025+.051*wash+.019*laid);
      stone+=vec3(.028,.006,-.033)*dried;
      // Fresh binder partially covers individual chips. Old tar opens
      // at seams and exposes pale flint on the high spots.
      stone+=clamp(flint-flint.g,-.048,.074)*1.883+vec3(-.017,.009,.063)*fresh;
      stone*=mix(vec3(1.04,1.013,.98),vec3(1.011,1.,.993),smoothstep(944.,1093.,y));
      vec3 base=stone*surface*grain*vec3(.73,.87,1.103)+vec3(.193,.194,.202)*mica;
      base+=vec3(.067,.061,.049)*scatter*(.265+.224*rural+.344*openStone)*(1.-.63*fresh);
      // Fine chippings exposed between the worn tracks. Filter away
      // the pale faces once each chip covers less than a photosite.
      vec2 aggregate=p*121.;
      vec2 du=dFdx(aggregate),dv=dFdy(aggregate);
      float scale=sqrt(abs(du.x*dv.y-du.y*dv.x));
      float salt=noiseRoad(aggregate);
      float gritFace=(salt-.5)*.021+.045*(smoothstep(.76,.865,salt)-.079);
      base+=vec3(1.114,1.,.837)*gritFace*(1.-smoothstep(.56,2.06,scale))*(1.-.596*fresh)*(.94-.388*track);
      // Larger limestone fragments shed by old edges collect outside
      // the polished wheel tracks and along the seams of a repair.
      float debris=noiseRoad(.568*aggregate+.316*wave);
      float margin=verge*(1.-smoothstep(.089,.843,edgeDistance+.28*(wash-.5)));
      float fractureEdge=1.-smoothstep(.017,.287,min(abs(cut)+1.-site,abs(patchEdge)));
      float rubbleMask=clamp(.043+.145*openStone+.084*loose+.54*margin+.239*fractureEdge-.101*track-.09*fresh,.027,.89);
      float shards=smoothstep(.678,.892,debris+.134*(chip-.5));
      float pits=smoothstep(.68,.914,1.-debris);
      float flakeSize=1.-smoothstep(1.1,3.19,scale);
      base+=vec3(.181,.167,.139)*(shards-.073)*rubbleMask*flakeSize;
      base*=1.-.655*pits*rubbleMask*flakeSize;
      base*=1.-.479*fracture-.61*saw-.269*sealant;
      // Aggregate bleeds through older wheel paths and at the torn
      // margins of repairs long after the saw cut has darkened.
      float fray=1.-smoothstep(.023,.674,min(min(abs(sealEdge),abs(cut)+1.-site),abs(patchEdge)));
      base*=1.+(.076+.067*fray)*(wave-.48)*(1.+.86*loose);
      base*=1.+.171*fray*(laid-.487)+.119*fray*(wash-.48);
      base+=vec3(.034,.033,.03)*fray*shards*flakeSize;
      // Filter the narrow bead of tar on the joint over its pixel width.
      float split=seamX+.196*(loss-.52)+.367*(laid-.5)+.073*(chip-.5);
      float beadWidth=.011+.029*wash;
      float aa=max(.003,.5*fwidth(split));
      float bead=(1.-smoothstep(beadWidth-aa,beadWidth+aa,abs(split)))
        *min(1.,beadWidth/aa)*smoothstep(.41,.71,age+.21*wash-.46*fresh);
      base=mix(base,vec3(.027,.024,.023)*(.67+laid),bead*.83);
      // Broad rubber picked up under braking, then a narrow dark drive
      // line from the apex. Keep the strips broken by repaired asphalt.
      float bendPath=pathWear.x;
      float lineX=x-bendPath+.036*sin(.099*y);
      float treadMark=texture2D(patches,vec2(lineX*2.7,y*.045)).g;
      float rubber=(1.-smoothstep(.045,.74,abs(lineX+.053*(wash-.5))))*
        pathWear.y*(.53+.57*traffic-.38*fresh);
      // Short streaks where previous riders spun the tyres up on landing.
      // Unlike the moving wheel shadow these stay on the road.
      float runout=smoothstep(1260.,1278.,y)*(1.-smoothstep(1313.,1332.,y));
      float skid=abs(x+.039*sin(.37*y)+.042*(wash-.5));
      float trails=smoothstep(.21,.72,noiseRoad(vec2(x*6.6,.21*y))+.17*(coarse-.5));
      rubber+=.56*runout*trails*(1.-smoothstep(.044,.37,min(abs(skid-.86),abs(skid-1.18))));
      base*=1.-rubber*(.214+.63*(.09-treadMark));
      // Coarse exposed faces and dark cavities break up the specular
      // streak at a grazing angle. Band-limit by projected chip area.
      float pebble=(debris-.5)*(1.-smoothstep(.54,2.78,scale));
      base*=1.+(.29*pebble+.138*(salt-.5)*(1.-smoothstep(.61,2.3,scale)))*(1.-.72*fresh);
      float chipBed=clamp(.154+grit*3.93+.492*chip+gritLight+.475*wave,.047,3.13);
      float soil=smoothstep(-.11,.094,-edgeDistance+variation+.068*(chip-.38));
      vec3 shoulder=mix(vec3(.136,.132,.126),vec3(.111,.098,.081),soil);
      base=mix(base,shoulder*chipBed,rubble*(.96-.765*curb));
      base*=1.-.48*vColor.b*verge*(1.-smoothstep(.018,.062,abs(edgeBand)));
      base*=1.-.46*verge*(1.-smoothstep(.009,.052,abs(lipWidth+.036)))*wash;
      base=max(base,vec3(.008));
      float dx=clamp(.615*fwidth(lane),.001,.065);
      float erosion=(grit-.07)*.35+.131*(rough-.067)+.068*(small-.10)+.016*(chip-.5);
      float border=.012*(1.-rural)+.007*(1.-smoothstep(762.,961.,y));
      float line=1.-smoothstep(.054-dx,.063+dx,lane+border+erosion+.012*(wave+chip-1.));
      // Widely spaced centre marks return after the bend.
      float openRoad=rural;
      float period=mix(6.,9.,openRoad);
      float d=abs(mod(y-.33+3.08*smoothstep(180.,428.,y)+2.26*smoothstep(802.,854.,y)+openRoad,period)-.5*period);
      float end=mix(1.75,1.514,openRoad);
      // Longer hazard markings link blind bends and mark the approaches to junctions.
      if(y>8350.&&y<12402.||y>12535.&&y<16590.||y>17562.&&y<21942.||y>22848.&&y<23052.||y>32563.&&y<36772.||
        y>50572.&&y<51036.||y>52164.&&y<55536.)end=period/3.;
      float dash=1.-smoothstep(end-.04,end+.04+fwidth(d),d+wear*.19+.036*wave);
      float edge=abs(edgeDistance-.228-.039*sin(.12*y));
      float edgeWidth=y>=41400.&&y<55300.?.05:.07;
      float stripe=1.-smoothstep(edgeWidth-.003-dx,edgeWidth+.004+dx,edge+erosion);
      float edgeDash=1.-smoothstep(.614,.66,abs(mod(y+.81,2.25)-1.125)+.115*wave);
      float shoulderPaint=mix(.914,edgeDash,smoothstep(838.,865.,y)*(1.-smoothstep(924.,964.,y))*step(0.,x));
      if(x>0.&&y>${levelPath[0]}.&&y<${levelPath[1]}.)shoulderPaint=edgeDash;
      shoulderPaint*=.66+.39*smoothstep(.134,.791,wash+.306*chip+.237*variation);
      // Break the centre dash on both sides of the timing mat. Rough
      // aggregate nicks the paint along the edges of each chequer.
      float toLine=y<100.?y:y-${FINISH.toFixed(1)};
      if(abs(y-raceLines.x)<1.)toLine=y-raceLines.x;
      if(abs(y-raceLines.y)<1.)toLine=y-raceLines.y;
      // A hand-painted timing stripe between two rows of chequers on
      // either side. Leave a narrow strip of bare asphalt at each edge.
      float whiteEdge=(y>4148.&&y<4358.||y>5980.&&y<6300.)?1.:rural;
      if(y>=8350.&&y<12535.)whiteEdge=(x>0.&&y>12372.&&y<12446.)?1.:0.;
      if(y>=21714.&&y<23027.||y>=23786.&&y<27423.||y>=27924.&&y<32951.)whiteEdge=0.;
      if(x<0.&&(y>25962.&&y<26036.||y>26093.&&y<26298.||y>26673.&&y<26790.||y>29149.7&&y<29159.3||y>29575.&&y<29656.||y>29870.&&y<30014.||y>30335.&&y<30372.||y>30709.&&y<30785.||y>31961.&&y<31972.||y>31061.&&y<31080.))whiteEdge=1.;
      if(x>0.&&(y>26072.&&y<26212.||y>26497.&&y<26565.||y>29908.&&y<30002.||y>30336.&&y<30548.||y>31052.&&y<31233.||y>31338.&&y<31404.||y>31542.&&y<31637.||y>31686.&&y<31725.||y>31778.&&y<31808.))whiteEdge=1.;
      if(y>=32951.&&y<34412.)whiteEdge=x>0.&&(y<33234.||y>33377.&&y<33448.||y>34141.&&y<34183.||y>34202.&&y<34232.||y>34285.&&y<34337.)?1.:0.;
      if(y>=34412.&&y<36772.)whiteEdge=x<0.?
        float(y>34824.&&y<34869.||y>35140.&&y<35239.):
        float(y>35089.&&y<35159.||y>35222.&&y<35273.||y>35507.&&y<35683.||y>36670.&&y<36730.);
      if(x>0.&&y>=27640.&&y<=27714.)whiteEdge=1.;
      if(x>0.&&(y>49799.1&&y<49811.4||y>50906.8&&y<50916.4))whiteEdge=0.;
      float paint=max(line*dash*smoothstep(.824,.85,abs(toLine)+erosion),stripe*shoulderPaint*whiteEdge);
      if(y>=12402.&&y<12431.)paint=stripe*shoulderPaint*whiteEdge;
      // Solid double white lines over the crest at Crosby.
      if(y>=7880.&&y<8350.){
        float pair=abs(lane-.146)+erosion;
        paint=max(1.-smoothstep(.051-dx,.064+dx,pair),stripe*shoulderPaint*rural);
      }
      // Each downhill approach has a deflection arrow and then a
      // continuous left line. The dashes change sides after the bend.
      float dashAA=min(.7,fwidth(y));
      if((y>=53409.&&y<53895.)||(y>=54192.&&y<55065.)){
        float pair=1.-smoothstep(.045-dx,.055+dx,abs(lane-.114)+erosion);
        bool entry=y<53562.||y>=54192.&&y<54338.;
        bool leaving=y>=53782.&&y<53895.||y>=54925.;
        float broken=1.-smoothstep(.44,.516+dashAA,abs(mod(y,6.)-3.)+erosion);
        if((entry&&x>0.)||(leaving&&x<0.))pair*=broken;
        paint=max(pair,stripe*shoulderPaint);
      }
      float toArrow=y-(y<53740.?53359.5:54133.5);
      if(abs(toArrow)<3.48){
        float t=toArrow+3.;
        float axis=x-.33+.035*t*t;
        float tail=abs(axis)-.103;
        float head=max(abs(axis)-.251*(6.-t),4.41-t-.69*abs(axis));
        float arrow=max(max(-t,t-6.),min(tail,head));
        paint=max(1.-smoothstep(-dx,dx+.012,arrow+erosion),stripe*shoulderPaint);
      }
      // A narrow hatched strip runs over Cronk-y-Voddy. At Windy
      // the same broken lines spread apart around a broad median.
      bool cronk=y>=17562.&&y<17958.;
      if(cronk||(y>=52249.&&y<52412.)){
        float halfGap=cronk?
          .221*smoothstep(17562.,17593.,y)*(1.-smoothstep(17921.,17958.,y)):
          .872*smoothstep(52249.,52278.,y)*(1.-smoothstep(52377.,52412.,y));
        float rim=1.-smoothstep(.045-dx,.057+dx,abs(lane-halfGap)+erosion);
        float skew=y+1.58*x;
        float aa=min(.33,.54*fwidth(skew));
        float diagonal=cronk?abs(mod(skew+6.01,9.)-4.5):abs(mod(skew-52249.,3.51)-1.755);
        if(cronk)diagonal=min(diagonal,abs(diagonal-2.43));
        float hatching=(1.-smoothstep(.117-aa,.146+aa,diagonal+erosion))
          *(1.-smoothstep(halfGap-.05-dx,halfGap+dx,lane));
        if(cronk)hatching*=dash*smoothstep(.06,.18,halfGap);
        paint=max(max(rim*dash,hatching),stripe*shoulderPaint);
      }
      // Flush rail heads at the Bungalow. The stop bars and solid
      // centre lines survive on both sides of the diagonal cut.
      if(y>49737.&&y<49770.){
        float cut=(y-49753.66+.174*x)*.985;
        float steel=abs(abs(abs(cut)-1.63)-.565);
        float footprint=min(.31,.54*fwidth(cut));
        float seam=1.-smoothstep(.056-footprint,.103+footprint,steel);
        float head=1.-smoothstep(.02-footprint,.029+footprint,steel);
        base=base*(1.-.53*seam)+vec3(.089,.088,.082)*head/(1.+8.*footprint);
        float pair=1.-smoothstep(.038-dx,.054+dx,abs(lane-.096)+.5*erosion);
        float stop=1.-smoothstep(.067-footprint,.119+footprint,abs(cut-9.2*sign(x)));
        paint=max(max(pair,stop*step(.21,edgeDistance)),stripe*shoulderPaint);
        paint*=1.-.87*head;
      }
      // Only the left line is continuous through the right at Bishopscourt.
      if(y>=25400.&&y<25664.){
        float pair=abs(lane-.146)+erosion;
        paint=(1.-smoothstep(.051-dx,.064+dx,pair))*(x<0.?1.:dash);
      }
      if(y>=27651.&&y<27709.){
        float pair=abs(lane-.146)+erosion;
        paint=max((1.-smoothstep(.051-dx,.064+dx,pair))*(x<0.?dash:1.),stripe*shoulderPaint*whiteEdge);
      }
      // Controlled crossings at the village junctions.
      float crossingD=min(min(abs(y-279.),abs(y-7669.)),min(abs(y-569.),abs(y-1151.)));
      crossingD=min(crossingD,abs(y-23361.));
      float school=min(abs(y-23099.),abs(y-23698.));
      crossingD=min(crossingD,school);
      float zig=abs(2.*fract((crossingD+1.)*.125)-1.);
      float zigLine=abs(edgeDistance-.37-.57*zig);
      float approach=(1.-smoothstep(30.,31.,crossingD))*smoothstep(3.1,3.22,crossingD);
      paint=max(paint,approach*(1.-smoothstep(.046-dx,.061+dx,zigLine+erosion)));
      float stopLine=1.-smoothstep(.103,.124+fwidth(y),abs(crossingD-3.)+erosion);
      if(school<3.2){
        float bar=abs(fract(x+.5)-.5);
        float stripes=(1.-smoothstep(.214-dx,.256+dx,bar+erosion))*(1.-smoothstep(1.74,1.82,school));
        float giveWay=stopLine*step(.19,fract(x*1.45));
        paint=max(stripes,giveWay)*step(.18,edgeDistance);
      }else paint=max(paint,stopLine*step(.257,edgeDistance));
      // Pull back to the left ahead of the solid white line.
      if(y>25360.&&y<25369.){
        float t=(y-25361.)/6.;
        float offset=abs(x-.42+1.16*t*t)+erosion;
        float w=t<.71?.104:.37*(1.-t)/.29;
        paint=max(paint,(1.-smoothstep(w-.014-dx,w+.014+dx,offset))*step(0.,t)*step(t,1.));
      }
      if(y>2070.&&y<2201.){
        vec2 mark=markings((cameraPosition-vViewPosition*mat3(viewMatrix)).xz);
        paint=mark.r*mix(.78,1.,smoothstep(.32,.67,wash+.16*chip));
        base*=mix(vec3(1.),vec3(1.23,.84,.77),mark.g*.75);
      }
      if(y>=2609.&&y<2989.)paint=braddanPaint(p)*mix(.78,1.,smoothstep(.32,.67,wash+.16*chip));
      float finishStep=1.-smoothstep(.651,.663,abs(toLine)+erosion);
      float timing=1.-smoothstep(.089,.103,abs(toLine)+.61*erosion);
      vec2 tile=vec2(x+.25,toLine-.161*sign(toLine))+.004*vec2(chip-.5,wave-.5);
      vec2 cell=abs(fract(tile*2.+.25)-.5)-.25;
      vec2 tileAA=clamp(fwidth(tile),.002,.24);
      vec2 signs=smoothstep(-tileAA,tileAA,cell);
      float chequer=abs(signs.x-signs.y);
      paint=max(paint,max(timing,finishStep*chequer*smoothstep(.154,.167,abs(toLine)+.6*erosion)));
      float eroded=smoothstep(.125,.229,wear*.57+grit*.61+a.g*.44+chip*.055+coarse*.048);
      float flake=smoothstep(.037,.071,rough+.034*small);
      // Paint wears through to the exposed stones, starting at the lip
      // of each stripe. Successive passes also lift sections at joints.
      float coastPaint=smoothstep(797.,998.,y);
      float rim=smoothstep(.013,.061,min(lane,edge)+erosion);
      float peeling=.343*wave+.223*chip+.228*laid+.226*wash+.116*rim+.144*saw+.073*openStone;
      float scoured=smoothstep(.564,.746,peeling-.169*coastPaint);
      float agePaint=mix(.73,.995,coastPaint)*(1.-(.31-.182*coastPaint)*fresh)*(1.-.706*scoured);
      float ink=paint*mix(eroded,1.,.847*coastPaint)*mix(flake,1.,.764*coastPaint)*agePaint*(1.-.86*crossing);
      ink*=1.-finishStep*(.034+.19*track+.133*(1.-eroded));
      base=mix(base,vec3(.634,.662,.673)*(.534+small*1.197+wear*.977),ink);
      // The finish stripe has a fresh coat over the older chequers.
      base=mix(base,vec3(.832,.824,.79)*(.82+.58*small+.57*wear),timing*(.78+.17*eroded));
      // The set-back of the pavement follows the actual cottage runs.
      // Two faded yellow lines end at each gap in the kerb.
      float setback=edgeDistance-.387-.015*sin(.229*y)+.018*(laid-.5)+.51*erosion;
      float noParking=1.-smoothstep(.036-dx,.045+dx,abs(abs(setback)-.079));
      float restriction=smoothstep(.448,.488,vColor.b);
      if(y>=23786.&&y<24132.)restriction=(x<0.||y>23902.&&y<23989.)?1.:0.;
      if(y>=31809.&&y<34412.)restriction=(x>0.?y<31989.:y>31847.&&y<31893.)?1.:0.;
      float yellow=noParking*restriction*(.31+.63*agePaint)*(.59+.41*flake);
      if(y>519.&&y<697.||y>(x>0.?2109.:2097.)&&y<12535.||y>=27423.&&y<31809.)yellow=0.;
      if(y>=23027.&&y<23786.){
        bool restricted=x<0.?(y<23146.||y>23440.&&y<23535.||y>23739.):(y>23181.&&y<23239.);
        if(!restricted||crossingD<31.)yellow=0.;
      }
      base=mix(base,vec3(.64,.381,.044)*(.61+small*2.31),yellow);
      // Raised chequers catch the light on iron covers. Filter the
      // pattern into its mean reflectance beyond the near foreground.
      float pixel=max(.002,.43*fwidth(y));
      float metal=1.-smoothstep(-pixel,pixel,casing);
      if(metal>0.){
        vec2 diamond=fract(mat2(1.,1.,-1.,1.)*service.xy*13.);
        float rib=smoothstep(.26,.41,max(abs(diamond.x-.5),abs(diamond.y-.5)));
        float edgeRing=smoothstep(.016,.032,abs(casing+.036));
        float iron=.031+.055*mix(rib,.51,smoothstep(.007,.049,pixel))+.024*chip;
        base=mix(base,vec3(1.08,.988,.907)*iron*(.1+.9*edgeRing),metal);
      }
      diffuseColor.rgb*=base;
      `).replace('#include <color_fragment>','diffuseColor.rgb*=1.-.32*verge*(1.-smoothstep(-.11,.406,edgeDistance));').replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=clamp(.731+.18*course-.183*polished+.065*gritLight+.142*(wash-.452)-.12*shards*rubbleMask-.099*paint+.124*wave-.153*fresh-.21*saw-.53*mica+.121*dried-.116*tar-.35*bead-.158*rubber,.32,1.);
      roughnessFactor=mix(max(.31,roughnessFactor-.12*pebble),.365+.13*chip,metal);
      `).replace('#include <normal_fragment_maps>',`
      vec2 nRoad=texture2D(normalMap,grainUv,-.61).xy*2.-1.;
      vec2 nFine=texture2D(normalMap,rockUv,-.52).xy*2.-1.;
      nFine=mat2(.819,-.574,.574,.819)*nFine;
      normal=normalize(tbn*vec3(normalScale*(.12+finish)*(nRoad*(.89+.76*loose)+.921*nFine)*(1.-.86*metal),1.));
      `).replace('#include <opaque_fragment>',`
      #include <opaque_fragment>
      // The contact patch and the bike's sun shadow travel with it.
      // Carry their attenuation in alpha for the shutter integration.
      // The player always has a live projection, even out of traffic.
      // All four share the same solar direction and world-space extent.
      vec2 pixelRadius=.5*fwidth(rays[${count-1}].xy);
      float shadow=1.,occlusion=1.;
      // Keep the interpolator indices literal and the depth comparisons
      // outside divergent rider loops on Direct3D.
      vec2 dBike;
      #pragma unroll_loop_start
      for(int i=${firstRider};i<${count};i++){
      dBike=riderOffset(p,UNROLLED_LOOP_INDEX);
      if(max(abs(dBike.x),abs(dBike.y))<${reach}){
        vec4 rider=riders[i];
        vec3 rayToBike=rays[i];
        vec3 slider=knees[i],pipe=pipes[i],silencer=cans[i];
        vec4 tread=treads[i];
        vec2 axles=bases[i],axleLoad=loads[i];
        vec2 wheel=dBike.y<0.?tread.xy:tread.zw;
        vec2 axle=dBike-vec2(wheel.x,dBike.y<0.?axles.x:axles.y);
        // The loaded footprint lengthens as weight moves between axles.
        float load=clamp(dBike.y<0.?axleLoad.x:axleLoad.y,0.,1.65);
        vec2 tyre=axle*vec2(dBike.y<0.?12.13:14.75,6.82)/mix(vec2(.86,.6),vec2(1.07,1.21),sqrt(load));
        float touch=dot(tyre,tyre);
        vec2 footprint=(dBike-vec2(.39*rider.w,.046))*vec2(3.41,1.397);
        // The contact is sharp at the flattened tread and opens into a
        // soft penumbra towards the leading and trailing edges.
        float gap=1.-smoothstep(.001,.068,wheel.y);
        float underside=dot(footprint,footprint);
        float contact=(1.-.996*exp(-touch*min(1.731,touch*.947))*gap)
          *(1.-.487*exp(-touch*.316)*(1.-smoothstep(.003,.221,wheel.y)))
          *(1.-.618*exp(-underside*(.755+.197*underside))*(1.-smoothstep(.02,.69,rider.z)));
        vec2 knee=dBike-vec2(slider.x,-slider.z);
        float height=max(0.,slider.y);
        float radius=.082+.38*height;
        float touchPad=exp(-dot(knee,knee)/(radius*radius));
        float nearKnee=exp(-dot(knee,knee)*42.);
        contact*=(1.-.974*touchPad*(1.-smoothstep(.004,.096,height)))
          *(1.-.441*nearKnee*(1.-smoothstep(.012,.253,height)));
        vec2 mass=(dBike-vec2(.711*rider.w,.017))*vec2(2.64,1.368);
        float belly=exp(-dot(mass,mass))*(1.-smoothstep(.01,.61,rider.z));
        float exhaust=occludePipe(dBike*vec2(1.,-1.),pipe,silencer);
        if(UNROLLED_LOOP_INDEX==twin)exhaust+=occludePipe(dBike*vec2(1.,-1.),leftPipe,leftCan);
        contact*=(1.-(.187+.428*rider.w*rider.w)*belly)*(1.-.905*min(exhaust,1.));
        // Stationary shade moves across the lens with the tarmac. Only
        // carry the moving silhouette through the exposure, including
        // where a tyre and the shadow of the wall overlap.
        float movingLight=1.;
        // Leave the filter radius plus half a texel on the smallest tile.
        if(all(lessThan(abs(rayToBike.xy-tiles[i].xy),vec2(.245)))){
          vec3 q=vec3(mix(tiles[i].xy,rayToBike.xy,tiles[i].z),min(.999,rayToBike.z-.001));
          // Grow the penumbra during flight, but retain a crisp edge at
          // the contact patch. Each bike occupies one quadrant of the atlas.
          float penumbra=max(.00055,rayToBike.z*shadowDisk.x+shadowDisk.y);
          penumbra=mix(penumbra,.00055,gap*exp(-touch*.12));
          // Integrate the projected pixel too, especially where a
          // grazing view compresses the shadow into just a few rows.
          vec2 disc=vec2(.5)*penumbra;
          vec2 radiusUV=tiles[i].z*min(vec2(.004),sqrt(disc*disc+pixelRadius*pixelRadius));
          float angle=interleavedGradientNoise(gl_FragCoord.xy)*PI2;
          movingLight=0.;
          for(int j=0;j<16;j++){
            vec2 tap=vogelDiskSample(j,16,angle)*radiusUV;
            movingLight+=textureLod(motorDepth,q+vec3(tap,0.),0.)/16.;
          }
        }
        occlusion*=contact;
        shadow=min(shadow,movingLight);
      }
      }
      #pragma unroll_loop_end
      if(occlusion<1.||shadow<1.){
        float contact=occlusion,movingLight=shadow;
        // The tyre occludes diffuse skylight. Preserve direct sunlight
        // wherever it reaches the road beside the contact patch.
        // A wire or pole can be the closest caster in the sun cascade.
        // It cannot admit light through the silhouette behind it.
        float visibility=directLight.color.r/sunLight.color.r;
        vec3 sun=reflectedLight.directDiffuse+reflectedLight.directSpecular;
        // Only carry the broad ratio of sky to sun with the bike. The
        // grit, paint and glints have to move with the road. Allow for
        // the average reflection of the sky off the dark aggregate.
        float fill=1.4*reflectedLight.indirectDiffuse.g/max(.001,material.diffuseColor.g);
        float beam=sunLight.color.g*max(0.,dot(nonPerturbedNormal,directLight.direction))*RECIPROCAL_PI;
        // In building or tree shade there is no direct sun for the bike
        // to block. Only tyre and body contact should follow it there.
        float shade=mix(fill/max(.0001,fill+beam*roadSun),1.,movingLight);
        vec3 direct=sun*min(1.,roadSun*movingLight/max(.0001,visibility))*smoothstep(.015,.78,contact);
        gl_FragColor.rgb+=direct-sun;
        float fraction=clamp(direct.g/max(.0001,gl_FragColor.g),0.,1.);
        gl_FragColor.rgb=mix(direct,gl_FragColor.rgb,contact);
        contact=mix(contact,1.,fraction);
        gl_FragColor.a=2.-contact*shade;
      }
      `)
  }
  return {mat,track,roadMaterial}
}

const turfShader=`
  uniform sampler2D grass,detail;
  vec3 turfAt(vec2 uv,sampler2D soilMap,sampler2D scree,out vec2 reliefN){
      vec2 drift=texture2D(detail,uv*.133).rg;
      vec2 tile=uv+.541*drift;
      vec3 base=texture2D(soilMap,tile).rgb;
      vec3 fine=texture2D(grass,uv*6.7).rgb;
      vec3 leaf=texture2D(detail,uv*5.3).rgb;
      vec3 second=texture2D(soilMap,mat2(.354,.579,-.579,.354)*tile).rgb;
      float grassPatch=smoothstep(.018,.163,second.g-base.b*.46);
      float moss=dot(base,vec3(.2,.706,.094));
      vec3 clump=mix(base,vec3(moss)*vec3(.859,1.073,.405),.512+.209*grassPatch);
      vec3 c=clump*vec3(.882,1.092,1.184)*(.48+fine.g*1.933+leaf.y*1.194+.116*grassPatch);
      vec3 broken=texture2D(scree,uv*1.42).rgb;
      float outcrop=smoothstep(.099,.185,second.r+leaf.b*.32-base.g*.18);
      float soil=texture2D(soilMap,uv*.249+.643*drift).g;
      float gorse=texture2D(grass,mat2(.92,.39,-.39,.92)*uv*1.81,-.341).g;
      c=mix(c,broken*vec3(.83,.899,.932),outcrop*(.164+.261*smoothstep(.15,.257,soil)));
      reliefN=clamp(vec2(gorse-base.g,fine.g-second.g),-.17,.17);
      return c*clamp(.863+soil*.938+gorse*.733,.57,1.537);
  }
`

function roadside(section,heights,side,from,to){
  const land=new Batch(),blend=[]
  const strips=bankStrips
  for(let s=from;s<=to;s+=.5){
    const row=[],w=width(s)
    const scale=bankScale(s,side,w)
    const country=!urban(s)
    // Blend shade across the edges of the woodland survey cells.
    const cell=Math.floor((s-10)/20)*20+10
    const here=wooded(cell,side)?1:0,there=wooded(cell+20,side)?1:0
    const trees=here+(there-here)*smooth(cell,cell+20,s)
    for(let i=0;i<strips.length;i++){
      const k=side<0?strips.length-1-i:i,d=strips[k]
      const lateral=bankOffset(d,scale)
      const x=side*(lateral+w)
      const edge=junctionClearance(s,side,lateral)
      const p=bankVertex(heights,s,x,d,edge)
      const shade=(.86+.074*Math.sin(s*.21+d*.8)+.035*Math.cos(s*.053-d))*(1-.24*trees)
      const heather=smooth(180,305,p[1])*smooth(.42,4,lateral)
      const dry=side<0&&s>32417&&s<32526?smooth(32417,32426,s)*smooth(32518,32512,s+lateral/2.34)
        *smooth(.52,3,lateral)*smooth(76,56,lateral):0
      land.vertex(p,[shade*(.95-.08*heather+dry*.84),shade*(1.06+.04*heather+.18*dry),shade*(.96-.34*dry+.1*heather)],p[0]/13.1,p[2]/13.1)
      blend.push(country?smooth(1.14,.13,d)*(.77+.183*Math.sin(s*.74+side)):0,smooth(6,83,lateral),edge)
      if(s%16===0)row.push(...p)
      if(s===to||i===strips.length-1)continue
      const a=land.vertices.length/3-1,b=a+strips.length
      land.index.push(a,a+1,b+1,a,b+1,b)
    }
    if(row.length)section.ridges.push(new Float32Array(row))
  }
  const bank=land.geometry()
  bank.setAttribute('blend',new T.Float32BufferAttribute(blend,3))
  section.add('turf',bank)
}

export function landscape(maps,cover){
  const clock={value:0}
  const junction={value:maps.junction}
  const {mat:road,track,roadMaterial}=asphalt(maps,junction)
  const turf=new T.MeshLambertMaterial({map:maps.field,vertexColors:true,side:T.DoubleSide})
  turf.userData.earlyDepth=true
  turf.onBeforeCompile=shader=>{
    terrainLight(shader)
    fieldColours(shader,cover)
    shader.uniforms.breezeClock=clock
    shader.uniforms.junction=junction
    shader.uniforms.grass={value:maps.grass}
    shader.uniforms.detail={value:maps.lawn}
    shader.uniforms.scree={value:maps.cliff}
    shader.uniforms.tar={value:maps.road}
    shader.uniforms.boulder={value:maps.lichen}
    shader.vertexShader='attribute vec3 blend; varying vec3 verge;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n verge=blend;')
    shader.fragmentShader='varying vec3 verge; uniform float breezeClock; uniform sampler2D scree,boulder,tar;\n'+paintMask+turfShader+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 detailN;
      vec3 turf=turfAt(vMapUv,map,scree,detailN);
      // On the steepest facets the soil gives way to fractured slate.
      vec3 planeN=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      vec3 slopeN=normalize(mix(vNormal,planeN*sign(dot(vNormal,planeN)),.417)*mat3(viewMatrix));
      vec3 groundPos=cameraPosition-vViewPosition*mat3(viewMatrix);
      float heath=smoothstep(176.,318.,groundPos.y);
      vec3 p=groundPos*.173;
      vec3 blend=pow(abs(slopeN),vec3(4.));
      blend/=max(.0001,blend.x+blend.y+blend.z);
      // Project up the bank as well as down onto its crown. The planes of
      // exposed slate continue into the gullies, where the grass gives way.
      p.y+=.174*p.x+.29*p.z;
      vec2 seam=texture2D(boulder,vec2(.62*p.x-.72*p.z,p.y*1.94)).rg;
      p.xz+=.387*seam;
      vec3 rock=texture2D(scree,p.yz).rgb*blend.x+texture2D(scree,p.xz).rgb*blend.y+texture2D(scree,p.yx).rgb*blend.z;
      float split=texture2D(scree,vec2(.961*p.y+.111*p.x-.18*p.z,p.x-.83*p.z)).g;
      // A steep bank in a sheltered lane still carries grass and moss.
      // On the exposed upland, thinner soil gives way to slate sooner.
      float incline=abs(slopeN.y)+.566*detailN.y+.617*(split-.157);
      float face=1.-smoothstep(.414+.298*heath,.693+.245*heath,incline);
      turf*=mix(vec3(.769,.982,.869),vec3(1.),heath);
      float steep=smoothstep(.46,.977,face);
      rock=mix(rock*vec3(1.29,1.207,1.19),rock.ggg*vec3(1.113,1.172,1.246),steep);
      rock*=(.493+.654*smoothstep(.064,.277,split))*(.681+.537*smoothstep(.05,.235,seam.g));
      vec3 soil=mix(turf,rock,face*(.87+.125*steep));
      float apronEdge=smoothstep(.27,.83,verge.x+detailN.x*1.74);
      soil=mix(soil,vec3(.105,.099,.086)*(.31+split*2.94+seam.g*2.411),apronEdge);
      // Wind lines on the moor, with rust-coloured dry patches over the exposed rock.
      vec2 field=vMapUv*mat2(.33,.19,-.13,.71);
      vec3 weather=texture2D(map,field+.21*detailN).rgb;
      vec3 turfNoise=texture2D(map,vMapUv*1.71+weather.bg,-.51).rgb;
      float patchy=smoothstep(.071,.243,weather.g+.33*turfNoise.r);
      float grain=clamp(1.+2.05*(turfNoise.g-.173)+.92*(split-.15),.52,1.52);
      // The same gust which bends the tall grasses turns the pale
      // undersides of the shorter blades into the sun.
      vec2 pos=groundPos.xz;
      float front=dot(pos,vec2(.83,.52))-breezeClock*3.7;
      float gust=.93*front+1.53*sin(.43*pos.y+.114*front);
      float streak=texture2D(grass,field*vec2(1.13,4.)+weather.gb*.44).g;
      float seed=smoothstep(.079,.241,streak+.34*weather.g);
      float beam=.3*sin(gust)+.21*sin(front*2.08+.35*gust);
      soil*=mix(vec3(1.),mix(vec3(.693,.782,.759),vec3(1.18,1.113,.93),seed)
        +vec3(.188,.174,.114)*beam*seed,(1.-face)*(1.-apronEdge)*.73);
      soil*=mix(vec3(1.),mix(vec3(.62,.817,.85),vec3(1.12,1.,.837),patchy)*grain,(1.-face)*(1.-apronEdge)*.87);
      // Use the same cool aggregate on side roads. Keep the bank's
      // vegetation tint and leaf transmission off the asphalt.
      float road=texture2D(tar,pos/3.4).g;
      vec3 sealed=vec3(.86,.955,1.067)*(.081+.316*road)*vColor.g;
      if(verge.z<.3)sealed=mix(sealed,vec3(.49,.514,.52)*(.82+road),markings(pos).r);
      float grassEdge=smoothstep(-.11,.14,verge.z+.57*detailN.x);
      // Exposed peat alternates with fresh shoots along the drainage
      // channels. Carry the same heath patches into the distant hills.
      vec3 pasture=fieldTint(pos,map,heath);
      soil*=mix(vec3(1.),mix(vec3(.68,1.06,.91),vec3(1.13,.97,1.06),patchy),
        heath*(1.-apronEdge)*(1.-face));
      float grazing=mix(verge.y,1.,.21*heath*(1.-apronEdge));
      diffuseColor.rgb*=mix(sealed,vColor.rgb*mix(soil,pasture,grazing*(1.-.79*face)),grassEdge);
    `).replace('#include <color_fragment>','').replace('#include <opaque_fragment>',`
      // Diffuse transmission through the tips of grass above shaded slopes.
      outgoingLight+=diffuseColor.rgb*vec3(.167,.163,.113)*(1.-face)*grassEdge;
      #include <opaque_fragment>
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      vec3 u=mat3(viewMatrix)*vec3(1.,0.,0.);
      vec3 w=mat3(viewMatrix)*vec3(0.,0.,1.);
      normal=normalize(mix(normal,planeN,.22*face)+(u*detailN.x+w*detailN.y)*grassEdge);
    `)
  }
  return {road,turf,roadMaterial,update(race,contacts){clock.value=race.elapsed;track(race,contacts)}}
}

export function roadSurface(section,heights,from,to){
  const crossings=[],lines=[]
  let verge
  const ribbon=grid(26,2*(to-from),(b,u,v,j)=>{
    const s=from+v*(to-from),w=width(s),k=j-13,side=Math.sign(k)
    const outer=Math.abs(k)>12,town=urban(s)
    const lip=roadLip(s,side,town)
    const x=outer?side*(w+lip+.32):k/12*(w+lip)
    const cut=crossingAt(s)
    if(cut)crossings.push(x-cut[1],s-cut[0]+cut[2]*x,0)
    else crossings.push(0,0,20)
    lines.push(racingLine(s),smooth(68,18,pace(s)))
    // A paved side road interrupts the gravel lip and gutter on that side.
    if(j===0||j===14)verge=smooth(-.5,.6,junctionClearance(s,side,.1))
    b.vertex(point(s,x,outer?-.129:roadRelief(s,x)),[verge,w,town?1:0],x/3.4,s/3.4)
  })
  ribbon.setAttribute('crossing',new T.Float32BufferAttribute(crossings,3))
  ribbon.setAttribute('trajectory',new T.Float32BufferAttribute(lines,2))
  // Continue the banks' occluding ridges across the carriageway. Use
  // the road vertices themselves so the skyline follows the crown.
  const surface=ribbon.attributes.position.array
  for(let i=0;i<to-from;i+=16){
    const offset=i*2*27*3
    section.ridges.push(surface.slice(offset,offset+27*3))
  }
  section.add('road',ribbon)
  for(const side of [-1,1])roadside(section,heights,side,from,to)
}
