import * as T from 'three'
import {Batch,color,TAU} from './geometry.js'
import {point,width,heading,rng} from './track.js'
import {ground} from './landscape.js'
import {tree} from './trees.js'
import {coast,stone} from './coast.js'
import {fieldWall} from './landmarks.js'

const land=(s,x,h=0)=>point(s,x,h+ground(s,x))

// A gust travels inland. Stem bases stay planted and seed heads lean
// further than leaves. The same wave reaches the gorse a little later.
function bend(material,clock,flex,rooted=true){
  material.userData.sway=[flex,rooted]
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-sway-'+flex
  material.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer)
    shader.uniforms.windTime=clock
    // A short pressure pulse runs down the verge behind each bike.
    // Only the soft grasses bend appreciably in the slipstream.
    if(flex>=.1)shader.uniforms.wakes=clock.wakes
    shader.vertexShader='uniform float windTime; uniform vec4 wakes[4];\n'+shader.vertexShader
    .replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec2 field=position.xz;
      float front=dot(field,vec2(.83,.52))-windTime*3.7;
      float phase=.93*front+1.53*sin(.43*field.y+.114*front);
      float breeze=.58+.3*sin(phase)+.21*sin(front*2.08+.35*phase);
      float flutter=.114*sin(dot(field,vec2(4.9,3.7))-windTime*11.4+phase);
      float weight=${rooted?'fract(uv.y*2.)':'1.'};
      float travel=${flex.toFixed(3)}*weight*weight*(breeze+flutter);
      transformed+=vec3(.84*travel,-.31*travel*abs(breeze),.53*travel);
      ${flex<.1?'':`
      vec2 gust=vec2(0.);
      for(int i=0;i<4;i++){
        vec2 delta=field-wakes[i].xy;
        if(dot(delta,delta)>625.)continue;
        float speed=max(.01,length(wakes[i].zw));
        vec2 along=wakes[i].zw/speed, across=vec2(-along.y,along.x);
        float side=dot(delta,across);
        float t=-dot(delta,along)/speed-.017*abs(side);
        if(t<=0.||t>.31)continue;
        float jet=(1.-smoothstep(1.,4.,abs(side)))*pow(speed/70.,2.);
        float pulse=sin(t*17.)*(1.-smoothstep(.075,.31,t));
        gust+=jet*pulse*(.57*along+sign(side)*across);
      }
      transformed.xz+=.18*weight*weight*gust;
      transformed.y-=.073*weight*weight*dot(gust,gust);
      `}
    `)
  }
}

// Sheltered trees, rough pasture and the small tracks between farms.
// The far fields have different sizes and directions from the road.
function orchards(world,maps,{oak,bark,gorse,tufts}){
  const random=rng(5063)
  const limestone=new T.MeshStandardMaterial({map:maps.moss,normalMap:maps.mossN,
    vertexColors:true,roughness:.93,side:T.DoubleSide})
  const rock=color(0xd2d6c2).multiplyScalar(1.41),base=color(0x878675)
  for(const [s0,end,depth,groves] of [
    [1420,1665,169,[[1589,-39,4,6.2],[1637,-85,4,7.5],[1621,-116,2,4.65],[1594,-148,2,4.99]]],
    [1880,2130,153,[[2054,-84,4,6.93],[2025,-95,3,6.03]]],
    [2130,2470,217,[[2356,-220,5,8.1],[2366,-192,4,6.76],[2438,-159,4,6.91],
      [2328,-98,3,4.2],[2170,-55,2,4.16],[2325,-36,2,4.72]]]
  ]){
    const wood=new Batch(),crowns=new Batch(),grass=new Batch(),broom=new Batch(),wall=new Batch()
    for(const [s,x,count,h] of groves){
      for(let i=0;i<count;i++){
        const along=s+(i-(count-1)*.5)*3.37+random()*2.27
        const at=x+3.45*(random()-.5)
        tree(wood,crowns,land(along,at,-.59),h*(.74+.52*random()),i===0,.69)
      }
    }
    // Clumps of pale grass, heather and buttercups. Thin on ridges,
    // denser in channels, with darker undergrowth where they overlap.
    for(let i=0;i<(end-s0)*depth*.235;i++){
      const s=s0+random()*(end-s0),d=4+random()*depth
      if(d>coast(s)-.5)continue
      const band=stone(.15*s-.028*d,.119*d)+.4*stone(.052*s,.029*d)
      if(band<.069)continue
      const x=-width(s)-d
      const flowering=band>.54&&random()<.27
      const h=(.17+.31*random()+.38*band)*(flowering?1.41:1)
      const r=h*(.66+.75*random())
      const [a,b,c]=land(s,x,-.16*h)
      const hue=color(flowering?0xdcb787:0xbbbd88).lerp(color(0x8e9f64),random())
        .multiplyScalar(.86+.72*random())
      const root=hue.clone().multiplyScalar(.287)
      const seed=TAU*random()
      for(let j=0;j<3;j++){
        const dx=Math.cos(seed+j*2.1)*r,dz=Math.sin(seed+j*2.1)*r
        const variant=flowering?1+Math.floor(random()*3):Math.floor(random()*4)
        ;(flowering?broom:grass).quad([a-dx,b,c-dz],[a+dx,b,c+dz],
          [a+dx+h*.27,b+h,c+dz+h*.12],[a-dx+h*.27,b+h*.81,c-dz+h*.12],
          hue,.496,.496,.002+(variant%2)*.5,.502-(variant>>1)*.5,root)
      }
    }
    // Dry-stone returns around the crofts, with broken coping stones.
    for(const [s,x,ds,dx] of [[1571,-12,3,-32],[1603,-85,2,-32],[1605,-117,17,-4],
      [1594,-153,8,37],[2048,-80,23,-3],[2202,-54,10,27],[2331,-103,-13,63],
      [2333,-183,6,-37],[2340,-220,56,10],[2395,-209,7,44],[2425,-169,15,24]]){
      if(s<s0||s>=end)continue
      const n=Math.ceil(Math.hypot(ds,dx)*1.29)
      let prev
      for(let j=0;j<=n;j++){
        const t=j/n
        const pos=land(s+ds*t+.19*random(),x+dx*t+.17*random(),-.31)
        if(prev&&(t<.34||t>.426)){
          const [a,b,c]=pos,[e,f,g]=prev
          const height=.97+random()*.15
          const angle=Math.atan2(e-a,c-g),size=Math.hypot(e-a,c-g)+.054
          fieldWall(wall,prev,pos,height,angle,size)
          for(let k=-1;k<=1;k++){
            const t=.5+k/3
            const q=[e+(a-e)*t,f+(b-f)*t+height-.09,g+(c-g)*t]
            wall.box(q,.47+random()*.1,.16+random()*.18,size*.354,angle+.24*(random()-.5),rock,base)
          }
          if(random()<.72){
            const [a,b,c]=land(s+ds*t-.58,x+dx*t+.37,-.12)
            for(let k=0;k<4;k++){
              const l=random()*TAU,w=.54+random()*.51,m=w*Math.cos(l),n=w*Math.sin(l)
              const h=.32+random()*.76
              broom.quad([a-m,b,c-n],[a+m,b,c+n],[a+m+.24,b+h,c+n],[a-m+.17,b+h,c-n],
                color(0xb3b283),.496,.496,.002,.502,color(0x484533))
            }
          }
        }
        prev=pos
      }
    }
    wall.add(world,limestone)
    wood.add(world,bark)
    crowns.add(world,oak)
    grass.add(world,tufts)
    broom.add(world,gorse)
  }
}

// Individual flowering stems in the foreground, curved from the root.
// Scale the wind response with blade length. A short blade by the
// kerb bends through the same angle as a tall stalk on the hillside.
function verges(world,clock){
  const random=rng(91247)
  const oat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  bend(oat,clock,.135)
  const rush=color(0xc6be69),straw=color(0xfdeab1),green=color(0x798543)
  for(const [lo,hi,side,count] of [[125,175,-1,293],[520,671,1,535],[572,698,-1,505],
    [1346,1424,-1,1360],[1791,1884,1,407],[2100,2305,-1,1464],[2145,2240,1,792],
    [612,613.61,1,14],[854,857,1,12],[861,864,1,21],[868,872,1,25]]){
    const stems=new Batch()
    // Long grass leans over the white line on the crest and inside the bend.
    const apex=lo>=854&&lo<=868,crest=lo===612,roadside=crest||apex
    for(let j=0;j<count;j++){
      const s=lo+random()*(hi-lo)
      const d=roadside?.03+.072*random():lo===125?.17+random()*.11:.19+random()**1.8*3.72
      const x=side*(width(s)+d)
      const h=apex?.211+.137*random():roadside?.282+.238*random():
        (.24+.51*random())*(lo===125?.38:1)*(.79+.34*stone(s*.54,d*.65))
      const root=land(s,x,lo===125?.137:-.046)
      const leaf=green.clone().lerp(rush,random()).multiplyScalar(.66+random()*.61)
      for(let k=0;k<8;k++){
        const a=random()*TAU,c=Math.cos(a),sn=Math.sin(a)
        const seed=k<2
        const height=h*(seed?(crest?1.226-.095*c:1.13):.41+.46*random())
        const tilt=(.15+(seed?.19:roadside?.34:.71)*random())*height
        const tip=seed?leaf.clone().lerp(straw,.57+.18*c):leaf
        const flex=Math.sqrt(Math.min(1,height/.43))
        const breadth=lo===125?.46+.111*sn:crest?(seed?1.076:.49+.13*sn):apex?.68+.17*sn:1
        const p=(t,w)=>[root[0]+c*(.079+t*t*tilt)-sn*w+(roadside?-.357:.19)*height*t*t,root[1]+height*t,
          root[2]+sn*(.079+t*t*tilt)+c*w+.12*height*t*t]
        const at=(t,w)=>stems.vertex(p(t,w*breadth),leaf.clone().multiplyScalar(.35+.68*t).lerp(tip,seed?t**6:0),0,.49*t*flex)
        let i=stems.vertices.length/3
        for(const [t,w] of seed?[[0,.0028],[.55,.0024],[.79,.002],[.842,.009],[.938,.006],[1,.0004]]:
          [[0,.013],[.49,.011],[.79,.006],[1,.0004]]){
          at(t,-w);at(t,w)
          if(t)stems.index.push(i-2,i-1,i,i,i-1,i+1)
          i+=2
        }
      }
    }
    stems.add(world,oat,false)
  }
}

export function headland(world,maps,plants){
  const clock={value:0,wakes:{value:Array.from({length:4},()=>new T.Vector4())}}
  orchards(world,maps,plants)
  verges(world,clock)
  bend(plants.tufts,clock,.105)
  bend(plants.gorse,clock,.052)
  bend(plants.hedge,clock,.035)
  bend(plants.oak,clock,.032,false)
  // Keep the wind displacement in the sun pass, including the
  // alpha-tested tips. Each species shares a depth material.
  const masks=new Map()
  for(const mesh of world.children){
    const m=mesh.material
    if(!m?.userData.sway||!mesh.castShadow)continue
    if(!masks.has(m)){
      const depth=new T.MeshDepthMaterial({map:m.map,alphaTest:m.alphaTest,side:m.side})
      bend(depth,clock,...m.userData.sway)
      masks.set(m,depth)
    }
    mesh.customDepthMaterial=masks.get(m)
  }
  return r=>{
    clock.value=r.elapsed
    r.riders.forEach(({s,x,v,vx},i)=>{
      const [px,,pz]=point(s,x),a=heading(s)
      clock.wakes.value[i].set(px,pz,v*Math.sin(a)+vx*Math.cos(a),vx*Math.sin(a)-v*Math.cos(a))
    })
  }
}
