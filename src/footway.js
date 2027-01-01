import * as T from 'three'
import {color} from './geometry.js'
import {point,width,rng,roadRelief,setback} from './track.js'
import {kerbHeight,kerbOffset,flushPath,pathEdge,pathRise} from './verge.js'
export {footwayHeight} from './verge.js'

export function flags(maps){
  const mat=new T.MeshStandardMaterial({vertexColors:true,map:maps.broad,normalMap:maps.roadN,
    normalScale:new T.Vector2(.53,.49),roughness:.842,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.uniforms.lichen={value:maps.lichen}
    shader.uniforms.split={value:maps.damage}
    shader.fragmentShader='uniform sampler2D split,lichen;\n'+shader.fragmentShader
    .replace('#include <map_fragment>',`
      vec2 st=vMapUv;
      float pits=texture2D(split,st*.886,-.47).r;
      vec3 grit=texture2D(lichen,st*.824,-.39).rgb;
      vec3 salt=texture2D(lichen,st*2.92,-.26).rgb;
      float damp=texture2D(split,st*.368).g;
      float growth=smoothstep(.069,.265,grit.g+damp*.44);
      vec3 a=texture2D(map,st*.61).rgb;
      vec3 c=a*.45+.324*grit+.155*salt+.39*pits;
      c=mix(c,c.g*vec3(1.09,1.,.843),.67);
      c*=mix(vec3(.73,.722,.677),vec3(1.146,1.137,1.227),growth);
      diffuseColor.rgb*=c*(.583+.638*smoothstep(.016,.109,pits)+.323*damp);
    `)
  }
  return mat
}

export function pavement(b,side,start,end,from,to,flagsFrom=from){
  const random=rng(6215+start*437+side)
  const noise=()=>random()-.5
  const path=b.paving
  const shade=color(0x4f4740),black=color(0x141512)
  const height=s=>kerbHeight(s,side,from,to)
  const top=(s,d,h=0)=>point(s,side*(width(s)+d),height(s)+h)
  const open=start===from?start-.69:start,close=end===to?end+.64:end
  if(flushPath(start,side)){
    const tint=color(0xb6aea0),edge=color(0x806e5c)
    const row=s=>{
      const d=pathEdge(s,side)
      return [top(s,-.037),top(s,d,pathRise(height(s),d)),top(s,d+.067,-.128)]
    }
    let last=row(open)
    for(let s=open;s<close;){
      const t=Math.min(close,s+.64),next=row(t)
      path.quad(last[0],next[0],next[1],last[1],tint,t-s,pathEdge(s,side),s,0,edge)
      path.quad(last[1],next[1],next[2],last[2],edge,t-s,.15,s,1)
      last=next
      s=t
    }
    return
  }
  const stone=color(from===13744||from===14170?0xcead97:0xb3afa9).multiplyScalar(1.31+.59*random())
  const granite=color(0xc3c0b7).multiplyScalar(1.994)
  const iron=color(0x766f68)
  let nextDrain=start+2+random()*4
  const d0=s=>kerbOffset(s,side)
  const inner=s=>setback(s,side)+.646
  const edge=(s,i)=>{
    const d=d0(s)+.153
    return d+(inner(s)-d)*i
  }
  const post=(s,i,h)=>top(s,edge(s,i),.026*i+h)
  for(let s=open;s<close-.001;){
    let t=Math.min(close,s+.786+.337*random())
    if(close-t<.31)t=close
    if(s<flagsFrom&&flagsFrom>from&&t>flagsFrom-.29&&flagsFrom<=close)t=flagsFrom
    const bank=side<0&&s>2188&&s<2223
    const grass=bank||flagsFrom>from&&s<flagsFrom
    const worn=noise()*.017,stub=.013+.016*random()
    const tint=stone.clone().multiplyScalar((s>2094&&s<2160?1.83:1.36)*(.974+.427*noise()+.165*Math.cos(.588*s)))
    const striped=side<0?s>2171&&s<2227||s>556&&s<575||s>15188&&s<15300||s>23027&&s<23149||s>23826&&s<24934||s>25412&&s<26070||s>26285&&s<26587||
      s>27049&&s<27380||s>27702&&s<28198||s>28598&&s<29650||s>29773&&s<30395||s>30652&&s<30686||s>31078&&s<31129||s>31971&&s<32365||s>32902&&s<33465||
      s>34412&&s<34462||s>34584&&s<34694||s>34840&&s<34899||s>35100&&s<35937||s>36184&&s<36550||s>36643&&s<36772:
      (s>1088&&s<1162||s>2061&&s<2227||s>2843&&s<2943||s>4176&&s<4257||s>6060&&s<6161||
      s>9470&&s<9580||s>10020&&s<10114||s>11222&&s<11315||s>13748&&s<13932||s>14175&&s<14236||
      s>17621&&s<17816||s>19334&&s<19628||s>20193&&s<20466||s>22894&&s<23176||s>27127&&s<27238||s>27657&&s<27686||s>29632&&s<29771||s>30008&&s<30164||s>32350&&s<32438||s>32711&&s<32878)
    const paint=side>0&&s>32350&&s<32438?4.63:1.88
    const lip=granite.clone().multiplyScalar((striped?(Math.floor(s)%2?paint:.043):1)*(.93+.69*noise()+.238*Math.cos(.733*s)))
    const strike=s=>point(s,side*(width(s)+d0(s)),.001)
    const gutter=s=>point(s,side*(width(s)-.136+.049*Math.sin(s*1.2)+.057*Math.cos(.71*s+side)),.0019)
    path.quad(gutter(s),gutter(t),strike(t),strike(s),tint.clone().multiplyScalar(.647),
      t-s,.217,s,0,lip.clone().multiplyScalar(.689+.252*Math.sin(.678*s+side)))
    const far=.014
    const base=s=>point(s,side*(width(s)+d0(s)+far),-.197)
    path.quad(base(s),base(t),top(t,d0(t)+far,-.006),top(s,d0(s)+far,-.006),shade,t-s,.267,s,.49,black)
    {
      // A chipped arris changes the width of the highlight along the curb.
      let last
      for(let j=0;j<=6;j++){
        const d=j/6,u=s+.005+(t-s-.01)*d
        const gap=j===0||j===6
        const chip=.021*(random()**6)+.009*gap
        const x=d0(u)+chip*.39+noise()*.006,y=worn-.003*gap
        const back=bank?.58:.151,fall=bank?.065:0
        const slice=[[0,-height(u)-.128],[0,y-stub-chip],[.009+chip,y-.004],[stub+chip,y],[back-.012,y+fall-.001],[back,y+fall-.012],[back,grass?-.24:-.045]]
        const row=slice.map(([d,h])=>top(u,x+d,h))
        if(last)for(let k=1;k<row.length;k++){
          const c=k===2||k===5?lip.clone().multiplyScalar(1.216):lip
          path.quad(last[k-1],row[k-1],row[k],last[k],c,(t-s)/6,k===1?.177:.064,u,1+k*.05,k===1?shade:c)
        }
        last=row
      }
    }
    if(grass){
      s=t
      continue
    }
    const segments=inner(s)<1.25?1:2
    for(let j=0;j<segments;j++){
      const v=j/segments,w=(j+1)/segments
      const delta=.0045*noise()
      const tint2=tint.clone().multiplyScalar(.896+.226*noise())
      // Carry the bedding under the kerb so a chipped back edge or
      // an open joint between blocks cannot expose the soil below it.
      const bed=u=>j===0?top(u,d0(u)+far,-.024):post(u,v,-.021)
      path.quad(bed(s),bed(t),post(t,w,-.021),post(s,w,-.021),shade,t-s,.736,s,v)
      let last
      for(const [z,h] of [[s,-.014],[s+.018,0],[t-.016,.001],[t,-.014]]){
        const lo=post(z,v,delta+h),hi=post(z,w,h+delta+.006*noise())
        if(last)path.quad(last.lo,lo,hi,last.hi,tint2,z-last.z,(edge(s,w)-edge(s,v)),last.z,edge(s,v),tint)
        last={lo,hi,z}
      }
      for(const u of [flagsFrom>from?flagsFrom:open,close]){
        if(u!==s&&u!==t)continue
        path.quad(post(u,v,-.296),post(u,w,-.296),post(u,w,-.005),post(u,v,-.005),tint,.7,.246,s,v,shade)
      }
    }
    if(s>nextDrain){
      const drain=(u,d,h)=>{
        const x=side*(width(s+u)+d)
        return point(s+u,x,h+roadRelief(s+u,x))
      }
      const slat=(a,c,d,e,h,tint)=>b.trim.quad(drain(a,d,h),drain(c,d,h),drain(c,e,h),drain(a,e,h),tint)
      slat(.091,.672,-.259,.071,.0046,iron)
      slat(.111,.652,-.238,.053,.0058,black)
      for(let k=0;k<11;k++)slat(.132+k*.048,.151+k*.048,-.24,.053,.0075,iron)
      slat(.106,.665,-.103,-.084,.0079,iron)
      nextDrain+=13+random()*9
    }
    s=t
  }
}
