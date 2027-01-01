import * as T from 'three'
import { TAU, grid, canvasMap } from './geometry.js'
import { smooth, rng, bank, grade, curvature, roadRelief } from './track.js'
import { seatLift, deepTuck } from './race.js'
import { mesh, group, finish, ball, bar, box, loft, tube, weld } from './model.js'

import {glove,gloveMaterials} from './gloves.js'
import {leather,limb,creaseBack} from './leathers.js'

// Removable film sits proud of the smoked shield. Dried spray gathers
// near its edge. Keep the sight line clear for the reflected pass.
function tearOff(glass,number){
  const rand=rng(731*number)
  const film=canvasMap(2048,768,(c,w,h)=>{
    c.fillStyle='#00cf00';c.fillRect(0,0,w,h)
    c.lineJoin='round'
    const edge=new Path2D('M160 81Q989 91 1866 81L1822 434Q1811 501 1711 525Q1237 636 1040 641Q798 650 341 542Q238 522 223 432Z')
    c.lineWidth=4;c.strokeStyle='#17ff291f';c.stroke(edge)
    c.translate(0,3);c.lineWidth=1.8;c.strokeStyle='#31f32996';c.stroke(edge)
    c.translate(0,-3)
    for(let j=0;j<1560;j++){
      const x=rand()*w,y=rand()*h
      const size=.44+rand()**6*(j<32?8.6:2.9)
      c.save();c.translate(x,y);c.rotate((x-w/2)*.00021+rand()*.52)
      c.globalAlpha=(.19+.66*rand())*(.52+.52*Math.abs(x/1024-1))
      c.fillStyle='#96f70b';c.strokeStyle='#f5ff8f';c.lineWidth=.57
      c.beginPath();c.ellipse(0,0,size,size*(.84+.51*rand()),0,0,TAU);c.fill();c.stroke()
      if(size>3){
        c.fillStyle='#c6ff44'
        for(let i=0;i<15;i++)c.fillRect((rand()-.5)*size*6,(rand()-.5)*size*5,.74+rand()*1.89,2*rand())
      }
      c.restore()
    }
    for(let i=0;i<72;i++){
      const x=rand()*w,y=rand()*h
      c.strokeStyle='#64ff7e31';c.lineWidth=.74
      c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+21,y-3,x+34+rand()*52,y-8*rand());c.stroke()
    }
  })
  film.colorSpace=T.NoColorSpace
  glass.roughnessMap=film
  const coat=glass.onBeforeCompile
  glass.onBeforeCompile=shader=>{
    coat(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 debris=texture2D(roughnessMap,vRoughnessMapUv).rgb;
      float deposit=clamp(1.48*debris.r,0.,.76);
      vec3 reflected=outgoingLight;
      outgoingLight=mix(reflected,vec3(.136,.111,.069)+.26*reflected,deposit)
        +debris.b*vec3(.46,.441,.41);
      #include <opaque_fragment>
    `)
  }
}

function helmet(o,m) {
  const head=group(o,[0,1.319,-.271])
  const shellMap=canvasMap(1536,768,(c,w,h)=>{
    const yellow=c.createLinearGradient(0,0,0,h)
    yellow.addColorStop(0,'#bed205')
    yellow.addColorStop(.29,'#d1db03')
    yellow.addColorStop(.76,'#e6e908')
    c.fillStyle=yellow;c.fillRect(0,0,w,h)
    for(const x of [0,w]){
      c.fillStyle='#14151b'
      c.fill(new Path2D(`M${x-79} 0 Q${x-87} 311 ${x-82} 768 H${x+82}Q${x+87} 311 ${x+79} 0Z`))
      for(const i of [-1,1]){
        c.save()
        c.translate(x,0);c.scale(i,1)
        c.fillStyle='#2b3032'
        c.fill(new Path2D('M91 112L103 231L101 415Q183 487 358 447L392 476Q172 524 91 440Z'))
        c.fillStyle='#f7efd6'
        c.fill(new Path2D('M104 423Q203 489 365 462L351 475Q180 503 104 438Z'))
        c.fillStyle='#121519'
        c.fill(new Path2D('M118 479Q198 526 398 488L414 536Q276 533 174 572Z'))
        c.restore()
      }
      c.fillStyle='#e5e0cb'
      c.fillRect(x-37,568,74,22)
      c.fillStyle='#22252a'
      for(let j=0;j<13;j++)c.fillRect(x-32+j*5,571,1+j%3,14)
    }
    if(m.number!==27){
      const {helmet,dark,paint,accent}=m.kit
      c.fillStyle=helmet;c.fillRect(0,0,w,h)
      // Wrap the seam at the rear of the shell. The two patterns
      // stay recognisable even with the chin down on the tank.
      for(const x of [0,w]){
        for(const i of [-1,1]){
          c.save();c.translate(x,0);c.scale(i,1)
          const band=(p,col)=>{c.fillStyle=col;c.fill(new Path2D(p))}
          if(m.number===8){
            band('M-2 765V42L246 67L524 412L221 213L82 270L105 720Z',dark)
            band('M-1 132L114 201L81 691L-1 749Z',paint)
            band('M156 270L513 466L379 513L481 569L141 452L289 412Z',paint)
            band('M128 485L405 602L372 635L123 538Z',dark)
            band('M-1 289L78 318L68 368L-1 337Z',accent)
          }else{
            band('M-2 17L413 51L523 282L199 165L330 473L-2 279Z',dark)
            band('M-2 186L209 332L130 181L522 317L333 301L372 473L-2 246Z',accent)
            band('M-2 578L371 345L557 310L364 435L-2 761Z',dark)
            band('M-2 533L188 455L-2 593Z',accent)
          }
          c.restore()
        }
      }
    }
    const primary=m.number===27?'#181921':m.kit.dark
    // Painted crown stripes taper into the rear spoiler. The small
    // inspection mark follows the curved brow of the shell.
    c.save()
    for(const side of [-1,1]){
      c.save();c.translate(768,0);c.scale(side,1)
      c.fillStyle=primary
      if(m.number===8){
        c.fill(new Path2D('M-1 0H167L102 261L120 359H-1Z M138 314L394 125L322 245Z'))
        c.fillStyle=m.kit.paint
        c.fill(new Path2D('M-1 0H113L74 247H-1Z M161 353L359 247L237 347Z'))
      }else if(m.number===64){
        c.fill(new Path2D('M105 0H492L397 224Q164 198 25 291Q104 190 225 154Z'))
        c.fillStyle=m.kit.accent
        c.fill(new Path2D('M25 305Q197 201 456 227L447 266Q202 247 25 305Z M97 320Q216 275 348 279L330 296Z'))
      }else{
        c.fill(new Path2D(m.number===11?'M62 45L91 0L198 252L148 219L202 297L114 211Z M162 374L213 341L369 265L315 316Z':'M52 0H122L228 301L197 312L125 202Z M176 375L220 317L391 284L358 305Z'))
        c.fillStyle=m.number===27?'#eeeacc':m.kit.paint
        c.fill(new Path2D('M133 49L203 176L219 250Z M243 327L407 285L359 319Z'))
      }
      c.fillStyle=primary
      c.fill(new Path2D(m.number===11?'M-1 645L160 614L208 644L261 724L169 670L-1 673Z':'M-1 663L142 587L205 612L221 662L269 672L278 684L170 670L134 635L-1 701Z'))
      c.restore()
    }
    c.translate(768,319);c.textAlign='center';c.textBaseline='middle'
    for(const [a,col] of [[1,primary],[.935,'#f4f0df'],[.852,primary]]){
      c.fillStyle=col;c.beginPath();c.ellipse(0,0,87*a,30*a,0,0,TAU);c.fill()
    }
    c.font='italic 900 35px Arial';c.fillStyle='#faf6e8'
    c.fillText(m.number===27?'APEX':m.number===11?'CREST':m.number===8?'FORGE':'TIDE',0,1,125)
    c.restore()
    const rnd=rng(827+m.number)
    for(let j=0;j<1500;j++){
      c.fillStyle=j%2?'#1d130886':'#ffffff42'
      c.fillRect(rnd()*w,rnd()*h,rnd()**6*5,rnd()**4*3)
    }
    for(let i=0;i<43;i++){
      const x=rnd()*w,y=rnd()*h
      c.fillStyle='#0e141596'
      c.beginPath();c.ellipse(x,y,2+rnd(),rnd()*2.1,rnd()*4,0,TAU);c.fill()
    }
  })
  // The colour belongs to the shell art. White decals and the
  // clear coat stay neutral on the yellow helmet too.
  const paint=finish(0xcacccc,.212,.029,{map:shellMap,specularIntensity:.36,clearcoat:.66,clearcoatRoughness:.104})
  const sections=[
    [-.108,.113,.153,-.025],[-.089,.13,.168,-.015],[-.06,.14,.171,-.009],
    [-.015,.149,.17,-.004],[.035,.15,.166,.002],[.078,.14,.154,.004],
    [.114,.123,.133,.006],[.145,.091,.103,.008],[.166,.05,.055,.009],[.173,.001,.002,.01]
  ]
  const all=[0,1,2,3].map(n=>new T.SplineCurve(sections.map((p,j)=>new T.Vector2(j,p[n]))))
  // Angle from the brow, height along the shell. Lower sections drop
  // towards the chin bar. The rubber visor gasket follows that surface.
  const shape=(a,t,d=0)=>{
    let [y,w,r,offset]=all.map(c=>c.getPoint(t).y)
    const f=Math.cos(a)
    y-=(.028+.043*f)*smooth(.33,0,t)
    return [(w+d)*Math.sin(a),y,offset-(r+d)*f]
  }
  const surface=grid(108,60,(b,u,v)=>b.vertex(shape((.5-u)*TAU,v),[1,1,1],u,v))
  mesh(head,surface,paint)
  const arc=(lo,hi,fn,n=52)=>Array.from({length:n+1},(_,j)=>fn(lo+(hi-lo)*j/n))
  const ringPath=(t,d)=>arc(-Math.PI,Math.PI,a=>shape(a,t,d),92)
  tube(head,m.black,ringPath(.013,-.002).slice(1),.0056,10,true)
  tube(head,m.gun,ringPath(.045,.001).slice(1),.0027,8,true)
  const seal=grid(88,8,(b,u,v)=>{
    const a=(.5-u)*TAU,q=shape(a,0,-.001)
    const k=1-v*.71
    b.vertex([q[0]*k,q[1]+v*.024,(q[2]+.047)*k-.047],[1,1,1],u,v)
  })
  mesh(head,seal,finish(0x121312,.59,.01,{side:T.DoubleSide}))
  // The lower seal goes behind the cheek pads. A continuous liner
  // keeps the opening dark as the wearer turns their head.
  const fleece=finish(0x171519,.931,0,{normalMap:m.suede.normalMap,normalScale:new T.Vector2(.38,.39)})
  ball(head,fleece,[0,-.098,-.013],[.104,.048,.113])
  ball(head,fleece,[0,-.125,.024],[.083,.033,.081])
  loft(head,fleece,[[0,-.145,.019,.056,.053],[0,-.118,.016,.082,.085],[0,-.09,.016,.108,.113],
    [0,-.057,.007,.107,.13]],.926,'y',48,4)
  // A flexible neck roll follows the back rim into the cheek pads.
  const neckRoll=(u,v)=>{
    const a=(u-.5)*3.66
    const [x,y,z]=shape(Math.PI+a,.022,-.0014)
    const drop=.46+.54*Math.cos(a*.914)
    const r=1+.063*Math.sin(v*Math.PI)-.214*v*v
    return [x*r,y-v*(.004+.033*drop),z*r+.009*drop*v]
  }
  const lining=finish(0x191719,.815,.015,{side:T.DoubleSide,normalMap:m.hide.normalMap,normalScale:new T.Vector2(1.139,1.121),specularIntensity:.657})
  mesh(head,grid(68,16,(b,u,v)=>b.vertex(neckRoll(u,v),[1,1,1],u,v*.197)),lining)
  for(const [v,r,mat] of [[.084,.0033,m.black],[.72,.0028,m.suede],[.952,.0052,m.suede]]){
    tube(head,mat,arc(0,1,u=>neckRoll(u,v)),r)
  }
  const visorPoint=(u,v,pad=0,inset=0)=>{
    const a=(.5-u)*2.98
    const f=Math.abs(a)/1.49
    const lo=.21+.094*f**3
    const hi=.513-.077*f**3
    // The shield curves back under the brow seal and flattens at the pivot.
    const crown=(1-f*f)*Math.sin(Math.PI*v)
    const p=shape(a,lo+(hi-lo)*v,.005+.009*crown+pad-.007*inset)
    p[2]-=(.017-.011*v)*Math.cos(a)*(1-inset)
    return p
  }
  const shield=grid(78,22,(b,u,v)=>b.vertex(visorPoint(u,v),[1,1,1],u,v))
  tearOff(m.visor,m.number)
  mesh(head,shield,m.visor).name='shield-'+m.number
  const brow=canvasMap(2048,64,(c,w,h)=>{
    c.fillStyle='#111117';c.fillRect(0,0,w,h)
    c.fillStyle=m.kit.paint;c.fillRect(0,h-5,w,5)
    c.textAlign='center';c.font='italic 900 39px Arial'
    for(const x of [468,1580]){
      c.fillStyle='#dddace';c.fillText('ROAD  RACING',x,46)
    }
    c.fillStyle=m.kit.accent;c.font='italic 900 53px Arial'
    c.fillText('Nº '+m.number,1024,51)
    for(const x of [761,1228]){
      c.fillStyle=m.kit.paint
      for(let j=0;j<3;j++)c.fillRect(x+18*j,11,11,39)
    }
  })
  mesh(head,grid(78,3,(b,u,v)=>b.vertex(visorPoint(u,.935+v*.063,.00036),[1,1,1],u,v)),
    finish(0xeee9df,.289,.027,{map:brow,side:T.DoubleSide,clearcoat:.47,clearcoatRoughness:.158}))
  const latch=visorPoint(.5,0,.003)
  box(head,m.black,latch,[.032,.011,.009],.002)
  box(head,m.ti,[0,latch[1]-.001,latch[2]-.005],[.025,.006,.002],.001)
  for(const s of [-1,1]){
    const lip=grid(18,4,(b,u,v)=>{
      const a=s*(.035+.202*u),t=.051+.052*v+.023*u
      b.vertex(shape(a,t,.0018),[1,1,1],u,v)
    })
    mesh(head,lip,finish(0x101115,.41,.063,{side:T.DoubleSide}))
    for(let k=1;k<=5;k++){
      const a=s*(.035+.033*k),t=.051+.0038*k
      bar(head,m.gun,shape(a,t,.003),shape(a,t+.052,.003),.00089)
    }
  }
  for(const v of [0,1]){
    mesh(head,grid(78,1,(b,u,t)=>b.vertex(visorPoint(v?u:1-u,v,0,t),[1,1,1],u,t)),m.black)
    tube(head,m.black,arc(0,1,u=>visorPoint(u,v)),.0031)
    tube(head,m.steel,arc(0,1,u=>visorPoint(u,v,.002)),.0011)
  }
  for(const i of [-1,1]) {
    // The shield terminates on a recessed pivot behind the temple.
    const pt=(a,t,d)=>shape(a*i,t,d)
    const hinge=pt(1.47,.379,.006)
    bar(head,m.rubber,pt(1.47,.379,-.006),hinge,.022,.0189,32)
    const pin=(r,x,mat,k)=>bar(head,mat,hinge,[hinge[0]+i*x,hinge[1],hinge[2]],r,r,k)
    pin(.018,.004,m.gun,32);pin(.011,.006,m.steel,24);pin(.007,.007,m.ti,16);pin(.003,.008,m.gun,6)
    const stud=d=>visorPoint(.5-.35*i,.347,d)
    bar(head,m.black,stud(-.001),stud(.003),.005,.004,16)
    bar(head,m.steel,stud(.003),stud(.004),.003,.003,16)
    bar(head,m.alloy,stud(.004),stud(.0055),.0021,.0021,8)
    if(i===-1){
      const pull=canvasMap(220,104,c=>{
        c.fillStyle=m.number===27?'#d63c1d':m.kit.paint;c.fillRect(0,0,220,104)
        c.fillStyle='#fff5dd';c.font='italic 900 84px Arial';c.fillText(m.number,60,82,128)
      })
      const tag=grid(16,4,(b,u,v)=>{
        const pt=visorPoint(.85+.105*u,.35,.001+.012*u*u)
        pt[1]+=(v-.5)*(.018-.004*u)+.002*u
        b.vertex(pt,[1,1,1],u,v)
      })
      mesh(head,tag,finish(0xe7e4e2,.297,.061,{map:pull,side:T.DoubleSide}))
    }
    tube(head,m.black,[pt(.87,.236,.007),pt(1.18,.272,.01),pt(1.49,.311,.005),pt(1.56,.393,.003),pt(1.31,.457,.005)],.0028)
    // Intake channels and exhaust vanes are moulded into the shell.
    tube(head,m.yellow,[pt(.86,.526,.002),pt(1.39,.536,.001),pt(1.89,.607,.002),pt(2.5,.664,.003)],.0029)
    // Paired exhaust vents sit in the low-pressure area below the spoiler.
    const port=(u,v,d)=>pt(Math.PI-.259-u*.385,.386-.043*u+v*(.087-.028*u),d)
    mesh(head,grid(21,4,(b,u,v)=>b.vertex(port(i<0?1-u:u,v,.001),[1,1,1],u,v)),m.black)
    for(const v of [0,1])tube(head,m.gun,arc(0,1,u=>port(u,v,.002),12),.0022)
    for(let j=1;j<=4;j++)bar(head,m.steel,port(j/5,0,.002),port(j/5,1,.002),.00094,.0014,6)
    // Painted air scoops follow the shell spline, including the stripes.
    // Taper the lips down into the shell on both sides of each opening.
    for(const [a0,da,t0,dt] of [[.32,.31,.528,.207],[.76,.84,.52,.139]]){
      const vent=(u,v,pad=0)=>{
        const a=a0+da*v+(.5-u)*i*(.185-.056*v)
        const t=t0+dt*v
        const lip=Math.sin(Math.PI*u)**.55*smooth(0,.16,v)*(1-smooth(.22,1,v))
        return {p:pt(a,t,.007*lip+pad-.0005),s:.5-i*a/TAU,t}
      }
      mesh(head,grid(14,24,(b,u,v)=>{
        const {p,s,t}=vent(u,v)
        b.vertex(p,[1,1,1],s,t)
      }),paint)
      mesh(head,grid(12,4,(b,u,v)=>b.vertex(vent(.092+.816*u,.034+.104*v,.00064).p,[1,1,1],u,v)),m.rubber)
      for(const u of [.34,.66])bar(head,m.gun,vent(u,.035,.0008).p,vent(u,.14,.0008).p,.00067,.00084,6)
    }
    tube(head,m.gun,[pt(1.32,.222,.001),pt(1.15,.202,.002),pt(.94,.157,.002),pt(.84,.078,.001)],.0019)
    for(const [a,t] of [[1.26,.141],[1.55,.254],[2.24,.087]]){
      const p=pt(a,t,.001)
      ball(head,m.black,p,[.006,.007,.006])
    }
    for(let j=0;j<3;j++)tube(head,m.gun,[pt(.17,.106+j*.03,.001),pt(.28,.107+j*.03,.002),pt(.329,.117+j*.03,.001)],.0019)
  }
  const spoiler=grid(48,9,(b,u,v)=>{
    const a=(u-.5)*2.14, f=1-(2*u-1)**2
    const p=shape(Math.PI-a,.493+.049*f+.038*v,.001+v*.024*f)
    b.vertex(p,[1,1,1],u,v)
  })
  mesh(head,spoiler,finish(0x161719,.22,.024,{clearcoat:1,side:T.DoubleSide}))
  tube(head,m.black,arc(-.7,.7,a=>shape(Math.PI+a,.517,.005)),.0052)
  loft(head,m.gun,[[0,.15,.079,.016,.004],[0,.161,.061,.024,.009],
    [0,.166,.028,.025,.01],[0,.166,-.004,.021,.009],[0,.159,-.039,.014,.005]],.58,'z',32,5)
  for(let j=0;j<3;j++)box(head,m.rubber,[0,.1756+.00036*j,.012+j*.006],[.026,.0028,.003],.001)
  weld(head)
  return head
}
// Two fixed-length bones with an anatomical bend direction. With the
// boot on its peg, every possible knee lies on a circle. Intersect that
// circle with the road to find where the slider can carry weight.
function joints(){
  const axis=new T.Vector3(),center=new T.Vector3(),radial=new T.Vector3()
  const along=new T.Vector3(),origin=new T.Vector3()
  let radius=0
  function bend(root,hinge,grip,upper,lower){
    origin.fromArray(root)
    axis.fromArray(grip).sub(origin)
    const span=axis.length()
    axis.divideScalar(span)
    const reach=(span*span+upper*upper-lower*lower)/(2*span)
    radius=Math.sqrt(Math.max(0,upper*upper-reach*reach))
    center.copy(origin).addScaledVector(axis,reach)
    radial.fromArray(hinge).sub(center)
    radial.addScaledVector(axis,-axis.dot(radial)).normalize()
    origin.copy(center).addScaledVector(radial,radius).toArray(hinge)
  }
  function contact(hinge,n,height){
    const gap=origin.dot(n)-height
    if(gap>0)return
    along.copy(n).addScaledVector(axis,-axis.dot(n))
    const scale=along.length()
    const cos=Math.min(1,(height-center.dot(n))/(scale*radius))
    along.divideScalar(scale)
    radial.addScaledVector(along,-along.dot(radial)).normalize()
    origin.copy(center).addScaledVector(along,cos*radius)
      .addScaledVector(radial,radius*Math.sqrt(Math.max(0,1-cos*cos))).toArray(hinge)
    radial.copy(origin).sub(center).normalize()
  }
  // A bent arm can swing around the shoulder-to-grip axis, but it
  // has to clear the padded knee. On the elbow circle a minimum
  // distance from the kneecap is a single plane constraint.
  const normal=new T.Vector3()
  function clearKnee(elbow,knee){
    normal.copy(center).sub(knee)
    const limit=normal.dot(center)+.5*(.154**2-normal.lengthSq()-radius*radius)
    contact(elbow,normal,limit)
  }
  return {bend,contact,clearKnee}
}
export function racer(frame,m) {
  const limbsIK=joints(),ground=new T.Vector3()
  const suit=leather(m,'back'),arm=leather(m,'arm'),leg=leather(m,'leg')
  const hips=group(frame,[0,.85,.259])
  const body=group(hips,[0,-.85,-.259])
  const torso=loft(body,suit,[
    [0,.772,.309,.146,.111],[0,.824,.298,.171,.171],[0,.892,.265,.175,.166],
    [0,.962,.178,.156,.201],[0,1.058,.068,.19,.248],
    [0,1.131,-.022,.214,.206],[0,1.178,-.085,.188,.147],
    [0,1.218,-.147,.118,.088],[0,1.227,-.165,.067,.037]
  ],.84,'y',88,20)
  creaseBack(torso.geometry)
  // The flexible neck warmer bridges the suit collar and the helmet
  // lining. Its top follows the base of the skull as the rider turns.
  const neck=group(body,[0,1.108,-.176])
  const upAxis=new T.Vector3(0,1,0)
  loft(neck,m.suede,[[0,.04,0,.094,.091],[0,.118,0,.083,.081],
    [0,.171,0,.081,.079],[0,.205,0,.077,.076],[0,.222,0,.052,.046]],.92,'y',52,6)
  loft(neck,m.suede,[[0,.011,0,.104,.081],[0,.053,.009,.119,.092],
    [0,.091,.01,.112,.091],[0,.131,.014,.102,.08],[0,.137,.014,.086,.069]],.964,'y',64,7)
  for(const [h,r,mat] of [[.091,.008,m.hide],[.101,.004,m.yellow],[.106,.002,m.white],[.131,.006,m.suede]]){
    tube(neck,mat,Array.from({length:60},(_,j)=>{
      const a=TAU*j/60
      return [(h<.13?.112:.102)*Math.sin(a),h+.005*Math.cos(a),.011+(h<.13?.09:.082)*Math.cos(a)]
    }),r,8,true)
  }
  weld(neck)
  const head=helmet(body,m)
  head.scale.set(.897,.926,.917)
  const worn={side:T.DoubleSide,normalMap:m.suede.normalMap,normalScale:new T.Vector2(.204,.143)}
  const backing=finish(0x24181b,.51,.09,{...worn,normalScale:new T.Vector2(.93,.71)})
  // A pale slider on a black mount. The contact face darkens as
  // the road wears through the surface and embeds bits of rubber.
  const puck=finish(0xafa893,.51,.016,worn)
  const scrape=finish(0x494239,.586,.021,{...worn,normalScale:new T.Vector2(.33,.59)})
  const bootThread=finish(0x492926,.53,.11)
  const limbs=[],cloth=gloveMaterials(m,false)
  for(const i of [-1,1]){
    const off=group(body,[i*.187,1.148,-.044])
    const armSkin=limb(frame,arm,i,'arm')
    const legSkin=limb(frame,leg,i,'leg')
    const knee=group(frame)
    // Stitch the loop panel down over the curved leather. A worn TPU
    // slider has a flat ground face and a deeper lip at its leading edge.
    const pad=group(knee)
    pad.rotation.order='ZYX'
    const boundary=(u,x,k)=>{
      const a=u*TAU,c=Math.cos(a),s=Math.sin(a)
      const round=v=>Math.sign(v)*Math.abs(v)**.81
      return [i*x*(x>0?.765:.86),.055*k*round(c),.039*k*(1.-.18*c)*round(s)-.008*c*k]
    }
    const shell=(pairs,mat)=>{
      const body=grid(72,pairs.length-1,(b,u,v,j,k)=>{
        const [x,r]=pairs[k],p=boundary(u,x,r)
        b.vertex(p,[1,1,1],.5+p[1]*6,.5+p[2]*6)
      })
      mesh(pad,body,mat)
    }
    shell([[-.079,.986],[-.053,1.147],[-.036,1.178],[-.028,1.177],[-.019,1.162],[-.012,1.096],[-.01,.89]],backing)
    shell([[-.021,.97],[-.008,1.03],[.002,1],[.014,.966],[.021,.852]],puck)
    shell([[.021,.852],[.024,.74],[.025,.69],[.0255,.618],[.027,.554],[.0277,.424],[.028,.002]],scrape)
    const edging=Array.from({length:58},(_,j)=>boundary(j/58,-.012,1.106))
    tube(pad,bootThread,edging,.0019,6,true)
    for(const angle of [.192,.276,.358]){
      tube(pad,m.gun,[-.005,.003,.013,.018].map((d,h)=>boundary(angle+h*.012,d,1.05-.043*h)),.0019)
    }
    weld(pad)
    const ankle=[i*.219,.524,.392], hand=[i*.309,.814,-.388]
    const foot=group(frame,ankle)
    // A racing boot rests on the ball of the foot. The raised heel clears
    // both the end of the silencer and the swinging arm through its travel.
    const boot=finish(0x1e1d1f,.397,.093,{normalMap:m.hide.normalMap,normalScale:new T.Vector2(.73,.56)})
    loft(foot,boot,[[0,.009,.077,.001,.001],[0,.009,.076,.027,.036],[0,.012,.063,.049,.067],[0,.005,.012,.055,.081],
      [0,.001,-.048,.057,.072],[0,-.021,-.091,.058,.056],[0,-.048,-.132,.06,.04],
      [0,-.065,-.174,.056,.031],[-i*.011,-.072,-.203,.044,.026],[-i*.015,-.076,-.22,.013,.012],[-i*.015,-.076,-.221,.001,.001]],.713,'z',64,6)
    loft(foot,m.rubber,[[0,-.041,.074,.001,.001],[0,-.043,.069,.037,.006],[0,-.051,.035,.054,.014],[0,-.063,-.041,.06,.01],
      [0,-.081,-.132,.062,.013],[-i*.005,-.09,-.19,.059,.013],[-i*.017,-.086,-.22,.034,.009]],.623)
    for(let j=0;j<9;j++){
      const z=-.163+.022*j
      box(foot,m.black,[0,-.069+.183*z,z],[.106,.005,.006],.002)
    }
    loft(foot,m.gun,[[i*.041,.037,.052,.011,.018],[i*.052,.025,.026,.009,.049],
      [i*.056,.022,-.016,.009,.056],[i*.055,.023,-.052,.007,.046],[i*.045,.018,-.106,.004,.015]],.82)
    tube(foot,m.white,[[i*.048,.063,.017],[i*.06,.065,-.026],[i*.058,.047,-.069],[i*.049,.029,-.097]],.0034)
    tube(foot,m.gun,[[i*.054,.009,.029],[i*.04,.022,.063],[0,.017,.072],[-i*.044,.018,.055]],.01)
    // Moulded external heel cup, with a stitched return under the boot.
    loft(foot,m.gun,[[0,-.013,.081,.001,.001],[0,-.014,.079,.032,.024],
      [0,-.017,.072,.043,.031],[0,-.018,.057,.052,.038],[0,-.022,.035,.055,.031]],.755,'z',48,6)
    for(const y of [-.036,-.029]){
      tube(foot,m.black,[[-.047,y+.004,.058],[-.03,y,.073],[0,y,.08],[.029,y,.074],[.046,y+.002,.058]],.0024)
    }
    tube(foot,m.ti,[[-.044,.006,.061],[-.027,.013,.076],[0,.014,.08],[.031,.013,.073],[.045,.004,.059]],.0021)
    const low=a=>[i*.065,.018+.026*Math.sin(a),-.018+.022*Math.cos(a)]
    tube(foot,m.ti,Array.from({length:36},(_,k)=>low(TAU*k/36)),.0023,8,true)
    bar(foot,m.black,[i*.056,.019,-.019],[i*.066,.019,-.019],.017)
    bar(foot,m.steel,[i*.066,.019,-.019],[i*.067,.019,-.019],.009,.009,8)
    bar(foot,m.gun,[i*.067,.019,-.019],[i*.069,.019,-.019],.007,.007,6)
    for(let j=0;j<5;j++){
      const y=.054-.0101*j,z=-.063-.014*j
      tube(foot,m.black,[[-.044,y-.021,z],[0,y,z-.008],[.045,y-.022,z]],.0055)
    }
    // Reinforced toe and replaceable scuffed alloy slider.
    tube(foot,m.gun,[[i*.049,-.037,-.105],[i*.057,-.063,-.163],[i*.036,-.071,-.207],[0,-.077,-.217]],.0103)
    tube(foot,m.alloy,[[i*.052,-.052,-.119],[i*.061,-.071,-.161],[i*.037,-.08,-.211],[0,-.08,-.221]],.0067)
    tube(foot,m.white,[[i*.046,-.019,.053],[i*.056,-.031,-.016],[i*.059,-.046,-.073],[i*.055,-.047,-.089]],.0038)
    const badge=t=>[i*.059,-.036+.016*Math.sin(t),-.114+.028*Math.cos(t)]
    tube(foot,m.white,Array.from({length:28},(_,j)=>badge(j*TAU/28)),.002,6,true)
    tube(foot,m.white,[badge(-2.3),badge(1.65),[i*.061,-.037,-.112],badge(.059)],.0028)
    const gauntlet=glove(frame,m,cloth,i,hand)
    const lever=group(frame,[i*.221,.854,-.455])
    bar(lever,m.alloy,[0,-.008,0],[0,.008,0],.009)
    tube(lever,m.steel,[[0,0,0],[i*.046,.001,-.018],[i*.081,-.006,-.013],[i*.139,-.054,.004],[i*.173,-.113,.027]],.0067,14)
    tube(lever,m.gun,[[i*.092,-.012,-.009],[i*.138,-.053,.004],[i*.171,-.112,.026]],.0071,14)
    ball(lever,m.gun,[i*.173,-.113,.027],[.01,.01,.011])
    bar(lever,m.gold,[0,.008,0],[0,.012,0],.007,.006,6)
    for(let j=0;j<3;j++)bar(lever,m.chrome,[i*(.013+j*.006),0,-.002],[i*(.014+j*.006),.007,-.002],.004)
    weld(lever)
    for(const part of [foot,knee])weld(part)
    limbs.push({i,legSkin,armSkin,knee,pad,ankle,foot,hand,off,gauntlet,lever})
  }
  const local=new T.Vector3(),slider=new T.Vector3(),jacket=new T.Matrix4()
  const vertical=new T.Vector3(0,0,1),toNeck=new T.Quaternion()
  return (b,clothStep=1,shadow=false,around=clothStep)=>{
    // Bring the knee in as the line opens. Hold the shoulders to the
    // inside a little longer while standing the bike up onto the tyre.
    const ahead=b.s+.71*b.v
    const demand=curvature(ahead)*b.v*b.v/9.81-bank(ahead)
    const release=smooth(.051,.51,Math.abs(b.lean)-Math.abs(Math.atan(demand)))
    const k=b.hips
    const upper=b.shoulders
    const breath=b.breath,tone=b.tension
    // Expand the upper leathers about the belt, leaving the pelvis seated.
    torso.scale.set(1+.013*breath,1+.016*breath,1+.01*breath)
    torso.position.y=-.013*breath
    // Rise off the saddle as the load drops. Reach forward to check
    // pitch, then flex at the knees and elbows under the landing load.
    const free=b.brace,crest=b.fold
    const flex=.068*Math.tanh(b.flex/.068),nod=b.nod
    const compression=Math.max(0,flex)
    // As load transfers rearwards, the shoulders lift. The arms yield
    // to the bumps transmitted through the bars and the chin stays low.
    const extension=(1-free)*(1-b.posture)*(1-k*k)
    const giveAtBars=free*flex
    // Standing on the pegs opens the hips, but the chest stays low over
    // the tank. Let the knees absorb the shock after the suspension loads.
    const stand=.041*free-.012*crest-.63*free*compression+b.weight
    // Keep the chest low behind the screen. Let the bike pitch beneath
    // the rider and leave room for the elbows to open on impact.
    const low=deepTuck(b)
    const rise=(m.number===8?-.13:m.number===64?-.205:-.17)+.387*b.posture+.112*free-.16*crest-.51*b.dive+.17*k*k-.87*flex-.41*nod-2.06*giveAtBars
      +extension*(.038-.104*b.tuck-.078*low+.913*b.dive)-.82*b.surge+.016*breath-.009*tone-2.38*stand+b.bend
    hips.position.x=k*.197+(upper-k)*.068
    hips.position.z=.325-.036*b.posture+.008*free-.062*crest-.024*k*k-.005*extension-.18*compression-.45*b.surge
    hips.position.y=.839+.032*b.posture+seatLift(b)+stand
    // Read the exit before the bike starts to stand up. The head
    // turns furthest, with a smaller rotation through the shoulders.
    hips.rotation.set(rise+.051*Math.abs(b.check),-upper*.164-b.gaze*.15-.096*b.check,-upper*.461,'ZXY')
    const gaze=Math.atan(grade(ahead))-b.pitch
    // The head turns towards the exit before the torso releases. As
    // drive returns, the chin comes down behind the top of the bubble.
    const tuck=extension*b.tuck
    const exit=b.gaze
    // Keep the eyes level over small course corrections. The shoulders
    // follow the tank while the neck takes up roll and pitching motion.
    const balance=extension*(b.lean-k)
    // As the shoulders fold forward, the helmet lags behind until the
    // neck takes up the difference between the two displacements.
    const give=nod*extension
    head.position.set(-.052*k+.096*exit-.101*balance+.032*b.check+.004*b.flutter,
      1.298+.004*breath-.003*tone-.001*tuck+.024*release+.016*upper*upper-.012*free+.37*flex-.52*nod+.91*giveAtBars
        +extension*(.027-.561*b.dive-.047*gaze),
      -.227-.096*upper*upper-.034*Math.abs(exit)+.012*release-extension*.076+.054*tuck+.38*give+.15*(flex-nod))
    // Look along the chord to the exit in road coordinates. Yawing in
    // the shoulder frame would turn the chin down as the bike banks.
    head.rotation.set(-.54+.028*tuck+.346*k*k+.095*rise+.498*gaze+.236*b.dive
        +extension*.083+.059*crest-.025*free-.87*nod-.706*give-.021*tone-.013*breath+.077*Math.abs(b.check)-b.chin,
      -.712*exit-.023*b.rollRate-.399*b.check+.009*b.flutter,
      -.39*b.lean+.061*b.rollRate-.054*b.check,'YXZ')
    toNeck.setFromAxisAngle(vertical,-b.lean).multiply(frame.quaternion).multiply(hips.quaternion).invert()
    head.quaternion.premultiply(toNeck)
    // The arms stiffen as the chin guard comes down towards the tank.
    // Test its front edge against the sloping crown in chassis space.
    // Extend at the shoulders and let the neck preserve the line of sight.
    local.set(0,-.17,-.162).applyQuaternion(head.quaternion).add(head.position)
      .add(body.position).applyQuaternion(hips.quaternion).add(hips.position)
    const gap=local.y-(.967+.216*(local.z+.307))
    const support=.5*(Math.hypot(gap,.018)-gap)*smooth(.18,.08,Math.abs(local.x))
    head.quaternion.premultiply(hips.quaternion)
    hips.rotation.x+=support*1.32
    head.position.y+=support*.257
    head.quaternion.premultiply(toNeck.copy(hips.quaternion).invert())
    local.set(0,-.066,.043).applyQuaternion(head.quaternion).add(head.position).sub(neck.position)
    neck.scale.y=local.length()/.207
    neck.quaternion.setFromUnitVectors(upAxis,local.normalize())
    hips.updateMatrix()
    body.updateMatrix()
    jacket.multiplyMatrices(hips.matrix,body.matrix)
    const angle=b.lean+Math.atan(bank(b.s,b.x)-.008*b.x)
    const planeX=-Math.sin(angle),up=Math.cos(angle)
    const planeY=up*Math.cos(b.dive),planeZ=-up*Math.sin(b.dive)
    for(const {i,legSkin,armSkin,knee,pad,ankle,foot,hand,off,gauntlet,lever} of limbs) {
      const inside=Math.max(0,k*i),outside=Math.max(0,-k*i)
      const open=i>0?b.legOut:0
      const leg=inside*(1-.771*release)*(1-.93*b.reachOut)+.34*open
      // Roll the inside boot around the peg. Keep the ball of the
      // foot loaded and bring the heel up as the knee opens.
      const pivot=.144*smooth(.15,.87,leg)+.143*free-.095*crest
      // Swing the boot back in the air before bringing it in over the peg.
      const sweep=i>0?b.legSweep:0
      const drop=smooth(.22,1,open)
      ankle[0]=i*(.205+.328*open)
      ankle[1]=.407+.124*Math.cos(pivot)+.104*Math.sin(pivot)+.123*open*(1-open)-.292*drop
      ankle[2]=.288+.104*Math.cos(pivot)-.124*Math.sin(pivot)-(.18+.069*open)*drop+.173*sweep
      foot.rotation.set(-.176-pivot-.136*drop-.129*sweep,-.396*open+.266*sweep,-.078*open)
      // The left boot supports the stationary machine. Keep the sole on
      // the local road plane as the fork settles, then lift onto the peg.
      if(i<0&&b.foot){
        const planted=b.foot,lift=4*planted*(1-planted)
        ankle[0]-=.116*planted+.067*lift
        ankle[2]+=-.14*planted+.088*lift
        const ground=(.122-up*frame.position.y-planeX*ankle[0]-planeZ*ankle[2])/planeY
        ankle[1]+=(ground-ankle[1])*planted
        foot.rotation.set(-.176+.09*planted-.29*lift,.16*planted,0)
      }
      foot.position.set(...ankle)
      const tuck=1-smooth(.01,.517,leg)
      const hip=[i*(.107-.012*tuck)+hips.position.x,.025+hips.position.y-.006*tuck,hips.position.z+.014*tuck]
      // No. 11 turns the knee out as he releases the front brake.
      const flare=m.number===11?.181*smooth(.43,.85,leg)*(1-b.brake):0
      const kn=[i*(.232+.484*leg-.018*free),.592+.038*tuck-.049*leg+.038*free-.38*flex,-.064+.078*leg+.127*tuck+flare]
      limbsIK.bend(hip,kn,ankle,.407,.424)
      // Rotate the wear face towards the tarmac and fold the knee in
      // under the shoulder once the slider is carrying load. Express
      // the local road plane in the sprung frame (including fork dive).
      pad.position.set(i*(.071+.003*leg-.005*tuck),-.056+.021*leg+.044*tuck,-.019-.001*tuck)
      // The knee meets the road well inside the tyre line. Follow the
      // crown and surface irregularities at the slider, just as the tyres do.
      const across=up*(kn[0]+pad.position.x)-planeX*(kn[1]+pad.position.y+frame.position.y)
      const road=inside>.23?roadRelief(b.s-kn[2],b.x+across)-.004*across*across:0
      const height=.0224+road-up*frame.position.y-b.air
      const reach=planeX*(kn[0]+pad.position.x)+planeY*(kn[1]+pad.position.y)
        +planeZ*(kn[2]+pad.position.z)-height
      const contact=smooth(.055,0,reach)*smooth(.29,.44,inside)
      const outward=.485+.52*leg-.212*tuck
      const roll=outward+contact*(Math.atan2(planeY,-i*planeX)-outward)
      const yaw=(.055+.413*tuck)*(1-contact)+contact*Math.asin(planeZ)
      pad.rotation.set(-.284-.56*tuck,i*yaw,-i*roll,'ZYX')
      if(reach<0&&inside>.23){
        ground.set(planeX,planeY,planeZ)
        limbsIK.contact(kn,ground,height-pad.position.dot(ground))
      }
      knee.position.set(...kn)
      if(i===(b.lean<0?-1:1)){
        // World contact expressed in the local road axes. The slide
        // surface sits 21.4 mm out from the centre of its mounting.
        slider.set(i*.02142,0,0).applyQuaternion(pad.quaternion).add(pad.position)
          .add(knee.position).applyQuaternion(frame.quaternion).add(frame.position)
          .applyAxisAngle(vertical,-angle)
        slider.y+=b.air-road
      }
      // The road still needs the slider position when the rival is
      // hidden. The suit has no history and can resume on any pose.
      if(!frame.parent.visible)continue
      legSkin(hip,kn,ankle,null,clothStep,shadow,around)
      const shoulder=local.copy(off.position).applyMatrix4(jacket).toArray()
      // The outside shoulder reaches around the rib cage as the rider leans.
      shoulder[0]+=i*(.104*outside+.003*breath+.003*tone)
      shoulder[1]+=.006*breath+.007*tone
      shoulder[2]-=.007*tone+.003*breath
      shoulder[1]+=(.007-.021*release)*outside-(.019+.414*compression)*extension
      shoulder[2]-=.072*outside-.031*extension
      // The outside sleeve must clear the crown of the fuel tank as
      // the rider moves across it. Tuck the inside arm by the ribs.
      const el=[i*(.339+.024*tone+.006*breath+.043*free+.07*crest+.72*flex+1.76*giveAtBars+.220*outside+extension*.091-.046*low)+k*.239,
        .782+.016*tone+.007*breath-.08*inside*(1-.87*release)+.23*rise+.067*free-.046*crest-.61*flex+(.127+.229*release)*outside-extension*.064,
        -.018-.034*inside+.006*free-.061*crest-.046*outside]
      el[0]+=i*b.reachOut*(.61+outside)
      el[1]+=b.reachOut*(.86+inside)-.016*(i>0?b.brake:0)*tone
      limbsIK.bend(shoulder,el,hand,.324,.37)
      limbsIK.clearKnee(el,knee.position)
      // A tucked elbow can skim the road once the knee has folded in.
      if(inside>.23){
        ground.set(planeX,planeY,planeZ)
        limbsIK.contact(el,ground,height+.054)
      }
      armSkin(shoulder,el,hand,jacket,clothStep,shadow,around)
      const dz=el[2]-hand[2],dx=el[0]-hand[0]
      const throttle=i>0?.268*b.gas:0
      gauntlet.rotation.set(Math.atan2(hand[1]-el[1],dz)-throttle,Math.atan2(dx,dz),-i*.224,'YXZ')
      lever.rotation.y=i>0?-.159*b.brake:.158*(1-b.clutch)
    }
    return slider
  }
}
