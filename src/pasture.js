import * as T from 'three'
import {rng} from './math.js'
import {Batch,color} from './geometry.js'

// Dense, drooping boughs on the lower trunk give way to shorter
// upswept branches near the leader. A second, lighter stand carries
// its foliage higher, like the larches among the island's spruce.
function conifers(needles,wood,rand){
  for(let i=0;i<8;i++){
    const x=2+(i%4)*.5,y=1+(i>>2)*.5
    const p=(u,h,d)=>[x+.5*u,y+.5*h,d]
    const larch=i>=4,skirt=(larch?.466:.322)+rand()*.127
    const radius=.34+rand()*.065,n=17+Math.floor(rand()*9)
    wood.quad(p(.48,.03,0),p(.52,.03,0),p(.502,.932,0),p(.498,.932,0),color(0xb1a097),.12,1.7)
    const tint=color(larch?0xbcd4d0:0xa0bece)
    for(let j=0;j<n;j++){
      const h=skirt+(.927-skirt)*j/(n-1)
      const reach=radius*((.956-h)/(.956-skirt))**(larch?.54:.66)
      for(const side of [-1,1]){
        const span=reach*(.39+.61*rand())*(j<2?.8:1)
        const sag=span*(larch?.33:.49)*(.48+rand()-h)
        const v=h+.048*(rand()-.5)
        const depth=.003+rand()*.096
        const c=tint.clone().multiplyScalar((.38+1.14*h)*(.61+rand()*.78))
        for(let k=0;k<5;k++){
          const t=(k+.5)/5
          const u=.5+side*t*span,b=v-sag*t*(1.41-.63*t)+span*.09*(rand()-.5)
          const w=.012+span*(.49-.22*t)
          const height=(.019+.28*span)*(.64+rand()*.77)*(1.16-.68*t)
          const tip=side*height*(.11+rand()*.54),d=depth+t*.005
          needles.quad(p(u-w*.5,b-height*.51,d),p(u+w*.5,b-height*.51,d),
            p(u+w*.45+tip,b+height*.49,d),p(u-w*.45+tip,b+height*.49,d),
            c,.49,.49,(k%2)*.5+.005,(j%2)*.5+.005,c.clone().multiplyScalar(.47))
        }
      }
    }
    // Broken clumps of saplings interrupt the dark gap below a stand.
    for(let j=0;j<2;j++){
      const u=.15+.33*j+rand()*.34,h=.09+rand()*.17
      for(let k=0;k<32;k++){
        const t=rand(),v=.064+t*h,a=u+(.32-.22*t)*(rand()-.5)
        const w=.039+.051*rand(),b=v+.065+.079*rand()
        const d=-.04+rand()*.039
        const c=color(0xbcc79f).multiplyScalar((.47+.84*t)*(.68+.72*rand()))
        const q=(x,h)=>p(Math.max(.048,Math.min(.952,x)),h,d)
        needles.quad(q(a-w,v),q(a+w,v),q(a+w*.86,b),q(a-w*.86,b),
          c,.49,.49,(k%2)*.5+.005,(k%4<2?.005:.505),c.clone().multiplyScalar(.48))
      }
    }
  }
}

