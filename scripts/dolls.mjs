import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// GLTFExporter uses the browser FileReader API even for binary output.
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}
const sphere = new T.SphereGeometry(1,24,16)
const materials = new Map()
function place(parent,obj,x,y,z) {
  parent.add(obj)
  obj.position.set(x,y,z)
  return obj
}
function bone(p,name,...xyz) {
  const b=place(p,new T.Bone(),...xyz)
  b.name=name
  return b
}
function material(c){
  if(!materials.has(c)) materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.78}))
  return materials.get(c)
}
function oval(p,c,x,y,z,w,h,d) {
  const m=place(p,new T.Mesh(sphere,material(c)),x,y,z)
  m.scale.set(w,h,d)
  return m
}
// Sweep elliptical sections along a curved lock, tapering to a pointed tip.
function lock(p,c,points,w,d,tilt=0,scalp=false){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  const pos=[],idx=[]
  const steps=scalp?36:points.length>5?64:24
  for(let i=0;i<=steps;i++){
    const t=i/steps, v=curve.getPoint(t), dir=curve.getTangent(t)
    const axis=new T.Vector3(-dir.y,dir.x,0).normalize().applyAxisAngle(dir,tilt)
    if(scalp){
      const normal=new T.Vector3(v.x/.79,(v.y-.095)/.60,(v.z+.11)/.555)
      axis.crossVectors(dir,normal).normalize()
    }
    const depth=axis.clone().cross(dir).normalize()
    const size=.003+Math.pow(Math.sin(Math.PI*Math.pow(t,.76)),.72)
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8
      pos.push(...v.clone().addScaledVector(axis,w*size*Math.cos(a)).addScaledVector(depth,d*size*Math.sin(a)).toArray())
      const k=i*16+j,l=i*16+(j+1)%16
      if(i<steps)idx.push(k,k+16,l,l,k+16,l+16)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setIndex(idx);g.computeVertexNormals()
  p.add(new T.Mesh(g,material(c)))
}
function cord(p,c,points,r){
  const curve=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
  p.add(new T.Mesh(new T.TubeGeometry(curve,24,r,8),material(c)))
}
function checks(mesh){
  const g=mesh.geometry.toNonIndexed()
  const uv=g.attributes.uv, colors=[]
  for(let i=0;i<uv.count;i+=3){
    const mean=axis=>(uv[axis](i)+uv[axis](i+1)+uv[axis](i+2))/3
    const dark=(Math.floor(mean('getX')*12)+Math.floor(mean('getY')*8))%2
    const c=new T.Color(dark?0x201e27:0x40ae79).toArray()
    colors.push(...c,...c,...c)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh.geometry=g
  mesh.material=new T.MeshStandardMaterial({vertexColors:true})
}
function tanjiro(head,hair){
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const a=i*.32
      lock(head,i%2?hair:0x812e38,[[s*.24,.81,-.24],[s*.69,.51,.2-a*.5],[s*.82,.03+a*.42,.36-a*.6],[s*1.04,.12+a*.48,.3-a*.64]],.163,.135)
    }
    const tag=place(head,new T.Group(),s*.848,-.221,.24)
    tag.rotation.z=s*.19
    oval(tag,0x502530,0,0,0,.032,.032,.032)
    const panel=place(tag,new T.Mesh(new T.BoxGeometry(.145,.314,.032),materials.get(cream)),0,-.19,0)
    place(tag,new T.Mesh(new T.BoxGeometry(.162,.335,.026),material(ink)),0,-.19,-.011)
    panel.name=s>0?'LeftEarring':'RightEarring'
    for(const x of [-.06,0,.06])cord(tag,ink,[[0,-.12,.02],[x,-.312,.02]],.004)
    oval(tag,0xc73936,0,-.12,.022,.052,.052,.01)
    oval(tag,ink,0,-.313,.023,.073,.025,.009)
  }
  // Stagger the swept crown and turn the ends out at the temples.
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const t=i/3
      lock(head,i%2?0x56212a:hair,[
        [.08,.45,.55],[s*(.37+t*.12),.62-t*.13,.48],
        [s*(.67+t*.12),.55-.45*t,.315],
        [s*(.82+.23*t),.74-.62*t,.09]],.126,.112)
    }
    lock(head,0x59232a,[[s*.24,.61,.39],[s*.63,.39,.46],[s*.734,.04,.42],[s*.64,-.2,.45]],.085,.073)
  }
  lock(head,hair,[[.14,.435,.56],[-.16,.7,.47],[-.58,.77,.25],[-.775,.93,.04]],.172,.143)
  lock(head,0x63232c,[[.06,.43,.56],[-.08,.73,.44],[-.33,.85,.18],[-.37,1.03,-.09]],.133,.124)
  lock(head,hair,[[.08,.435,.55],[.27,.78,.39],[.21,.966,.16],[.02,1.055,-.025]],.16,.132)
  lock(head,0x63232c,[[.13,.44,.54],[.44,.67,.446],[.53,.82,.145],[.47,1.028,-.1]],.137,.112)
  // Tint the tips on the swept meshes themselves to avoid intersecting highlight strips.
  for(const mesh of head.children){
    if(!mesh.isMesh||mesh.geometry===sphere||![hair,0x63232c,0x56212a,0x812e38].some(c=>materials.get(c)===mesh.material))continue
    const count=mesh.geometry.attributes.position.count
    const colors=[]
    for(let j=0;j<count;j++){
      const t=Math.floor(j/16)/(count/16-1)
      colors.push(...mesh.material.color.clone().lerp(new T.Color(0xbb4241),.66*t*t).toArray())
    }
    mesh.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    mesh.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.57})
  }
  // Project a jagged mark onto the forehead.
  const path=new T.Shape([[.23,.45],[.33,.36],[.25,.235],[.39,.282],[.46,.21],[.48,.267],[.62,.128],[.58,.29],[.41,.435],[.38,.39]].map(v=>new T.Vector2(...v)))
  const g=new T.ShapeGeometry(path)
  const v=g.attributes.position
  for(let i=0;i<v.count;i++)v.setZ(i,.075+.696*Math.sqrt(1-(v.getX(i)/.808)**2-((v.getY(i)+.04)/.68)**2))
  head.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0xa33d39,side:T.DoubleSide})))
}
function nezuko(head,hair){
  for(const s of [-1,1]){
    for(let i=0;i<6;i++){
      const a=i*.204
      const wave=Math.cos(i*2.4)
      lock(head,hair,[[s*.1,.8,-.1],[s*.68,.49,.25-a],[s*.81,-.15,.34-a],
        [s*(.907+.084*wave),-.46,.25-a],[s*(.871-.084*wave),-.79,.23-a],
        [s*(.917+.105*wave),-1.13,.22-a],[s*(.81+.187*wave),-1.37+.09*wave,.18-a]],.113,.108)
      const strand=head.children.at(-1)
      const attr=strand.geometry.attributes.position,colors=[]
      for(let j=0;j<attr.count;j++){
        const t=T.MathUtils.smoothstep(-attr.getY(j),.48,1.22)
        colors.push(...new T.Color(i%2?hair:0x57362e).lerp(new T.Color(0xf87a38),t).toArray())
      }
      strand.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      strand.material=new T.MeshStandardMaterial({vertexColors:true})
    }
    for(let i=0;i<3;i++){
      lock(head,i===1?0x422927:hair,[[-.23,.47,.49],[s*.34,.62+i*.045,.44],[s*.69,.32,.4-i*.08],[s*.765,-.36,.385]],.133,.092)
    }
    lock(head,0x492725,[[s*.41,.57,.4],[s*.689,.16,.476],[s*.755,-.16,.4],[s*.627,-.428,.424],[s*.751,-.689,.355]],.064,.054)
    cord(head,0xbd393d,[[s*.42,-.397,.724],[s*.6,-.375,.49],[s*.785,-.145,.11]],.023)
  }
  const bow=place(head,new T.Group(),.602,.45,.55)
  for(const angle of [.09,1.21]){
    const ribbon=place(bow,new T.Group(),0,0,0)
    ribbon.rotation.z=angle
    const fold=new T.Shape()
    fold.moveTo(0,0)
    fold.bezierCurveTo(.145,.128,.255,.049,.354,.108)
    fold.lineTo(.319,-.087)
    fold.bezierCurveTo(.22,-.114,.132,-.073,0,0)
    ribbon.add(new T.Mesh(new T.ExtrudeGeometry(fold,{depth:.021,bevelThickness:.009,bevelSize:.008,bevelSegments:3}),material(0xff93a4)))
    oval(ribbon,0xffc1cd,.122,.01,.032,.11,.02,.009)
  }
  oval(bow,0xe76d89,0,0,.02,.076,.078,.065)
  const bamboo=place(head,new T.Group(),0,-.398,.689)
  bamboo.rotation.z=.066
  for(const s of [-1,1]){
    oval(bamboo,0xba3946,s*.446,0,0,.053,.072,.073)
    for(const x of [.24,.4]){
      const rim=new T.Mesh(new T.TorusGeometry(.112,.009,10,40),material(0xc5bf62))
      place(bamboo,rim,x*s,0,0).rotation.y=Math.PI/2
    }
  }
  for(const [x,r,length,c] of [[0,.105,.83,0xa7ac45],...[-.4,-.238,.238,.4].map(x=>[x,.113,.032,0x71742c])]){
    const tube=new T.Mesh(new T.CylinderGeometry(r,r,length,32),new T.MeshStandardMaterial({color:c}))
    place(bamboo,tube,x,0,0).rotation.z=Math.PI/2
  }
}
// Facial landmarks share a surface so the markings remain flush at the temples.
const ease=T.MathUtils.smoothstep
const bell=(x,y,w,h)=>Math.exp(-((x/w)**2+(y/h)**2))
function jaw(y){
  return .836+.071*bell(0,y+.29,1,.233)
}
function surface(x,y){
  const depth=Math.sqrt(Math.max(0,1-(x/jaw(y))**2-((y+.07)/.67)**2))
  return .04+.685*depth+.022*bell(Math.abs(x)-.44,y+.27,.19,.13)*ease(depth,0,.38)
}
function sculptFace(head,pale){
  const geo=new T.SphereGeometry(1,176,128)
  const pos=geo.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i)*.67-.07,x=pos.getX(i)*jaw(y),z=pos.getZ(i)
    pos.setXYZ(i,x,y,z>0?surface(x,y):.04+.685*z)
    const blush=z>0?.78*bell(Math.abs(x)-.503,y+.317,.14,.082):0
    colors.push(...new T.Color(pale).lerp(new T.Color(0xff8098),blush).toArray())
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.computeVertexNormals()
  // SphereGeometry duplicates pole vertices at its UV seam.
  geo.attributes.normal.setXYZ(176,0,1,0)
  geo.attributes.normal.setXYZ(128*177,0,-1,0)
  head.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.82,emissive:0xffdfde,emissiveIntensity:.095})))
}

