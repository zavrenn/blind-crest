import * as T from 'three'

// A row of vertices across the terrain is an opaque skyline for objects
// behind it. Keep the lowest elevation and farthest depth in each angular
// cell, including both sides of a boundary. The helmet and its reflection
// camera share the same eye position. Near shadow casters stay active.
export function visibility(world){
  const samples=2048, scale=samples/(2*Math.PI)
  const horizons=Array.from({length:7},()=>new Float32Array(samples))
  const parts=[]
  world.updateMatrixWorld()
  for(const obj of world.children){
    const box=new T.Box3().setFromObject(obj)
    const p=box.getCenter(new T.Vector3())
    const {min,max}=box
    parts.push({obj,x:p.x,z:p.z,y:max.y+.39,r:Math.hypot(max.x-p.x,max.z-p.z)+.72})
    // The shadow cascades and six reflection views share these static
    // bounds. Roadside strips are much longer than they are wide.
    const boxLimit=box.expandByScalar(obj.geometry.hasAttribute('joint')?1.25:.014)
    obj.intersectsFrustum=f=>f.intersectsObject(obj)&&f.intersectsBox(boxLimit)
    obj.matrixAutoUpdate=false
    obj.matrixWorldAutoUpdate=false
  }
  const rows=world.userData.ridges
  return eye=>{
    for(const buffer of horizons)buffer.fill(-Infinity)
    for(const row of rows){
      let j=0,first,prev,low,far,lastSlope,lastDistance
      for(let k=0;k<row.length;k+=3){
        const x=row[k]-eye.x,z=row[k+2]-eye.z
        const d=Math.sqrt(x*x+z*z)
        const a=Math.atan2(x,z)*scale, slope=(row[k+1]-eye.y-.31)/d
        if(k===0){j=first=Math.floor(a);prev=a;low=lastSlope=slope;far=lastDistance=d;continue}
        let end=a
        if(end-prev>samples/2)end-=samples
        if(end-prev<-samples/2)end+=samples
        const n=Math.floor(end)
        low=Math.min(slope,low)
        far=Math.max(far,d)
        if(j!==n){
          // Start the first cell at a boundary and finish the last one
          // at a boundary too. Never extrapolate past the ends of a row.
          const change=n>j?1:-1
          if(k>3&&far<3900&&far>3&&Math.abs(n-j)<samples*.19){
            const h=horizons[Math.max(0,Math.ceil(Math.log2(far/64)))]
            for(let i=j+change;i!==n;i+=change){
              const id=i&(samples-1)
              if(h[id]<low)h[id]=low
            }
            if(j!==first){
              const id=j&(samples-1)
              if(h[id]<low)h[id]=low
            }
          }
          j=Math.floor(a)
          low=Math.min(slope,lastSlope)
          far=Math.max(d,lastDistance)
        }
        prev=a
        lastSlope=slope
        lastDistance=d
      }
    }
    for(let j=1;j<horizons.length;j++){
      const h=horizons[j],prev=horizons[j-1]
      for(let i=0;i<samples;i++)if(h[i]<prev[i])h[i]=prev[i]
    }
    for(const {obj,x,z,y,r} of parts){
      obj.visible=true
      const dx=x-eye.x,dz=z-eye.z,d=Math.sqrt(dx*dx+dz*dz)
      const close=d-r
      if(close<142)continue
      const h=horizons[Math.min(6,Math.floor(Math.log2(close/64)))]
      const slope=(y-eye.y)/(y>eye.y?close:d+r)
      const mid=Math.atan2(dx,dz)*scale,id=Math.floor(mid)
      if(h[id&(samples-1)]<slope)continue
      const radius=Math.asin(r/d)*scale+1
      obj.visible=false
      for(let i=Math.floor(mid-radius);i<=mid+radius;i++){
        if(h[i&(samples-1)]<slope){obj.visible=true;break}
      }
    }
  }
}
