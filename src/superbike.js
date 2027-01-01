import * as T from 'three'
import {bodywork} from './fairing.js'
import {canvasMap, TAU, grid} from './geometry.js'
import {rng, bank, camber, surfaceY} from './track.js'
import {profile,rearProfile,support,tyreDrop,tyreRelief} from './tyres.js'
import {SAG} from './race.js'
import {mesh, group, finish, bar, tube, box, ring, loft, weld, fixToParent, shutter} from './model.js'

// All four machines use the same rubber and rotors. The contact plane
// and angular sweep remain independent uniforms on each material.
let rubberMaps,frontDisc,rearDisc
function tireMaps(){
  const rnd=rng(7924)
  const map=canvasMap(2048,1024,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h)
    for(const [x,c] of [[0,'#18181b'],[.16,'#19191a'],[.232,'#26262a'],[.282,'#313134'],
      [.326,'#39393b'],[.378,'#3f3f40'],[.412,'#414143'],[.448,'#464544'],[.516,'#484746'],
      [.566,'#41413f'],[.603,'#424143'],[.657,'#414042'],[.719,'#323233'],[.776,'#212124'],
      [.854,'#151518'],[1,'#101011']])g.addColorStop(x,c)
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    // A polished drive strip between the hot, grainier shoulders.
    for(let j=0;j<180;j++){
      const y=(.5+(j%2?1:-1)*(.034+rnd()**2*.207))*h
      ctx.fillStyle=j%5?'#1714111a':'#b4a69329'
      ctx.fillRect(0,y,w,rnd()*2.4+.6)
    }
    // Smears lengthen around the circumference over the shutter interval.
    // Pickup varies across the contact band and wraps through the UV seam.
    for(let i=0;i<9481;i++){
      const x=rnd()*w,y=rnd()*h,length=48+rnd()*123
      ctx.strokeStyle=rnd()<.357?'#cec7bd07':'#08070610'
      ctx.lineWidth=1.34+rnd()**3*9
      const dy=(rnd()-.5)*(8+Math.abs(y-h*.5)*.072)
      ctx.beginPath()
      for(let q=x;q+length>0;q-=w){
        ctx.moveTo(q,y)
        ctx.quadraticCurveTo(q+.45*length,y-.63*dy,q+length,y+dy)
      }
      ctx.stroke()
    }
    // Marbles stick at the margins of the working band. Polished streaks
    // on the crown follow the direction of travel, not the camera.
    for(let i=0;i<2800;i++){
      const x=rnd()*w,y=h*(.5+(i%2?1:-1)*(.115+.141*rnd()**.66))
      const length=1+15*rnd()**3,width=.36+2*rnd()**2
      ctx.fillStyle='#141312a6';ctx.beginPath()
      ctx.ellipse(x,y,length,width,.54*(rnd()-.5),0,TAU);ctx.fill()
      ctx.fillStyle='#b1a49058';ctx.fillRect(x-.7*length,y-width,length,.72)
    }
  })
  // The stencil, mould rings and dash of pit paint are part of the
  // carcass. They revolve with the rubber, including during free flight.
  for(const flip of [false,true]){
    const ctx=map.image.getContext('2d')
    ctx.save()
    if(flip){ctx.translate(2048,1024);ctx.rotate(Math.PI)}
    for(const y of [51,57,96,164,168,209]){
      ctx.fillStyle='#99918536';ctx.fillRect(0,y,2048,2)
      ctx.fillStyle='#05060795';ctx.fillRect(0,y+2,2048,2)
    }
    for(let i=0;i<2;i++){
      const x=90+1024*i
      ctx.fillStyle='#e0d9bc';ctx.font='italic 900 72px Arial';ctx.fillText('APEX',x,191,246)
      ctx.fillStyle='#c99739';ctx.fillRect(x+206,141,73,47)
      ctx.fillStyle='#33291e';ctx.font='900 30px Arial';ctx.fillText('SC',x+221,176)
      ctx.fillStyle='#807e76';ctx.font='bold 26px Arial';ctx.fillText('RACING    •    NHS',x+317,174)
      ctx.fillStyle='#ceba76';ctx.fillRect(x+724,158,59,6)
      ctx.fillRect(x+758,169,26,4)
    }
    ctx.restore()
  }
  map.wrapS=T.RepeatWrapping
  // Wear polishes a broad arc, but leaves both sidewalls matte.
  const wear=canvasMap(1024,512,(ctx,w,h)=>{
    const g=ctx.createLinearGradient(0,0,0,h)
    for(const [p,c] of [[0,'#eeeeee'],[.177,'#dfdfdf'],[.299,'#b2b2b2'],[.366,'#9d9d9d'],[.436,'#aeaeae'],[.491,'#bfbfbf'],
      [.53,'#bbbbbb'],[.603,'#a4a4a4'],[.699,'#b5b5b5'],[.747,'#d5d5d5'],[.81,'#dcdcdc'],[1,'#f1f1f1']])g.addColorStop(p,c)
    ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
    // Torn rubber builds up where the hard centre compound meets the
    // shoulders. Stretch the scuffs in the direction of wheel travel.
    for(let i=0;i<1647;i++){
      const y=h*(.5+(i%2?1:-1)*(.098+.14*rnd())),x=rnd()*w
      const len=21+rnd()*107,thickness=.48+rnd()*2.3
      ctx.fillStyle=rnd()>.34?'#e8decb36':'#483e361f'
      for(let u=x;u+len>0;u-=w)ctx.fillRect(u,y,len,thickness)
    }
  })
  wear.wrapS=T.RepeatWrapping
  wear.colorSpace=T.NoColorSpace
  return {map,wear}
}
// Use the same casing in the colour and light views. The lathe's local
// Y axis is the spindle. Expand the sidewall without moving the bead.
function deformTyre(shader,roadPlane,deflection){
  Object.assign(shader.uniforms,{roadPlane,deflection})
  shader.vertexShader='uniform vec4 roadPlane; uniform float deflection;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    vec3 up=roadPlane.xyz*mat3(modelMatrix);
    float h=dot(roadPlane,modelMatrix*vec4(transformed,1.));
    float flank=smoothstep(.225,.262,length(position.xz))*(1.-smoothstep(.0,.102,h));
    transformed.y+=deflection*.54*flank*clamp(position.y*15.,-1.,1.);
    h+=up.y*(transformed.y-position.y);
    transformed+=up*.5*(sqrt(h*h+.000004)-h)/dot(up,up);
  `)
}
function slick(roadPlane,sweep,deflection){
  const {map,wear}=rubberMaps??=tireMaps()
  const rubber=finish(0xc1c6cd,.863,.012,{
    map,roughnessMap:wear,specularIntensity:.81,shadowSide:T.BackSide})
  const shadow=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
  shadow.onBeforeCompile=shader=>deformTyre(shader,roadPlane,deflection)
  shadow.allowOverride=false
  rubber.userData.casing=shadow
  const compile=rubber.onBeforeCompile
  rubber.onBeforeCompile=shader=>{
    compile(shader)
    deformTyre(shader,roadPlane,deflection)
    shader.uniforms.sweep=sweep
    shader.vertexShader=shader.vertexShader.replace('visibility=skyAccess;',
      'visibility=skyAccess*mix(.012,1.,smoothstep(.001,.098,h));')
      .replace('#include <beginnormal_vertex>',`
        #include <beginnormal_vertex>
        vec3 fieldNormal=normalize(roadPlane.xyz*mat3(modelMatrix));
        float altitude=dot(roadPlane,modelMatrix*vec4(position,1.));
        float flattening=(1.-smoothstep(-.002,.009,altitude))*smoothstep(0.,.005,deflection);
        objectNormal=normalize(mix(objectNormal,-fieldNormal,.91*flattening));
      `)
    shader.fragmentShader='uniform float sweep;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      // Blur the tyre markings over the arc swept while the shutter is open.
      vec2 arc=vec2(sweep/6.283185,0.);
      vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
      vec3 tread=vec3(0.);
      for(int i=0;i<13;i++){
        vec2 p=vMapUv+arc*((float(i)-6.)/13.);
        tread+=textureGrad(map,p,dx+vec2(sign(dx.x)*arc.x/13.,0.),dy).rgb;
      }
      diffuseColor.rgb*=tread/13.;
    `).replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=roughness;
      float sheen=0.;
      for(int i=0;i<7;i++)sheen+=textureGrad(roughnessMap,vRoughnessMapUv+arc*((float(i)-3.)/7.),dx+vec2(arc.x/7.,0.),dy).g;
      roughnessFactor*=sheen/7.;
    `)
  }
  return rubber
}

// Same raised lip, camber and aggregate profile used to build the mesh.
// Follow the path under both contact patches, including sideways travel.
function axleHeight(b,z,patch,angle,yaw){
  const s=b.s-z*Math.cos(b.pitch)
  const axis=b.x-z*yaw
  const across=axis+patch.x
  const height=tyreRelief(s,axis,angle,z>0,patch,yaw)
  return surfaceY(s,across)+camber(s,across)+height
}

// Cast Y spokes, with an inner rib and two shoulders forged into the
// barrel. A single spindle turn also drives the chain and both rotors.
function forging(o,m,w,n){
  const forged=group(o)
  const metal=finish(0x29292b,.294,.57)
  for(let j=0;j<n;j++){
    const a=TAU*j/n
    const pt=(x,r,t)=>[x*w,r*Math.sin(a+t),r*Math.cos(a+t)]
    for(const side of [-1,1]){
      bar(forged,metal,pt(.33*side,.038,0),pt(.25*side,.127,.114),.021,.013,9)
      bar(forged,m.gun,pt(.24*side,.115,.102),pt(.46*side,.207,.114+side*.205),.014,.012,9)
      bar(forged,metal,pt(.24*side,.106,.094),pt(.46*side,.202,.114+side*.205),.012,.009,9)
    }
    bar(forged,metal,pt(-.288,.087,.063),pt(.288,.087,.063),.031,.031,8)
  }
  weld(forged)
  return forged
}

// Integrate spoke coverage through the camera shutter. The two dished
// faces of the wheel still occlude each other, the hub and the far rotor.
function spokes(parent,sweep,width,r0,r1,count){
  const material=finish(0x1f2227,.267,.641,{transparent:true,side:T.DoubleSide,depthWrite:false})
  material.forceSinglePass=true
  material.customProgramCacheKey=()=>'spokes-'+count
  material.onBeforeCompile=shader=>{
    shader.uniforms.sweep=sweep
    shader.vertexShader='varying vec2 pair;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      pair=uv;`)
    shader.fragmentShader=`
      varying vec2 pair;
      uniform float sweep;
      float coverage(float a,float w){
        return floor(a)*w+min(fract(a),w);
      }
      `+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float center=pair.x*${count.toFixed(1)};
        float arc=max(.002,sweep*${(count/TAU).toFixed(4)});
        float radius=mix(.043,.217,pair.y);
        float width=mix(.042,.025,smoothstep(.043,.127,radius));
        float w=min(1.,width*${(count/TAU).toFixed(4)}/radius);
        diffuseColor.a=clamp((coverage(center+.5*(w+arc),w)-coverage(center+.5*(w-arc),w))/arc,0.,1.);
        #include <opaque_fragment>
      `)
  }
  const side=grid(96,4,(b,u,v)=>{
    // Follow the split and offset of the two branches in forging().
    const fork=Math.max(0,2*v-1)
    const a=u*TAU+.114*Math.min(1,2*v)+Math.sign(width)*.205*fork,r=r0+(r1-r0)*v
    b.vertex([width*(.33-.16*v+.29*fork),r*Math.sin(a),r*Math.cos(a)],[1,1,1],u,v)
  })
  const obj=mesh(parent,side,material)
  obj.renderOrder=-1
  return obj
}

// The aluminium spider, bobbins and steel track are locked to the hub.
// Integrate each texel through its angular travel during the exposure.
// The swept cut-outs reveal the spokes and the opposite disc behind them.
function discMap(rear){
  const random=rng(457)
  return canvasMap(1024,1024,c=>{
    c.translate(512,512)
    const circle=(x,y,r,color)=>{
      c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill()
    }
    const band=(r,width,color)=>{
      c.beginPath();c.arc(0,0,r,0,TAU);c.lineWidth=width;c.strokeStyle=color;c.stroke()
    }
    band(449,126,'#797873')
    for(let i=389;i<512;i++){
      const v=124+random()*88
      band(i,1.64,`rgb(${v+7},${v+4},${v})`)
    }
    for(let j=0;j<4;j++)for(let i=0;i<22;i++){
      const a=i*TAU/22+j*.051,r=411+24*j
      const x=Math.cos(a)*r,y=Math.sin(a)*r
      circle(x,y,12.3,'#342e29')
      c.globalCompositeOperation='destination-out'
      circle(x,y,10.1,'#fff')
      c.globalCompositeOperation='source-over'
    }
    band(508,5,'#baa993')
    band(392,9,'#4c453c')
    const n=rear?6:7
    for(let j=0;j<n;j++){
      c.save();c.rotate(TAU*j/n)
      const arms=new Path2D(rear?
        'M143 -53 L286 -71 Q331 -73 352 -101 L394 -124 L394 96 Q362 46 324 42 L141 75Z':
        'M128 -56 Q207 -36 278 -49 Q329 -61 353 -76 L387 -79 L388 27 L344 15 Q298 -3 243 -1 L122 42 Z')
      c.lineWidth=6;c.strokeStyle='#878378';c.stroke(arms)
      c.fillStyle=rear?'#a69273':'#39322a';c.fill(arms)
      c.lineWidth=5;c.strokeStyle='#958163'
      c.stroke(new Path2D('M177 -28 L270 -32 L318 -47'))
      circle(378,-23,33,'#211f1e')
      circle(378,-23,29,'#b3aea2')
      circle(378,-23,24,'#7f7566')
      circle(378,-23,19,'#dfdbd3')
      circle(378,-23,14,'#31291c')
      circle(378,-23,10,'#161719')
      c.restore()
    }
    band(150,72,'#403f3c');band(180,6,'#8d857c')
    if(rear){
      band(224,83,'#79644e');band(262,9,'#cba578')
      for(let j=0;j<6;j++){
        c.rotate(TAU/6)
        circle(229,0,34,'#292421');circle(229,0,23,'#cabb9c');circle(229,0,13,'#473833')
      }
    }
    for(let j=0;j<6;j++){
      c.rotate(TAU/6);circle(161,0,21,'#252328')
      circle(161,0,15,'#aa9267');circle(161,0,8,'#171616')
    }
  })
}

function floatingDisc(sweep,rear){
  const face=rear?(rearDisc??=discMap(true)):(frontDisc??=discMap(false))
  const material=finish(0xc9c7c2,.28,.848,{anisotropy:.386,specularIntensity:1,map:face,side:T.DoubleSide})
  // Through holes reveal the wheel but the swept steel always writes depth.
  // Otherwise a sliver of sky bleeds through the entire braking track.
  material.customProgramCacheKey=()=>'disc'
  const compile=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    compile(shader)
    shader.vertexShader=shader.vertexShader.replace('visibility=skyAccess;','visibility=.693;')
    shader.uniforms.sweep=sweep
    shader.fragmentShader='uniform float sweep;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 sum=vec4(0.);
        vec2 rel=vMapUv-.5;
        float delta=sweep/21.;
        float theta=-10.*delta;
        mat2 spin=mat2(cos(delta),sin(delta),-sin(delta),cos(delta));
        vec2 loc=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*rel;
        vec2 dx=dFdx(rel),dy=dFdy(rel);
        for (int i=0;i<21;i++){
          vec4 pigment=textureGrad(map,.5+loc,dx,dy);
          sum+=vec4(pigment.rgb*pigment.a,pigment.a);
          loc=spin*loc;
        }
        diffuseColor.rgb*=sum.rgb/max(.01,sum.a);
        // The through-bores are smaller as seen obliquely. Behind the
        // cooling holes the steel track has another 5 mm of depth.
        float facing=abs(dot(normalize(vNormal),normalize(vViewPosition)));
        if(sum.a/21.<mix(.31,.5,facing))discard;
        float radial=length(rel)*2.;
        float band=smoothstep(.74,.79,radial);
        diffuseColor.rgb*=mix(vec3(.785,.781,.775),vec3(.889,.883,.872),band);
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor+=.146*(1.-band)+band*.022*cos(radial*267.);
      `).replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        // Concentric grooves scatter the light across the wear track.
        // Keep the brush direction radial as the rotor turns.
        vec3 across=normalize(tbn[0]*rel.x+tbn[1]*rel.y);
        float ridge=sin(radial*104.)*.027+.041*cos(radial*29.)+.018*sin(radial*74.);
        normal=normalize(normal+band*ridge*across);
        vec3 along=normalize(cross(normal,across));
        tbn=mat3(cross(along,normal),along,normal);
      `)
  }
  return material
}
const forkAngle=.37
function stoppingGear(frame,ax,m,i){
  const fork=group(ax,[i*.103,.318,-.706])
  const upper=group(frame,[i*.103,.318,-.706])
  fork.rotation.x=upper.rotation.x=forkAngle
  const tube=(mat,y,r,h,end=r)=>bar(upper,mat,[0,y,0],[0,y+h,0],r,end,32)
  const hard=finish(0xfab32e,.147,.669)
  const slider=finish(0xe3ae55,.096,.813)
  bar(fork,slider,[0,.015,0],[0,.306,0],.023,.023,48)
  tube(hard,.155,.0252,.093)
  tube(m.gold,.224,.028,.39,.025)
  for(const [y,r,h,mat] of [[.21,.029,.018,m.black],[.227,.03,.009,hard],[.237,.031,.002,m.gold],[.244,.029,.03,m.gold],[.277,.029,.003,m.ti],[.401,.032,.047,m.gun],[.496,.038,.03,m.black],[.605,.036,.025,m.steel]]){
    tube(mat,y,r,h)
  }
  tube(m.gun,.614,.025,.014)
  tube(m.steel,.628,.027,.013)
  tube(m.alloy,.641,.025,.002,.023)
  tube(hard,.643,.021,.004)
  tube(m.chrome,.647,.016,.003,.014)
  tube(hard,.65,.011,.005)
  tube(m.gun,.655,.007,.002)
  for(const [y,r,mat] of [[.213,.029,m.gun],[.204,.0243,m.ti],[.228,.0287,m.chrome],[.241,.029,m.steel],[.633,.027,m.chrome],[.647,.018,m.steel]])
    ring(upper,mat,[0,y,0],r,.001,'y')
  const stud=(o,x,y,z,r,mat,base=.004,n=6)=>bar(o,mat,[i*(x-base),y,z],[i*x,y,z],r,r,n)
  // Cast axle clamp with a stepped bore, pinch bolts and radial caliper lugs.
  bar(fork,m.alloy,[0,-.01,0],[0,.063,0],.034,.029,32)
  bar(fork,m.ti,[0,.063,0],[0,.072,0],.026,.026,32)
  stud(fork,.039,0,0,.035,m.alloy,.075,32)
  stud(fork,.043,0,0,.026,m.steel,.006,32)
  stud(fork,.047,0,0,.021,m.ti,.005,12)
  stud(fork,.049,0,0,.015,m.gun,.003,24)
  ring(fork,m.chrome,[i*.049,0,0],.014,.0015)
  for(const y of [.034,.053]){
    bar(fork,m.steel,[i*.013,y,-.036],[i*.013,y,.006],.0075)
    bar(fork,m.chrome,[i*.013,y,-.039],[i*.013,y,-.033],.006,.006,6)
  }
  const cal=group(ax,[i*.081,.341,-.566])
  cal.rotation.x=-.163
  for(const k of [-1,1]){
    const y=k*.052
    box(cal,m.ti,[i*.01,y,-.007],[.035,.019,.047],.005)
    stud(cal,.032,y,-.013,.01,m.alloy,.011,12)
    stud(cal,.035,y,-.013,.006,m.gun)
    bar(cal,m.chrome,[i*.018,y,.013],[i*.018,y,.032],.006,.008,6)
    const cy=k*.021
    stud(cal,.033,cy,.001,.023,m.ti,.067,28)
    stud(cal,.036,cy,.001,.018,m.gun,.004,26)
    stud(cal,.038,cy,.001,.014,m.ti,.003,22)
    stud(cal,.04,cy,.001,.007,m.alloy,.003,6)
    for(const s of [-1,1])stud(cal,.038,cy+.013*k,s*.015,.0035,m.chrome,.006,8)
  }
  box(cal,m.alloy,[0,0,.018],[.054,.104,.02],.009)
  box(cal,m.ti,[i*.028,0,.018],[.018,.093,.018],.004)
  bar(cal,m.gold,[i*.014,.046,.022],[i*.014,.057,.029],.007,.006,6)
  const cast=finish(0x918b82,.134,.926)
  // A relieved casting links the pinch bolts to the radial mounts.
  // Its triangular aperture clears the moving disc carrier.
  const stay=new T.Shape()
  stay.moveTo(-.014,-.019)
  stay.lineTo(.014,.057)
  stay.bezierCurveTo(.05,.051,.084,.063,.119,.083)
  stay.lineTo(.126,.069)
  stay.lineTo(.121,-.025)
  stay.lineTo(.111,-.036)
  stay.bezierCurveTo(.072,-.026,.039,-.013,-.014,-.019)
  const hole=new T.Path()
  hole.moveTo(.034,.021)
  hole.quadraticCurveTo(.034,.011,.046,.009)
  hole.lineTo(.09,-.011)
  hole.quadraticCurveTo(.108,-.018,.109,-.005)
  hole.lineTo(.108,.049)
  hole.quadraticCurveTo(.108,.065,.095,.06)
  hole.lineTo(.043,.043)
  hole.quadraticCurveTo(.032,.039,.034,.021)
  stay.holes.push(hole)
  const web=new T.ExtrudeGeometry(stay,{depth:.016,bevelThickness:.0039,bevelSize:.0031,bevelSegments:5})
  web.translate(0,0,-.008).rotateY(-Math.PI/2)
  mesh(ax,web,cast,[i*.116,.318,-.706])
  // Radial calliper bridge with a machined face and raised lettering.
  const gold=finish(0xb7a585,.287,.792)
  box(cal,gold,[i*.047,.001,.002],[.023,.115,.046],.009)
  box(cal,m.ti,[i*.059,.001,.003],[.004,.069,.029],.002)
  for(let j=0;j<6;j++){
    const y=.0091*j-.0228
    bar(cal,m.red,[i*.062,y,-.004],[i*.062,y,.009],.0029,.0027,8)
    if(j!==4)stud(cal,.065,y,-.002,.0028,m.alloy,.002,12)
  }
  for(const s of [-1,1]){
    stud(cal,.061,s*.042,.004,.0076,m.steel,.007,20)
    stud(cal,.064,s*.042,.004,.0054,m.alloy,.005,6)
    stud(cal,.0644,s*.042,.004,.0027,m.gun,.0008,6)
  }
  for(const s of [-1,1]){
    const from=[i*.129,.338+.022*s,-.682],to=[i*.129,.341+s*.054,-.58]
    const mid=[i*.129,.335+s*.033,-.647]
    bar(ax,m.ti,from,mid,.0047,.003,9)
    bar(ax,m.ti,mid,to,.003,.0043,9)
    bar(ax,m.steel,to,[i*.135,to[1],to[2]],.009,.008,16)
    bar(ax,m.alloy,[i*.135,to[1],to[2]],[i*.138,to[1],to[2]],.0067,.0067,6)
    bar(ax,m.ti,[i*.106,.335+s*.05,-.641],[i*.125,.335+s*.05,-.641],.007,.008,6)
    ring(ax,m.alloy,[i*.116,.341+s*.052,-.58],.01,.0018)
    box(cal,m.steel,[s*.018,0,-.021],[.007,.087,.036],.002)
    bar(cal,m.alloy,[-.035,s*.02,-.019],[.036,s*.02,-.019],.004)
    stud(cal,.036,s*.021,-.019,.005,m.gold,.006)
    bar(cal,m.steel,[i*.012,.046,s*.014],[i*.013,.07,s*.014],.0054,.0054,6)
    bar(cal,m.black,[i*.013,.064,s*.014],[i*.013,.073,s*.014],.0049)
  }
  fixToParent(upper)
  fixToParent(fork)
  fixToParent(cal)
}

function wheel(parent,m,tire,z,rear,sweep) {
  const o=group(parent,[0,.318,z])
  const w=rear?.105:.063,brushed=floatingDisc(sweep,rear)
  const count=m.number===8?5:m.number===64?7:6
  const forged=forging(o,m,w,count)
  const spinning=group(o)
  // Fast turns exceed the spacing between samples of the open shutter.
  // At shorter exposures resolve the actual spoke sections and shadows.
  o.userData.expose=()=>{
    forged.visible=sweep.value<.069
    spinning.visible=!forged.visible
  }
  const tyre=new T.LatheGeometry((rear?rearProfile:profile).map(p=>new T.Vector2(p.x,p.y*w)),160)
  tyre.userData.spinProfile=49
  const casing=mesh(o,tyre,tire)
  casing.rotation.z=-Math.PI*.5
  casing.customDepthMaterial=tire.userData.casing
  // Rolled edge and recessed barrel between the two bead seats.
  const rim=finish(0x191c1f,.31,.418,{side:T.DoubleSide})
  const bead=rear?.0762:.04445
  const well=[[.224,-bead-.006],[.215,-bead],[.214,-bead+.019],[.201,-bead*.49],
    [.20,bead*.49],[.214,bead-.019],[.215,bead],[.224,bead+.006]]
  mesh(o,new T.LatheGeometry(well.map(p=>new T.Vector2(...p)),144),rim).rotation.z=Math.PI*.5
  const pinstripe=finish(m.number===27?0xc7a226:m.kit.paint,.389,.477)
  for(const sign of [-1,1]){
    const d=(bead+.005)*sign
    ring(o,m.black,[d,0,0],.218,.0082)
    ring(o,pinstripe,[d+sign*.0082,0,0],.215,rear?.00157:.00173)
    const dh=sign*(w+.014)
    const disc=rear?.107:.158
    // The rear carrier shares the spindle with the chain drive.
    // Only the front wheel carries a brake disc on both sides.
    if(!rear||sign>0){
      const rotor=mesh(o,new T.RingGeometry(disc*.43,disc,144,6),brushed,[dh,0,0])
      rotor.rotation.y=sign*Math.PI/2
      bar(o,m.ti,[dh,0,0],[dh-sign*.005,0,0],disc,disc,112,true)
      bar(o,m.steel,[dh,0,0],[dh-sign*.005,0,0],disc*.77,disc*.77,112,true)
      ring(o,m.alloy,[dh,0,0],disc-.0015,.0014)
      ring(o,m.steel,[dh,0,0],disc*.77,.0017)
    }
    spokes(spinning,sweep,sign*w,.043,.217,count)
    if(!rear||sign>0){
      const radius=disc*.728
      ring(o,m.steel,[dh-sign*.003,0,0],radius,.0055)
      for(let n=0;n<(rear?6:7);n++){
        const a=n*TAU/(rear?6:7)
        const end=[dh-sign*.004,radius*Math.sin(a),radius*Math.cos(a)]
        bar(o,m.gun,[dh-sign*.008,.043*Math.sin(a-.27),.043*Math.cos(a-.27)],end,.0095,.0065,8)
        bar(o,m.ti,end,[dh+sign*.001,end[1],end[2]],.0071,.0068,16)
      }
    }
    ring(o,m.gun,[sign*bead,0,0],.211,.0044)
    bar(o,m.gun,[dh-sign*.015,0,0],[dh,0,0],.048,.052,24)
    ring(o,m.steel,[dh,0,0],.047,.004)
    if(rear){
      bar(o,m.ti,[dh-sign*.028,0,0],[dh-sign*.002,0,0],.047,.058,64)
      ring(o,m.alloy,[dh,0,0],.056,.0021)
    }
    ring(o,m.alloy,[dh+sign*.007,0,0],.031,.006)
  }
  bar(o,m.gun,[-w-.026,0,0],[w+.026,0,0],.055)
  if(!rear)weld(o)
  return o
}

// 5/8-inch pitch. Lay out both tangents of the drive loop in swingarm
// space. Travel is measured at the sprocket, not at the tyre radius.
function finalDrive(ax,rear,m,driven){
  const pitch=.015875,teeth=46,r=pitch*teeth/TAU,pinion=pitch*16/TAU
  const x=-.117
  ring(rear,m.steel,[x,0,0],r-.011,.009)
  ring(rear,m.ti,[x-.003,0,0],r-.008,.0036)
  for(let j=0;j<6;j++){
    const a=j*TAU/6
    const p=(at,d,t=0)=>[at,d*Math.sin(a+t),d*Math.cos(a+t)]
    bar(rear,m.steel,p(x,.042,-.19),p(x,r-.01),.016,.008,10)
    bar(rear,m.gold,p(x-.007,.068,-.103),p(x+.006,.068,-.103),.008,.008,6)
  }
  const top=Math.acos((pinion-r)/Math.hypot(.104,.69))
  const tilt=Math.atan2(.104,.69),lo=-top-tilt,hi=top-tilt
  const image=canvasMap(512,128,(c,w,h)=>{
    c.fillStyle='#272429';c.fillRect(0,0,w,h)
    for(let j=-1;j<=4;j++){
      const u=j*128
      c.fillStyle=j%2?'#ad8952':'#dcb260'
      c.beginPath();c.roundRect(u-49,13,226,102,48);c.fill()
      c.lineWidth=5;c.strokeStyle='#f8d998';c.stroke()
      c.fillStyle='#372f2a';c.beginPath();c.arc(u,64,33,0,TAU);c.fill()
      c.fillStyle='#c3bab1';c.beginPath();c.arc(u,64,26,0,TAU);c.fill()
      c.fillStyle='#786860';c.beginPath();c.arc(u,64,18,0,TAU);c.fill()
    }
  })
  image.wrapS=T.RepeatWrapping
  const mat=finish(0xf2eee4,.333,.49,{map:image,side:T.DoubleSide})
  const blur=mat.onBeforeCompile
  mat.onBeforeCompile=shader=>{
    blur(shader)
    shader.uniforms.rollArc=driven
    shader.fragmentShader='uniform float rollArc;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 chain=vec3(0.);
      for(int i=0;i<9;i++)
        chain+=texture2D(map,vMapUv+vec2((float(i)-4.)*.20337*rollArc,0.)).rgb;
      diffuseColor.rgb*=chain/9.;
    `)
  }
  const path=[],center=[]
  let run=0
  function link(y,z,angle,radius){
    const pt=[x,y+radius*Math.sin(angle),z+radius*Math.cos(angle)]
    if(center.length)run+=Math.hypot(pt[1]-center.at(-1)[1],pt[2]-center.at(-1)[2])
    center.push(pt)
    path.push({pt,angle,u:run/(pitch*4)})
  }
  link(.422,.016,lo,pinion)
  for(let j=0;j<=72;j++)link(.318,.706,lo+(hi-lo)*j/72,r)
  link(.422,.016,hi,pinion)
  for(const side of [-1,1]){
    const plates=grid(path.length-1,1,(b,u,v,j)=>{
      const {pt,angle,u:tex}=path[j],h=(v-.5)*.014
      b.vertex([x+.007*side,pt[1]+Math.sin(angle)*h,pt[2]+Math.cos(angle)*h],[1,1,1],tex,v)
    })
    mesh(ax,plates,mat)
  }
  for(const j of [0,center.length-2])bar(ax,m.gun,center[j],center[j+1],.007,.007,8)
  return roll=>{image.offset.x=roll*teeth/(4*TAU)%1}
}

