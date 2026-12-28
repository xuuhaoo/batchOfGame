'use strict'
// The battlefield uses one orthographic projection for the map and for
// each moving model. Rigid parts share one transform per joint.
const FrostModels=(()=>{
  function winterKit(T){
    const paints=new Map()
    function group(parent,x=0,y=0,z=0){
      const g=new T.Group()
      g.position.set(x,y,z)
      if(parent)parent.add(g)
      return g
    }
    function mesh(parent,geometry,color,x=0,y=0,z=0){
      const tint=geometry.attributes.color
      const key=color+(tint?'v':'')
      if(!paints.has(key))paints.set(key,new T.MeshLambertMaterial({color,side:T.DoubleSide,vertexColors:!!tint}))
      const m=new T.Mesh(geometry,paints.get(key))
      m.position.set(x,y,z)
      parent.add(m)
      return m
    }
    function box(parent,color,x,y,z,width,height,depth){
      return mesh(parent,new T.BoxGeometry(width,height,depth),color,x,y,z)
    }
    function orb(parent,color,x,y,z,rx,ry,rz,n=10){
      const m=mesh(parent,new T.SphereGeometry(1,n,Math.max(4,Math.round(n*.62))),color,x,y,z)
      m.scale.set(rx,ry,rz)
      return m
    }
    function rod(parent,color,a,b,radius,endRadius=radius,n=8){
      const along=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2])
      const m=mesh(parent,new T.CylinderGeometry(endRadius,radius,Math.max(1e-5,along.length()),n),color,
        (a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5)
      if(along.lengthSq())m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),along.normalize())
      return m
    }
    function ring(parent,color,x,y,z,radius,tube,n=16){
      return mesh(parent,new T.TorusGeometry(radius,tube,6,n),color,x,y,z)
    }
    return {group,mesh,box,orb,rod,ring}
  }

  // Fit the longest weapon, vertically raised flag and furthest wheel during
  // a full turn. Width and centre are in model metres, scale in map tiles/m.
  const sizes={
    villager:[4.55,1.04,.67],sword:[3.82,1.09,.69],spear:[4.24,1.1,.69],
    banner:[4.05,1.34,.69],healer:[3.43,1.06,.67],archer:[3.4,1.03,.68],
    crossbow:[3.24,1.04,.68],musketeer:[3.87,1.07,.68],
    scout:[4.55,1.55,.51],explorer:[4.55,1.55,.51],knight:[4.55,1.55,.53],
    lancer:[4.55,1.55,.53],horsebow:[4.55,1.55,.51],
    trader:[6.1,1,.40],ram:[5,.98,.53],onager:[5,.98,.51],cannon:[5,.98,.51],gunner:[5,.98,.54],
    boat:[3.15,.46,.55],galley:[5.15,.98,.48],transport:[5.28,.99,.48],
    ballista:[5.28,1.07,.48],warship:[6.05,1.25,.49]
  }
  // Bake the static parts of every joint into a single indexed mesh. Only
  // transforms change when another unit of the same kind strikes a pose.
  function rig(T,kit,type,side){
    const d=FrostDefense.units[type],mounted=d.role==='rider',boat=FrostDefense.ship(type)
    const wagon=d.role==='siege'||type==='gunner'||type==='trader'
    const build=mounted?winterHorse:boat?winterShip:wagon?winterWagon:winterPerson
    const model=build(T,kit,type,side)
    const rider=mounted?winterRider(T,kit,type,side):null
    const muzzle=rider?.muzzle||model.muzzle
    if(rider)model.saddle.add(rider.root)
    const {root}=model,bones=[],vertices=[],indices=[]
    const point=new T.Vector3(),dir=new T.Vector3(),normal=new T.Matrix3()
    root.updateMatrixWorld(true)
    root.traverse(node=>{
      if(!node.isMesh)return
      let joint=node.parent
      while(joint.isMesh)joint=joint.parent
      let i=bones.indexOf(joint)
      if(i===-1)i=bones.push(joint)-1
      const m=joint.matrixWorld.clone().invert().multiply(node.matrixWorld)
      normal.getNormalMatrix(m)
      const {geometry,material}=node,{position,normal:n,color}=geometry.attributes
      const base=vertices.length/10,paint=material.color
      for(let v=0;v<position.count;v++){
        point.fromBufferAttribute(position,v).applyMatrix4(m)
        dir.fromBufferAttribute(n,v).applyMatrix3(normal).normalize()
        vertices.push(point.x,point.y,point.z,dir.x,dir.y,dir.z,
          paint.r*(color?color.getX(v):1),paint.g*(color?color.getY(v):1),paint.b*(color?color.getZ(v):1),i)
      }
      if(geometry.index)for(const v of geometry.index.array)indices.push(base+v)
      else for(let v=0;v<position.count;v++)indices.push(base+v)
    })
    // Drop the construction meshes; the animation only needs the skeleton.
    const pieces=[]
    root.traverse(node=>{if(node.isMesh)pieces.push(node)})
    for(const p of pieces)p.removeFromParent()
    const palette=new Float32Array(bones.length*16)
    function project(joint){
      const p=joint.matrixWorld.elements,metre=sizes[type][2]
      return {x:p[12]*metre,y:(.692*p[14]-.72188*p[13])*metre}
    }
    function pose(a){
      const stride=mounted?a.distance/3.18:boat?a.distance/1.9:a.distance
      model.pose(stride,a.speed,a.time,a.attack,a.health,a)
      if(rider)rider.pose(stride,a.speed,a.time,a.attack,a.health)
      root.rotation.y=-a.yaw
      root.updateMatrixWorld(true)
      if(muzzle)a.muzzle=project(muzzle)
      if(model.contact&&a.work)a.contact=project(model.contact)
      for(let j=0;j<bones.length;j++)bones[j].matrixWorld.toArray(palette,j*16)
    }
    return {pose,palette,vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
  }

  // On a distant unit many rivets and seams fit inside one pixel. Weld
  // vertices in joint space so animation and steering remain identical.
  function simplify(v,ix,grid){
    const cells=new Map(),remap=[],count=[],out=[],faces=[]
    for(let i=0;i<v.length;i+=10){
      // Keep the two sides of thin parts (spear shafts, oars and tool
      // handles) on opposite sides of the joint's local zero plane.
      const key=((v[i+9]*512+Math.floor(v[i]*grid))*512+Math.floor(v[i+1]*grid))*512+Math.floor(v[i+2]*grid)
      let index=cells.get(key)
      if(index===undefined){
        index=out.length
        cells.set(key,index)
        count.push(1)
        for(let j=0;j<10;j++)out.push(v[i+j])
      }else{
        count[index/10]++
        for(let j=0;j<9;j++)out[index+j]+=v[i+j]
      }
      remap.push(index/10)
    }
    for(let i=0;i<ix.length;i+=3){
      const a=remap[ix[i]],b=remap[ix[i+1]],c=remap[ix[i+2]]
      if(a!==b&&b!==c&&a!==c)faces.push(a,b,c)
    }
    for(let i=0;i<out.length;i+=10){
      const n=count[i/10]
      if(n===1)continue
      for(let j=0;j<9;j++)out[i+j]/=n
      if(out[i+3]**2+out[i+4]**2+out[i+5]**2<1e-6)out[i+4]=1
    }
    return {vertices:new Float32Array(out),indices:new Uint16Array(faces)}
  }

  // Direct orthographic projection into a tile of the offscreen atlas.
  // A single depth pass keeps the far stirrup, wheel, sail and crew behind
  // the near surfaces at every angle. The atlas is composited in map order.
  const vertex=`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 colour;
    layout(location=3) in float joint;
    uniform mat4 bones[60];
    uniform vec2 frame;
    out vec3 tint;
    out vec3 grain;
    void main(){
      mat4 m=bones[int(joint)];
      vec3 p=(m*vec4(point,1.)).xyz;
      gl_Position=vec4(p.x*frame.x,(.72188*p.y-.692*p.z-frame.y)*frame.x,-(.692*p.y+.72188*p.z)*.1,1.);
      mat3 axes=mat3(m);
      vec3 n=normalize(axes*(normal/max(vec3(1e-8),vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])))));
      vec3 light=normalize(vec3(-.49,.83,.38));
      float sun=max(0.,dot(n,light));
      float bounce=.5+.5*n.y;
      float sky=max(0.,dot(n,vec3(.27,.45,-.82)));
      float glint=pow(max(0.,dot(n,vec3(-.281,.837,.468))),18.);
      vec3 fill=mix(vec3(.23,.23,.24),vec3(.51,.577,.662),bounce);
      vec3 paint=colour*(fill+vec3(1.,.894,.73)*sun+sky*.39);
      paint+=glint*(.019+colour*.21);
      tint=paint*mix(.62,1.,smoothstep(.0,.91,p.y));
      grain=point;
    }`
  const fragment=`#version 300 es
    precision highp float;
    in vec3 tint;
    in vec3 grain;
    out vec4 outputColor;
    void main(){
      vec3 g=fract(floor(grain*54.)*vec3(.1031,.11369,.13787));
      g+=dot(g,g.yzx+19.19);
      float mottling=fract((g.x+g.y)*g.z);
      vec3 col=tint*(.91+.18*mottling);
      col=mix(col,vec3(dot(col,vec3(.299,.587,.114))),.11);
      outputColor=vec4(1.055*pow(max(col,vec3(.001)),vec3(.416667))-.055,1.);
    }`


  function create(scene){
    const T=THREE,kit=winterKit(T),models=new Map()
    const gl=scene.getContext('webgl2',{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false})
    let program,joints,frame,capacity=0,resolution=0
    function setup(){
      if(!gl||gl.isContextLost())return
      const p=gl.createProgram()
      for(const [kind,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(kind)
        gl.shaderSource(shader,src);gl.compileShader(shader)
        gl.attachShader(p,shader);gl.deleteShader(shader)
      }
      gl.linkProgram(p)
      if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
        console.warn('单位着色器不可用，改用软件渲染',gl.getProgramInfoLog(p))
        gl.deleteProgram(p);return
      }
      program=p
      joints=gl.getUniformLocation(p,'bones[0]')
      frame=gl.getUniformLocation(p,'frame')
      gl.enable(gl.DEPTH_TEST)
      gl.useProgram(program)
      for(const model of models.values())upload(model)
    }
    function upload(m){
      m.vao=gl.createVertexArray()
      gl.bindVertexArray(m.vao)
      m.points=gl.createBuffer();m.faces=gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER,m.points)
      gl.bufferData(gl.ARRAY_BUFFER,m.vertices,gl.STATIC_DRAW)
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.faces)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.indices,gl.STATIC_DRAW)
      for(let i=0;i<4;i++){
        gl.enableVertexAttribArray(i)
        gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12)
      }
    }
    function prepare(type,side=0){
      if(!sizes[type])return
      const key=type+side
      let m=models.get(key)
      if(!m){
        m=rig(T,kit,type,side)
        if(program)upload(m)
        models.set(key,m)
      }
      return m
    }
    const software=document.createElement('canvas'),last=[]
    let pixels,depth,points
    // Same joint matrices and indexed faces on browsers without WebGL or
    // during context restoration. Keep depth local to one tile.
    function raster(m,size,centre,tile,ctx,x,y){
      const geo=tile>160?m:(m.distant??=simplify(m.vertices,m.indices,13))
      const v=geo.vertices,ix=geo.indices,mat=m.palette
      if(!pixels||pixels.width!==tile){
        pixels=ctx.createImageData(tile,tile);depth=new Float32Array(tile*tile)
      }
      if(!points||points.length<v.length)points=new Float32Array(v.length)
      const f=tile/size,r=tile*.5,rgba=pixels.data
      depth.fill(-Infinity);rgba.fill(0)
      for(let i=0;i<v.length;i+=10){
        const j=v[i+9]*16,u=v[i],w=v[i+1],z=v[i+2]
        const X=mat[j]*u+mat[j+4]*w+mat[j+8]*z+mat[j+12]
        const Y=mat[j+1]*u+mat[j+5]*w+mat[j+9]*z+mat[j+13]
        const Z=mat[j+2]*u+mat[j+6]*w+mat[j+10]*z+mat[j+14]
        points[i]=r+f*X;points[i+1]=r+f*(centre+.692*Z-.72188*Y)
        points[i+2]=.692*Y+.72188*Z
        const a=v[i+3],b=v[i+4],c=v[i+5]
        const nx=mat[j]*a+mat[j+4]*b+mat[j+8]*c
        const ny=mat[j+1]*a+mat[j+5]*b+mat[j+9]*c
        const nz=mat[j+2]*a+mat[j+6]*b+mat[j+10]*c
        const l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
        const lum=(.39+.13*ny/l+Math.max(0,(-nx*.48+ny*.8+nz*.37)/l))*(.69+.31*Math.min(1,Y))
        for(let j=0;j<3;j++)points[i+j+3]=Math.sqrt(Math.max(0,v[i+6+j]*lum))*258
      }
      for(let i=0;i<ix.length;i+=3){
        const a=ix[i]*10,b=ix[i+1]*10,c=ix[i+2]*10
        const ax=points[a],ay=points[a+1],bx=points[b],by=points[b+1],cx=points[c],cy=points[c+1]
        const det=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)
        if(Math.abs(det)<.01)continue
        const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(tile-1,Math.floor(Math.max(ax,bx,cx)))
        const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(tile-1,Math.floor(Math.max(ay,by,cy)))
        for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
          const u=((px-ax)*(cy-ay)-(py-ay)*(cx-ax))/det
          if(u<0||u>1)continue
          const t=((bx-ax)*(py-ay)-(by-ay)*(px-ax))/det,w=1-u-t
          if(t<0||w<0)continue
          const z=points[a+2]*w+points[b+2]*u+points[c+2]*t,k=py*tile+px
          if(z<=depth[k])continue
          depth[k]=z
          for(let j=0;j<3;j++)rgba[k*4+j]=points[a+3+j]*w+points[b+3+j]*u+points[c+3+j]*t
          rgba[k*4+3]=255
        }
      }
      ctx.putImageData(pixels,x,y)
    }
    function paint(items,scale,dpr){
      if(!items.length)return
      const gpu=!!program,atlas=gpu?scene:software
      const limit=Math.min(gpu?384:256,Math.floor(1920/Math.ceil(Math.sqrt(items.length))))
      const tile=Math.min(limit,Math.max(80,Math.ceil(scale*Math.min(dpr,2)*2.56/32)*32))
      const cols=Math.ceil(Math.sqrt(items.length)),rows=Math.ceil(items.length/cols)
      if(resolution!==tile||items.length>capacity||atlas.width<tile*cols||atlas.height<tile*rows){
        resolution=tile;capacity=cols*rows
        atlas.width=tile*cols;atlas.height=tile*rows
        last.length=0
      }
      const ctx=gpu?null:atlas.getContext('2d')
      if(gpu)gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      else last.length=items.length
      for(const [i,a] of items.entries()){
        const m=prepare(a.type,a.side),[size,cy,ratio]=sizes[a.type]
        const centre=cy*.72188,x=(i%cols)*tile,y=Math.floor(i/cols)*tile
        a.atlas=atlas;a.u=x;a.v=y;a.tile=tile
        a.width=size*ratio*scale;a.lift=centre*ratio*scale
        if(!gpu){
          // Reuse the exact previous pose on software-only devices. Keep
          // position, aiming and turns at display rate. Stagger tiny idle
          // movements and straight-line gait across the rest of the army.
          const old=last[i]
          const hz=a.speed>.045||a.work||a.load>0?(items.length>32?24:items.length>10?36:60):9
          if(old&&old.id===a.id&&old.type===a.type&&old.side===a.side&&old.u===x&&old.v===y&&
            !a.attack&&!old.attack&&a.work===old.work&&a.cargo===old.cargo&&a.farm===old.farm&&
            Math.abs(a.yaw-old.yaw)<.014&&Math.abs(a.speed-old.speed)<.16&&
            Math.floor(a.time*hz)===Math.floor(old.time*hz)){
            a.muzzle=old.muzzle
            a.contact=old.contact
            continue
          }
          last[i]=a
        }
        m.pose(a)
        if(gpu){
          gl.viewport(x,atlas.height-y-tile,tile,tile)
          gl.bindVertexArray(m.vao)
          gl.uniformMatrix4fv(joints,false,m.palette)
          gl.uniform2f(frame,2/size,centre)
          gl.drawElements(gl.TRIANGLES,m.indices.length,gl.UNSIGNED_SHORT,0)
        }else raster(m,size,centre,tile,ctx,x,y)
      }
    }
    function lost(e){e.preventDefault();program=null;capacity=0}
    function destroy(){
      scene.removeEventListener('webglcontextlost',lost)
      scene.removeEventListener('webglcontextrestored',setup)
      if(program){
        for(const m of models.values()){
          gl.deleteVertexArray(m.vao);gl.deleteBuffer(m.points);gl.deleteBuffer(m.faces)
        }
        gl.deleteProgram(program)
      }
      models.clear();software.width=1;scene.width=1
    }
    scene.addEventListener('webglcontextlost',lost)
    scene.addEventListener('webglcontextrestored',setup)
    setup()
    return {prepare,paint,destroy}
  }
  return {create,sizes}
})()