// Tessellate the lids and lip contours over the same non-planar surface.
function patch(head,c,sample,steps=48,rows=8){
  const g=new T.BufferGeometry(),verts=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=steps;i++){
    const [x,y,lift]=sample(T.MathUtils.clamp(i/steps,.0001,.9999),j/rows)
    verts.push(x,y,surface(x,y)+lift)
    if(i<steps&&j<rows){
      const k=j*(steps+1)+i
      idx.push(k,k+1,k+steps+1,k+1,k+steps+2,k+steps+1)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  g.setIndex(idx)
  g.computeVertexNormals()
  // At a tapered corner two edge vertices can coincide at float32 precision.
  const normals=g.attributes.normal
  for(let i=0;i<normals.count;i++){
    if(normals.getX(i)**2+normals.getY(i)**2+normals.getZ(i)**2<.01){
      const neighbor=i% (steps+1)<steps/2 ? i+1 : i-1
      normals.copyAt(i,normals,neighbor)
    }
  }
  head.add(new T.Mesh(g,new T.MeshStandardMaterial({color:c,side:T.DoubleSide,roughness:1,emissive:c,emissiveIntensity:.28})))
}
// Layer flat colour shapes directly on the curved face, like painted vinyl.
function spot(head,color,x,y,w,h,depth){
  patch(head,color,(u,v)=>{
    const a=u*2*Math.PI,r=.001+.999*v
    return [x+w*r*Math.cos(a),y+h*r*Math.sin(a),depth]
  },48,6)
}
function sculptEye(head,s){
  const x=s*.319,y=-.136
  spot(head,0x392039,x,y,.157,.186,.012)
  spot(head,0xfffaf7,x,y-.009,.147,.172,.017)
  spot(head,0x422436,x,y+.006,.132,.174,.022)
  spot(head,0xe89026,x,y-.012,.119,.146,.027)
  spot(head,0xffce45,x,y-.057,.108,.096,.032)
  spot(head,0x382036,x,y+.018,.079,.119,.037)
  spot(head,0xffffff,x-.046,y+.076,.043,.044,.042)
  spot(head,0xfffae1,x+.054,y-.073,.019,.019,.043)
  patch(head,0x823055,(u,v)=>[
    s*(.19+.25*u),.103+.038*Math.sin(Math.PI*u)+.017*u+.027*v*Math.sin(Math.PI*u),.012])
}
function sculptSmile(head){
  patch(head,0x492337,(u,v)=>{
    const t=2*u-1
    return [.105*t,-.331-(1-t*t)*(.102-.111*v),.009]
  })
  patch(head,0xf17e89,(u,v)=>{
    const t=2*u-1
    return [.077*t,-.38-(1-t*t)*(.038-.059*v),.014]
  })
}
function stripe(parent,color,points,width) {
  const path=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)))
  patch(parent,color,(u,v)=>{
    const p=path.getPoint(u),dir=path.getTangent(u)
    const w=width*(v*2-1)
    const y=p.y-w*dir.x
    const edge=jaw(y)*Math.sqrt(1-((y+.07)/.67)**2)
    const x=p.x+w*dir.y
    return [T.MathUtils.clamp(x,-edge+.005,edge-.005),y,.005]
  },60,6)
}

