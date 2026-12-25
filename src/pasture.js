import * as T from 'three'
import {rng} from './math.js'
import {Batch,color} from './geometry.js'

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
  // A dense bottom to the hedge, broken fans at its crown. On the
  // plantation trees the shortest branches grow at the very top.
  for(let tile=0;tile<4;tile++){
    const pine=tile>1
    for(let i=0;i<280;i++){
      const v=rand()*(pine?.84:.68)
      const x=.5+(rand()-.5)*(pine?.69*(1-v):.86)
      const y=v+(pine?.043:.031*Math.sin(27*x+tile))
      const w=pine?.087+.208*(1-v):.147+rand()*.108
      const h=pine?.082+.23*(1-v):.121+rand()*.145,tilt=pine?(x-.5)*.36:.09*(rand()-.5)
      const p=(d,t)=>[tile+Math.max(.037,Math.min(.963,x+d+tilt*t)),Number(pine)+Math.max(.032,Math.min(.945,y+t*h)),i*.0004]
      const c=color(pine?0xc3d9bd:0xc5c987).multiplyScalar((.53+.76*v)*(.6+.63*rand()))
      b.quad(p(-.42*w,0),p(.42*w,0),p(.5*w,1),p(-.5*w,1),c,.49,.49,
        (i%2)*.5+.005,(i%4<2?.005:.505),c.clone().multiplyScalar(.52))
    }
  }
  const branches=new T.Mesh(b.geometry(),bank)
  scene.add(branches)
  const before=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
  renderer.setClearAlpha(0)
  renderer.setRenderTarget(atlas)
  renderer.render(scene,camera)
  renderer.setRenderTarget(before)
  renderer.setClearAlpha(alpha)
  branches.geometry.dispose()
  for(const material of [bank,wood,leaves])material.dispose()
  const map=atlas.texture
  map.anisotropy=8
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:.36,alphaToCoverage:true})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 root,span; varying float sunlit;\n'+shader.vertexShader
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
        transformed.xz+=axis*(u-.5)+vec2(.048,.029)*span.y*h;
        transformed.y+=mix(-1.89,span.y*(1.-.073*abs(k)),h);
        objectNormal=vec3(axis.x*(u-.5),span.y*(.22+.49*h),axis.y*(u-.5));
        tile+=k==0.?0.:mod(tile,2.)==0.?1.:-1.;
        sunlit=span.w*mix(.91,1.84,h);
      }
      float col=mod(tile,4.);
      vMapUv=.25*vec2(col+.014+.972*u,2.*floor(tile*.25)+.028+1.944*h);
    `)
    .replace('#include <begin_vertex>','')
    shader.fragmentShader='varying float sunlit;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec4 branch=texture2D(map,vMapUv);
        vec2 local=fract(vMapUv*vec2(4.,2.));
        vec2 edge=abs(local-.5);
        branch.a*=1.-smoothstep(.431,.481,max(edge.x,edge.y));
        // Keep the trunk of an isolated tree connected to the ground
        // when the mip footprint grows wider than the trunk.
        float pixel=min(.18,fwidth(local.x));
        if(vMapUv.x<.5&&vMapUv.y>.5&&local.y<.43){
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
      const size=type===2?.34+.4*rand():.79
      const a=rand()*6.283,h=(12+rand()*7)*size
      const width=h*(pine?.92:1.351)*(.74+.47*rand())
      roots[j+3]=(pine?6:type===2?4:2)+(rand()<.5?0:1)
      spans[j]=width*Math.cos(a);spans[j+1]=h;spans[j+2]=width*Math.sin(a)
      spans[j+3]=(pine?.56:.83)*(.76+rand()*.57)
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