// Render the roadside trees without direct light. The hills use the
// same bark, branch silhouettes and scanned leaves as the nearest verge.
export function foliage(renderer,trees,hedge){
  const atlas=new T.WebGLRenderTarget(2048,1024,{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,colorSpace:T.SRGBColorSpace
  })
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,4,2,0,.1,10)
  camera.position.z=3
  const basic=map=>new T.MeshBasicMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.31})
  const wood=basic(trees[0][0].material.map),leaves=basic(trees[0][1].material.map)
  // The scans have transparent gutters. Restore the leaf colour at
  // the edges of the cutouts before making a second set of mipmaps.
  const bank=basic(hedge),b=new Batch(),rand=rng(312)
  for(const mat of [bank,leaves])mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec4 sprig=texture2D(map,vMapUv);
      diffuseColor*=vec4(sprig.rgb/max(.45,sprig.a),sprig.a);
    `)
  }
  for(let i=0;i<4;i++){
    const tile=i+2,tree=trees[i]
    for(const part of tree){
      const sample=new T.Mesh(part.geometry,part===tree[0]?wood:leaves)
      sample.scale.setScalar(i<2?.052:.046)
      if(i<2)sample.scale.y=.081
      sample.position.set(tile%4+.5,Math.floor(tile/4)+.027,0)
      scene.add(sample)
    }
  }
  // A dense bottom to the hedge, broken fans at its crown.
  for(let tile=0;tile<2;tile++){
    for(let i=0;i<280;i++){
      const v=rand()*.68,x=.5+(rand()-.5)*.86
      const y=v+.031*Math.sin(27*x+tile)
      const w=.147+rand()*.108,h=.121+rand()*.145,tilt=.09*(rand()-.5)
      const p=(d,t)=>[tile+Math.max(.037,Math.min(.963,x+d+tilt*t)),Math.max(.032,Math.min(.945,y+t*h)),i*.0004]
      const c=color(0xc5c987).multiplyScalar((.53+.76*v)*(.6+.63*rand()))
      b.quad(p(-.42*w,0),p(.42*w,0),p(.5*w,1),p(-.5*w,1),c,.49,.49,
        (i%2)*.5+.005,(i%4<2?.005:.505),c.clone().multiplyScalar(.52))
    }
  }
  const trunks=new Batch()
  conifers(b,trunks,rand)
  const leaders=new T.Mesh(trunks.geometry(),wood)
  scene.add(leaders)
  const branches=new T.Mesh(b.geometry(),bank)
  scene.add(branches)
  const before=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
  renderer.setClearAlpha(0)
  renderer.setRenderTarget(atlas)
  renderer.render(scene,camera)
  renderer.setRenderTarget(before)
  renderer.setClearAlpha(alpha)
  branches.geometry.dispose()
  leaders.geometry.dispose()
  for(const material of [bank,wood,leaves])material.dispose()
  const map=atlas.texture
  map.anisotropy=8
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true})
  mat.onBeforeCompile=shader=>{
    const varyings='varying float sunlit; varying vec2 local;\n'
    shader.vertexShader='attribute vec4 root,span; '+varyings+shader.vertexShader
    .replace('#include <beginnormal_vertex>',`
      float u=position.x,h=position.y,k=position.z;
      float tile=root.w;
      vec3 transformed=root.xyz;
      vec3 objectNormal;
      if(tile<2.){
        // Two sloping faces and a ragged crown follow the field boundary.
        vec2 along=normalize(span.xz);
        vec2 right=vec2(-along.y,along.x);
        transformed+=span.xyz*u;
        transformed.xz+=right*k*mix(.92,.37,h)+along*(u-.5)*1.72;
        transformed.y+=mix(-1.84,span.w-.21*abs(k),h);
        objectNormal=vec3(right.x*k,.85,right.y*k);
        sunlit=mix(.38,1.54,h);
      }else{
        // Three radial groups of branches share a trunk and a leaning tip.
        vec2 axis=span.xz;
        axis=.5*axis+.866025*k*vec2(-axis.y,axis.x)+.5*(1.-abs(k))*axis;
        bool pine=tile>=6.;
        vec2 lean=pine?span.xz*.043:vec2(.048,.029)*span.y;
        transformed.xz+=axis*(u-.5)+lean*h;
        transformed.y+=mix(-1.89,span.y*(pine?1.:1.-.073*abs(k)),h);
        objectNormal=vec3(axis.x*(u-.5),span.y*(.22+.49*h),axis.y*(u-.5));
        if(!pine&&k!=0.)tile+=mod(tile,2.)==0.?1.:-1.;
        sunlit=span.w*mix(.91,1.84,h);
      }
      local=.014+.972*vec2(u,h);
      if(tile>=6.){
        // Rotate through four silhouettes per species on the three planes.
        float i=tile-6.;
        vMapUv=.5+vec2(.125,.25)*(vec2(mod(i+k,4.),floor(i*.25))+local);
      }else{
        vMapUv=vec2(.25,.5)*(vec2(mod(tile,4.),floor(tile*.25))+local);
      }
    `)
    .replace('#include <begin_vertex>','')
    shader.fragmentShader=varyings+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 branch=texture2D(map,vMapUv);
        vec2 edge=abs(local-.5);
        branch.a*=1.-smoothstep(.431,.481,max(edge.x,edge.y));
        // Keep the trunk of a field tree connected to the ground
        // when the mip footprint grows wider than the trunk.
        float pixel=min(.18,fwidth(local.x));
        if(vMapUv.y>.5&&local.y<.43){
          float stem=1.-smoothstep(.007,.016+.64*pixel,edge.x);
          branch=mix(branch,vec4(.063,.038,.017,1.),stem*(1.-smoothstep(.28,.43,local.y)));
        }
        diffuseColor*=vec4(branch.rgb*sunlit/max(.44,branch.a),min(1.,branch.a*1.27));
      `)
    // The outside of a crown faces up and out on both sides of each branch.
    shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
      float faceDirection=gl_FrontFacing?1.:-1.;
      vec3 normal=normalize(vNormal);
      vec3 nonPerturbedNormal=normal;
    `)
  }
  return mat
}

// East and south in half metres from the terrain origin. The second
// point closes a hedge segment, or gives a tree type when its east is 0.
export async function fieldRows(response){
  if(!response.ok)throw Error('Could not load the Mountain Course field boundaries')
  const stream=response.body.pipeThrough(new DecompressionStream('deflate'))
  const bytes=await new Response(stream).arrayBuffer()
  if(!bytes.byteLength||bytes.byteLength%8)throw Error('Incomplete field boundaries')
  const points=new Uint16Array(bytes)
  const tiles=new Map()
  for(let i=0;i<points.length;i+=4){
    const id=(points[i]>>11)+32*(points[i+1]>>11)
    if(!tiles.has(id))tiles.set(id,[])
    tiles.get(id).push(i)
  }
  return {points,tiles}
}

// A tile carries one draw for both the hedgerows and the woodland.
// Each instance describes a boundary vector or a tree's spread and height.
export function fieldGeometry({points,tiles},col,row,west,north,height){
  const id=col+32*row,items=tiles.get(id)
  if(!items)return
  const rand=rng(7639*id+417)
  const patch=new T.InstancedBufferGeometry()
  const positions=[],index=[]
  for(const k of [-1,0,1]){
    const n=positions.length/3
    positions.push(0,0,k,1,0,k,1,1,k,0,1,k)
    index.push(n,n+1,n+2,n,n+2,n+3)
  }
  patch.setIndex(index)
  patch.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  // Enable interpolated normals. The shader bends them around each crown.
  patch.computeVertexNormals()
  const roots=new Float32Array(items.length*4),spans=new Float32Array(items.length*4)
  const box=new T.Box3(),p=new T.Vector3()
  let j=0
  for(const i of items){
    const x=west+points[i]*.5,z=north+points[i+1]*.5,y=height(x,z)
    box.expandByPoint(p.set(x,y,z))
    roots[j]=x;roots[j+1]=y;roots[j+2]=z
    if(points[i+2]){
      const u=west+points[i+2]*.5,v=north+points[i+3]*.5,h=height(u,v)
      box.expandByPoint(p.set(u,h,v))
      roots[j+3]=rand()<.5?0:1
      spans[j]=u-x;spans[j+1]=h-y;spans[j+2]=v-z
      spans[j+3]=1.39+.37*Math.sin(x*.106+z*.085)+.48*rand()
    }else{
      const type=points[i+3],pine=type===1
      const size=type===2?.34+.4*rand():pine?.95:.79
      const a=rand()*6.283,h=(12+rand()*7)*size
      const width=h*(pine?.692:1.351)*(.74+.47*rand())
      roots[j+3]=pine?6+Math.floor(rand()*8):(type===2?4:2)+(rand()<.5?0:1)
      spans[j]=width*Math.cos(a);spans[j+1]=h;spans[j+2]=width*Math.sin(a)
      spans[j+3]=(pine?.65:.83)*(.76+rand()*.57)
    }
    j+=4
  }
  patch.setAttribute('root',new T.InstancedBufferAttribute(roots,4))
  patch.setAttribute('span',new T.InstancedBufferAttribute(spans,4))
  patch.instanceCount=items.length
  patch.boundingBox=box.expandByScalar(21)
  patch.boundingSphere=box.getBoundingSphere(new T.Sphere())
  return patch
}