function akaza(hips,chest,head,hair,coat,blue){
  const pale=0xffe8df, pink=0xc64570
  oval(head,0xc73763,0,.136,-.173,.835,.73,.737)
  sculptFace(head,pale)
  stripe(head,blue,[[0,.35],[0,.142],[0,-.193]],.028)
  function lathe(parent,color,points,ratio){
    const contour=new T.SplineCurve(points.map(([r,y])=>new T.Vector2(r,y)))
    const mesh=new T.Mesh(new T.LatheGeometry(contour.getPoints(42),64),material(color))
    mesh.scale.z=ratio
    parent.add(mesh)
    return mesh
  }
  lathe(chest,coat,[[.21,-.151],[.389,-.148],[.416,-.12],[.356,.112],[.31,.272],[.19,.316]],.744).position.z=-.05
  oval(chest,coat,0,.267,-.119,.415,.119,.29)
  oval(chest,pale,0,.057,.106,.291,.316,.286)
  cord(chest,blue,[[0,.32,.311],[0,.06,.393],[0,-.154,.351]],.021)
  lathe(chest,blue,[[.29,-.237],[.397,-.23],[.427,-.191],[.402,-.141],[.31,-.134]],.826)

  oval(chest,blue,0,-.18,.365,.058,.057,.047)
  for(const s of [-1,1]){
    for(let i=0;i<3;i++){
      const y=.143-i*.103
      cord(chest,blue,[[s*.076,y,.38],[s*.16,y+.008,.344],[s*.247,y+.026,.279]],.019)
    }
    oval(chest,coat,s*.277,.076,.244,.08,.224,.089).rotation.z=-s*.15
    for(const offset of [0,.029]){
      cord(chest,offset?0x832249:0xcd4873,[
        [s*(.269+offset),.26,.305],[s*(.236+offset),.113,.33],
        [s*(.209+offset),-.045,.321],[s*(.212+offset),-.128,.289]],.009)
    }
    cord(chest,blue,[[s*.023,-.177,.37],[s*.15,-.133,.354],[s*.179,-.221,.358],[s*.048,-.196,.363]],.023)
    cord(chest,blue,[[s*.016,-.191,.365],[s*.067,-.286,.355],[s*.118,-.377,.338]],.022)
    // Blend each rounded leg into half of the waist, meeting on the centre seam.
    const leg=new T.BufferGeometry(), verts=[],indices=[]
    const contour=new T.SplineCurve([[.008,-.603],[.177,-.577],[.255,-.483],[.279,-.34],[.251,-.166],[.217,.016],[.186,.191]].map(v=>new T.Vector2(...v)))
    for(let j=0;j<=48;j++){
      const {x:r,y}=contour.getPoint(j/48)
      const waist=ease(y,-.4,-.076)
      for(let k=0;k<=64;k++){
        const a=k*Math.PI/32
        const pleat=1+.055*Math.cos(9*a+.6*y)*ease(-y,.23,.58)
        const u=(1+Math.cos(a))*.5
        const x=(1-waist)*(.265-.049*ease(y,-.41,-.175)+r*pleat*Math.cos(a))+waist*r*2*Math.sin(u*Math.PI/2)
        const z=(1-waist)*r*pleat*Math.sin(a)+waist*.301*Math.cos(u*Math.PI/2)*Math.sign(Math.sin(a))
        verts.push(s*x,y,z)
        const m=verts.length/3-1
        if(j&&k)indices.push(m-66,m-1,m,m-66,m,m-65)
      }
    }
    leg.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    leg.setIndex(s<0?indices.reverse():indices)
    leg.computeVertexNormals()
    const normals=leg.attributes.normal
    for(let j=0;j<=48;j++){
      const edge=j*65
      normals.copyAt(edge+64,normals,edge)
      if(contour.getPoint(j/48).y>=-.076){
        for(const k of [31,32,33]){
          const i=edge+k
          normals.setX(i,0)
          normals.setZ(i,k<=32?1:-1)
          normals.setY(i,0)
        }
      }
    }
    hips.add(new T.Mesh(leg,material(0xf1e6e8)))
    oval(hips,0xf5e9e8,s*.265,-.59,0,.172,.064,.176)
    oval(hips,pale,s*.265,-.688,0,.127,.147,.125)
    const foot=lathe(hips,pale,[[.001,-.881],[.138,-.879],[.163,-.863],[.163,-.791],[.127,-.735],[.029,-.71]],1.4)
    foot.position.set(s*.265,0,.053)
    for(let j=0;j<5;j++){
      const u=(j-2)/2
      oval(hips,blue,s*(.265+.122*u),-.829,.279-.052*u*u,.024,.027,.017)
    }
    for(let i=0;i<11;i++){
      const a=i*2*Math.PI/11
      oval(hips,pink,s*.265+.14*Math.cos(a),-.666,.131*Math.sin(a),.046,.046,.046)
    }
    const side=s>0?'Left':'Right'
    const upper=bone(chest,side+'UpperArm',s*.36,.14,0)
    const lower=bone(upper,side+'LowerArm',s*.2,-.24,.05)
    const hand=bone(lower,side+'Hand',s*.05,-.22,.22)
    lower.rotation.x=.69
    lower.rotation.z=s*.545
    upper.rotation.z=s*.026
    // Paint the rings directly onto the arm surface to keep the silhouette smooth.
    function armSegment(parent,axis,sections,bands){
      // Insert a pair of rings at each colour boundary, keeping the mesh indexed.
      const curve=new T.SplineCurve(sections.map(([r,y])=>new T.Vector2(r,y)))
      const rings=curve.getPoints(36)
      for(const center of bands)for(const edge of [center-.024,center+.024]){
        for(const y of [edge-.0004,edge+.0004]){
          const i=rings.findIndex(p=>p.y>y)
          const a=rings[i-1],b=rings[i]
          rings.splice(i,0,new T.Vector2(T.MathUtils.lerp(a.x,b.x,(y-a.y)/(b.y-a.y)),y))
        }
      }
      const g=new T.LatheGeometry(rings,40)
      const colors=[],v=g.attributes.position
      for(let k=0;k<v.count;k++){
        const striped=bands.some(c=>Math.abs(v.getY(k)-c)<.024)
        colors.push(...new T.Color(striped?blue:pale).toArray())
      }
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.78}))
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),axis.clone().normalize())
      parent.add(mesh)
    }
    armSegment(upper,lower.position,[ [.004,-.451],[.108,-.414],[.144,-.329],[.148,-.22],[.151,-.09],[.135,.016],[.089,.079],[.003,.103] ],[-.208,-.076])
    armSegment(lower,hand.position,[ [.015,-.414],[.112,-.363],[.139,-.276],[.145,-.107],[.143,0],[.105,.08],[.003,.124] ],[-.127])
    oval(hand,pale,0,0,.101,.153,.123,.124)
    for(let j=-1;j<=1;j++){
      const y=-.037-.012*Math.abs(j)
      oval(hand,blue,j*.077,y,.189,.05,.081,.072)

    }
    oval(hand,blue,-s*.12,.023,.17,.051,.064,.054)
    for(let j=0;j<3;j++){
      stripe(head,blue,[[s*(.217+j*.121),.452-j*.034],[s*(.152+j*.122),.21],[s*(.203+j*.117),-.083]],.024)
      stripe(head,blue,[[s*(.256+j*.094),-.179],[s*(.334+j*.13),-.377+j*.039],[s*(.44+j*.141),-.527+j*.12]],.026)
    }
    sculptEye(head,s)
  }
  sculptSmile(head)
  // Each group uses the drawing plane of its reference view. Move from the
  // underlayer at the nape to the overlapping curls on the crown.
  const dark=0xc83865,mid=0xe74677,light=0xf65d8a
  oval(head,dark,0,-.248,-.344,.681,.437,.465)
  function curl(normal,c,w,d,...points){
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    const axis=new T.Vector3(...normal),verts=[],faces=[],cols=[]
    const steps=36,sides=22
    for(let i=0;i<=steps;i++){
      const t=i/steps,v=curve.getPointAt(t),dir=curve.getTangentAt(t)
      const across=dir.clone().cross(axis).normalize()
      const out=across.clone().cross(dir).normalize()
      const r=.006+Math.sin(Math.PI*t**.77)**.75
      for(let j=0;j<sides;j++){
        const a=j*2*Math.PI/sides
        const p=v.clone().addScaledVector(across,w*r*Math.cos(a)).addScaledVector(out,d*r*Math.sin(a))
        verts.push(...p.toArray())
        const shade=.57+.43*ease(t,0,.48)+.11*Math.sin(a)-.09*ease(t,.84,1)
        cols.push(...new T.Color(c).multiplyScalar(shade).toArray())
        const k=i*sides+j,l=i*sides+(j+1)%sides
        if(i<steps)faces.push(k,k+sides,l,l,k+sides,l+sides)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(cols,3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    head.add(new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.73})))
  }
  const rear=[0,0,-1],top=[0,1,0],front=[0,0,1]
  for(const s of [-1,1]){
    const pair=(plane,c,w,d,...pts)=>curl(plane,c,w,d,...pts.map(([x,y,z])=>[s*x,y,z]))
    for(let j=0;j<4;j++){
      const x=.076+j*.179
      pair(rear,dark,.151,.098,[x,.176,-.735+x*x*.52],[x+.012,-.15,-.843+x*x*.58],
        [x+.077,-.424+x*.15,-.748+x*x*.5],[x+.04,-.696+x*x*.61,-.42+x*.24])
    }
    pair(rear,0xd13a6a,.132,.105,[.09,.152,-.83],[.326,-.081,-.919],[.376,-.325,-.801],[.299,-.512,-.656])
    pair(rear,0xd53c69,.178,.117,[.116,.45,-.642],[.46,.216,-.813],[.551,-.154,-.717],[.67,-.312,-.535])
    pair(rear,mid,.179,.126,[.027,.616,-.598],[.362,.496,-.879],[.575,.24,-.797],[.486,-.087,-.804])
    pair(rear,0xe04a74,.152,.129,[.051,.609,-.683],[.243,.378,-.959],[.293,.039,-.934],[.149,-.176,-.885])
    pair(rear,mid,.124,.102,[.321,.578,-.549],[.643,.449,-.687],[.795,.191,-.55],[.947,.19,-.325])
    const side=[s,0,0]
    pair(side,0xd33a68,.126,.105,[.693,.307,.162],[.842,.077,.101],[.827,-.147,-.04],[.756,-.265,.074])
    pair(side,dark,.147,.118,[.751,.157,.063],[.86,-.037,-.245],[.783,-.26,-.382],[.688,-.487,-.261])
    pair(side,0xd74270,.15,.112,[.727,.412,.101],[.884,.115,-.08],[.924,-.053,-.355],[.975,.011,-.565])
    pair(side,mid,.174,.118,[.641,.531,.17],[.879,.381,-.085],[.968,.215,-.363],[1.037,.308,-.569])
    pair(side,0xe44b7c,.121,.113,[.469,.634,.147],[.69,.597,-.226],[.723,.461,-.496],[.574,.279,-.724])
    pair(side,light,.107,.099,[.354,.658,.195],[.617,.696,-.003],[.672,.705,-.296],[.54,.832,-.473])
    pair(top,0xe74978,.165,.118,[.006,.858,-.18],[.274,.836,-.416],[.467,.697,-.559],[.48,.556,-.794])
    pair(top,0xf25680,.157,.111,[0,.802,.128],[.262,.891,-.093],[.615,.722,-.198],[.802,.593,-.339])
    pair(top,light,.142,.119,[.015,.679,.366],[.275,.753,.198],[.611,.642,.103],[.759,.563,-.04])


    pair(front,0xe44473,.128,.123,[.426,.442,.34],[.717,.306,.231],[.816,.024,.132],[.764,-.166,.126])
    pair(front,mid,.146,.129,[.285,.454,.483],[.604,.324,.467],[.705,.091,.366],[.673,-.212,.303])
    pair(front,0xf45380,.119,.107,[.038,.419,.541],[.369,.74,.416],[.635,.738,.229],[.694,.842,.086])
    pair(front,0xe64577,.129,.089,[.092,.398,.534],[.35,.589,.521],[.591,.525,.408],[.804,.314,.325])
    pair(front,light,.127,.108,[0,.326,.64],[.282,.439,.647],[.502,.313,.592],[.569,.032,.538])
    pair(front,0xf85c88,.078,.075,[0,.381,.582],[.111,.514,.56],[.296,.624,.435],[.397,.721,.352])
  }
  curl(rear,0xd43a68,.182,.126,[.05,.26,-.88],[-.086,.032,-.987],[-.126,-.199,-.934],[.006,-.393,-.854])
  curl(rear,light,.145,.119,[-.009,.651,-.691],[.086,.438,-.99],[.001,.265,-1.009],[-.249,.231,-.931])
  curl(top,mid,.174,.13,[0,.831,.08],[-.086,.956,-.295],[-.074,.818,-.51],[.134,.712,-.724])
  curl(front,light,.143,.113,[0,.392,.574],[-.105,.673,.468],[-.341,.849,.229],[-.502,1.014,.145])
  curl(front,0xe94174,.139,.113,[0,.431,.474],[.117,.759,.302],[.096,.951,.212],[-.025,1.102,.078])

}
const ink=0x271f38, cream=0xfff1ce, skin=0xffcfad
for(const [id,hair,coat,trim] of [
  ['akaza',0xee7198,0xbc3564,0x29416b],
  ['tanjiro',0x411f29,0x32875a,0xffc695],
  ['nezuko',0x372426,0x643437,0xffbdc5],
  ['plum',0x442438,0xad355c,0xffbf64],
  ['tide',0x142c4a,0x187e89,0x93f5dd],
  ['sun',0x9a4629,0xef842f,0xffeb93]
]) {
  const aka=id==='akaza'
  const tan=id==='tanjiro', nez=id==='nezuko'
  const root=new T.Group()
  const hips=bone(root,'Hips',0,aka ? .882 : .57,0)
  const chest=bone(hips,'Spine',0,.38,0)
  const head=bone(chest,'Head',0,(tan||nez||aka) ? .84 : .76,0)
  if(aka)akaza(hips,chest,head,hair,coat,trim)
  else {
  oval(chest,coat,0,-.07,0,.48,.56,.35)
  oval(chest,nez?0xffadb5:ink,0,-.06,.08,.27,.5,.31)
  for(const s of [-1,1]){
    oval(hips,ink,s*.21,-.22,0,.19,.29,.2)
    oval(hips,hair,s*.21,-.44,.06,.2,.13,.26)
    oval(hips,trim,s*.21,-.39,.21,.16,.04,.09)
    oval(chest,cream,s*.096,.12,.38,.045,.22,.032).rotation.z=-s*.55
    const side=s>0?'Left':'Right'
    const upper=bone(chest,side+'UpperArm',s*.36,.14,0)
    const lower=bone(upper,side+'LowerArm',s*.2,-.24,.05)
    const hand=bone(lower,side+'Hand',s*.05,-.22,.22)
    oval(upper,coat,s*.1,-.13,.02,.21,.29,.21).rotation.z=s*.55
    oval(lower,coat,s*.03,-.1,.1,.23,.24,.23)
    oval(lower,trim,s*.05,-.18,.21,.21,.18,.15)
    if(tan||nez){
      oval(hand,skin,0,0,.108,.153,.128,.115)
      for(let j=-1;j<=1;j++)oval(hand,skin,j*.077,-.034,.177,.065,.093,.08)
      oval(hand,skin,-s*.12,.036,.163,.062,.076,.06)
    } else oval(hand,skin,0,0,.12,.154,.146,.14)
    if(!tan&&!nez) for(let i=0;i<3;i++) oval(upper,trim,s*(.065+i*.055),-.09-i*.067,.225,.032,.046,.023).rotation.z=s*.7
    oval(head,skin,s*.77,-.12,0,.14,.18,.13)
    if(!tan&&!nez) oval(head,trim,s*.81,-.29,.07,.05,.085,.05)
  }
  if(nez){
    for(const s of [-1,1]){
      cord(chest,0xbc6676,[[0,.025,.397],[s*.125,-.053,.372],[s*.197,.027,.319]],.006)
      cord(chest,0xbc6676,[[s*.122,.127,.37],[s*.125,-.053,.372],[s*.21,-.122,.301]],.006)
      cord(chest,0xbc6676,[[0,-.142,.39],[s*.125,-.053,.372],[s*.203,-.053,.311]],.006)
    }
  }
  if(tan)for(const y of [.081,-.043])oval(chest,cream,0,y,.397,.032,.032,.013)
  oval(chest,trim,0,-.18,0,.49,.103,.409)
  oval(chest,coat,0,-.18,.407,.095,.095,.045)
  oval(head,hair,0,.09,-.115,.888,.81,.745)
  if(tan||nez){
    // Crown-to-nape layers follow the back of the skull.
    for(let i=-5;i<=5;i++){
      const a=i*.253,x=Math.sin(a),z=-Math.cos(a)
      const point=(t,r)=>[.89*x*r*Math.sin(t),.09+.812*r*Math.cos(t),-.115+.75*z*r*Math.sin(t)]
      const end=tan?2.16+.12*Math.cos(i*3):2.59
      const pts=[point(.21,1),point(.9,1.026),point(1.54,1.03),point(end,1.12)]
      if(nez)pts.push([x*.59,-1.23+.09*Math.cos(i*2),z*.54-.11])
      lock(head,i%2?hair:tan?0x572431:0x41282a,pts,.161,.077)
    }
  }
  const face=oval(head,skin,0,-.04,.04,.808,.68,.696)
  face.geometry=new T.SphereGeometry(1,112,80)
  face.material=new T.MeshStandardMaterial({vertexColors:true,roughness:.65})
  const colors=[],verts=face.geometry.attributes.position
  for(let i=0;i<verts.count;i++){
    const x=Math.abs(verts.getX(i)),y=verts.getY(i)
    const blush=verts.getZ(i)>0?.68*Math.exp(-(((x-.58)/.19)**2+((y+.31)/.115)**2)):0
    colors.push(...new T.Color(skin).lerp(new T.Color(0xf15d61),blush).toArray())
  }
  face.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  materials.get(ink).roughness=.29
  oval(head,skin,0,-.173,.716,.038,.027,.029)
  for(const s of [-1,1]){
    const eye=place(head,new T.Group(),s*.307,-.105,.672)
    eye.rotation.y=s*.35
    oval(eye,cream,0,0,0,.149,.174,.045)
    oval(eye,ink,0,.009,.016,.132,.172,.055)
    oval(eye,tan?0x952e42:nez?0xfa749d:coat,0,-.032,.042,.109,.128,.04)
    oval(eye,tan?0xf26d70:trim,0,-.092,.068,.076,.047,.016)
    if(tan||nez){
      for(let j=-2;j<=2;j++){
        const a=j*.366
        oval(eye,tan?0xff9a84:0xffdfec,.077*Math.sin(a),-.042-.075*Math.cos(a),.081,.005,.014,.004).rotation.z=a
      }
      for(let j=0;j<3;j++)cord(head,0xe9887a,[[s*(.481+j*.031),-.243,.04+.696*Math.sqrt(1-((.481+j*.031)/.808)**2-(.203/.68)**2)+.006],[s*(.492+j*.031),-.287,.04+.696*Math.sqrt(1-((.492+j*.031)/.808)**2-(.247/.68)**2)+.006]],.005)
    }
    oval(eye,ink,0,.017,.072,.071,.108,.024)
    oval(eye,0xffffff,-.047,.079,.098,.038,.04,.012)
    oval(eye,cream,.049,-.061,.095,.015,.016,.009)
    cord(eye,ink,[[-s*.125,.065,.023],[0,.172,.022],[s*.11,.137,.023],[s*.173,.15,.014]],.017)
    lock(head,hair,[[s*.19,.143,.707],[s*.32,.188,.657],[s*.468,.16,.58]],.023,.017)
    oval(head,hair,s*.73,.13,.29,.164,.46,.207).rotation.z=s*.13
    if(id==='plum') oval(head,hair,s*.68,.62,-.18,.335,.34,.33)
    if(id==='tide') oval(head,hair,s*.68,-.31,-.24,.23,.51,.26)
  }
  if(tan) {
    tanjiro(head,hair)
    chest.traverse(o=>{if(o.isMesh&&o.material===materials.get(coat))checks(o)})
    oval(head,0x702335,0,-.292,.69,.116,.076,.022)
    oval(head,cream,0,-.258,.707,.087,.019,.011)
    oval(head,0xf58e83,0,-.32,.705,.077,.038,.012)
  } else if(nez) {
    nezuko(head,hair)
  } else {
  const light=new T.Color(hair).lerp(new T.Color(id==='tide'?0x689ade:0xffb88a),.06).getHex()
  materials.set(light,new T.MeshStandardMaterial({color:light,roughness:.46}))
  materials.get(hair).roughness=.48
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const u=i/4
      const end=id==='tide'?-.81+u*.33:id==='sun'?-.36+u*.94:-.41+u*.37
      lock(head,i%2?hair:light,[[s*.2,.83,-.14],[s*.68,.5,.3-u*.86],[s*.84,.1+u*.36,.3-u*.88],[s*(id==='sun'?1.09:.76),end,.39-u*.93]],.176,.147)
    }
    if(id==='plum'){
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4
        oval(head,hair,s*.715+.155*Math.cos(a),.64+.16*Math.sin(a),-.18,.202,.204,.305)
      }
      cord(head,trim,[[s*.76,.34,.37],[s*.92,.19,.32],[s*.96,-.28,.29]],.012)
      for(let j=0;j<3;j++) oval(head,j===1?coat:trim,s*.96,-.28-j*.073,.29,.037,.042,.037)
    }
  }
  for(let i=-4;i<=4;i++){
    const u=i/4, a=Math.abs(u),s=Math.sign(u)||1
    const x=u*.74, z=.755-.37*a*a
    const end=id==='sun'?.207+.085*Math.cos(i*3):id==='tide'?.09+.24*a:.22+.1*Math.cos(i*2)
    const sweep=id==='sun'?s*.19:id==='tide'?-.19:.105
    lock(head,i%3?hair:light,[[x*.48,.86-.1*a,-.13],[x*.91,.75-.14*a,.39-.19*a],[x,.46-.1*a,z-.055],[x+sweep,end-.16*a*a,z+.018]],.166,.112)
  }
  const smile=new T.Mesh(new T.TorusGeometry(.063,.009,8,20,2.35),materials.get(ink))
  place(head,smile,0,-.224,.697).rotation.z=3.54
  const pin=place(head,new T.Group(),.60,.39,.687)
  const n=id==='plum'?5:id==='sun'?9:3
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n
    oval(pin,trim,.118*Math.sin(a),.118*Math.cos(a),0,.056,.098,.041).rotation.z=-a
  }
  oval(pin,cream,0,0,.042,.083,.083,.054)
  }
  }
  // Skin the coat lining to the spine so GLTFLoader restores all joint nodes as Bones.
  const joints=[]
  root.traverse(o=>{if(o.isBone) joints.push(o)})
  const g=aka ? new T.CylinderGeometry(.165,.175,.062,48).translate(0,.99,0) : new T.CylinderGeometry(.31,.41,.6,20).translate(0,.81,0).translate(0,.81,0)
  const skirt=g.attributes.position
  for(let i=0;i<skirt.count;i++){
    const x=skirt.getX(i),z=skirt.getZ(i)
    const fold=(1.12+.05*Math.cos(16*Math.atan2(x,z)))*(.4+1.1-skirt.getY(i))
    if(!aka && skirt.getY(i)<.8) skirt.setXYZ(i,x*fold,.405,z*fold)
  }
  g.computeVertexNormals()
  for(const s of [-1,1]){
    if(!aka)cord(chest,trim,[[s*.04,-.19,.435],[s*.145,-.12,.424],[s*.16,-.212,.421],[0,-.18,.45],[s*.1,-.38,.46]],.018)
    if(!aka)for(let j=0;j<4;j++){
      const a=s*(j+.5)*Math.PI/8
      oval(chest,trim,.486*Math.sin(a),-.485,.486*Math.cos(a),.025,.04,.025)
    }
  }
  const count=g.attributes.position.count
  for(const [key,Type] of [['skinIndex',Uint16Array],['skinWeight',Float32Array]]){
    const attr=new T.BufferAttribute(new Type(count*4),4)
    for(let i=0;i<count;i++) attr.setX(i,key==='skinIndex'?joints.indexOf(chest):1)
    g.setAttribute(key,attr)
  }
  const lining=new T.SkinnedMesh(g,material(aka?0xe7e7f2:coat))
  root.add(lining)
  root.updateMatrixWorld(true)
  lining.bind(new T.Skeleton(joints))
  const data=await new GLTFExporter().parseAsync(root,{binary:true})
  const {scene}=await new GLTFLoader().parseAsync(data,'')
  for(const joint of joints) assert(scene.getObjectByName(joint.name)?.isBone)
  scene.traverse(o=>{if(o.isMesh) assert(o.material.isMeshStandardMaterial, id+' missing material')})
  writeFileSync(new URL('../src/assets/dolls/'+id+'.glb',import.meta.url),Buffer.from(data))
  console.log(id,data.byteLength,joints.length)
}