export function superbike(parent,m) {
  const frame=group(parent)
  const roadPlane={value:new T.Vector4()},normal=new T.Vector3()
  const sweep={value:0},driven={value:0},rearDrop={value:0},frontDrop={value:0}
  const rear=wheel(parent,m,slick(roadPlane,driven,rearDrop),.706,true,driven)
  const front=wheel(parent,m,slick(roadPlane,sweep,frontDrop),-.706,false,sweep)
  const ax=group(parent),lower=group(frame)
  const black=m.black
  const cast=finish(0x1d1b1e,.282,.638,{normalMap:m.hide.normalMap,normalScale:new T.Vector2(.158,.132)})
  const guardPolymer=finish(0x111114,.332,.129,{normalMap:m.hide.normalMap,normalScale:new T.Vector2(.19,.185)})
  const carbon=finish(0x161617,.33,.3,{normalMap:m.suede.normalMap,side:T.DoubleSide})
  for(const i of [-1,1]){
    // swing arm, rearsets, inverted forks and brakes
    const s=x=>i*x
    bar(ax,m.steel,[s(.137),.313,.71],[s(.123),.483,.084],.037,.058,7)
    box(ax,m.steel,[s(.148),.326,.67],[.037,.065,.169],.009).rotation.x=.195
    bar(ax,m.ti,[s(.158),.318,.713],[s(.167),.318,.713],.034,.031,24)
    ring(ax,m.alloy,[s(.168),.318,.713],.028,.0026)
    for(const a of [-1,1]){
      bar(ax,m.chrome,[s(.15),.319+a*.02,.737],[s(.15),.319+a*.02,.765],.004,.004,6)
      bar(ax,m.ti,[s(.166),.328+a*.021,.634],[s(.17),.328+a*.021,.634],.005,.005,6)
    }
    bar(ax,m.black,[s(.126),.31,.65],[s(.112),.328,.102],.021,.038,6)
    bar(ax,m.alloy,[s(.124),.317,.706],[s(.175),.317,.706],.027,.022,6)
    bar(ax,black,[s(.174),.317,.706],[s(.177),.317,.706],.013)
    bar(frame,m.steel,[s(.123),.415,.095],[s(.18),.78,-.34],.053,.081,7)
    bar(frame,m.steel,[s(.118),.59,.108],[s(.09),.89,.54],.023)
    bar(frame,m.ti,[s(.13),.465,.079],[s(.195),.376,.31],.02)
    stoppingGear(frame,lower,m,i)
    // A split clip-on runs from the fork stanchion to the bar-end weight.
    const bars=group(frame,[i*.309,.814,-.388])
    bars.rotation.set(0,-i*.281,-i*.398,'ZYX')
    const grip=(mat,x,end,r,s=r,n=24)=>bar(bars,mat,[i*x,0,0],[i*end,0,0],r,s,n)
    grip(m.alloy,-.227,.071,.012)
    grip(m.black,-.063,.062,.016)
    grip(m.gun,-.085,-.056,.024)
    grip(m.gold,.055,.063,.018)
    grip(m.steel,.063,.086,.019,.016)
    grip(m.gold,.086,.09,.013,.011,16)
    grip(m.black,.09,.091,.006,.005,6)
    for(let j=0;j<6;j++)grip(black,.063+.003*j,.065+.003*j,.019)
    box(bars,m.gun,[-i*.08,.004,0],[.036,.054,.063],.009)
    box(bars,i>0?m.red:m.ti,[-i*.081,.03,-.002],[.021,.012,.03],.004)
    const master=[-i*.118,.016,-.044]
    bar(bars,m.steel,[-i*.135,0,-.003],master,.021,.019)
    bar(bars,m.ti,master,[-i*.069,.015,-.047],.019,.015)
    bar(bars,m.gold,[-i*.12,.032,-.044],[-i*.12,.039,-.044],.009,.008,6)
    bar(bars,m.steel,[-i*.101,.01,0],[-i*.101,.058,-.025],.006)
    const cup=(mat,y,h,r)=>bar(bars,mat,[-i*.101,y,-.025],[-i*.101,y+h,-.025],r)
    cup(m.gun,.054,.009,.019)
    cup(m.ti,.063,.024,.018)
    cup(m.gold,.064,.003,.0184)
    cup(m.black,.087,.008,.021)
    cup(m.steel,.095,.003,.017)
    tube(bars,m.gun,[[-i*.104,.063,-.025],[-i*.129,.053,-.053],[-i*.125,.033,-.055]],.004)
    tube(frame,black,[[s(.074),.812,-.438],[s(.14),.85,-.57],[s(.201),.862,-.526],[s(.214),.854,-.44]],.005)
    tube(frame,m.black,[[s(.215),.87,-.414],[s(.119),.806,-.491],[s(.134),.842,-.603],[s(.062),.925,-.574]],.0063)
    fixToParent(bars)
  }
  // The chain runs around a drilled carrier on the left side of the wheel.
  for(const q of [1,-1]){
    bar(ax,m.steel,[-.14,.317+.03*q,.715],[-.14,.392+.056*q,.423],.019,.025,8)
    bar(ax,m.steel,[-.14,.392+.056*q,.423],[-.123,.468+.014*q,.086],.026,.039,8)
    tube(ax,m.rubber,[[-.137,.35+q*.047,.713],[-.153,.371+q*.052,.531],[-.16,.452+q*.064,.349]],.0077)
  }
  const turnChain=finalDrive(ax,rear,m,driven)
  // The chain carrier and all its fasteners rotate with the rear wheel.
  weld(rear)
  // Rear calliper sits astride the rotor. Bleeder, banjo, speed pickup
  // and cable stay fixed to the dropout while the trigger ring turns.
  const brake=finish(0x94846c,.356,.693)
  box(ax,brake,[.117,.38,.626],[.058,.087,.062],.014).rotation.x=-.61
  for(const side of [-1,1]){
    const y=.38+.021*side,z=.626+.014*side
    bar(ax,m.gun,[.143,y,z],[.149,y,z],.016)
    bar(ax,brake,[.149,y,z],[.152,y,z],.014,.012)
    bar(ax,m.ti,[.152,y,z],[.154,y,z],.0064,.006,6)
    bar(ax,m.black,[.154,y,z],[.1545,y,z],.0035,.0035,6)
  }
  bar(ax,m.gold,[.135,.402,.628],[.135,.431,.628],.005,.0048,6)
  bar(ax,m.gun,[.135,.427,.628],[.135,.438,.628],.005)
  ring(rear,m.gun,[.126,0,0],.073,.0036)
  bar(ax,m.ti,[.119,.411,.635],[.119,.43,.672],.008,.005)
  bar(ax,m.black,[.124,.427,.668],[.137,.427,.668],.006)
  tube(ax,m.rubber,[[.136,.426,.668],[.14,.439,.633],[.151,.427,.585],[.161,.445,.506],[.177,.49,.373],[.173,.528,.26]],.0026)
  tube(ax,black,[[.147,.38,.589],[.148,.426,.52],[.143,.432,.392],[.155,.511,.148]],.005)
  bar(frame,black,[-.169,.444,-.032],[.169,.444,-.032],.178)
  bar(frame,m.gun,[-.184,.426,.012],[.184,.426,.012],.105)
  for(const i of [-1,1])for(let j=0;j<10;j++){
    const a=TAU*j/10,y=.426+.096*Math.sin(a),z=.012+.096*Math.cos(a)
    bar(frame,m.alloy,[i*.215,y,z],[i*.22,y,z],.005,.005,6)
  }
  bodywork(frame,m,carbon)
  const guardFinish=finish(0x10131a,.173,.37,{side:T.DoubleSide,clearcoat:.823,clearcoatRoughness:.08})
  const guardPoint=(u,v)=>{
    const q=2*u-1
    const a=(v-.5)*2.348+.149+.126*q*q*(.5-v)
    const r=.353-.018*q*q-.019*q**8
    return [q*(.083+.013*Math.sin(Math.PI*v)),.318+r*Math.cos(a),-.706-r*Math.sin(a)]
  }
  const mudguard=grid(40,58,(b,u,v)=>b.vertex(guardPoint(u,v),[1,1,1],u,v))
  mesh(lower,mudguard,guardFinish)
  for(const side of [-1,1]){
    const edge=Array.from({length:59},(_,i)=>guardPoint((side+1)/2,i/58))
    tube(lower,carbon,edge,.0021,8)
    // Lower mounting tabs follow the axle with the fork slider.
    const mount=grid(18,10,(b,u,v)=>{
      const p=guardPoint((side+1)/2,.19+u*.274)
      const y=.469+.034*u+.086*(2*u-1)**2
      const z=-.65-.144*(u-.5)
      b.vertex([p[0]*(1-v)+side*.127*v,p[1]*(1-v)+y*v,p[2]*(1-v)+z*v],[1,1,1],u,v)
    })
    mesh(lower,mount,guardFinish)
    for(const [y,z] of [[.509,-.632],[.53,-.684]]){
      bar(lower,m.steel,[side*.066,y,z],[side*.126,y,z],.011,.009,24)
      bar(lower,m.alloy,[side*.125,y,z],[side*.129,y,z],.006,.005,12)
      bar(lower,m.gun,[side*.128,y,z],[side*.13,y,z],.0025,.0025,6)
    }
  }
  // Side panels, footrests, cooling and suspension hardware.
  for(const i of [-1,1]) {
    bar(frame,m.steel,[i*.119,.398,.225],[i*.143,.704,.161],.028,.048,8)
    bar(frame,m.gun,[i*.084,.423,.163],[i*.089,.701,.248],.045,.058,8)
    tube(frame,m.rubber,[[i*.106,.47,.267],[i*.132,.56,.311],[i*.128,.698,.266],[i*.15,.673,.087]],.012)
    bar(frame,m.alloy,[i*.101,.426,.221],[i*.16,.426,.221],.017,.016,6)
    for(let j=0;j<7;j++){
      const z=.132+j*.081
      bar(ax,m.ti,[i*.142,.489-j*.024,z],[i*.165,.489-j*.024,z],.009,.009,6)
    }
    bar(ax,black,[i*.126,.296,.747],[i*.15,.296,.747],.013)
    bar(ax,m.gold,[i*.151,.296,.747],[i*.159,.296,.747],.008,.008,6)
    tube(lower,black,[[i*.095,.391,-.549],[i*.122,.483,-.535],[i*.142,.555,-.561],[i*.122,.715,-.538],[i*.109,.901,-.488]],.0055)
    tube(lower,m.steel,[[i*.093,.388,-.545],[i*.118,.422,-.532],[i*.12,.476,-.523],[i*.14,.582,-.559],[i*.129,.711,-.543]],.0033)
    bar(lower,m.gold,[i*.095,.391,-.549],[i*.106,.41,-.544],.0061,.0063,6)
    bar(lower,m.gun,[i*.091,.543,-.611],[i*.119,.543,-.611],.031,.029,9)
    bar(lower,m.alloy,[i*.115,.543,-.611],[i*.124,.543,-.611],.007,.0065,8)
    tube(frame,m.chrome,[[i*.106,.867,-.45],[i*.126,.949,-.51],[i*.187,.91,-.54]],.005)
    ring(frame,m.gun,[i*.136,.434,.087],.09,.012)
    const guard=group(frame,[i*.175,.407,.288])
    const fastener=(y,z,r,mat)=>bar(guard,mat,[i*.013,y,z],[i*.027,y,z],r,r,8)
    bar(guard,m.ti,[0,0,0],[i*.094,0,0],.017,.014,14)
    for(let j=0;j<11;j++)ring(guard,m.alloy,[i*(.047+.004*j),0,0],.014,.0012)
    bar(guard,m.steel,[i*.091,0,0],[i*.097,0,0],.014,.013,14)
    bar(guard,m.alloy,[i*.097,0,0],[i*.098,0,0],.009)
    bar(guard,m.black,[i*.098,0,0],[i*.0985,0,0],.0058,.0058,6)
    for(const q of [[0,.173,-.044],[0,.094,-.102]]) {
      bar(guard,m.ti,[0,0,0],q,.017,.022,8)
      fastener(q[1],q[2],.011,m.alloy)
      fastener(q[1],q[2],.005,m.gun)
    }
    bar(guard,m.steel,[.00,.173,-.044],[.00,.018,.11],.014,.022,6)
    bar(guard,m.steel,[0,.023,.101],[0,.003,-.022],.017,.016,8)
    bar(guard,m.alloy,[i*.02,-.011,0],[i*.02,-.028,-.156],.011,.006,8)
    bar(guard,m.gun,[i*.016,-.028,-.156],[i*.052,-.028,-.156],.01,.009,12)
    bar(guard,m.gold,[i*.008,0,0],[i*.035,0,0],.009,.01,6)
    for(let j=0;j<3;j++)fastener(.042-j*.019,.086-j*.004,.006,m.gold)
    const curve=([y,z])=>[i*(.012+.046*y),y,z]
    const upper=[[.037,-.046],[.082,.019],[.096,.124],[.081,.168]]
    const bottomEdge=[[-.007,-.045],[.005,.022],[.034,.109],[.061,.165]]
    const rail=path=>new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...curve(p))))
    const low=rail(bottomEdge),high=rail(upper)
    const plate=grid(42,9,(b,u,v)=>{
      b.vertex(low.getPoint(u).lerp(high.getPoint(u),v).toArray(),[1,1,1],u,v)
    })
    mesh(guard,plate,carbon)
    tube(guard,m.ti,bottomEdge.map(curve),.003)
    tube(guard,m.steel,upper.map(curve),.004)
    fixToParent(guard)
    // Flanged magnesium engine cover, oil filler and bolted nylon guard.
    const lathe=(center,profile,mat)=>{
      const g=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),84)
      const part=mesh(frame,g,mat,[0,...center])
      part.rotation.z=-i*Math.PI/2
    }
    const end=(mat,y,z,x,h,r,t=r,n=24)=>bar(frame,mat,[i*x,y,z],[i*(x+h),y,z],r,t,n)
    const bolt=(y,z,x)=>{
      end(cast,y,z,x-.011,.013,.011,.01,16)
      end(m.steel,y,z,x+.002,.001,.0087)
      end(m.ti,y,z,x+.003,.004,.0067,.0061,6)
      end(black,y,z,x+.007,.0005,.0031,.003,6)
    }
    const cover=.423
    lathe([cover,.046],[[.121,.152],[.124,.169],[.119,.183],[.117,.186],[.103,.189],[.098,.195],
      [.095,.205],[.09,.209],[.078,.212],[.07,.213],[.041,.216],[.029,.22],[.009,.221],[.001,.221]],cast)
    ring(frame,m.steel,[i*.205,cover,.046],.094,.0019)
    ring(frame,m.gun,[i*.209,cover,.046],.088,.0025)
    for(let j=0;j<11;j++){
      const a=TAU*(j+.14)/11,dy=Math.sin(a),dz=Math.cos(a)
      const fix=(r,x)=>[i*x,cover+r*dy,.046+r*dz]
      bar(frame,cast,fix(.12,.167),fix(.105,.198),.014,.012,9)
      bar(frame,cast,fix(.099,.198),fix(.057,.21),.0067,.0036,7)
      bolt(cover+.11*dy,.046+.11*dz,.197)
    }
    lathe([cover,.046],[[.066,.208],[.064,.213],[.058,.218],[.053,.2185],
      [.043,.219],[.039,.223],[.025,.224],[.005,.224]],guardPolymer)
    for(let j=-2;j<=2;j++){
      box(frame,cast,[i*.223,cover+.002+j*.009,.044],[.005,.004,.054-.003*j*j],.002).rotation.x=.392
    }
    const filler=group(frame,[i*.202,.486,.089])
    filler.rotation.z=-i*.89
    bar(filler,cast,[0,-.026,0],[0,.02,0],.021,.018)
    bar(filler,m.steel,[0,.02,0],[0,.024,0],.018)
    bar(filler,m.gold,[0,.024,0],[0,.031,0],.014,.013,12)
    box(filler,m.gun,[0,.031,0],[.017,.005,.005],.002)
    fixToParent(filler)
    // Crimped hose ends terminate on a pair of angled banjos.
    const oil=[[.221,.45,.139],[.244,.461,.142],[.248,.45,.135],
      [.247,.414,.091],[.239,.404,.007],[.223,.385,-.034],[.198,.347,-.08]]
    tube(frame,m.rubber,oil.map(([x,y,z])=>[x*i,y,z]),.0078,14)
    for(const id of [0,6]){
      const [x,y,z]=oil[id]
      const center=new T.Vector3(i*x,y,z)
      const aim=oil[id?5:1]
      const at=t=>center.clone().lerp(new T.Vector3(i*aim[0],aim[1],aim[2]),t).toArray()
      end(cast,y,z,x-.041,.04,.016,.013)
      end(m.steel,y,z,x-.004,.011,.014)
      end(m.gold,y,z,x+.007,.007,.009,.008,6)
      bar(frame,m.ti,at(.17),at(.67),.01,.0093,8)
      for(const j of [.24,.35,.48,.57])bar(frame,m.steel,at(j),at(j+.037),.0099,.01)
    }
    tube(frame,m.black,[[i*.17,.464,.224],[i*.215,.43,.174],[i*.117,.27,.125],[i*.112,.242,-.109],[i*.118,.355,-.203]],.011)
    tube(frame,m.steel,[[i*.16,.651,.137],[i*.159,.522,.059],[i*.217,.492,.103],[i*.216,.47,.103]],.007)
  }
  const shock=group(frame,[0,.46,.211])
  shock.rotation.x=-.37
  const topY=.46+.271*Math.cos(.37),topZ=.211-.271*Math.sin(.37)
  // A continuous spring winds between a sliding seat and two preload
  // collars. The exposed section of shaft disappears into the damper.
  const damper=group(shock),spring=group(shock)
  bar(shock,m.chrome,[0,0,0],[0,.204,0],.012)
  bar(shock,m.steel,[0,0,0],[0,.024,0],.046)
  ring(shock,m.ti,[0,.024,0],.045,.004,'y')
  bar(damper,m.gold,[0,-.156,0],[0,0,0],.031)
  for(const y of [-.048,-.038]){
    bar(damper,m.steel,[0,y,0],[0,y+.009,0],.046)
    ring(damper,m.gold,[0,y,0],.045,.002,'y')
  }
  tube(spring,finish(0xf1ac16,.24,.3),Array.from({length:137},(_,j)=>{
    const a=TAU*j/16
    return [.041*Math.cos(a),.0075+.18*j/136,.041*Math.sin(a)]
  }),.0075,10)
  weld(damper)
  weld(shock)
  // Carry the silencer past the rearset, rising over the swingarm.
  const straw=finish(0x897259,.216,.861),heat=finish(0x493b41,.228,.76)
  const sheet=canvasMap(512,256,(c,w,h)=>{
    const random=rng(6321)
    // Temper colours follow the flow from the header towards the outlet.
    const temper=c.createLinearGradient(0,h,0,0)
    for(const [s,t] of [[0,'#604444'],[.031,'#484572'],[.089,'#3377b4'],
      [.134,'#705281'],[.179,'#b17349'],[.27,'#d0b58e'],[.49,'#ded9d0'],[.614,'#d0b98e'],
      [.655,'#9b715c'],[.72,'#d8ccbb'],[.827,'#bea27a'],[.894,'#8c5c56'],
      [.961,'#46588d'],[1,'#4f7e9e']])temper.addColorStop(s,t)
    c.fillStyle=temper;c.fillRect(0,0,w,h)
    for(let j=0;j<4700;j++){
      c.fillStyle=random()<.48?'#faf4dc2b':'#32262428'
      c.fillRect(w*random(),h*random(),7+63*random(),.68)
    }
    for(let j=0;j<31;j++){
      c.fillStyle='#401c121f'
      c.beginPath();c.ellipse(random()*w,random()*h,random()*4,random()*2,random()*6,0,TAU);c.fill()
    }
  })
  const shell=finish(m.number===8?0x524a42:m.number===64?0x45494e:0xf2efeb,.265,.842,{map:sheet,anisotropy:.32,specularIntensity:.86})
  const can=group(frame,[.231,.516,.708])
  can.rotation.set(-.527,.016,0,'YXZ')
  can.scale.set(.954,.954,1.032)
  if(m.number===8){
    can.scale.set(.81,.78,.89)
    can.position.set(.229,.491,.665)
    can.rotation.x=-.49
  }else if(m.number===64){
    can.position.set(.231,.564,.765)
    can.scale.set(.89,.82,1.46)
    can.rotation.x=-.46
  }
  const cap=(m,z,length,r,end=r,open=false)=>bar(can,m,[0,0,z],[0,0,z+length],r,end,64,open)
  cap(heat,-.171,.022,.036,.042)
  cap(finish(0x495387,.226,.831),-.168,.043,.039,.052)
  // Keep the brushing continuous across the rolled sections.
  for(const [z,len,r,end] of [[-.128,.171,.052,.063],[.043,.056,.063,.071],
    [.099,.03,.071,.071],[.129,.01,.071,.069]]){
    const uv=cap(shell,z,len,r,end,true).geometry.attributes.uv
    for(let j=0;j<uv.count;j++)uv.setY(j,(z+.128+len*uv.getY(j))/.267)
  }
  cap(finish(0xcac8c2,.261,.79),.139,.013,.069,.063,true)
  for(const [z,r] of [[-.164,.041],[-.149,.048],[-.124,.053],[.031,.063],[.049,.065],[.099,.072],[.129,.072]]){
    cap(z<-.12?straw:m.steel,z,.0034,r,r,true)
    ring(can,z<-.12?heat:m.ti,[0,0,z],r,.00165,'z')
  }
  cap(finish(0x010101,1,0),.072,.002,.066)
  // A rolled stainless exit darkens progressively into the soot in the bore.
  const bore=canvasMap(512,128,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h)
    for(const [v,t] of [[0,'#d2c7bc'],[.12,'#77685d'],[.42,'#372f30'],[1,'#110f0f']])g.addColorStop(v,t)
    c.fillStyle=g;c.fillRect(0,0,w,h)
    const rand=rng(10321)
    for(let j=0;j<3100;j++){
      c.fillStyle='#130e0c3f'
      c.fillRect(w*rand(),h*rand(),.62+rand()*2,rand()**3*26)
    }
    for(let y=23;y<h;y+=10)for(let x=y%20<10?0:5;x<w;x+=10){
      c.beginPath();c.arc(x,y+1,3.6,0,TAU);c.fillStyle='#dfc6a427';c.fill()
      c.beginPath();c.arc(x,y,3.2,0,TAU);c.fillStyle='#090706ea';c.fill()
    }
  })
  cap(finish(0xc6bdad,.55,.341,{map:bore,side:T.BackSide}),.07,.081,.05,.054,true)
  cap(finish(0xc6c3ba,.268,.747,{side:T.DoubleSide}),.146,.007,.053,.061,true)
  ring(can,m.ti,[0,0,.152],.06,.0039,'z')
  for(let i=0;i<9;i++){
    const a=i*TAU/9
    const x=Math.cos(a),y=Math.sin(a)
    for(const [z,r] of [[-.113,.053],[.04,.063],[.109,.071]])bar(can,m.gold,[x*r,y*r,z],[x*(r+.0025),y*(r+.0025),z],.0028,.0024,6)
  }
  if(m.number!==27){
    const band=finish(m.kit.paint,.32,.29)
    for(const z of [.059,.073])cap(band,z,.007,.067,.068,true)
  }
  const strap=finish(0x645f59,.197,.841)
  // Safety spring over the slip joint. Loops at the two ends hook
  // into tabs welded to the header and the silencer inlet.
  for(const [z,r] of [[-.165,.041],[-.101,.054]]){
    bar(can,heat,[r,0,z],[.059,0,z],.0035,.0023,10)
  }
  const wire=Array.from({length:113},(_,i)=>{
    const a=i*TAU/8
    return [.062+.004*Math.cos(a),.004*Math.sin(a),-.154+.042*i/112]
  })
  tube(can,m.ti,[[.056,0,-.163],[.058,0,-.168],[.063,0,-.166],...wire,
    [.063,0,-.101],[.058,0,-.098],[.056,0,-.101]],.00108)
  cap(strap,-.042,.026,.059,.061,true)
  for(const z of [-.042,-.016])ring(can,m.alloy,[0,0,z],.059+(z+.042)*.082,.0013,'z')
  // The bend below the pegs meets the inlet on its own axis. Hang
  // the strap from the subframe on both sides of the twin system.
  can.updateMatrix()
  const mount=(y,z)=>new T.Vector3(0,y,z).applyMatrix4(can.matrix).toArray()
  for(const side of m.number===8?[1,-1]:[1]){
    const at=([x,y,z])=>[side*x,y,z]
    tube(frame,straw,[[.064,.221,-.294],[.095,.218,-.119],[.107,.231,-.028],
      [.111,.239,.058],[.138,.276,.181],[.17,.307,.317],[.221,.371,.456],mount(0,-.193),mount(0,-.168)].map(at),.032,24)
    const hanger=at(mount(.059,-.029))
    bar(frame,carbon,hanger,[side*.113,.708,.486],.013,.009,8)
    bar(frame,m.alloy,hanger,[side*.242,hanger[1],hanger[2]],.009,.009,12)
  }
  for(const s of [-1,1]){
    tube(frame,heat,[[.102,.239+s*.031,-.272],[.107,.231+s*.026,-.123],[.112,.228,.016]],.0189)
  }
  box(frame,black,[0,.697,.245],[.24,.108,.151],.022)
  const hugger=grid(16,18,(b,u,v)=>{
    const a=v*1.067+.433-.104*Math.cos((u-.5)*4.)
    const x=(u-.5)*.231,r=.369-x*x*3.987
    b.vertex([x,.318+r*Math.cos(a),.706-r*Math.sin(a)],[1,1,1],u,v)
  })
  mesh(ax,hugger,carbon)
  const swingFinish=finish(0x595857,.314,.701,{normalMap:m.hide.normalMap,normalScale:new T.Vector2(.082,.068)})
  const machined=finish(0xa6a398,.315,.792,{normalMap:m.hide.normalMap,normalScale:new T.Vector2(.04,.036)})
  const mark=finish(0xb21b0a,.42,.075)
  const weave=canvasMap(1024,304,(c,w,h)=>{
    c.fillStyle='#222124';c.fillRect(0,0,w,h)
    for(let i=0;i<w;i+=8)for(let j=0;j<h;j+=8){
      const cross=(i+j)%32<16
      c.fillStyle=cross?'#333236':'#18181a';c.fillRect(i,j,8,8)
      c.fillStyle='#ffffff12';c.fillRect(i,j,cross?8:1,cross?1:8)
    }
    const rand=rng(290)
    c.fillStyle='#f3eddb';c.font='italic 900 96px Arial'
    c.fillText(m.number===27?'APEX':m.number===11?'CREST':'RACING',122,174,335)
    c.fillStyle=m.kit.paint
    c.fill(new Path2D('M107 188L459 188L445 212L102 201Z M471 188L508 188L491 214L458 214Z'))
    c.fillStyle='#ded8c6';c.fillRect(548,98,193,87)
    c.fillStyle='#23242a';c.font='900 italic 53px Arial';c.fillText('R / '+m.number,560,160,173)
    c.fillStyle='#eee6c6';c.font='bold 22px Arial'
    c.fillText('FACTORY    RACING',128,247,279)
    c.fillStyle='#dfba55';c.fillRect(454,224,92,28)
    c.fillStyle='#271d19';c.fillText('SC  01',463,246,78)
    c.fillStyle='#b9c9dc';c.fillRect(581,208,122,5)
    c.fillRect(581,220,81,5)
    for(let j=0;j<3400;j++){
      c.fillStyle=rand()<.5?'#120c0854':'#f1ebe030'
      c.fillRect(rand()*w,rand()*h,1+rand()**4*11,rand()*3)
    }
  })
  const guardSkin=finish(0xebe8e3,.368,.18,{map:weave,side:T.DoubleSide,clearcoat:.524,clearcoatRoughness:.241})
  // Slots in the dropout let the rear axle slide for chain tension.
  // The track stand picks up the bobbins just forward of the spindle.
  for(const i of [-1,1]){
    const at=(x,y,z)=>[i*x,y,z]
    const stud=(mat,x,x1,y,z,r,r2=r,n=32)=>bar(ax,mat,at(x,y,z),at(x1,y,z),r,r2,n)
    loft(ax,swingFinish,[at(.134,.317,.761).concat(.023,.006),at(.139,.319,.748).concat(.025,.03),
      at(.141,.322,.696).concat(.024,.044),at(.139,.341,.647).concat(.022,.04),
      at(.14,.37,.591).concat(.021,.037),at(.14,.389,.572).concat(.02,.031)],.6,'z',48,5)
    // Milled axle slot, adjuster, torque witness and the weld toe where
    // the casting meets the box section. Dimensions in metres.
    const boss=box(ax,machined,at(.157,.332,.676),[.023,.076,.168],.009)
    boss.rotation.x=.193
    box(ax,m.gun,at(.169,.322,.7),[.003,.051,.098],.004).rotation.x=.16
    box(ax,machined,at(.171,.318,.706),[.005,.049,.061],.003)
    bar(ax,m.ti,at(.173,.325,.674),at(.173,.341,.604),.0046,.0046,16)
    for(let j=0;j<15;j++)ring(ax,m.alloy,at(.173,.329+j*.00056,.658-j*.0025),.0046,.00049,'z')
    bar(ax,machined,at(.173,.335,.635),at(.173,.337,.624),.009,.0089,6)
    for(let j=0;j<18;j++){
      const y=.31+j*.0046,z=.591+.013*Math.cos(j*.134)
      bar(ax,machined,at(.152,y,z),at(.17,y+.001,z),.006,.0046,10)
    }
    // Both sides carry the team's carbon protector. Reverse the
    // profile on the chain side so the lettering still reads forward.
    const fair=grid(32,8,(b,u,v)=>{
      const t=i===1?u:1-u
      const z=.587-.331*t+.022*v
      const y=.317+.068*t+v*(.067+.075*t)
      b.vertex(at(.171+.007*t-.006*(2*v-1)**4,y,z),[1,1,1],u,v)
    })
    mesh(ax,fair,guardSkin)
    for(const [y,z] of [[.337,.565],[.372,.548],[.459,.313]]){
      stud(m.alloy,.163,.176,y,z,.0067)
      stud(m.gun,.176,.177,y,z,.0032,.0032,6)
      bar(ax,mark,at(.177,y+.005,z),at(.177,y+.011,z),.00115)
    }
    box(ax,m.alloy,at(.168,.32,.71),[.006,.041,.062],.003)
    for(let n=0;n<8;n++){
      box(ax,m.gun,at(.1711,.344,.725-n*.006),[.0006,.002,.001],.0002)
    }
    stud(m.alloy,.022,.168,.318,.706,.022)
    stud(m.gun,.166,.176,.318,.706,.023)
    stud(m.ti,.176,.179,.318,.706,.02)
    stud(m.gold,.179,.191,.318,.706,.018,.017,6)
    stud(m.steel,.191,.194,.318,.706,.0114)
    stud(m.black,.194,.195,.318,.706,.008)
    ring(ax,m.chrome,at(.194,.318,.706),.0108,.001)
    bar(ax,mark,at(.192,.305,.712),at(.193,.298,.716),.0017)
    bar(ax,m.ti,at(.155,.329,.723),at(.155,.329,.782),.0051)
    bar(ax,m.gold,at(.155,.329,.758),at(.155,.329,.769),.0082,.0087,6)
    stud(m.alloy,.142,.177,.317,.609,.011)
    stud(m.gun,.173,.179,.317,.609,.016)
    stud(m.gun,.178,.191,.317,.609,.011,.015)
    stud(m.gold,.19,.194,.317,.609,.006,.006,6)
  }
  // Extruded flanks and a boxed bridge tie the swingarm to the rocker.
  box(ax,cast,[0,.433,.288],[.269,.138,.114],.024).rotation.x=.217
  for(const i of [-1,1]){
    loft(ax,swingFinish,[[i*.139,.36,.618,.019,.016],[i*.14,.391,.556,.026,.047],
      [i*.14,.426,.465,.028,.062],[i*.138,.471,.333,.031,.078],
      [i*.128,.475,.281,.035,.107],[i*.128,.45,.155,.037,.095],
      [i*.126,.429,.099,.035,.059]],.49,'z',36,6)
    const at=t=>[i*.113,.318+.306*Math.cos(t),.706-.306*Math.sin(t)]
    const flange=grid(38,8,(b,u,v)=>{
      const a=u*1.069+.448, h=.306-v*(.014+u*.156)
      b.vertex([i*(.113+.014*v),.318+h*Math.cos(a),.706-h*Math.sin(a)],[1,1,1],u,v)
    })
    mesh(ax,flange,carbon)
    tube(ax,m.gun,Array.from({length:32},(_,j)=>at(j*1.069/31+.448)),.0043)
    tube(ax,m.steel,[[i*.164,.419,.522],[i*.163,.477,.43],[i*.163,.516,.31],[i*.15,.521,.203]],.004)
    for(const a of [.74,1.,1.24]){
      const [,y,z]=at(a)
      bar(ax,m.ti,[i*.112,y-.057,z],[i*.131,y-.057,z],.007,.007,6)
    }
  }
  weld(can)
  if(m.number===8){
    const twin=can.clone()
    // Each side gets its own occlusion bake and per-view draw range.
    twin.traverse(part=>{if(part.isMesh)part.geometry=part.geometry.clone()})
    twin.scale.x*=-1
    twin.position.x*=-1
    twin.rotation.y*=-1
    frame.add(twin)
  }
  weld(ax);weld(lower);weld(frame)
  const vertical=new T.Vector3(0,0,1)
  const contacts={rear:new T.Vector3(),front:new T.Vector3(),slider:new T.Vector3(),pipe:new T.Vector3(),can:new T.Vector3()}
  if(m.number===8){
    contacts.leftPipe=new T.Vector3()
    contacts.leftCan=new T.Vector3()
  }
  return {frame,contacts,update(b,drift) {
    sweep.value=b.frontSpeed*b.frontRatio*shutter/.318
    driven.value=b.rearSpeed*b.rearRatio*shutter/.336
    rear.userData.expose()
    front.userData.expose()
    rear.rotation.x=(b.rearRoll+b.rearArc)/.336
    front.rotation.x=(b.frontRoll+b.frontArc)/.318
    turnChain(rear.rotation.x)

    contacts.lean=b.lean
    const angle=b.lean+Math.atan(bank(b.s,b.x)-.008*b.x)
    // Droop is limited independently by tyre contact at each axle.
    const rearY=support(angle,.105,rearProfile,contacts.rear)
    const frontY=support(angle,.063,profile,contacts.front)
    const side=bank(b.s,b.x)-.008*b.x
    const yaw=b.vx/Math.max(1,b.v)+drift
    const rearH=axleHeight(b,.706,contacts.rear,angle,yaw)-side*contacts.rear.x
    const frontH=axleHeight(b,-.706,contacts.front,angle,yaw)-side*contacts.front.x
    const road=.706*Math.sin(b.pitch)+.5*(rearH-frontH)
    const clearance=parent.position.y-.5*(frontH+rearH)
    normal.set(-Math.sin(angle),Math.cos(angle),-road/.706).applyQuaternion(parent.quaternion)
    roadPlane.value.set(normal.x,normal.y,normal.z,clearance-normal.dot(parent.position))
    // Each end follows the road until it runs out of extension. On
    // landing, the lower tyre can touch while the other is still free.
    // Project droop onto the road normal. A change in axle height
    // on the tyre shoulders pitches the frame without using fork travel.
    const up=Math.cos(angle)
    const extension=(b.heave-SAG)*up
    const pitchTravel=(.706*Math.sin(b.dive)+.5*(rearY-frontY-.018))*up
    contacts.rear.y=Math.max(0,clearance-road+extension-pitchTravel)
    contacts.front.y=Math.max(0,clearance+road+extension+pitchTravel)
    rearDrop.value=tyreDrop(b.patchRear,contacts.rear.y,true)
    frontDrop.value=tyreDrop(b.patchFront,contacts.front.y,false)
    const back=rearY-rearDrop.value/up
    const nose=frontY-frontDrop.value/up
    rear.position.y=back+(contacts.rear.y+road-clearance)/up
    front.position.y=nose+(contacts.front.y-road-clearance)/up
    frame.position.y=(back+nose)*.5-.318+b.heave
    frame.rotation.x=b.dive
    // Slide the front axle along the stanchions until the tread meets
    // the road. The fork crown and the handlebars stay with the frame.
    const c=Math.cos(b.dive),s=Math.sin(b.dive)
    const travel=(front.position.y-frame.position.y-.318*c-.706*s)/Math.cos(forkAngle+b.dive)
    lower.position.set(0,travel*Math.cos(forkAngle),travel*Math.sin(forkAngle))
    front.position.z=contacts.front.z=.318*s-.706*c+travel*Math.sin(forkAngle+b.dive)
    // The rear spindle follows a circular arc about the swingarm pivot.
    const pivotY=frame.position.y+.45*c-.095*s,pivotZ=.45*s+.095*c
    const swing=Math.asin((pivotY-rear.position.y)/Math.hypot(.132,.611))-Math.atan2(.132,.611)
    ax.rotation.x=swing
    ax.position.set(0,pivotY-.45*Math.cos(swing)+.095*Math.sin(swing),pivotZ-.45*Math.sin(swing)-.095*Math.cos(swing))
    // The upper eye stays on the frame. The lower eye follows the
    // swingarm around its pivot as the wheel extends and compresses.
    const arm=swing-b.dive,cos=Math.cos(arm),sin=Math.sin(arm)
    const y=.45+.01*cos-.116*sin,z=.095+.01*sin+.116*cos
    shock.position.set(0,y,z)
    shock.rotation.x=Math.atan2(topZ-z,topY-y)
    damper.position.y=Math.hypot(topY-y,topZ-z)
    spring.position.y=.028
    spring.scale.y=(damper.position.y-.048-.028)/.195
    rear.position.z=contacts.rear.z=pivotZ+.611*Math.cos(swing)-.132*Math.sin(swing)
    const exhaust=[contacts.pipe.set(.123,.256,.124),contacts.can.copy(can.position)]
    if(contacts.leftCan){
      contacts.leftCan.copy(can.position)
      contacts.leftCan.x*=-1
      exhaust.push(contacts.leftPipe.set(-.123,.256,.124),contacts.leftCan)
    }
    for(const part of exhaust){
      part.applyQuaternion(frame.quaternion).add(frame.position).applyAxisAngle(vertical,-angle)
      part.y+=b.air
    }
  }}
}
