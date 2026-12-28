'use strict'
// Original fictional display models. Coordinates are local game units, with
// the barrel facing -Z and the character's right hand on the +Z grip.
const Weapons=(()=>{
  const T=THREE,{PI,cos,sin,abs,min,max,hypot}=Math,TAU=2*PI
  const clamp=(v,a=0,b=1)=>max(a,min(b,v))
  const point=(...p)=>Object.freeze(p)
  function spec(name,serial,length,rear,port,support,grip=[0,-.2,.23],muzzleY=0,centerY=-.05){
    return Object.freeze({name,serial,length,rear,muzzleX:0,muzzleY,
      muzzle:point(0,muzzleY,-length),port:point(...port),grip:point(...grip),support:point(...support),
      center:point(0,centerY,(rear-length)*.5),span:rear+length})
  }
  const catalog=Object.freeze({
    car:spec('紧凑冲锋枪','WREN / 09',1.25,.86,[.095,.014,.075],[0,-.117,-.35]),
    rifle:spec('卡宾枪','KITE / C4',1.34,.89,[.103,.016,.075],[0,-.117,-.35]),
    mg:spec('六管转轮机枪','GALE / 06',1.363,.76,[.316,-.096,.085],[0,-.272,-.242],[0,-.273,.244],.138,-.04),
    fan:spec('泵动霰弹枪','ROOK / 12',1.32,.925,[.095,.003,.065],[0,-.133,-.445]),
    rpg:spec('肩射火箭筒','CINDER / R7',1.36,1.038,[0,0,1.038],[0,-.258,-.28],[0,-.238,.227]),
    arc:spec('转轮榴弹发射器','ORBIT / 36',1.20,.88,[.197,-.136,.104],[0,-.354,-.448],[0,-.253,.241],0,-.085),
    ray:spec('重型狙击步枪','TUNDRA / XL',1.72,.96,[.122,.014,.074],[0,-.137,-.415],[0,-.2,.23],0,.011),
    laser:spec('激光炮','AURORA / L8',1.423,.91,[.144,.03,-.047],[0,-.324,-.401],[0,-.218,.242],0,-.067),
    flame:spec('火焰喷射器','EMBER / F9',1.31,.891,[.173,.064,-.209],[0,-.321,-.422],[0,-.22,.232],0,-.073)
  })
  const keys=Object.freeze(Object.keys(catalog))
  function info(key){return catalog[key]||catalog.car}
  const position=new T.Vector3(),sizes=new T.Vector3(),rotation=new T.Quaternion()
  const angles=new T.Euler(0,0,0,'YXZ'),worldMatrix=new T.Matrix4()
  function matrix(pose){
    if(pose?.isMatrix4)return pose
    const {x=0,y=0,z=0,pitch=0,yaw=0,roll=0,scale=1}=pose||{}
    rotation.setFromEuler(angles.set(pitch,yaw,roll,'YXZ'))
    return worldMatrix.compose(position.set(x,y,z),rotation,sizes.setScalar(scale))
  }
  // A real rotating cluster has one active opening, not a flash floating
  // between the barrels. The same phase also drives the mesh and shadows.
  function animated(key,o={}){
    const s=info(key)
    if(key==='mg'){
      const a=action(key,o)
      const x=-sin(a)*.138,y=cos(a)*.138
      return {...s,muzzleX:x,muzzleY:y,muzzle:[x,y,-s.length]}
    }
    if(key==='rpg'&&o.live!==false&&o.cycle<1)return {...s,muzzle:[0,0,-.717]}
    if(key==='fan'&&o.live!==false&&o.cycle<1)return {...s,support:support(key,o.cycle)}
    return s
  }
  function world(key,pose,o){
    const m=matrix(pose),s=animated(key,o),out={}
    for(const name of ['muzzle','port','grip','support','center'])out[name]=new T.Vector3(...s[name]).applyMatrix4(m)
    out.axis=new T.Vector3(0,0,-1).transformDirection(m)
    return out
  }


  // RGB, surface roughness, metal fraction and the surface treatment.
  const paints=new Map()
  function paint(rgb,rough=.46,metal=.52,kind=0){
    const id=[rgb,rough,metal,kind].join()
    if(!paints.has(id)){
      const c=new T.Color(rgb)
      paints.set(id,[c.r,c.g,c.b,rough,metal,kind])
    }
    return paints.get(id)
  }
  const recess=paint(0x0d1117,.8,.02),black=paint(0x222832,.57,.33),
    rubber=paint(0x21262b,.83,.04,1),poly=paint(0x323940,.68,.09,1),
    gripMat=paint(0x252b32,.66,.07,2),knurl=paint(0x3b424d,.47,.62,2),
    iron=paint(0x434c56,.39,.8),graphite=paint(0x333b45,.43,.74),
    phosphate=paint(0x51606b,.52,.66),gunmetal=paint(0x687481,.36,.83),
    titanium=paint(0x92999b,.29,.92),chrome=paint(0xd8dbd7,.18,.94),
    brass=paint(0xd5a764,.3,.87),copper=paint(0xc97e4e,.31,.82),
    walnut=paint(0x845037,.47,.04,3),woodRed=paint(0x8a4128,.49,.04,3),
    woodSide=paint(0x61361f,.55,.02,3),woodGrip=paint(0x86442b,.51,.03,9),
    woodInlay=paint(0x55321e,.59,.01,9),
    glass=paint(0x113f55,.11,.8,4),hot=paint(0x4a505c,.33,.85,5),
    orange=paint(0xfc9635,.41,.15),signal=paint(0xd74732,.37,.21),
    lamp=paint(0xff4234,.23,.09,6),etch=paint(0xe4e7dc,.58,.17,7),
    ivory=paint(0xe0dabe,.43,.18),red=paint(0x972621,.47,.28),
    stone=paint(0x9e8461,.52,.45),sand=paint(0xb29b74,.65,.22,1),
    bronze=paint(0x967354,.42,.74),teak=paint(0x6c4831,.39,.61),
    olive=paint(0x687141,.54,.44),safety=paint(0xd7a439,.44,.39),
    ice=paint(0x7d93a0,.47,.48),purple=paint(0x60556d,.43,.53),
    plastic=paint(0x4a5158,.59,.18,1),strapMat=paint(0x615746,.82,.05,8),
    ceramic=paint(0xb3c9d4,.32,.46),enamel=paint(0xe7eeef,.25,.34),indigo=paint(0x243554,.43,.67),
    cobalt=paint(0x19718b,.35,.56),coil=paint(0xc97945,.29,.88),ion=paint(0x18cdff,.22,.17,10),
    beam=paint(0x9afbff,.16,.77,10),jet=paint(0xff7623,.39,.41,11),temper=paint(0x625857,.34,.86,12),
    crimson=paint(0xa3281b,.31,.45),amber=paint(0xe79125,.36,.49),cover=paint(0x613328,.38,.63)
  const geoCache=new Map()
  const XTURN=PI/2,YTURN=-PI/2
  // Small indexed hard-surface modeller. Profiles are drawn in the Z/Y plane.
  // Up to three levels of geometric detail share the same silhouettes and pivots.
  function build(key,lod){
    const fine=lod===2,mid=lod>0,radial=fine?40:mid?19:7,sides=fine?16:mid?10:6
    const pos=[],norm=[],diffuse=[],surface=[],part=[],indices=[]
    const transforms=[new T.Matrix4()]
    const scratch=new T.Vector3(),normal=new T.Vector3()
    let transform=transforms[0],joint=0,portLimit=null
    const stamp=key==='flame'?15:keys.indexOf(key)
    function push(x,y,z,pitch=0,yaw=0,roll=0){
      const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
      const f=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(x,y,z)
      transform=new T.Matrix4().multiplyMatrices(transform,f)
      transforms.push(transform)
    }
    function pop(){transforms.pop();transform=transforms[transforms.length-1]}
    function vertex(m,x,y,z,nx,ny,nz,e=.06,u=0,v=0,ao=1){
      const i=pos.length/3
      scratch.set(x,y,z).applyMatrix4(transform)
      normal.set(nx,ny,nz).transformDirection(transform)
      pos.push(scratch.x,scratch.y,scratch.z)
      norm.push(normal.x,normal.y,normal.z)
      diffuse.push(m[0],m[1],m[2],m[3])
      surface.push(m[4],m[5],e,ao)
      if(joint===8)part.push(transform.elements[14]-.14,transform.elements[13]-.106,joint)
      else if(portLimit!==null)part.push(portLimit,2,joint)
      else part.push(u,v,joint)
      return i
    }
    function tri(a,b,c){
      const i=3*a,j=3*b,k=3*c
      const ux=pos[j]-pos[i],uy=pos[j+1]-pos[i+1],uz=pos[j+2]-pos[i+2]
      const vx=pos[k]-pos[i],vy=pos[k+1]-pos[i+1],vz=pos[k+2]-pos[i+2]
      const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
      if(abs(x)+abs(y)+abs(z)<1e-13)return
      if(x*norm[i]+y*norm[i+1]+z*norm[i+2]>=0)indices.push(a,b,c)
      else indices.push(a,c,b)
    }
    function quad(a,b,c,d){tri(a,b,c);tri(a,c,d)}
    function face(m,a,b,c,d,n,e=.05){
      const v=p=>vertex(m,...p,...n,e)
      quad(v(a),v(b),v(c),v(d))
    }
    function cross(a,b,c){
      return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
    }
    function clean(path){
      const p=[]
      for(let i=0;i<path.length;i+=2)p.push([path[i],path[i+1]])
      const area=p.reduce((t,v,j)=>t+v[0]*p[(j+1)%p.length][1]-v[1]*p[(j+1)%p.length][0],0)
      if(area<0)p.reverse()
      return p
    }
    function ears(p){
      const f=[],loop=p.map((_,i)=>i)
      while(loop.length>3){
        let done=false
        for(let i=0;i<loop.length;i++){
          const a=loop[(i+loop.length-1)%loop.length],b=loop[i],c=loop[(i+1)%loop.length]
          if(cross(p[a],p[b],p[c])<1e-11)continue
          let clear=true
          for(const j of loop){
            if(j===a||j===b||j===c)continue
            const v=p[j]
            if(cross(p[a],p[b],v)>=-1e-10&&cross(p[b],p[c],v)>=-1e-10&&cross(p[c],p[a],v)>=-1e-10){clear=false;break}
          }
          if(clear){f.push([a,b,c]);loop.splice(i,1);done=true;break}
        }
        if(!done){for(let j=2;j<loop.length;j++)f.push([loop[0],loop[j-1],loop[j]]);return f}
      }
      f.push(loop)
      return f
    }
    // Extrude a drawn silhouette with a chamfer. Offset pairs are intersections
    // of neighbouring edges rather than a uniform shrink about the centroid.
    function profile(m,x,w,path,bevel=.004){
      const p=clean(path),n=p.length
      const normals=[],corners=[]
      let r=mid?min(w*.39,bevel):0
      for(let i=0;i<n;i++){
        const a=p[i],b=p[(i+1)%n],dz=b[0]-a[0],dy=b[1]-a[1],len=hypot(dy,dz)||1
        normals.push([dy/len,-dz/len]);r=min(r,len*.36)
      }
      for(let i=0;i<n;i++){
        const a=normals[(i+n-1)%n],b=normals[i],k=max(.48,1+a[0]*b[0]+a[1]*b[1])
        corners.push([(a[0]+b[0])/k,(a[1]+b[1])/k])
      }
      const bevelPoints=p.map((v,i)=>[v[0]-corners[i][0]*r,v[1]-corners[i][1]*r])
      const faces=ears(bevelPoints)
      for(const s of [-1,1]){
        const start=pos.length/3
        for(const pt of bevelPoints)vertex(m,x+s*w/2,pt[1],pt[0],s,0,0)
        for(const [a,b,c] of faces)tri(start+a,start+b,start+c)
      }
      const edge=w*.5-r
      for(let i=0;i<n;i++){
        const j=(i+1)%n,[nz,ny]=normals[i],a=p[i],b=p[j]
        face(m,[x-edge,a[1],a[0]],[x+edge,a[1],a[0]],[x+edge,b[1],b[0]],[x-edge,b[1],b[0]],[0,ny,nz],.13)
        if(r<=.00001)continue
        const steps=fine&&r>.006?2:1
        for(const side of [-1,1]){
          let lastA,lastB
          for(let t=0;t<=steps;t++){
            const angle=t/steps*PI*.5,u=cos(angle),v=sin(angle)
            const x0=x+side*(edge+r*v)
            function cap(k){
              const k0=corners[k],pt=p[k]
              return vertex(m,x0,pt[1]-k0[1]*r*(1-u),pt[0]-k0[0]*r*(1-u),
                side*(.24+v*.76),(.24+.76*u)*ny,(.24+.76*u)*nz,t===steps?.64:.98)
            }
            const a=cap(i),b=cap(j)
            if(t)quad(lastA,lastB,b,a)
            lastA=a;lastB=b
          }
        }
      }
    }
    function box(m,x,y,z,w,h,d,r=.002){
      const a=z-d/2,b=z+d/2,c=y-h/2,e=y+h/2
      const k=mid?min(r*1.25,d*.24,h*.24):0
      profile(m,x,w,k>.0024?[a+k,c,b-k,c,b,c+k,b,e-k,b-k,e,a+k,e,a,e-k,a,c+k]:[a,c,b,c,b,e,a,e],r)
    }
    // Turned surfaces and hollow collars. A reversed profile forms a shaded
    // bore with a visible inner wall instead of a black disc on the tip.
    function revolve(m,x,y,rows,N=radial,wear=.18,start=0,angle=TAU){
      for(let i=2;i<rows.length;i+=2){
        const z0=rows[i-2],r0=rows[i-1],z1=rows[i],r1=rows[i+1]
        const dz=z1-z0,dr=r1-r0,n=hypot(dz,dr)
        if(n<1e-8||r0+r1<1e-8)continue
        const a=dz/n,b=-dr/n,first=pos.length/3
        const count=N+1
        for(let j=0;j<count;j++){
          const q=start+angle*j/N,u=cos(q),v=sin(q)
          const e=abs(a*b)>.05?.92:wear
          // Unroll curved surfaces, keeping grain, knurling and brushed
          // striations continuous over both the top and sides of a piece.
          const coord=abs(a)>.54?angle*j/N*(r0+r1)*.5:0
          vertex(m,x+r0*u,y+r0*v,z0,a*u,a*v,b,e,coord,abs(a)>.54?6+z0:0)
          vertex(m,x+r1*u,y+r1*v,z1,a*u,a*v,b,e,coord,abs(a)>.54?6+z1:0)
        }
        for(let j=0;j<N;j++){
          const p=first+2*j,t=first+2*((j+1)%count)
          quad(p,t,t+1,p+1)
        }
      }
    }
    function lens(x,y,z,r,d){
      for(const side of [-1,1]){
        const rings=fine?5:3
        const start=pos.length/3
        for(let j=0;j<=rings;j++){
          const radius=j/rings
          for(let i=0;i<radial;i++){
            const angle=i*TAU/radial,u=radius*cos(angle),v=radius*sin(angle)
            const height=d*.5+.0026*(1-radius*radius)
            vertex(glass,x+r*u,y+r*v,z+side*height,u*.16,v*.16,side,0,u,v)
            if(j){
              const a=start+j*radial+i,b=start+j*radial+(i+1)%radial
              quad(a,b,b-radial,a-radial)
            }
          }
        }
      }
    }
    function cylinder(m,x,y,z,r,d,b=.0018,N=radial,inner=0){
      if(m===glass){lens(x,y,z,r,d);return}
      const a=z-d*.5,c=z+d*.5,k=mid?min(b,d*.36,(r-inner)*.4):0
      const rows=k>.00045?[a,inner,a,r-k,a+k,r,c-k,r,c,r-k,c,inner]:
        [a,inner,a,r,c,r,c,inner]
      revolve(m,x,y,rows,N)
      if(inner)revolve(graphite,x,y,[c,inner,a,inner],N,.04)
    }
    function axial(m,axis,x,y,z,r,d,b=.001,N=sides,inner=0){
      push(x,y,z,axis==='y'?YTURN:0,axis==='x'?XTURN:0)
      cylinder(m,0,0,0,r,d,b,N,inner);pop()
    }
    function rod(m,a,b,r,r1=r,N=sides){
      const v0=new T.Vector3(...a),axis=new T.Vector3(...b).sub(v0),len=axis.length()
      const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),axis.normalize())
      const f=new T.Matrix4().makeRotationFromQuaternion(q).setPosition(v0)
      transform=new T.Matrix4().multiplyMatrices(transform,f);transforms.push(transform)
      revolve(m,0,0,[0,0,0,r,len,r1,len,0],N);pop()
    }
    function line(m,points,r,N=sides){
      let vs=points.map(p=>new T.Vector3(...p))
      if(mid&&vs.length>=5&&vs[0].distanceTo(vs[vs.length-1])>.055){
        const source=vs,split=fine?5:2
        vs=[source[0]]
        for(let i=0;i<source.length-1;i++){
          const a=source[max(i-1,0)],b=source[i],c=source[i+1],d=source[min(i+2,source.length-1)]
          for(let j=1;j<=split;j++){
            const t=j/split,u=t*t,w=u*t
            vs.push(new T.Vector3().addScaledVector(a,.5*(-t+2*u-w)).addScaledVector(b,.5*(2-5*u+3*w))
              .addScaledVector(c,.5*(t+4*u-3*w)).addScaledVector(d,.5*(-u+w)))
          }
        }
      }
      let h=new T.Vector3(1,0,0)
      const start=pos.length/3
      for(let i=0;i<vs.length;i++){
        const a=vs[i],z=vs[min(i+1,vs.length-1)].clone().sub(vs[max(i-1,0)]).normalize()
        if(abs(h.dot(z))>.96)h.set(0,1,0)
        const y=z.clone().cross(h).normalize()
        h=y.clone().cross(z).normalize()
        for(let j=0;j<N;j++){
          const t=j*TAU/N,n=h.clone().multiplyScalar(cos(t)).addScaledVector(y,sin(t))
          vertex(m,a.x+r*n.x,a.y+r*n.y,a.z+r*n.z,n.x,n.y,n.z,.18)
          if(i){
            const p=start+i*N+j,q=start+i*N+(j+1)%N
            quad(p,q,q-N,p-N)
          }
        }
      }
    }
    function loop(m,axis,x,y,z,r,thick=.004,vertical=1){
      const n=fine?32:14,pts=[]
      for(let k=0;k<=n;k++){
        const u=r*cos(TAU*k/n),v=r*sin(TAU*k/n)*vertical
        pts.push(axis==='x'?[x,y+v,z+u]:axis==='z'?[x+u,y+v,z]:[x+u,y,z+v])
      }
      line(m,pts,thick,fine?9:5)
    }
    function screw(x,y,z,side=1,r=.014,m=gunmetal){
      if(!mid)return
      axial(recess,'x',x,y,z,r*1.12,.003,0,sides)
      axial(m,'x',x+side*.0021,y,z,r,.0058,.0014,sides)
      if(fine){
        axial(recess,'x',x+side*.0052,y,z,r*.54,.001,0,6)
        axial(graphite,'x',x+side*.0058,y,z,r*.33,.0007,0,6)
      }
    }
    function paired(x,y,z,r=.014,m=gunmetal){for(const s of [-1,1])screw(s*x,y,z,s,r,m)}
    function label(side,x,y,z,w,h,row=stamp){
      if(!mid)return
      const x0=x*side,s=pos.length/3
      const uv=(a,b)=>vertex(etch,x0,y+h*(b-.5),z+w*(.5-a)*side,side,0,0,0,
        a*.996+.002,1-(row+(.99-b*.98))/16)
      uv(0,0);uv(0,1);uv(1,1);uv(1,0);quad(s,s+1,s+2,s+3)
    }
    function mark(x,y,z,w,h,row=stamp){
      for(const s of [-1,1])label(s,x,y,z,w,h,row)
    }


    // Rounded inspection slots have a dark interior and a narrow lit lip.
    function vent(side,x,y,z,w,h,tilt=0,m=graphite){
      if(!mid)return
      push(side*x,y,z,tilt)
      box(m,0,0,0,.004,h,w,min(.004,h*.23))
      box(recess,side*.0023,.0005,0,.002,h*.72,w-.006,min(.003,h*.2))
      if(fine)box(iron,side*.003,-h*.21,0,.001,h*.1,w*.81,0)
      pop()
    }
    function vents(x,y,z,n,step,w,h,tilt=0){
      for(let j=0;j<n;j++)for(const s of [-1,1])vent(s,x,y,z+j*step,w,h,tilt)
    }
    function rail(x,y,z0,z1,w=.103,m=graphite){
      const z=(z0+z1)*.5,d=abs(z1-z0)
      box(m,x,y,z,w*.78,.029,d,.004)
      box(iron,x,y+.013,z,w*.94,.009,d,.002)
      if(!mid)return
      const n=max(2,Math.round(d/.045)),step=d/n
      for(let j=0;j<n;j++){
        const u=min(z0,z1)+(j+.5)*step,rad=step*.31
        profile(m,x,w,[u-rad,.016+y,u+rad,.016+y,u+rad,.025+y,u+rad*.79,.033+y,
          u-rad*.79,.033+y,u-rad,.025+y],fine?.002:.0008)
      }
    }
    function ringGrip(m,x,y,z,r,len,n=23){
      cylinder(m,x,y,z,r,len,.002)
      if(!fine)return
      for(let i=0;i<n;i++){
        push(x,y,z,0,0,TAU*i/n)
        box(m,r,0,0,.0038,.0046,len*.84,.0009);pop()
      }
    }
    function hollow(x,y,front,d,r,hole,mat=hot){
      cylinder(mat,x,y,front+d*.5,r,d,.0038,radial,hole)
      cylinder(recess,x,y,front+min(.038,d*.49),hole*.999,.004,.0001)
      if(fine){
        cylinder(titanium,x,y,front+.00022,hole+.004,.002,.0002,radial,hole)
        cylinder(graphite,x,y,front+d*.17,hole,.009,.0008,radial,hole*.95)
      }
    }
    function grip(z=.23,lower=0,m=poly,sideMaterial=gripMat,slant=0){
      push(0,lower,z,slant)
      profile(m,0,.111,[-.068,-.076,.081,-.074,.074,-.127,.044,-.17,
        .047,-.205,.115,-.379,.116,-.403,-.015,-.399,-.043,-.331,
        -.054,-.272,-.082,-.213,-.073,-.145],.012)
      if(mid){
        for(const s of [-1,1]){
          profile(sideMaterial,s*.055,.009,[-.048,-.19,.021,-.19,.084,-.374,-.004,-.37,-.047,-.243],.002)
          if(fine)for(let i=0;i<6;i++){
            const y=-.23-i*.022,u=-.036+i*.007
            profile(m,s*.061,.002,[u,y,u+.067,y+.006,u+.067,y+.011,u,y+.005],.0006)
          }
          screw(s*.059,-.168,-.005,s,.009,iron)
        }
        profile(rubber,0,.121,[-.023,-.384,.116,-.387,.124,-.404,.116,-.415,-.016,-.41],.004)
        loop(iron,'x',0,-.398,.109,.026,.005,.93)
      }
      pop()
    }
    function trigger(z=.23,lower=0,wide=1){
      push(0,lower,z)
      const u=.235*wide
      profile(black,0,.057,[-.062,-.19,-u+.058,-.19,-u+.032,-.187,-u+.023,-.174,
        -u+.018,-.155,-u+.018,-.101,-u,-.096,-u,-.161,-u+.006,-.181,-u+.017,-.199,
        -u+.032,-.207,-u+.051,-.211,-.061,-.211],.0035)
      if(mid){
        joint=8
        profile(iron,0,.027,[-.124,-.102,-.122,-.13,-.126,-.148,-.135,-.163,
          -.15,-.174,-.164,-.176,-.163,-.169,-.151,-.161,-.144,-.147,-.142,-.129,-.155,-.098],.002)
        if(fine)for(let j=0;j<5;j++){
          const y=-.123-j*.007
          rod(graphite,[-.011,y,-.143],[.011,y,-.143],.001)
        }
        joint=0
        paired(.028,-.185,-u+.024,.005)
      }
      pop()
    }
    function furniture(w=.186,lower=0){
      if(!mid)return
      const x=w/2
      for(const s of [-1,1]){
        push(s*x,lower,.215)
        axial(graphite,'x',s*.003,-.081,0,.029,.014,.0016,sides)
        profile(black,s*.011,.015,[-.012,-.078,.003,-.067,.08,-.098,.076,-.12,.046,-.112,-.012,-.093],.002)
        screw(s*.019,-.08,0,s,.011)
        axial(signal,'x',s*.005,-.051,.031,.006,.009,0,9)
        axial(ivory,'x',s*.005,-.054,-.038,.004,.009,0,8)
        screw(s*.003,-.106,-.195,s,.011)
        screw(s*.003,-.054,.102,s,.013)
        if(fine)label(s,.009,-.036,0,.069,.012,10)
        pop()
      }
    }
    // The exposed slide and the overhanging lip are separate surfaces. Their
    // changing overlap reads as movement even in a small combat silhouette.
    function port(x,y,z,w=.249,h=.064,metal=gunmetal){
      if(!mid)return
      push(x,y,z)
      box(graphite,-.002,0,0,.016,h+.016,w+.016,.0048)
      box(recess,.0065,0,0,.004,h,w,.0035)
      joint=key==='ray'?7:key==='fan'?3:1
      portLimit=z+w*.5
      box(metal,.0094,.002,0,.0038,h*.78,w*.853,.001)
      box(iron,.011,0,-w*.205,.003,h*.72,.012,.0006)
      for(let j=0;j<(fine?5:2);j++)
        box(graphite,.0115,.003,w*.16+j*.011,.003,h*.48,.004,.0006)
      joint=0;portLimit=null
      box(black,.016,-h*.57,0,.042,.018,w+.004,.0035)
      rod(iron,[.029,-h*.55,-w*.52],[.029,-h*.55,w*.52],.007)
      if(key!=='ray')profile(graphite,.015,.051,[w*.49,h*.52,w*.58,h*.66,w*.72,-h*.43,w*.53,-h*.44],.004)
      else{
        box(iron,.002,.012,.167,.023,.044,.127,.006)
        box(recess,.013,.012,.163,.007,.028,.121,.0035)
        box(graphite,.013,.028,.167,.009,.006,.123,.002)
        box(graphite,.013,-.006,.167,.009,.006,.123,.002)
        screw(.017,.011,.216,1,.008)
      }
      for(const s of [-1,1])screw(.035,-h*.55,s*w*.414,1,.006)
      pop()
    }
    function slimStock(rear,m=poly,open=true){
      const tip=rear-.066
      cylinder(iron,0,-.018,.474,.052,.282,.002)
      ringGrip(black,0,-.018,.379,.075,.043)
      profile(m,0,.136,[.456,.05,.536,.066,tip,.066,tip+.018,-.044,tip-.224,-.065,.456,-.031],.013)
      profile(m,0,.112,[.522,-.038,.592,-.037,tip-.008,-.176,tip+.012,-.259,
        tip-.031,-.245,.499,-.079],.008)
      if(!open)profile(m,0,.129,[.55,-.02,tip,-.027,tip,-.197,.651,-.111],.008)
      profile(m,0,.14,[tip-.035,.041,tip+.021,.056,tip+.039,-.251,tip-.018,-.255,tip-.069,-.187],.008)
      if(mid){
        profile(black,0,.112,[.514,-.037,.657,-.043,.66,-.078,.529,-.08],.006)
        profile(iron,0,.104,[.572,-.071,.632,-.084,.634,-.106,.57,-.094],.003)
        paired(.071,-.126,tip-.025,.015)
        for(const s of [-1,1]){
          profile(gripMat,s*.068,.011,[.486,.022,.557,.049,tip-.04,.049,tip-.054,.012,.551,-.005,.493,0],.003)
          if(fine)for(let j=0;j<4;j++)vent(s,.074,.022,tip-.085-j*.039,.022,.014,-.12)
        }
      }
      profile(rubber,0,.157,[tip,.058,tip+.039,.069,rear,-.238,tip+.05,-.273,tip+.007,-.26],.011)
      if(mid){
        for(let j=0;j<10;j++){
          const z=rear-.025+j*.0025
          box(black,0,.047-j*.029,z,.148,.011,.012,.002)
        }
        paired(.078,-.202,tip+.025,.011)
        paired(.078,.009,tip+.023,.011)
        loop(iron,'x',.067,-.186,tip-.034,.028,.005,.81)
      }
    }
    function shoulder(rear,m=walnut){
      const b=rear-.046
      profile(m,0,.148,[.31,.071,.423,.042,.516,.04,.624,.068,b,.045,
        b+.012,-.252,b-.052,-.243,.543,-.123,.404,-.118,.35,-.08],.017)
      if(mid){
        for(const s of [-1,1]){
          profile(m===walnut?woodRed:poly,.073*s,.01,[.482,.016,.634,.037,b-.038,.018,
            b-.046,-.095,.645,-.066,.506,-.055],.003)
          screw(.078*s,-.148,b-.054,s,.011)
        }
      }
      profile(rubber,0,.161,[b-.007,.055,rear-.022,.062,rear,-.215,rear-.012,-.269,
        b,-.254],.009)
      if(fine)for(let i=0;i<12;i++)
        box(graphite,0,.052-i*.026,rear-.022+i*.00195,.13,.006,.01,.001)
      if(mid)loop(iron,'x',0,-.213,b-.073,.027,.004,.93)
    }
    function curvedMag(compact){
      const w=compact?.099:.122
      const path=compact?[-.168,-.085,-.045,-.094,-.048,-.236,-.062,-.325,-.103,-.444,
        -.163,-.555,-.29,-.507,-.234,-.405,-.19,-.296,-.168,-.181]:
        [-.223,-.098,-.012,-.103,-.015,-.281,-.041,-.412,-.107,-.557,-.335,-.502,-.275,-.382,-.24,-.26]
      profile(graphite,0,w,path,.008)
      if(mid){
        for(const s of [-1,1]){
          const x=s*w*.501
          for(let j=0;j<(compact?2:4);j++){
            const z=compact?-.073-.062*j:-.045-.049*j
            const k=compact?-.098:-.086
            profile(black,x,.006,[z,-.228,z-.013,-.326,z+k*.52,-.414,z+k,-.501+j*.013,
              z+k-.012,-.494+j*.012,z-.064,-.405,z-.026,-.321,z-.016,-.228],.002)
          }
          if(fine)for(let i=0;i<4;i++){
            const z=compact?-.113-.003*i*i:-.121-.002*i*i
            screw(x,-.214-i*.062,z,s,.006,phosphate)
          }
        }
        const pad=compact?[-.283,-.49,-.15,-.537,-.168,-.567,-.304,-.518]:
          [-.328,-.485,-.092,-.539,-.112,-.575,-.348,-.515]
        profile(black,0,w+.016,pad,.006)
        profile(iron,0,w+.013,compact?[-.177,-.173,-.043,-.176,-.043,-.198,-.179,-.197]:
          [-.231,-.178,-.012,-.179,-.014,-.211,-.235,-.204],.002)
      }
    }
    function irons(zFront,zBack,h=.113,ringFront=true){
      if(!mid)return
      for(const z of [zFront,zBack]){
        box(iron,0,h+.005,z,.115,.033,.074,.006)
        paired(.059,h+.006,z,.011)
      }
      profile(graphite,0,.052,[zFront-.034,h+.011,zFront+.036,h+.013,
        zFront+.028,h+.057,zFront+.014,h+.082,zFront-.025,h+.082],.004)
      if(ringFront)cylinder(graphite,0,h+.094,zFront,.05,.026,.0018,radial,.041)
      else for(const s of [-1,1])box(iron,.035*s,h+.089,zFront,.013,.065,.039,.002)
      cylinder(iron,0,h+.086,zBack,.043,.039,.002,radial,.021)
      box(graphite,0,h+.043,zBack,.073,.058,.051,.004)
      box(black,0,h+.071,zFront,.012,.052,.018,.002)
      box(lamp,0,h+.098,zFront,.009,.008,.014,.001)
    }
    function reflex(z,h){
      push(0,h,z)
      box(graphite,0,.018,0,.16,.042,.297,.006)
      box(black,0,.043,.031,.153,.033,.204,.006)
      for(const s of [-1,1]){
        paired(.081,.013,s*.083,.013)
        profile(iron,s*.081,.018,[-.034,.025,.092,.026,.074,.163,.061,.188,-.018,.188,-.036,.167],.004)
        if(mid){
          profile(graphite,s*.09,.008,[-.023,.034,.074,.034,.059,.157,.051,.171,-.015,.171],.002)
          screw(s*.096,.065,.023,s,.012)
          screw(s*.096,.119,.023,s,.009)
          box(black,s*.081,.049,-.081,.021,.057,.088,.005)
          axial(iron,'x',s*.094,.057,-.082,.025,.011,.002,sides)
          axial(poly,'x',s*.101,.057,-.082,.019,.006,.001,sides)
          box(ivory,s*.105,.058,-.082,.001,.002,.017,.0004)
        }
      }
      box(poly,0,.172,.025,.163,.03,.096,.008)
      box(graphite,0,.186,.022,.154,.012,.09,.005)
      profile(black,0,.156,[-.15,.026,-.131,.08,-.075,.09,-.031,.055,-.033,.022],.007)
      if(mid){
        for(const side of [-1,1]){
          const start=pos.length/3
          for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]])
            vertex(glass,u*.074,.109+v*.054,.021+side*.005-.006*v,0,0,side,0,u,v)
          quad(start,start+1,start+2,start+3)
          if(side===1){
            cylinder(lamp,0,.109,.029,.0038,.002,0,10)
            loop(lamp,'z',0,.109,.032,.017,.00073)
          }
        }
        box(black,0,.066,.112,.121,.024,.037,.004)
        for(const s of [-1,1]){
          box(poly,s*.03,.069,.133,.036,.014,.009,.001)
          box(ivory,s*.03,.069,.138,.019,.002,.001,0)
          if(s>0)box(ivory,s*.03,.069,.138,.002,.008,.001,0)
        }
        if(fine)label(1,.095,.151,.021,.071,.013,9)
      }
      pop()
    }
    function optic(z,h){
      push(0,h,z)
      box(graphite,0,.014,0,.141,.029,.215,.005)
      box(black,0,.042,0,.128,.046,.181,.009)
      if(mid){
        paired(.071,.009,-.061,.013);paired(.071,.009,.061,.013)
        cylinder(iron,0,.118,0,.073,.13,.004)
        for(const s of [-1,1]){
          cylinder(black,0,.118,s*.073,.077,.032,.003,radial,.057)
          cylinder(glass,0,.118,s*.071,.058,.011,.001)
        }
        axial(black,'x',.08,.118,.013,.047,.045,.002,sides)
        axial(iron,'x',.105,.118,.013,.041,.008,.001,sides)
        axial(black,'y',0,.192,-.012,.034,.024,.001,sides)
        axial(gunmetal,'y',0,.205,-.012,.026,.005,.001,sides)
        box(lamp,.109,.132,.007,.002,.012,.007,0)
        if(fine)label(-1,.073,.117,0,.089,.023,9)
      }else cylinder(iron,0,.113,0,.072,.198,0,8)
      pop()
    }


    function telescope(z,h){
      push(0,h,z)
      const y=.139
      for(const dz of [-.174,.16]){
        box(iron,0,.015,dz,.149,.033,.079,.005)
        profile(black,0,.104,[dz-.031,.019,dz+.031,.019,dz+.023,.108,dz-.024,.108],.006)
        cylinder(graphite,0,y,dz,.074,.055,.004)
        if(mid){
          paired(.075,.011,dz,.014)
          box(phosphate,0,y+.001,dz,.175,.018,.056,.004)
          for(const side of [-1,1])for(const u of [-.013,.013]){
            axial(titanium,'y',side*.079,y+.013,dz+u,.006,.008,.0007,8)
          }
        }
      }
      revolve(black,0,y,[-.493,0,-.493,.094,-.484,.105,-.377,.105,-.344,.098,
        -.25,.06,-.228,.055,.212,.055,.244,.065,.331,.069,.345,.082,.414,.082,.418,.075,.418,0])
      for(const s of [-1,1]){
        const radius=s>0?.082:.105,z0=s>0?.423:-.495
        cylinder(graphite,0,y,z0,radius+.004,.049,.003,radial,radius-.011)
        cylinder(glass,0,y,z0+s*.004,radius-.01,.011,.001)
        if(fine)for(let j=0;j<3;j++)cylinder(gunmetal,0,y,z0-s*(.015-j*.012),radius-.009,.003,.0005,radial,radius-.014)
      }
      if(mid){
        cylinder(black,0,y,-.012,.068,.121,.006)
        ringGrip(knurl,0,y,-.43,.112,.046,38)
        ringGrip(knurl,0,y,.279,.078,.075,32)
        for(const zz of [-.355,-.397,.242,.315])cylinder(zz>0?bronze:iron,0,y,zz,zz>0?.077:.104,.007,.001)
        for(const s of [-1,1]){
          axial(iron,'x',s*.065,y,-.015,.057,.074,.006,radial)
          push(s*.097,y,-.015,0,XTURN)
          ringGrip(knurl,0,0,0,.055,.036,25)
          cylinder(graphite,0,0,s*.018,.044,.006,.001)
          pop()
        }
        push(0,y,-.015,YTURN)
        cylinder(graphite,0,0,.078,.058,.063,.003)
        ringGrip(knurl,0,0,.113,.061,.043,31)
        cylinder(iron,0,0,.134,.049,.007,.002)
        if(fine)for(let j=0;j<34;j++){
          push(0,0,0,0,0,TAU*j/34)
          box(ivory,.0583,0,.079,.0018,.002,j%5?.009:.019,0);pop()
        }
        pop()
        if(fine){
          label(1,.118,y,-.015,.068,.025,12)
          label(-1,.118,y,-.015,.068,.025,12)
          label(1,.106,y,-.383,.062,.017,9)
          box(orange,.079,y,.277,.002,.004,.024,0)
        }
      }
      pop()
    }

    function compactOrRifle(compact){
      const theme=compact?bronze:stone
      if(compact){
        // A forked telescoping stock with steel rails, cheek piece and pad.
        for(const s of [-1,1]){
          rod(iron,[.061*s,.022,.31],[.061*s,.022,.811],.017)
          rod(graphite,[.061*s,-.059,.366],[.061*s,-.124,.792],.014)
        }
        profile(poly,0,.146,[.446,.052,.507,.069,.741,.069,.792,.031,.742,-.006,.515,-.006],.008)
        profile(graphite,0,.129,[.741,.05,.81,.063,.833,-.232,.796,-.222,.742,-.13],.008)
        profile(rubber,0,.141,[.798,.066,.84,.063,.86,-.24,.825,-.249,.803,-.161],.01)
        if(mid){
          paired(.069,-.091,.788,.013)
          paired(.069,.004,.779,.012)
          vents(.074,.033,.516,5,.039,.021,.013,-.15)
          for(let j=0;j<12;j++)box(iron,0,.047-j*.024,.839+j*.0017,.124,.006,.009,.0008)
          loop(graphite,'x',.043,-.167,.766,.023,.005)
        }
      }else slimStock(.89,sand)
      const width=compact?.171:.186
      profile(compact?graphite:theme,0,width,[-.288,.033,-.248,.085,.333,.085,.391,.052,.388,-.068,
        .319,-.094,.303,-.125,.008,-.128,-.005,-.19,-.222,-.177,-.237,-.118,-.286,-.077],.009)
      grip(.23,0,compact?poly:paint(0x6b5943,.72,.06,1))
      trigger(.23);curvedMag(compact);furniture(width)
      // Top housing, ejection rim, selector, roll pins, marking panel.
      profile(compact?iron:bronze,0,width+.008,[-.294,-.019,-.286,.062,-.178,.107,
        .312,.108,.371,.083,.371,.039,.328,-.021],.006)
      cylinder(compact?graphite:iron,0,.043,.046,.071,.651,.004)
      port(compact?.088:.095,.014,.075,.235,.051)
      if(mid){
        const x=width/2
        if(fine){
          // A stepped dust-cover spine, release shoe and roll-pin recess.
          for(const s of [-1,1]){
            profile(compact?iron:bronze,s*(x+.003),.005,[-.267,.061,-.178,.099,.281,.099,
              .303,.083,-.185,.082,-.222,.06],.0014)
            screw(s*(x+.006),.078,-.197,s,.007)
            screw(s*(x+.006),.084,.266,s,.007)
            axial(graphite,'x',s*(x+.008),-.08,-.014,.021,.014,.0012,sides)
            axial(iron,'x',s*(x+.016),-.08,-.014,.015,.005,.0012,sides)
            for(let k=0;k<3;k++)box(poly,s*(x+.019),-.08,-.021+k*.007,.002,.018,.003,0)
          }
        }
        for(const s of [-1,1]){
          profile(compact?black:paint(0x7e6348,.48,.47),s*x,.011,[-.222,-.048,-.045,-.053,-.024,-.169,-.216,-.155],.004)
          box(iron,s*(x+.005),-.063,-.119,.008,.021,.095,.002)
          screw(s*(x+.005),-.066,-.039,s,.01)
          label(s,x+.0061,-.117,-.126,.146,.034)
        }
        box(iron,0,.083,.337,.245,.025,.08,.005)
        for(const side of [-1,1])box(black,side*.111,.087,.347,.027,.041,.071,.004)
        box(graphite,-x-.004,.023,.071,.014,.038,.323,.005)
        box(recess,-x-.013,.024,.072,.005,.021,.307,.002)
        joint=1
        axial(black,'x',-x-.039,.026,-.012,.015,.064,.001,sides)
        axial(knurl,'x',-x-.077,.026,-.012,.024,.027,.002,sides)
        joint=0
        label(-1,x+.006,-.058,.077,.142,.033,8)
        paired(x,-.044,.314,.011)
        paired(x,.044,-.145,.011)
        if(!compact){
          profile(stone,0,.209,[-.24,-.139,-.004,-.15,-.001,-.195,-.236,-.182],.003)
          paired(.105,-.161,-.203,.006);paired(.105,-.173,-.035,.006)
        }
      }
      if(compact){
        cylinder(iron,0,0,-.545,.056,.653,.001)
        profile(teak,0,.176,[-.786,.041,-.671,.088,-.291,.087,-.249,.048,
          -.248,-.083,-.295,-.129,-.657,-.103,-.781,-.06],.013)
        if(mid){
          cylinder(iron,0,.09,-.528,.031,.504,.002)
          for(const side of [-1,1]){
            profile(bronze,side*.087,.013,[-.735,.019,-.665,.06,-.315,.06,-.306,-.081,
              -.649,-.067,-.734,-.039],.004)
            for(let i=0;i<7;i++)vent(side,.094,.028,-.657+i*.048,.032,.028,.23)
            screw(.096*side,-.018,-.704,side,.011)
            screw(.096*side,-.023,-.335,side,.011)
            for(let j=0;j<12;j++)box(graphite,.096*side,-.038,-.634+j*.023,.01,.056,.011,.002)
          }
          loop(iron,'x',-.087,-.065,-.718,.032,.006)
        }
        cylinder(graphite,0,0,-.783,.083,.068,.006)
        cylinder(iron,0,0,-.848,.057,.131,.002)
        ringGrip(knurl,0,0,-.891,.077,.08)
        hollow(0,0,-1.25,.332,.08,.032)
        for(const z of [-1.223,-1.18,-.948])cylinder(graphite,0,0,z,.083,.013,.001,radial,.078)
        if(mid){
          cylinder(bronze,0,0,-1.15,.081,.014,.001,radial,.077)
          if(fine)mark(.0809,.001,-1.052,.123,.023,11)
          irons(-.766,.255,.124)
        }
        rail(0,.125,-.296,.29)
        optic(.005,.158)
      }else{
        cylinder(iron,0,0,-.715,.037,1.02,.003)
        for(const [z,r,d] of [[-.91,.051,.116],[-1.053,.042,.138],[-1.119,.056,.023],[-1.192,.048,.054]])
          cylinder(graphite,0,0,z,r,d,.002)
        hollow(0,0,-1.34,.139,.056,.03)
        if(mid)for(let j=0;j<7;j++){
          push(0,0,-1.286,0,0,j*TAU/7)
          box(recess,.054,0,0,.007,.019,.071,.002)
          pop()
        }
        // Open aluminium fore-end. The daylight windows reveal a barrel and
        // the narrow gas-tube silhouette rather than a painted dark stripe.
        profile(theme,0,.17,[-.949,.047,-.937,.085,-.247,.086,-.246,.037,-.933,.029],.007)
        profile(theme,0,.165,[-.954,-.071,-.942,-.028,-.256,-.037,-.262,-.094,-.891,-.108],.007)
        cylinder(iron,0,.053,-.604,.012,.616,.0005,10)
        for(let j=0;j<=8;j++){
          const z=-.943+j*.084
          for(const s of [-1,1]){
            profile(theme,s*.073,.024,[z-.01,-.047,z+.003,.043,z+.029,.046,z+.012,-.049],.003)
          }
        }
        if(mid){
          vents(.085,.057,-.879,7,.083,.056,.017,-.06)
          vents(.082,-.067,-.879,7,.083,.056,.017,-.06)
          paired(.087,-.044,-.925,.01)
          for(const s of [-1,1]){
            box(black,s*.087,-.032,-.424,.022,.083,.264,.007)
            for(let i=0;i<8;i++)box(poly,s*.098,-.035,-.535+i*.031,.016,.084,.018,.003)
          }
          loop(graphite,'x',-.101,-.054,-.856,.035,.005)
          irons(-.887,.273,.13,false)
        }
        rail(0,.102,-.941,.306,.105)
        rail(0,-.119,-.718,-.403,.094)
        reflex(.048,.138)
      }
    }

    function shotgun(){
      shoulder(.925,walnut)
      profile(iron,0,.174,[-.304,.034,-.247,.079,.311,.079,.397,.037,.392,-.081,
        .253,-.105,.173,-.133,-.132,-.136,-.277,-.094],.012)
      grip(.235,-.015,woodGrip,woodInlay,.034)
      trigger(.235,-.025,1.03)
      port(.087,.003,.065,.273,.063,titanium)
      if(mid){
        label(1,.088,-.044,-.17,.157,.043)
        paired(.088,-.073,.219,.014);paired(.088,.025,.321,.015)
        paired(.088,-.079,-.056,.011)
        // Side saddle with visible stepped rims and crimped polymer hulls.
        box(black,-.098,-.009,.053,.033,.161,.51,.006)
        for(let j=0;j<5;j++){
          const z=-.139+j*.095
          push(-.148,.001,z,YTURN)
          cylinder(j===4?safety:red,0,0,0,.042,.198,.003,sides)
          cylinder(brass,0,0,.083,.044,.047,.003,sides)
          cylinder(brass,0,0,.107,.046,.006,.0008,sides)
          cylinder(iron,0,0,.111,.014,.003,.0004,sides)
          cylinder(chrome,0,0,.113,.01,.002,.0003,10)
          cylinder(rubber,0,0,-.015,.047,.055,.001,sides)
          if(fine)for(let k=0;k<6;k++)cylinder(woodRed,0,0,.011+k*.006,.0424,.001,0,sides)
          pop()
        }
      }
      cylinder(graphite,0,0,-.753,.049,1.039,.002)
      hollow(0,0,-1.32,.272,.054,.036)
      cylinder(iron,0,-.102,-.661,.044,.884,.004)
      ringGrip(knurl,0,-.102,-1.11,.052,.079)
      cylinder(black,0,-.102,-1.146,.039,.021,.001)
      for(const z of [-1.035,-.818,-.263]){
        box(graphite,0,-.054,z,.112,.105,.044,.006)
        cylinder(phosphate,0,-.099,z,.054,.044,.002)
      }
      if(mid){
        rail(0,.089,-.119,.254,.094)
        box(black,0,.116,.212,.098,.052,.067,.005)
        cylinder(iron,0,.162,.206,.033,.028,.001,sides,.017)
        profile(iron,0,.029,[-1.274,.049,-1.198,.049,-1.234,.095,-1.271,.095],.003)
        cylinder(lamp,0,.096,-1.252,.008,.053,.0008,10)
        for(let j=0;j<30;j++)box(iron,0,.053,-1.209+j*.03,.029,.009,.018,.001)
      }
      joint=3
      profile(woodRed,0,.165,[-.74,-.054,-.688,-.042,-.308,-.042,
        -.274,-.074,-.28,-.179,-.318,-.207,-.672,-.201,-.752,-.162],.015)
      if(mid){
        for(let i=0;i<11;i++){
          const z=-.683+i*.034
          box(woodSide,0,-.127,z,.171,.153,.019,.005)
        }
        for(const s of [-1,1])box(iron,s*.045,-.106,-.24,.012,.027,.218,.001)
        paired(.083,-.105,-.71,.013)
      }
      joint=0
    }


    function rotary(){
      // Suspended drive body and a detachable upper carrying bail.
      cylinder(iron,0,0,.038,.212,.713,.013)
      for(const z of [-.286,-.219,.158,.365])cylinder(graphite,0,0,z,.227,.047,.005)
      cylinder(black,0,0,.417,.195,.104,.009)
      cylinder(gunmetal,0,0,.476,.155,.029,.003)
      cylinder(graphite,0,0,.498,.112,.034,.003)
      cylinder(iron,0,0,.519,.061,.013,.002)
      if(mid)for(let j=0;j<10;j++){
        const u=cos(j*TAU/10),v=sin(j*TAU/10)
        cylinder(gunmetal,u*.188,v*.188,.39,.015,.025,.002,6)
        cylinder(recess,u*.188,v*.188,.404,.008,.005,0,6)
      }
      for(const s of [-1,1]){
        profile(black,.07*s,.043,[.251,.047,.406,.047,.69,.022,.739,-.024,.69,-.075,.398,-.015,.26,-.029],.006)
        rod(iron,[s*.06,-.141,.298],[s*.06,-.161,.691],.02)
      }
      profile(rubber,0,.204,[.665,.076,.75,.093,.76,-.267,.684,-.244,.638,-.17],.011)
      box(black,0,-.197,.224,.16,.106,.184,.01)
      grip(.244,-.078,poly);trigger(.244,-.076)
      profile(graphite,0,.176,[-.349,-.14,-.137,-.144,-.184,-.246,-.297,-.251],.013)
      box(gripMat,0,-.272,-.242,.157,.1,.14,.011)
      for(const z of [.124,-.19])profile(iron,0,.101,[z-.035,.172,z+.032,.171,z+.039,.321,z-.009,.329],.006)
      rod(rubber,[0,.313,-.203],[0,.313,.165],.042,.042,radial)
      if(mid){
        for(let i=0;i<9;i++)cylinder(gripMat,0,.313,-.155+i*.033,.045,.017,.001,sides)
        for(const z of [.122,-.189])paired(.053,.278,z,.013)
      }
      // Asymmetric feed housing, finned motor, flexible control lead.
      box(graphite,.167,-.004,.02,.171,.31,.428,.025)
      profile(iron,.262,.047,[-.189,-.084,-.193,.097,-.151,.14,.18,.14,.225,.08,.218,-.133,.11,-.159],.01)
      box(safety,.29,.069,.018,.017,.094,.313,.005)
      box(black,.292,-.059,.064,.026,.122,.26,.01)
      if(mid){
        label(1,.3,.074,.015,.262,.051,13)
        label(1,.307,-.044,.063,.213,.049)
        box(iron,.307,-.095,.083,.009,.046,.174,.003)
        box(recess,.312,-.095,.083,.005,.034,.164,.002)
        box(graphite,.315,-.112,.083,.009,.004,.141,.001)
        for(const z of [.002,.165])screw(.312,-.095,z,1,.004)
        for(const y of [-.117,.106])for(const z of [-.155,.163])screw(.286,y,z,1,.012)
        vents(.288,-.011,-.167,4,.022,.013,.096,.29)
        for(const s of [-1,1]){
          line(rubber,[[.17*s,.061,.401],[.268*s,.105,.386],[.32*s,.131,.325],
            [.332*s,.144,.191],[.304*s,.155,-.022],[.248*s,.18,-.117],[.169*s,.104,-.211]],.012)
        }
      }
      cylinder(graphite,-.212,-.041,.036,.112,.553,.007)
      cylinder(iron,-.212,-.041,.309,.116,.058,.002)
      cylinder(black,-.212,-.041,.353,.084,.058,.002)
      if(mid){
        for(let j=0;j<12;j++)cylinder(phosphate,-.212,-.041,-.09+j*.029,.119,.012,.001,sides)
        // Curved linked metallic belt bends toward a compact side box.
        box(olive,-.226,-.215,.071,.284,.205,.38,.016)
        box(black,-.23,-.131,.071,.294,.045,.403,.007)
        profile(graphite,-.392,.058,[-.171,-.071,-.149,-.051,.094,-.051,.112,-.135,-.14,-.17,-.171,-.148],.006)
        box(olive,-.372,-.133,.027,.059,.029,.272,.005)
        if(fine)for(const z of [-.138,.076])screw(-.422,-.089,z,-1,.008)
        for(let j=0;j<10;j++){
          joint=12+j
          const a=-.58+j*.277,x=-.243-.147*sin(a),y=-.067+.191*cos(a)
          push(x,y,-.036,0,0,a)
          cylinder(brass,0,0,.021,.018,.173,.001,sides)
          cylinder(iron,0,0,.1,.0186,.006,.0009,sides)
          cylinder(graphite,0,0,.025,.022,.033,.002,sides)
          revolve(copper,0,0,[-.125,.003,-.1,.012,-.066,.013],sides)
          box(black,-.018,0,.025,.02,.021,.021,.001)
          pop()
        }
        joint=0
        label(-1,.37,-.222,.071,.236,.052,14)
      }
      // The barrel group, open-spoked collars, and fasteners rotate together.
      joint=2
      cylinder(graphite,0,0,-.799,.044,.973,.003)
      for(let j=0;j<6;j++){
        const angle=TAU*j/6
        push(0,0,0,0,0,angle)
        cylinder(hot,0,.138,-.808,.041,1.014,.003)
        for(const [z,r,d] of [[-.39,.052,.134],[-.62,.045,.187],[-1.235,.047,.106]])
          cylinder(z>-1?graphite:hot,0,.138,z,r,d,.003)
        hollow(0,.138,-1.363,.11,.047,.025,hot)
        if(mid){
          for(const z of [-1.181,-.623,-.465]){
            box(graphite,0,.081,z,.055,.114,.042,.006)
            cylinder(iron,0,.138,z,.052,.042,.003,radial,.041)
          }
          cylinder(titanium,0,.138,-1.311,.048,.009,.0006,radial,.04)
          cylinder(iron,0,.138,-1.341,.048,.012,.0008,radial,.038)
          push(0,0,0,0,0,PI/6)
          cylinder(phosphate,0,.164,-1.18,.015,.071,.0017,6)
          cylinder(recess,0,.164,-1.217,.008,.003,0,6)
          pop()
        }
        pop()
      }
      for(const z of [-1.171,-.624,-.454]){
        cylinder(graphite,0,0,z,.208,.058,.005,radial,.18)
        cylinder(z<-1?bronze:iron,0,0,z,.209,.025,.002,radial,.206)
        if(fine)for(let j=0;j<12;j++){
          push(0,0,0,0,0,j*TAU/12)
          axial(gunmetal,'y',0,.211,z,.01,.009,.001,6)
          pop()
        }
      }
      joint=0
    }

    function rocket(){
      cylinder(graphite,0,0,.086,.101,1.606,.004,radial,.082)
      cylinder(recess,0,0,-.556,.082,.026,.001)
      cylinder(graphite,0,0,-.681,.108,.032,.004,radial,.082)
      if(fine){
        cylinder(titanium,0,0,-.716,.097,.004,.001,radial,.082)
        cylinder(graphite,0,0,-.68,.082,.018,.002,radial,.079)
      }
      revolve(iron,0,0,[.655,.11,.705,.115,.826,.16,.966,.224,1.009,.228,1.03,.223,
        1.038,.216,1.038,.189,1.015,.182,.954,.178,.82,.119,.738,.073])
      cylinder(recess,0,0,.891,.131,.017,.002)
      cylinder(black,0,0,.995,.236,.033,.003,radial,.22)
      // Two curved wood heat shields, held by blackened bands.
      for(let j=0;j<2;j++)revolve(walnut,0,0,[.25,.104,.262,.122,.296,.134,.626,.134,
        .674,.123,.707,.11],radial,.22,.017+PI*j,PI-.035)
      for(const z of [.301,.438,.628]){
        cylinder(black,0,0,z,.142,.029,.003,radial,.129)
        if(mid){
          cylinder(gunmetal,0,0,z-.009,.143,.004,.001,radial,.14)
          for(const s of [-1,1])screw(s*.14,0,z,s,.011)
        }
      }
      cylinder(olive,0,0,-.13,.108,.711,.009)
      for(const z of [-.657,-.603,-.453,-.162,.16,.224]){
        cylinder(iron,0,0,z,.121,.026,.002,radial,z<-.55?.082:0)
        if(mid)paired(.121,0,z,.009)
      }
      box(graphite,0,-.096,.138,.139,.105,.244,.013)
      grip(.227,-.043,woodGrip,woodInlay);trigger(.223,-.042)
      grip(-.245,-.019,woodGrip,woodInlay,-.18)
      if(mid){
        profile(iron,0,.113,[-.341,-.049,-.135,-.063,-.164,-.172,-.288,-.18],.009)
        box(graphite,.101,.025,-.042,.029,.114,.233,.005)
        label(1,.1165,.026,-.043,.194,.046)
        for(const z of [-.127,.043])screw(.116,-.012,z,1,.008)
        for(const z of [.219,-.454])loop(iron,'x',.091,-.074,z,.037,.006)
        // Offset sight bracket is intentionally asymmetric.
        profile(iron,-.116,.073,[-.191,.027,.091,.003,.104,.187,-.117,.182],.007)
        cylinder(graphite,-.142,.202,-.039,.065,.32,.005)
        ringGrip(knurl,-.142,.202,.11,.08,.089,24)
        cylinder(rubber,-.142,.202,.18,.09,.077,.004,radial,.051)
        cylinder(glass,-.142,.202,.205,.052,.011,.001)
        cylinder(black,-.142,.202,-.195,.079,.082,.004,radial,.055)
        cylinder(glass,-.142,.202,-.219,.058,.009,.001)
        axial(iron,'x',-.213,.175,-.042,.047,.065,.004,sides)
        axial(black,'y',-.146,.284,.003,.034,.06,.002,sides)
        irons(-.612,.184,.11,false)
        label(-1,.247,.174,-.042,.073,.026,12)
      }
      joint=4
      rocketHead()
      joint=0
    }
    // Shared in-flight game prop and display model. The enclosing launcher
    // never draws a second projectile while the simulated one is in flight.
    function rocketHead(){
      cylinder(graphite,0,0,-.537,.048,.346,.003,sides)
      cylinder(black,0,0,-.696,.072,.04,.002,sides)
      cylinder(bronze,0,0,-.374,.052,.028,.002,sides)
      for(const z of [-.619,-.592,-.565,-.441])cylinder(iron,0,0,z,.051,.014,.001,sides)
      if(mid)for(let i=0;i<4;i++){
        push(0,0,0,0,0,PI/2*i)
        box(olive,0,.053,-.474,.009,.024,.143,.002)
        pop()
      }
      revolve(olive,0,0,[-1.342,.019,-1.296,.048,-1.192,.099,-1.09,.137,
        -1.055,.146,-.966,.138,-.841,.083,-.81,.072,-.726,.069,-.706,.085])
      cylinder(iron,0,0,-1.339,.025,.042,.003,sides)
      cylinder(safety,0,0,-1.057,.148,.026,.003)
      cylinder(graphite,0,0,-.75,.079,.036,.002)
      if(mid){
        cylinder(safety,0,0,-1.023,.145,.008,.001)
        cylinder(black,0,0,-.809,.078,.017,.002)
        for(const s of [-1,1])label(s,.144,-.003,-.985,.064,.031,14)
        for(let i=0;i<8;i++){
          push(0,0,0,0,0,i*PI/4)
          axial(gunmetal,'y',0,.146,-1.057,.007,.008,.001,8)
          pop()
        }
      }
    }

    function revolving(){
      slimStock(.88,poly)
      profile(purple,0,.187,[.045,.061,.329,.075,.385,.043,.375,-.098,.227,-.161,.048,-.127],.009)
      box(black,0,.073,-.134,.165,.073,.826,.012)
      cylinder(graphite,0,0,-.782,.105,.713,.004)
      cylinder(purple,0,0,-.731,.121,.493,.007)
      hollow(0,0,-1.20,.219,.112,.085)
      cylinder(iron,0,0,-1.123,.119,.051,.003)
      ringGrip(knurl,0,0,-1.018,.13,.101,22)
      if(mid){
        for(const z of [-.942,-.531])cylinder(iron,0,0,z,.132,.066,.003)
        box(iron,0,-.113,-.732,.123,.045,.423,.005)
        for(const side of [-1,1]){
          box(graphite,side*.118,0,-.727,.045,.087,.341,.004)
          for(let j=0;j<8;j++)box(iron,side*.142,0,-.878+j*.043,.019,.114,.024,.002)
        }
        rail(0,.132,-.967,.243,.115)
        optic(-.11,.16)
        mark(.095,.018,.211,.186,.057)
        paired(.095,-.065,.234,.014)
        paired(.095,.025,.34,.011)
      }
      grip(.241,-.058);trigger(.239,-.051,.91)
      profile(graphite,0,.121,[-.622,-.106,-.467,-.096,-.346,-.204,-.402,-.278,-.549,-.211],.008)
      grip(-.438,-.123,poly,gripMat,-.069)
      // Six independently rounded chambers read through the open frame.
      const cy=-.163
      push(0,0,-.083)
      transform.scale(new T.Vector3(1,1,.819))
      cylinder(iron,0,cy,.077,.233,.04,.006)
      cylinder(graphite,0,cy,-.449,.221,.052,.007)
      joint=5
      cylinder(black,0,cy,-.181,.129,.513,.006)
      for(let i=0;i<6;i++){
        push(0,cy,0,0,0,i*PI/3)
        cylinder(purple,0,.163,-.181,.078,.442,.006)
        cylinder(iron,0,.163,-.393,.081,.041,.002)
        cylinder(brass,0,.163,.036,.077,.029,.002)
        if(mid){
          cylinder(graphite,0,.163,-.355,.079,.019,.002)
          cylinder(iron,0,.163,-.063,.08,.034,.002)
          box(black,0,.24,-.202,.037,.01,.18,.004)
          box(safety,0,.245,-.153,.026,.003,.035,.0006)
          for(const side of [-1,1])rod(phosphate,[.039*side,.228,-.307],[.039*side,.228,-.117],.004)
        }
        pop()
      }
      joint=0
      box(iron,0,cy-.218,-.171,.073,.048,.564,.004)
      for(const z of [-.444,.073]){
        box(graphite,0,cy-.232,z,.082,.073,.083,.006)
        paired(.043,cy-.232,z,.013)
      }
      if(mid){
        cylinder(safety,0,cy,-.422,.23,.012,.002,radial,.19)
        cylinder(black,0,cy,-.459,.239,.043,.003,radial,.211)
        for(let i=0;i<10;i++)cylinder(titanium,.203*sin(i*TAU/10),cy+.203*cos(i*TAU/10),-.474,.012,.013,.001,6)
      }
      pop()
      if(mid){
        for(const side of [-1,1]){
          profile(iron,side*.095,.018,[-.051,.031,.035,.078,.085,.062,.059,-.082,-.012,-.096,-.043,-.061],.005)
          screw(.104*side,.022,.021,side,.021)
          box(black,.116*side,-.036,.021,.025,.041,.053,.003)
          for(let j=0;j<5;j++)box(iron,.131*side,-.049+j*.007,.021,.006,.003,.041,.0005)
        }
      }
    }


    function longRifle(){
      // Long slab-sided receiver with a stepped cheek rest and open barrel shroud.
      profile(ice,0,.213,[-.382,.074,-.304,.121,.383,.126,.518,.087,.569,-.051,.465,-.094,
        .325,-.141,.01,-.125,-.036,-.195,-.269,-.191,-.336,-.098,-.381,-.088],.014)
      profile(graphite,0,.169,[.417,.081,.775,.112,.914,.08,.925,-.137,.781,-.124,
        .688,-.089,.539,-.086,.452,-.052],.012)
      profile(poly,0,.156,[.498,.099,.546,.148,.816,.151,.841,.103,.777,.07,.53,.07],.008)
      profile(ice,0,.122,[.677,-.066,.886,-.049,.928,-.242,.863,-.26,.706,-.16],.007)
      profile(rubber,0,.177,[.874,.108,.942,.09,.96,-.248,.915,-.27,.877,-.224],.012)
      if(mid){
        const n=13
        for(let i=0;i<n;i++)box(black,0,.071-i*.024,.945+i*.0012,.149,.011,.012,.002)
        for(const s of [-1,1]){
          vent(s,.083,.014,.718,.232,.053,-.08)
          screw(.089*s,.012,.698,s,.013)
          screw(.086*s,-.073,.842,s,.01)
          screw(.084*s,.112,.582,s,.01)
          screw(.084*s,.112,.774,s,.01)
        }
        loop(iron,'x',.089,-.141,.811,.031,.006)
      }
      grip(.243,-.023);trigger(.233,-.019)
      furniture(.213,-.006)
      profile(graphite,0,.139,[-.28,-.141,-.021,-.157,-.007,-.397,-.276,-.43],.008)
      profile(black,0,.158,[-.299,-.401,-.005,-.371,.003,-.401,-.29,-.449],.004)
      if(mid){
        for(const s of [-1,1]){
          for(let j=0;j<4;j++){
            const z=-.069-j*.057
            box(iron,s*.071,-.293,z,.012,.172,.025,.004)
          }
          label(s,.108,.015,.391,.15,.043)
          label(s,.108,-.043,-.164,.11,.022,8)
          for(const z of [-.322,-.218,.243,.407])screw(.107*s,.092,z,s,.012)
        }
        for(const side of [-1,1]){
          // A separate reinforcing cheek and shallow magwell step.
          profile(phosphate,side*.108,.009,[-.302,-.092,-.284,-.103,-.046,-.108,
            -.038,-.126,-.048,-.145,-.274,-.146],.003)
          box(iron,side*.112,-.121,-.168,.004,.008,.16,.001)
          screw(.112*side,-.125,-.265,side,.008)
          screw(.112*side,-.125,-.066,side,.008)
          for(const z of [-.278,-.232,-.186])vent(side,.107,.041,z,.033,.018,0,phosphate)
          if(side<0){
            profile(phosphate,-.106,.011,[-.033,.055,.25,.055,.274,.018,.243,-.024,-.04,-.022],.003)
            vent(side,.112,.018,.109,.221,.031,-.015)
          }
        }
        port(.11,.014,.074,.248,.072,titanium)
        joint=6
        axial(graphite,'x',.132,.025,.118,.022,.044,.002,sides)
        axial(iron,'x',.156,.025,.118,.019,.014,.002,sides)
        rod(iron,[.143,.025,.118],[.223,-.044,.209],.016,.022)
        rod(knurl,[.214,-.035,.202],[.256,-.071,.226],.034,.029,radial)
        joint=0
      }
      cylinder(iron,0,0,-1.019,.053,1.185,.002)
      cylinder(graphite,0,0,-.37,.101,.238,.006)
      cylinder(hot,0,0,-1.375,.047,.425,.003)
      profile(ice,0,.185,[-1.107,.042,-1.098,.092,-.288,.125,-.289,.046],.008)
      profile(ice,0,.186,[-1.111,-.058,-.312,-.062,-.301,-.131,-1.083,-.119],.008)
      for(const s of [-1,1]){
        for(let i=0;i<8;i++){
          const z=-1.091+i*.104
          profile(ice,s*.082,.021,[z-.013,-.065,z-.005,.051,z+.019,.051,z+.011,-.067],.004)
        }
        if(mid){
          for(let j=0;j<6;j++)vent(s,.093,.067,-1.022+j*.107,.065,.021,.02,phosphate)
          for(let j=0;j<6;j++)vent(s,.094,-.091,-.994+j*.107,.048,.016,0,phosphate)
          screw(.096*s,-.063,-1.072,s,.011)
          screw(.096*s,.015,-.356,s,.012)
        }
      }
      rail(0,.126,-.871,.397,.118)
      box(iron,0,.093,-.581,.119,.061,.704,.003)
      telescope(-.067,.162)
      // Folded two-leg support with telescoping shafts and rubber feet.
      box(graphite,0,-.107,-1.005,.235,.116,.126,.012)
      for(const s of [-1,1]){
        axial(iron,'x',s*.121,-.121,-1.01,.061,.053,.003,radial)
        screw(s*.148,-.122,-1.011,s,.023)
        const p=x=>[s*(.127+x*.024),-.132-x*.063,-1.008+x*.68]
        rod(graphite,p(.01),p(.65),.026,.024)
        rod(gunmetal,p(.6),p(.905),.017)
        rod(rubber,p(.888),p(1),.027,.037)
        if(mid){
          for(let i=0;i<5;i++)rod(black,p(.481+i*.036),p(.507+i*.036),.029)
          rod(iron,[s*.122,-.156,-.91],[s*.12,-.186,-.704],.008)
        }
      }
      for(const z of [-1.143,-1.226,-1.435])cylinder(graphite,0,0,z,.06,.027,.002)
      cylinder(iron,0,0,-1.502,.072,.096,.003)
      // Side windows in the brake remain open in close-up.
      hollow(0,0,-1.72,.042,.102,.036)
      cylinder(hot,0,0,-1.536,.095,.044,.003)
      for(const s of [-1,1])box(iron,0,s*.077,-1.616,.185,.041,.168,.006)
      for(let j=0;j<3;j++){
        const z=-1.679+j*.056
        cylinder(hot,0,0,z,.089,.015,.001,radial,.036)
        if(mid)for(const s of [-1,1])profile(graphite,s*.085,.018,[z-.02,-.09,z-.005,-.09,
          z+.023,.084,z+.007,.084],.002)
      }
    }
    function laserCannon(){
      // White ceramic panels wrap a deep blue frame. The copper lattice
      // and the three interrupted focusing collars remain visible end-on.
      profile(indigo,0,.188,[.276,.098,.498,.129,.672,.092,.847,.108,.88,-.079,
        .765,-.093,.688,-.048,.434,-.062,.308,-.117],.013)
      profile(ceramic,0,.176,[.335,.095,.463,.158,.654,.142,.734,.103,.841,.091,
        .845,.014,.684,.009,.472,.039,.381,.022],.012)
      profile(ceramic,0,.149,[.392,-.01,.486,-.033,.776,-.183,.853,-.139,
        .87,-.234,.781,-.232,.48,-.111,.413,-.066],.009)
      profile(indigo,0,.163,[.746,.063,.867,.077,.89,-.217,.812,-.26,
        .755,-.207,.783,-.157,.789,-.059],.009)
      profile(gripMat,0,.192,[.839,.075,.891,.072,.91,-.187,.889,-.262,
        .853,-.263,.837,-.196],.011)
      if(mid){
        for(const side of [-1,1]){
          profile(cobalt,side*.089,.012,[.421,.083,.47,.118,.674,.093,.736,.041,.482,.056],.003)
          box(ion,side*.095,.079,.552,.004,.006,.151,.001)
          screw(side*.096,.076,.45,side,.009)
          screw(side*.097,-.031,.816,side,.012)
          for(let j=0;j<5;j++)vent(side,.094,-.024,.491+j*.046,.02,.042,.32)
          rod(coil,[side*.059,-.063,.441],[side*.059,-.159,.815],.009)
        }
        for(let j=0;j<11;j++)box(poly,0,.047-j*.026,.891+j*.00128,.173,.009,.011,.002)
      }
      grip(.242,-.016,indigo,gripMat);trigger(.244,-.008)
      profile(indigo,0,.231,[-.337,.043,-.197,.143,.243,.139,.396,.074,.382,-.078,
        .312,-.134,.096,-.138,.047,-.11,-.088,-.193,-.288,-.137],.014)
      profile(ceramic,0,.241,[-.352,.054,-.216,.154,.236,.157,.387,.09,.328,.012,
        .249,-.026,-.246,-.024,-.351,.018],.011)
      profile(graphite,0,.19,[-.216,.14,-.105,.189,.201,.189,.241,.143],.005)
      if(mid){
        for(const side of [-1,1]){
          profile(indigo,side*.124,.018,[-.298,.077,-.212,.113,.156,.119,.216,.087,
            .187,.039,-.222,.021,-.296,.045],.005)
          profile(cobalt,side*.133,.009,[-.229,.092,-.16,.101,.122,.101,.137,.061,
            -.243,.046],.003)
          for(let j=0;j<7;j++){
            const z=-.197+j*.044
            push(.14*side,.076,z,.242)
            box(ion,0,0,0,.008,.033,.024,.003)
            pop()
          }
          screw(.128*side,.072,.322,side,.012)
          screw(.128*side,.071,-.251,side,.009)
          profile(cobalt,.118*side,.016,[.116,-.031,.291,-.033,.331,-.071,.268,-.095,.071,-.093],.003)
          label(side,.127,-.062,.205,.191,.042)
          screw(.118*side,-.029,.019,side,.012)
          axial(black,'x',side*.127,.042,.217,.045,.024,.003,radial)
          axial(coil,'x',side*.139,.042,.217,.037,.012,.001,radial,.021)
          axial(ion,'x',side*.139,.042,.217,.019,.011,.001,sides)
          line(black,[[side*.134,-.009,.124],[side*.159,-.046,.071],
            [side*.162,-.081,.025],[side*.131,-.188,-.047],[side*.085,-.193,-.134]],.012)
        }
        rail(0,.191,-.106,.208,.112,indigo)
        reflex(.078,.221)
      }
      // Removable-looking energy block. Its shield leaves the edge of
      // the translucent core and a power strip visible on both sides.
      profile(indigo,0,.174,[-.283,-.048,-.037,-.066,-.027,-.266,-.081,-.317,
        -.238,-.311,-.29,-.246],.009)
      box(ceramic,0,-.205,-.157,.182,.126,.156,.008)
      box(black,0,-.286,-.16,.19,.05,.22,.008)
      if(mid){
        for(const side of [-1,1]){
          box(coil,side*.091,-.194,-.16,.011,.118,.097,.005)
          box(indigo,side*.098,-.19,-.16,.009,.107,.067,.003)
          for(let j=0;j<4;j++)box(ion,.103*side,-.158-.021*j,-.16,.007,.009,.04,.001)
          screw(side*.096,-.288,-.219,side,.009)
        }
      }
      profile(indigo,0,.166,[-.657,-.085,-.272,-.076,-.289,-.157,-.471,-.208,-.62,-.145],.012)
      grip(-.392,-.101,indigo,gripMat,-.066)
      box(ceramic,0,-.181,-.398,.163,.044,.174,.006)
      cylinder(indigo,0,0,-.774,.082,.967,.004)
      cylinder(cobalt,0,0,-.599,.112,.594,.007)
      for(let j=0;j<8;j++){
        const z=-.337-j*.066
        cylinder(coil,0,0,z,.137,.034,.0035,sides)
        cylinder(ion,0,0,z-.024,.129,.013,.002,sides)
        if(fine)cylinder(bronze,0,0,z+.009,.139,.005,.0005,sides)
      }
      for(const side of [-1,1]){
        // The side fins open slightly during a pulse.
        joint=10
        for(let j=0;j<6;j++){
          const z=-.375-j*.08
          profile(j%3===0?ceramic:enamel,side*.105,.087,
            [z+.034,.041,z-.034,.063,z-.096,.156,z-.068,.184,z-.014,.173,z+.039,.109],.004)
          if(mid)screw(.149*side,.093,z-.027,side,.008)
        }
        joint=0
        profile(ceramic,side*.087,.093,[-.862,-.043,-.299,-.038,-.281,-.094,-.731,-.163,-.858,-.122],.011)
        profile(indigo,side*.133,.017,[-.817,-.072,-.436,-.063,-.538,-.111,-.745,-.128],.003)
        if(mid){
          box(ion,side*.142,-.085,-.688,.004,.007,.176,.001)
          screw(.133*side,-.079,-.836,side,.01)
          screw(.133*side,-.072,-.36,side,.01)
          line(graphite,[[side*.133,-.048,-.257],[side*.167,-.025,-.318],
            [side*.167,-.01,-.764],[side*.132,-.003,-.865]],.012)
        }
      }
      cylinder(indigo,0,0,-.914,.154,.154,.009)
      cylinder(ion,0,0,-1.088,.091,.376,.004)
      for(let j=0;j<3;j++){
        const z=-.907-.176*j
        cylinder(j===1?graphite:indigo,0,0,z,.166,.077,.005,radial,.083)
        cylinder(ceramic,0,0,z-.014,.176,.029,.002,radial,.161)
        cylinder(ion,0,0,z-.04,.149,.012,.001,radial,.083)
        if(mid){
          for(let i=0;i<8;i++){
            push(0,0,z,0,0,i*PI/4)
            axial(j===1?cobalt:iron,'y',0,.179,-.014,.012,.01,.002,6)
            pop()
          }
        }
      }
      for(let j=0;j<4;j++){
        push(0,0,-1.103,0,0,PI*.25+j*PI*.5)
        cylinder(cobalt,.111,0,0,.026,.347,.002,sides)
        if(mid)cylinder(coil,.136,0,0,.008,.322,.001,10)
        pop()
      }
      hollow(0,0,-1.423,.169,.117,.078,indigo)
      cylinder(cobalt,0,0,-1.326,.127,.127,.004,radial,.104)
      cylinder(ion,0,0,-1.405,.079,.013,.002)
      cylinder(beam,0,0,-1.415,.044,.01,.001)
      cylinder(coil,0,0,-1.412,.065,.012,.001,radial,.053)
      joint=9
      for(let j=0;j<6;j++){
        push(0,0,0,0,0,j*PI/3)
        profile(ceramic,0,.115,[-1.409,.106,-1.393,.149,-1.304,.174,-1.276,.147,-1.292,.119],.005)
        if(mid){
          box(indigo,0,.147,-1.34,.056,.04,.066,.004)
          box(ion,0,.17,-1.343,.012,.009,.045,.001)
          cylinder(indigo,0,.134,-1.397,.011,.009,.001,6)
        }
        pop()
      }
      joint=0
    }

    function flameProjector(){
      // A compact industrial silhouette. Isolated from the player mesh so
      // that hose loops, tank straps and the dial survive the turntable view.
      profile(black,0,.157,[.284,.098,.827,.074,.861,-.059,.741,-.102,.441,-.065,.332,-.103],.011)
      profile(iron,0,.126,[.392,-.036,.522,-.067,.783,-.203,.847,-.141,.824,-.259,
        .72,-.212,.513,-.121,.417,-.097],.007)
      profile(gripMat,0,.164,[.792,.061,.869,.047,.891,-.254,.836,-.281,.794,-.242,.767,-.152],.009)
      if(mid){
        for(let j=0;j<11;j++)box(black,0,.022-j*.026,.869+j*.00136,.143,.015,.008,.001)
        for(const side of [-1,1]){
          profile(cover,.081*side,.019,[.438,.021,.819,-.005,.792,-.057,.535,-.049],.004)
          screw(.093*side,-.026,.778,side,.013)
          screw(.093*side,-.017,.521,side,.012)
        }
      }
      // The red vessel has rolled lips, contrasting bands and a recessed cap.
      const tank=.142
      revolve(crimson,0,tank,[.014,.042,.037,.069,.066,.088,.113,.103,.163,.107,.644,.107,
        .689,.103,.722,.092,.753,.069,.779,.039,.78,0])
      for(const z of [.129,.245,.588,.666]){
        const m=z===.129||z===.666?amber:graphite
        cylinder(m,0,tank,z,.114,.036,.003,radial,.102)
        if(mid){
          cylinder(iron,0,tank,z+.012,.1145,.005,.001,radial,.111)
          for(const side of [-1,1]){
            box(m,.109*side,.082,z,.027,.102,.039,.005)
            screw(.124*side,.05,z,side,.009)
          }
        }
      }
      if(mid){
        cylinder(black,0,tank,.775,.045,.062,.002,sides)
        cylinder(brass,0,tank,.806,.034,.012,.002,sides)
        cylinder(black,0,tank,.815,.024,.012,.001,6)
        for(const side of [-1,1]){
          box(black,.107*side,.147,.413,.01,.086,.234,.008)
          label(side,.113,.153,.413,.203,.05)
          for(const z of [.316,.51])screw(.112*side,.12,z,side,.006)
        }
      }
      grip(.232,-.026,poly,gripMat);trigger(.235,-.025)
      profile(iron,0,.201,[-.389,.084,-.268,.132,.098,.092,.377,.042,.344,-.104,.179,-.14,
        .043,-.103,-.061,-.179,-.307,-.143,-.386,-.092],.011)
      profile(amber,0,.223,[-.39,.089,-.302,.148,-.11,.164,.063,.092,.121,.015,
        -.212,-.029,-.338,.01],.009)
      profile(black,0,.203,[-.434,-.069,-.206,-.089,-.233,-.195,-.387,-.191],.007)
      grip(-.407,-.101,poly,gripMat,-.069)
      box(cover,0,-.186,-.401,.153,.032,.149,.006)
      if(mid){
        for(const side of [-1,1]){
          box(graphite,.109*side,-.066,.186,.022,.054,.195,.007)
          screw(.119*side,-.063,.115,side,.01)
          screw(.119*side,-.063,.243,side,.01)
          label(side,.113,.062,-.018,.139,.055,13)
          screw(.113*side,.071,-.342,side,.011)
          screw(.113*side,.018,.046,side,.009)
          box(iron,.11*side,-.077,-.198,.062,.064,.116,.007)
          for(let j=0;j<3;j++)box(knurl,.144*side,-.077,-.227+j*.029,.015,.044,.017,.002)
        }
      }
      // The small vertically carried bottle gives the hand and foregrip
      // distinct negative spaces, even in a tiny overhead HUD thumbnail.
      push(0,-.298,-.097,YTURN)
      revolve(crimson,0,0,[-.164,0,-.164,.066,-.151,.085,-.132,.092,.086,.092,
        .117,.079,.133,.052,.162,.052])
      cylinder(iron,0,0,-.143,.096,.032,.004)
      cylinder(black,0,0,.113,.081,.034,.002)
      cylinder(brass,0,0,.152,.079,.043,.003,sides)
      cylinder(amber,0,0,-.071,.093,.032,.001,radial,.088)
      cylinder(graphite,0,0,.046,.093,.027,.002,radial,.088)
      if(mid){
        for(const side of [-1,1]){
          box(cover,side*.09,0,-.004,.013,.116,.053,.003)
          label(side,.098,0,-.004,.049,.07,13)
        }
      }
      pop()
      const gaugeY=.064,gaugeZ=-.209
      if(mid){
        for(const side of [-1,1]){
          axial(black,'x',side*.119,gaugeY,gaugeZ,.085,.061,.005,radial)
          axial(brass,'x',side*.148,gaugeY,gaugeZ,.074,.023,.003,radial)
          axial(graphite,'x',side*.157,gaugeY,gaugeZ,.064,.013,.002,radial)
          axial(ivory,'x',side*.164,gaugeY,gaugeZ,.057,.005,.001,radial)
          for(let j=0;j<13;j++){
            push(.167*side,gaugeY,gaugeZ,(j-6)*.31)
            box(j<3?crimson:black,0,.047,0,.003,j%3?.008:.016,.003,.0005)
            pop()
          }
          joint=11
          rod(signal,[.169*side,gaugeY,gaugeZ],[.169*side,gaugeY+.022,gaugeZ+.037],.004,.0015,8)
          joint=0
          axial(graphite,'x',side*.17,gaugeY,gaugeZ,.009,.012,.001,sides)
          for(const z of [-.092,.114]){
            axial(brass,'x',side*.109,.029,z,.031,.074,.003,6)
            axial(black,'x',side*.146,.029,z,.026,.036,.002,12)
          }
          line(gripMat,[[.154*side,.031,-.092],[.17*side,.023,-.074],[.188*side,-.004,-.025],
            [.191*side,-.03,.058],[.188*side,-.029,.114],[.161*side,.003,.143],[.143*side,.033,.113]],.013)
        }
        cylinder(brass,0,tank,-.014,.049,.075,.003,6)
        cylinder(iron,0,tank,-.056,.041,.046,.003,sides)
        axial(bronze,'y',0,.188,-.043,.026,.078,.003,8)
        axial(black,'y',0,.239,-.043,.048,.027,.001,sides)
        loop(signal,'y',0,.252,-.043,.052,.009)
        for(let j=0;j<3;j++){
          push(0,.253,-.043,0,j*TAU/3)
          box(red,.025,0,0,.053,.012,.013,.002);pop()
        }
        axial(titanium,'y',0,.258,-.043,.014,.01,.001,6)
        // Distinct braided line and metal ferrules run along the entire body.
        line(gripMat,[[-.04,.136,-.038],[-.114,.19,-.064],[-.149,.196,-.118],
          [-.18,.169,-.228],[-.186,.091,-.334],[-.175,-.044,-.402],
          [-.132,-.128,-.503],[-.114,-.169,-.636],[-.083,-.176,-.774],
          [-.072,-.143,-.864],[-.074,-.06,-.924]],.018,12)
        line(cover,[[.079,-.35,-.07],[.117,-.37,-.094],[.153,-.368,-.172],
          [.171,-.336,-.26],[.173,-.236,-.326],[.164,-.161,-.418],
          [.146,-.13,-.527],[.121,-.119,-.609],[.081,-.121,-.67]],.014,12)
        for(const z of [-.571,-.599,-.631])cylinder(brass,.124,-.122,z,.021,.018,.002,8)
        axial(brass,'x',.092,-.35,-.07,.029,.056,.002,6)
      }
      // A slotted floating steel shroud surrounds the blued forward jacket.
      cylinder(temper,0,0,-.806,.071,.89,.005)
      for(const z of [-.411,-.566,-.803,-.965]){
        cylinder(black,0,0,z,.132,.056,.003,radial,.069)
        cylinder(z===-.411||z===-.965?amber:bronze,0,0,z,.135,.026,.002,radial,.129)
      }
      for(let j=0;j<10;j++){
        push(0,0,-.686,0,0,j*PI/5)
        box(iron,0,.114,0,.052,.015,.574,.004)
        if(mid){
          box(temper,0,.123,-.031,.018,.003,.4,.001)
          for(const z of [-.21,.193])axial(brass,'y',0,.123,z,.009,.008,.001,6)
        }
        pop()
      }
      for(const z of [-1.03,-1.081])cylinder(temper,0,0,z,.092,.049,.004)
      ringGrip(bronze,0,0,-1.13,.101,.068,22)
      revolve(temper,0,0,[-1.293,.099,-1.273,.113,-1.23,.101,-1.162,.087,-1.143,.092])
      hollow(0,0,-1.31,.091,.101,.068,temper)
      cylinder(black,0,0,-1.266,.107,.025,.002,radial,.082)
      cylinder(jet,0,0,-1.286,.067,.012,.001,radial,.047)
      if(mid){
        line(brass,[[.063,-.112,-.699],[.038,-.153,-.768],[0,-.167,-.844],
          [0,-.163,-1.058],[0,-.131,-1.139],[0,-.122,-1.251]],.012,12)
        for(const z of [-1.066,-1.187]){
          box(iron,0,-.1,z,.041,.099,.03,.005)
          paired(.022,-.117,z,.009)
        }
        cylinder(black,0,-.128,-1.24,.029,.093,.002,sides)
        cylinder(brass,0,-.128,-1.28,.026,.038,.001,sides)
        cylinder(jet,0,-.128,-1.302,.017,.014,.001,sides)
      }
    }


    function squadSilhouette(){
      const compact=key==='car'
      profile(compact?iron:stone,0,.181,[-.263,.078,.368,.113,.389,-.072,.302,-.119,
         .009,-.104,-.002,-.167,-.23,-.154],0)
      profile(poly,0,.136,[.302,.04,.8,.052,.86,.038,.858,-.23,.418,-.035],0)
      box(black,0,-.094,.852,.158,.307,.059,0)
      profile(black,0,.108,[.159,-.089,.251,-.097,.33,-.389,.214,-.39],0)
      curvedMag(compact)
      box(compact?teak:stone,0,-.012,-.566,.177,.18,.637,0)
      box(graphite,0,.098,-.288,.112,.051,1.046,0)
      cylinder(iron,0,0,-1.018,.043,.41,0,7)
      cylinder(black,0,0,compact?-1.11:-1.269,compact?.076:.06,compact?.28:.142,0,7)
      cylinder(graphite,0,.195,.08,.076,.204,0,7)
      box(iron,0,.131,.08,.127,.051,.151,0)
    }
    if(key==='payload'){
      push(0,0,.86)
      rocketHead()
      pop()
    }
    else if(!mid&&(key==='rifle'||key==='car'))squadSilhouette()
    else if(key==='car'||key==='rifle')compactOrRifle(key==='car')
    else if(key==='mg')rotary()
    else if(key==='fan')shotgun()
    else if(key==='rpg')rocket()
    else if(key==='arc')revolving()
    else if(key==='laser')laserCannon()
    else if(key==='flame')flameProjector()
    else longRifle()
    if(transforms.length!==1)throw new Error('Unbalanced weapon frame '+key)
    const geo=new T.BufferGeometry()
    if(mid)geo.userData.volume=bakeOcclusion(pos,norm,indices,surface,fine)
    for(const [name,data,size] of [['position',pos,3],['normal',norm,3],['finish',surface,4],
      ['ink',diffuse,4],['mechanism',part,3]])geo.setAttribute(name,new T.Float32BufferAttribute(data,size))
    geo.setIndex(indices);geo.computeBoundingBox();geo.computeBoundingSphere()
    return geo
  }

  // Short-range hemispherical visibility is baked from the actual geometry.
  // Sample the original hard-surface mesh, not a painted shadow projection.
  function bakeOcclusion(pos,norm,idx,surface,fine){
    // WebGL 2 guarantees at least 256 texels on every 3D axis. Keep the
    // slight axial compression matched with the interpolation in contact().
    const scale=fine?94:57,W=104,H=146,D=256,S=W*H
    const occupancy=new Uint8Array(S*D)
    const cell=(x,y,z)=>((x*scale+52)|0)+W*((y*scale+73)|0)+S*((z*scale*(85/94)+153)|0)
    for(let i=0;i<idx.length;i+=3){
      if(surface[idx[i]*4+1]===7)continue
      const a=3*idx[i],b=3*idx[i+1],c=3*idx[i+2]
      const x=pos[a],y=pos[a+1],z=pos[a+2]
      const ux=pos[b]-x,uy=pos[b+1]-y,uz=pos[b+2]-z
      const vx=pos[c]-x,vy=pos[c+1]-y,vz=pos[c+2]-z
      const n=max(1,min(58,Math.ceil(scale*max(abs(ux),abs(uy),abs(uz),abs(vx),abs(vy),abs(vz)))))
      for(let j=0;j<=n;j++)for(let k=0;k<=n-j;k++){
        const u=j/n,v=k/n
        occupancy[cell(x+ux*u+vx*v,y+uy*u+vy*v,z+uz*u+vz*v)]=255
      }
    }
    const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
    if(fine)for(const x of [-.58,.58])for(const y of [-.58,.58])for(const z of [-.58,.58])dirs.push([x,y,z])
    for(let j=0;j<pos.length;j+=3){
      const x=pos[j],y=pos[j+1],z=pos[j+2],u=norm[j],v=norm[j+1],w=norm[j+2]
      let total=0,block=0
      for(const [dx,dy,dz] of dirs){
        const dot=dx*u+dy*v+dz*w
        if(dot<-.22)continue
        const a=(dx+u*.64)/scale,b=(dy+v*.64)/scale,c=(dz+w*.64)/scale
        const weight=dot+.75
        total+=weight
        for(let r=1.82;r<scale*.163;r=r*1.38+.12){
          if(occupancy[cell(x+a*r,y+b*r,z+c*r)]){
            block+=weight/(.79+r*.106);break
          }
        }
      }
      surface[j/3*4+3]=clamp(1-.82*block/max(.01,total),.29,1)
    }
    if(fine&&T.Data3DTexture&&T.RedFormat&&T.LinearMipmapLinearFilter){
      const grid=new T.Data3DTexture(occupancy,W,H,D)
      grid.format=T.RedFormat
      grid.minFilter=T.LinearMipmapLinearFilter
      grid.magFilter=T.LinearFilter
      grid.generateMipmaps=true;grid.needsUpdate=true
      return grid
    }
  }


  // All indexing, inspection paint, and wear are generated locally. No remote
  // textures, brand logos, product photographs or game assets are embedded.
  function canvas(w,h){
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c.getContext('2d',{willReadFrequently:true})
  }
  function atlas(){
    const w=1024,h=192,c=canvas(w,h*16)
    function text(str,x,y,size,color='#e9e7d8',limit=950){
      c.fillStyle=color;c.font='900 '+size+'px "Arial Black",Arial,sans-serif'
      c.fillText(str,x,y,limit)
    }
    const lines=['ARMORY','CHECK   02','FIELD    /    U-9','S       •       A','HEAT   /   04',
      '−    0    +','CAUTION','BATCH   023','FIELD GRADE']
    for(let j=0;j<16;j++){
      c.save();c.translate(0,j*h);c.textAlign='left'
      if(j<8||j===15){
        c.fillStyle='#ebe7cf'
        for(let k=0;k<3;k++){
          const x=18+k*47
          c.beginPath();c.moveTo(x,149);c.lineTo(x+43,34);c.lineTo(x+81,34)
          c.lineTo(x+39,149);c.closePath();c.fill()
        }
        text(info(keys[j===15?8:j]).serial,232,111,106,'#f8f4e7',738)
        text('NORTH   /   FIELD      •      UNIT   '+(8071+39*j),233,164,41,'#dedccb',710)
      }else if(j===13){
        for(let k=-1;k<11;k++){
          c.fillStyle='#27292a'
          c.beginPath();c.moveTo(94*k,185);c.lineTo(94*k+63,13)
          c.lineTo(94*k+101,13);c.lineTo(94*k+38,185);c.fill()
        }
      }else if(j===14){
        c.strokeStyle='#d9b453';c.lineWidth=11;c.strokeRect(14,14,w-28,h-28)
        text('FIELD    •    '+lines[j-7],53,134,98,'#eed18c',916)
      }else{
        c.textAlign='center'
        text(lines[j-7],w/2,141,137,j===12?'#d7e4d7':'#edede4')
        if(j===12)for(let k=0;k<22;k++){
          c.fillStyle='#f6f4e4';c.fillRect(32+44*k,4,6,k%3===0?31:15)
        }
      }
      c.restore()
    }
    const texture=new T.CanvasTexture(c.canvas);texture.anisotropy=8;return texture
  }
  function finishTexture(){
    let seed=88291047
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    const size=1024,c=canvas(size,size),data=c.createImageData(size,size)
    const scratch=canvas(size,size)
    scratch.lineCap='round'
    for(let i=0;i<1540;i++){
      const x=rand()*size,y=rand()*size,angle=rand()**2*PI*(rand()>.5?1:-1)
      const length=3+rand()**4*82
      scratch.lineWidth=.35+rand()*.85
      scratch.strokeStyle='rgba(255,255,255,'+(.14+.86*rand())+')'
      scratch.beginPath();scratch.moveTo(x,y)
      scratch.lineTo(x+length*cos(angle),y+length*sin(angle));scratch.stroke()
    }
    const lines=scratch.getImageData(0,0,size,size).data
    for(let i=0;i<size*size;i++){
      const j=i*4
      data.data[j]=rand()*255
      data.data[j+1]=(rand()+rand()+rand())*85
      data.data[j+2]=lines[j+3]
      data.data[j+3]=255
    }
    c.putImageData(data,0,0)
    const texture=new T.CanvasTexture(c.canvas)
    texture.wrapS=texture.wrapT=T.RepeatWrapping??1000
    texture.anisotropy=4
    return texture
  }
  const vertexShader=`
    attribute vec4 ink;
    attribute vec4 finish;
    attribute vec3 mechanism;
    #ifdef VOLUME
    varying vec3 vLightAxis;
    uniform vec3 mainLight;
    #endif
    varying vec4 vInk,vFinish;
    varying vec3 vPosition,vWorld,vNormal,vAxis,vView;
    varying vec2 vUV,vPower;
    varying float vDepth,vFiring,vMotion;
    vec2 turn(vec2 p,float a){
      float s=sin(a),c=cos(a);
      return mat2(c,s,-s,c)*p;
    }
    void main(){
      vec3 p=position,n=normal;
      float id=mechanism.z;
      float action=instanceColor.r;
      vFiring=1.;vMotion=action;
      if(id>.5){
        if(id<1.5)p.z+=.116*action;
        else if(id<2.5){
          p.xy=turn(p.xy,action);n.xy=turn(n.xy,action);
          float a=action;
          vec2 muzzle=turn(vec2(0.,.138),a);
          vFiring=.117+.883*(1.-smoothstep(.052,.113,length(p.xy-muzzle)));
        }else if(id<3.5)p.z+=.164*action;
        else if(id<4.5){
          if(action>4.)p=vec3(.0);
          else if(action<-.5){
            float t=-action-1.;
            p.y-=1.01*(1.-smoothstep(.0,.51,t));
            p.z-=.453*(1.-smoothstep(.51,1.,t));
          }
          else p.z-=action;
        }else if(id<5.5){
          p.xy=turn(p.xy+vec2(0.,.163),action)-vec2(0.,.163);
          n.xy=turn(n.xy,action);
        }else if(id>11.5){
          // The linked belt advances one pitch per shot and returns beneath
          // the lip of the box at the same instant the next round appears.
          float a=-.58+(id-12.)*.277;
          float feed=-.277*clamp(action/1.04719755,0.,1.);
          vec2 center=vec2(-.243,-.067);
          vec2 prev=center+vec2(-.147*sin(a),.191*cos(a));
          vec2 next=center+vec2(-.147*sin(a+feed),.191*cos(a+feed));
          p.xy=turn(p.xy-prev,feed)+next;
          n.xy=turn(n.xy,feed);
        }else if(id>10.5){
          vec2 pivot=vec2(.064,-.209);
          float a=.36-2.42*instanceColor.b-.24*instanceColor.g+.044*sin(action*31.)*instanceColor.g;
          p.yz=turn(p.yz-pivot,a)+pivot;
          n.yz=turn(n.yz,a);
        }else if(id>9.5){
          p.x+=sign(p.x)*(.018*instanceColor.g+.009*instanceColor.b);
        }else if(id>8.5){
          float a=action*1.387+.133*instanceColor.g+.47*instanceColor.b;
          p.xy=turn(p.xy,a)*(1.+.043*instanceColor.g);
          n.xy=turn(n.xy,a);
        }else if(id>7.5){
          vec2 pivot=mechanism.yx;
          float a=-.214*smoothstep(.0,.59,instanceColor.g);
          p.yz=turn(p.yz-pivot,a)+pivot;
          n.yz=turn(n.yz,a);
        }else{
          // The long-rifle handle lifts around the root and then moves
          // in tandem with the exposed carrier before settling back.
          float lift=smoothstep(.025,.151,action)*(1.-smoothstep(.627,.79,action));
          float slide=smoothstep(.147,.332,action)*(1.-smoothstep(.409,.632,action));
          if(id<6.5){
            vec2 pivot=vec2(.138,.025);
            p.xy=turn(p.xy-pivot,.991*lift)+pivot;
            n.xy=turn(n.xy,.991*lift);
          }
          p.z+=.137*slide;
        }
      }
      vec4 world=modelMatrix*instanceMatrix*vec4(p,1.);
      vec4 eye=viewMatrix*world;
      vInk=ink;vFinish=finish;
      #ifdef VOLUME
      vLightAxis=normalize(mainLight*mat3(modelMatrix*instanceMatrix));
      #endif
      vUV=mechanism.xy;vPower=instanceColor.gb;
      if(vUV.y>1.5&&vUV.y<2.5)vUV.x-=p.z;
      vPosition=position;vAxis=normal;
      vNormal=normalize(mat3(modelMatrix*instanceMatrix)*n);
      vWorld=world.xyz;
      vView=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):cameraPosition-world.xyz;
      vDepth=-eye.z;
      gl_Position=projectionMatrix*eye;
    }
  `
  const fragmentShader=`
    #ifdef VOLUME
    uniform highp sampler3D contactGrid;
    varying vec3 vLightAxis;
    #endif
    uniform sampler2D marks;
    uniform sampler2D surfaceNoise;
    uniform vec3 mainLight;
    uniform vec3 haze;
    uniform vec2 fogRange;
    uniform float muzzleZ;
    uniform vec3 flashTint;
    uniform float showroom;
    varying vec4 vInk,vFinish;
    varying vec3 vPosition,vWorld,vNormal,vAxis,vView;
    varying vec2 vUV,vPower;
    varying float vDepth,vFiring,vMotion;
    const float PI=3.14159265;
    float sat(float x){return clamp(x,0.,1.);}
    float p5(float x){float t=x*x;return t*t*x;}
    #ifdef VOLUME
    float occ(vec3 p,float lod){
      return textureLod(contactGrid,(p*vec3(1.,1.,85./94.)+vec3(52.,73.,153.))*vec3(1./104.,1./146.,1./256.),lod).r;
    }
    // Cone samples use the mip levels of an actual 3D occupancy texture.
    // A bent normal keeps the probe clear of the receiver's own flat face.
    vec2 contact(vec3 p,vec3 n){
      p*=94.;
      vec3 right=normalize(cross(abs(n.x)<.74?vec3(1.,0.,0.):vec3(0.,0.,1.),n));
      vec3 up=cross(right,n);
      vec3 nearP=p+n*2.68,farP=p+n*4.96;
      float nearHit=occ(nearP+right*2.31,1.41)+occ(nearP-right*2.31,1.41)
                   +occ(nearP+up*2.31,1.41)+occ(nearP-up*2.31,1.41);
      float farHit=occ(farP+(right+up)*3.71,2.3)+occ(farP-(right+up)*3.71,2.3)
                  +occ(farP+(up-right)*3.71,2.3)+occ(farP-(up-right)*3.71,2.3);
      float cavity=exp(-(.392*nearHit+.471*farHit+.652*occ(p+n*2.18,1.36)));
      vec3 q=p+n*1.72;
      float hit=max(.89*occ(q+vLightAxis*2.9,1.24),1.46*occ(q+vLightAxis*5.,1.75));
      hit=max(hit,1.96*occ(q+vLightAxis*8.4,2.23));
      hit=max(hit,2.74*occ(q+vLightAxis*13.34,2.82));
      hit=max(hit,3.84*occ(q+vLightAxis*22.6,3.46));
      return vec2(cavity,max(.15,1.-hit));
    }
    #endif
    float stripe(vec3 r,vec3 axis,float offset,float width){
      float u=(dot(r,axis)-offset)/width;
      return exp(-u*u);
    }
    // Analytic area-light reflections make the direction of brushed metal,
    // satin polymer and coated optics readable while turning a model.
    vec3 environment(vec3 r,float rough){
      vec3 sky=mix(vec3(.21,.185,.145),vec3(.76,.865,1.04),smoothstep(-.5,.7,r.y));
      float a=stripe(r,normalize(vec3(.12,.83,-.23)),.58,.063+rough*.32);
      float b=stripe(r,normalize(vec3(.97,.17,.45)),-.32,.054+rough*.27);
      float c=stripe(r,normalize(vec3(-.7,.3,.68)),.59,.044+rough*.31);
      return sky+(a*vec3(1.,.896,.76)*2.3+b*vec3(.64,.84,1.)*1.83+
        c*vec3(.77,.92,1.)*1.32)*(1.-rough*.91);
    }
    vec3 direct(vec3 base,vec3 f0,float metal,float rough,
                vec3 n,vec3 v,vec3 l,vec3 energy){
      vec3 h=normalize(v+l);
      float nv=max(dot(n,v),.001),nl=max(dot(n,l),.0);
      float nh=max(dot(n,h),.0),vh=max(dot(v,h),.0);
      float a=rough*rough,a2=a*a;
      float d=nh*nh*(a2-1.)+1.;
      float D=a2/(PI*d*d+.00001);
      float k=(rough+1.)*(rough+1.)*.125;
      float vis=.25/max(.001,(nv*(1.-k)+k)*(nl*(1.-k)+k));
      vec3 F=f0+(1.-f0)*p5(1.-vh);
      vec3 diffuse=(1.-F)*(1.-metal)*base/PI;
      return energy*nl*(diffuse+min(F*D*vis,vec3(2.65)));
    }
    vec3 bump(vec3 n,float h){
      vec3 a=dFdx(vWorld),b=dFdy(vWorld),u=cross(b,n),v=cross(n,a);
      float det=dot(a,u);
      return normalize(max(abs(det),1.e-10)*n-sign(det)*(dFdx(h)*u+dFdy(h)*v));
    }
    void main(){
      if(vUV.y>1.5&&vUV.y<2.5&&vUV.x<0.)discard;
      vec3 n=normalize(vNormal),v=normalize(vView);
      vec3 base=vInk.rgb;
      float rough=vInk.a,metal=vFinish.x,kind=vFinish.y;
      float ao=vFinish.w,shade=1.;
      vec3 R;
      #ifndef CROWD
      vec3 axe=abs(vAxis),p=vPosition;
      vec2 st=axe.x>axe.y?(axe.x>axe.z?p.zy:p.xy):(axe.y>axe.z?p.zx:p.xy);
      if(vUV.y>3.5)st=vec2(vUV.y-6.,vUV.x);
      if(kind>8.5)st=vec2(st.y,st.x-.13*st.y);
      vec2 screenFoot=fwidth(st);
      float detail=1.-smoothstep(.003,.023,max(screenFoot.x,screenFoot.y));
      vec3 grain=texture2D(surfaceNoise,st*1.75+.43).rgb;
      vec3 pit=texture2D(surfaceNoise,st*.61+.2).rgb;
      float blotch=texture2D(surfaceNoise,st*.041+.21).r-.5;
      float brushed=texture2D(surfaceNoise,st*vec2(.083,2.7)+.42).g-.5;
      float wear=vFinish.z*(.42+pit.g+.27*blotch);
      float polished=smoothstep(.43,.95,wear)*max(metal,.06);
      float scratches=(grain.b*.6+pit.b*.82)*(metal*.95+.15)*detail;
      float roughnessVariation=(grain.g-.5)*.18+blotch*.095;
      float pores=(grain.r-.5)*.00022;
      if(kind<.5||abs(kind-5.)<.35){
        base*=1.+(pit.g-.5)*.17+blotch*.1+brushed*.12;
        base=mix(base,vec3(.53,.52,.49),sat(scratches*.257+polished*.28));
        rough-=polished*.088+scratches*.125;
        pores+=brushed*.00026-scratches*.00065;
      }else if(kind<1.5){
        base*=1.+(grain.g-.5)*.34+blotch*.13;
        pores*=2.1;
      }else if(kind<2.5||abs(kind-8.)<.45){
        float r1=abs(fract((st.x+st.y)*127.)-.5);
        float r2=abs(fract((st.x-st.y)*127.)-.5);
        float tooth=smoothstep(.03,.17,min(r1,r2));
        float crisp=1.-smoothstep(.002,.006,max(screenFoot.x,screenFoot.y));
        base*=1.+(tooth-.58)*.39*crisp;
        pores+=tooth*.00047*crisp;
      }else if(kind<3.5||abs(kind-9.)<.45){
        float broad=texture2D(surfaceNoise,st*vec2(.0021,.013)+.119).r-.5;
        float fibre=texture2D(surfaceNoise,st*vec2(.008,.114)+.537).g-.5;
        float curl=texture2D(surfaceNoise,st*vec2(.0029,.039)+.792).r-.5;
        float ring=sin(313.*st.y+2.4*sin(st.x*6.+3.*st.y)+.75*curl+2.*broad);
        float streak=texture2D(surfaceNoise,vec2(st.x*.012,st.y*.79+ring*.00149)+.152).r-.5;
        base*=vec3(.983,.94,.88)+.07*ring+.30*fibre+.22*curl+.32*streak+.19*broad;
        base*=mix(vec3(1.05,1.,.98),vec3(.81,.70,.60),smoothstep(.8,1.,ring-.19*fibre));
        pores+=ring*.00031+fibre*.00044+curl*.00025;
        rough+=.065*streak;
      }else if(abs(kind-7.)<.5){
        vec4 glyph=texture2D(marks,vUV);
        if(glyph.a<.35)discard;
        base=glyph.rgb*.69;rough=.56;metal=.15;ao=.94;
      }
      rough=clamp(rough+roughnessVariation*detail,.115,.94);
      if(abs(kind-4.)>.4)n=bump(n,pores*detail);
      #endif
      #ifdef VOLUME
      vec2 probe=contact(vPosition,normalize(vAxis));
      ao=mix(ao,1.,.19)*mix(.36,1.,probe.x);
      shade=probe.y;
      #endif
      R=reflect(-v,n);
      float nv=sat(dot(n,v));
      vec3 f0=mix(vec3(.044),base,metal);
      vec3 F=f0+(max(vec3(1.-rough),f0)-f0)*p5(1.-nv);
      vec3 ambient=mix(vec3(.51,.485,.47),vec3(.895,.959,1.07),n.y*.5+.5);
      vec3 c=(base*(1.-metal*.83)*ambient+F*environment(R,rough)*(.955-rough*.34))*ao;
      c+=direct(base,f0,metal,rough,n,v,normalize(mainLight),vec3(2.71,2.5,2.21))*ao*shade;
      c+=direct(base,f0,metal,rough,n,v,normalize(vec3(.58,.64,-.52)),vec3(1.28,1.57,2.09))*ao;
      c+=vec3(.34,.447,.57)*p5(1.-nv)*(.69-.4*rough)*ao;
      if(abs(kind-4.)<.5){
        vec2 u=vUV;
        float r=length(u);
        float coat=.5+.5*sin(5.93*nv-1.36*r+1.);
        vec3 tint=mix(vec3(.014,.116,.168),vec3(.32,.062,.019),coat);
        float sky=dot(u,vec2(.36,.83))+.45*R.x-.33*R.y;
        float line=exp(-pow(abs(sky-.348)*9.2,2.));
        float wing=exp(-pow(abs(sky-.57)*19.,2.));
        float inner=1.-smoothstep(.56,.997,r);
        float reflected=smoothstep(.025,.083,sky+.037);
        c=tint*environment(R,.056)*(.22+.8*nv)*(.67+.68*reflected);
        c+=vec3(.27,.48,.68)*(line*.52+wing*.19)*(.35+nv);
        c+=vec3(.096,.258,.38)*smoothstep(.29,.88,sky);
        c*=.19+.81*inner;
        c+=vec3(.08,.13,.19)*exp(-pow(abs(r-.839)*42.,2.));
      }
      if(abs(kind-6.)<.45)c+=base*2.3;
      if(abs(kind-10.)<.45){
        float chase=.5+.5*cos(vPosition.z*19.753+vMotion*25.31);
        float intensity=.52+(.32+.67*chase)*(vPower.x*2.46+vPower.y*1.18);
        c+=base*intensity;
        c+=vec3(.003,.17,.36)*pow(1.-nv,2.)*(.53+vPower.x);
      }
      if(abs(kind-11.)<.45)c+=base*(.34+vPower.x*(1.6+.61*sin(vMotion*47.))+.56*vPower.y);
      if(abs(kind-12.)<.45){
        float k=vPosition.z*37.+n.y*1.63;
        vec3 heatTint=.81+.179*cos(k+vec3(1.71,3.65,5.56));
        c*=heatTint;
        c+=vec3(2.89,.312,.022)*pow(vPower.y,2.34)*smoothstep(.76,1.31,-vPosition.z);
      }
      if(abs(kind-5.)<.45){
        float heat=vPower.y*(1.-smoothstep(0.,.83,abs(vPosition.z-muzzleZ)));
        c+=vec3(1.78,.26,.023)*heat*heat*heat;
      }
      float dist=length(vPosition-vec3(.0,.0,muzzleZ));
      c+=vPower.x*vFiring*flashTint*exp(-dist*6.9)*(.33+sat(-n.z)*1.63);
      c*=mix(1.26,1.,showroom);
      c=c*(1.+c*.188)/(1.+c*.861);
      c=mix(c,haze,smoothstep(fogRange.x,fogRange.y,vDepth));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }
  `


  // Both the colour and shadow passes deform the same vertices from the
  // instance's phase. Markings are printed on the surface, never casters.
  const depthShader=`
    #include <packing>
    varying vec4 vFinish;
    varying vec2 vUV;
    void main(){
      if(abs(vFinish.y-7.)<.4||(vUV.y>1.5&&vUV.y<2.5&&vUV.x<0.))discard;
      gl_FragColor=packDepthToRGBA(gl_FragCoord.z);
    }
  `
  let decals=null,noise=null,refCount=0
  const value=new T.Color()
  const smooth=x=>x*x*(3-2*x)
  function action(key,o,close=false){
    if(o.live===false)return 0
    const phase=clamp(o.cycle??1)
    if(key==='mg'){
      // One interval advances exactly one of six identical chambers. This
      // keeps the entire flash attached to that same chamber as it moves.
      const step=PI/3
      if(o.spin==null&&phase<1)return phase*step
      const angle=o.spin??((o.t||0)*step/.061)
      return angle-Math.floor(angle/step)*step
    }
    if(key==='laser'||key==='flame')return (o.t||0)%512
    if(key==='arc')return -smooth(clamp((phase-.11)*2.04))*PI/3
    if(key==='fan')return smooth(clamp((phase-.13)*2.75))*(1-smooth(clamp((phase-.51)*2.44)))
    if(key==='rpg'){
      if(phase>=.985)return 0
      if(phase>=.695)return -1-(phase-.695)/.29
      if(!close||o.projectile||phase>=.166)return 5
      return .016+7.85*phase+73*phase*phase
    }
    if(key==='ray')return phase
    const peak=.128
    return smooth(clamp(phase/peak))*(1-smooth(clamp((phase-peak-.026)/(peak*1.92))))
  }
  // An independently disposable renderer (the pop-up gallery) needs local
  // Three.js wrappers. Share the immutable typed arrays, not the listeners
  // that retain that renderer and its WebGL context.
  function isolatedGeometry(base){
    const clone=new T.BufferGeometry()
    for(const [key,a] of Object.entries(base.attributes))
      clone.setAttribute(key,new T.BufferAttribute(a.array,a.itemSize,a.normalized))
    clone.setIndex(new T.BufferAttribute(base.index.array,1))
    clone.boundingBox=base.boundingBox.clone()
    clone.boundingSphere=base.boundingSphere.clone()
    clone.userData.volume=base.userData.volume?.clone()
    return clone
  }
  function create(scene,options={}){
    const groups=new Map(),keyLight=options.keyDir||new T.Vector3(-.62,.81,.46)
    let disposed=false,rackDecals=null,rackNoise=null
    refCount++
    function reserve(slot,size){
      const old=slot.mesh,mesh=new T.InstancedMesh(slot.geometry,slot.material,size)
      mesh.name='Weapon '+slot.id
      mesh.setColorAt(0,value.setRGB(0,0,0))
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.count=0
      mesh.frustumCulled=false
      mesh.castShadow=options.shadows!==false
      mesh.customDepthMaterial=slot.shadow
      if(old){
        mesh.instanceMatrix.array.set(old.instanceMatrix.array)
        mesh.instanceColor.array.set(old.instanceColor.array)
        mesh.count=old.count
        scene.remove(old);old.dispose()
      }
      slot.mesh=mesh
      scene.add(mesh)
    }
    function init(id,key,lod){
      let geo=geoCache.get(id)
      if(!geo){
        geo={geometry:build(key,lod),owners:0}
        geoCache.set(id,geo)
      }
      geo.owners++
      const geometry=options.isolated?isolatedGeometry(geo.geometry):geo.geometry
      if(lod>0){
        decals??=atlas()
        noise??=finishTexture()
        rackDecals??=options.isolated?decals.clone():decals
        rackNoise??=options.isolated?noise.clone():noise
      }
      const fog=scene.fog
      const uniforms={
        mainLight:{value:keyLight},haze:{value:fog?.color||new T.Color(0xced5dd)},
        fogRange:{value:new T.Vector2(fog?.near??1e4,fog?.far??1e5)},
        flashTint:{value:key==='laser'?new T.Vector3(.018,.92,1.96):new T.Vector3(1.,.422,.102)},
        showroom:{value:lod===2?1:0},muzzleZ:{value:key==='rpg'?-.717:-info(key).length},
        marks:{value:rackDecals},surfaceNoise:{value:rackNoise}
      }
      const volume=geometry.userData.volume
      const defines=lod===0?{CROWD:1}:{}
      if(volume){
        uniforms.contactGrid={value:volume}
        defines.VOLUME=1
      }
      const material=new T.ShaderMaterial({uniforms,defines,vertexShader,fragmentShader})
      const shadow=new T.ShaderMaterial({vertexShader,fragmentShader:depthShader})
      const slot={id,geometry,material,shadow}
      reserve(slot,lod===0?64:4)
      groups.set(id,slot)
      return slot
    }
    function begin(){
      for(const slot of groups.values())slot.mesh.count=0
    }
    function draw(key,pose,o={}){
      if(disposed)throw new Error('Weapon rack has been disposed')
      if(key!=='payload'&&!Object.prototype.hasOwnProperty.call(catalog,key))key='car'
      const lod=options.close||o.close?2:options.crowd&&o.leader===false?0:1
      const id=key+'/'+lod
      const slot=groups.get(id)||init(id,key,lod)
      if(slot.mesh.count===slot.mesh.instanceMatrix.count)reserve(slot,slot.mesh.count*2)
      const mesh=slot.mesh,n=mesh.count++
      mesh.setMatrixAt(n,matrix(pose))
      mesh.setColorAt(n,value.setRGB(action(key,o,lod===2),clamp(o.flash||0),clamp(o.heat||0)))
      return animated(key,o)
    }
    function end(){
      for(const slot of groups.values()){
        const mesh=slot.mesh
        mesh.visible=mesh.count>0
        if(!mesh.visible)continue
        mesh.instanceMatrix.needsUpdate=true
        mesh.instanceColor.needsUpdate=true
        const uniforms=slot.material.uniforms
        uniforms.fogRange.value.set(scene.fog?.near??1e4,scene.fog?.far??1e5)
        if(scene.fog)uniforms.haze.value=scene.fog.color
      }
    }
    function dispose(){
      if(disposed)return
      disposed=true
      for(const slot of groups.values()){
        scene.remove(slot.mesh)
        slot.mesh.dispose();slot.shadow.dispose();slot.material.dispose()
        if(options.isolated){
          slot.geometry.userData.volume?.dispose()
          slot.geometry.dispose()
        }
        const geo=geoCache.get(slot.id)
        if(--geo.owners===0){
          geo.geometry.userData.volume?.dispose()
          geo.geometry.dispose()
          geoCache.delete(slot.id)
        }
      }
      groups.clear()
      if(options.isolated){
        rackDecals?.dispose()
        rackNoise?.dispose()
      }
      rackDecals=rackNoise=null
      if(--refCount===0){
        decals?.dispose();noise?.dispose()
        decals=noise=null
      }
    }
    return {begin,draw,end,dispose}
  }
  function draw(p,key,o){return p.weapons.draw(key,p.stack[p.slot],o)}
  function support(key,cycle=1){
    const p=info(key).support
    if(key!=='fan'||cycle>=1)return p
    return [p[0],p[1],p[2]+.164*action(key,{cycle})]
  }
  // Interactive inspection effect. All coordinates live in the same local
  // frame as the muzzle, including the independent camera used for hand poses.
  const streamVertex=`
    uniform vec3 bounds;
    varying vec3 vPoint,vRay;
    void main(){
      vec3 p=position*bounds-vec3(0.,0.,bounds.z);
      vec4 world=modelMatrix*vec4(p,1.);
      vec3 eye=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):cameraPosition-world.xyz;
      vRay=-(eye*mat3(modelMatrix));
      vPoint=p;
      gl_Position=projectionMatrix*viewMatrix*world;
    }
  `
  const streamFragment=`
    uniform vec3 bounds,rise;
    uniform float clock,power,heat,laser,travel;
    varying vec3 vPoint,vRay;
    #ifdef FIRE_GRID
    uniform highp sampler3D turbulence;
    float noise3(vec3 p){return textureLod(turbulence,p,0.).r-.5;}
    #else
    float noise3(vec3 p){
      return sin(317.*p.x+sin(275.*p.y))*cos(251.*p.z+sin(152.*p.x))*.39;
    }
    #endif
    float sat(float x){return clamp(x,0.,1.);}
    vec4 charge(vec3 start,vec3 ray,float limit){
      float along=clamp(-dot(start.xy,ray.xy)/max(1.e-7,dot(ray.xy,ray.xy)),.0,limit);
      vec3 p=start+ray*along;
      float z=-p.z;
      float pulse=.5+.5*cos(z*23.-clock*37.);
      float radius=(.016+.006*heat+.0025*pulse)*(.52+.48*power);
      float r=length(p.xy);
      float core=1.-smoothstep(radius*.61,radius*1.19,r);
      float mantle=exp(-r*18.);
      float edge=exp(-abs(r-1.48*radius)*144.);
      float coil=pow(.5+.5*cos(z*17.9-clock*25.6),5.);
      float wave=exp(-abs(r-.049-.021*coil)*92.)*coil;
      float thin=exp(-r*7.6);
      vec3 c=vec3(.018,.27,1.)*thin+vec3(.018,.9,1.3)*(mantle*.91+edge+wave);
      c+=vec3(.91,1.18,1.33)*core;
      float a=power*sat(.53*thin+3.1*mantle+.57*wave+.61*core);
      return vec4(c,a);
    }
    vec4 plume(vec3 from,vec3 ray,float limit){
      // Front-to-back integration through the actual 3D envelope. Advection
      // in three scales breaks up the edges, while the hot root stays coherent.
      vec3 sum=vec3(.0);
      float alpha=.0;
      float lengthScale=travel*(.47+.53*sqrt(power));
      // Restrict each integration to the visible chord of a conservative
      // bound. At the nozzle this allocates the same 56 samples to a much
      // thinner section than the outer box, suppressing noise when zoomed.
      float lateral=dot(ray.xy,ray.xy);
      if(lateral>.00001){
        float deepest=min(1.11,max(-from.z,-from.z-ray.z*limit)/lengthScale);
        float width=.103+.77*deepest+.224*sqrt(max(0.,deepest))+.36*deepest*deepest;
        float nearAxis=-dot(from.xy,ray.xy)/lateral;
        vec2 closest=from.xy+nearAxis*ray.xy;
        float discriminant=width*width-dot(closest,closest);
        if(discriminant<=.0)return vec4(.0);
        float radius=sqrt(discriminant/lateral);
        float a=max(.0,nearAxis-radius),b=min(limit,nearAxis+radius);
        if(a>=b)return vec4(.0);
        from+=ray*a;
        limit=b-a;
      }
      float stepLen=limit/56.;
      float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      float t=clock;
      vec3 p=from+ray*stepLen*(.12+.76*dither);
      for(int i=0;i<56;i++){
        float z=-p.z,u=z/lengthScale;
        if(z>.0&&u<1.11){
          float swell=.044+.34*u+.093*sqrt(u);
          vec3 g=p-rise*(.31*u*u+.011*u);
          vec2 offset=vec2(sin(12.*u-5.18*t)+.51*cos(24.*u-7.9*t),cos(9.*u-5.25*t));
          vec2 radial=g.xy-swell*offset*(.036+.125*u);
          float r=length(radial)/swell;
          if(r<1.84){
            vec3 adv=vec3(radial.x,radial.y,z-t*2.37);
            float wobble=noise3(adv*vec3(.084,.084,.038)+.3);
            vec3 q=adv+vec3(wobble*.086,wobble*.053,-wobble*.108);
            float n=noise3(q*vec3(.219,.208,.085))*1.05;
            q.y+=t*.087;
            n+=.53*noise3(q*vec3(.562,.464,.25));
            n+=.24*noise3(q*vec3(1.3,1.23,.635)+.39);
            float swirl=.5*sin(atan(radial.y,radial.x)*3.+u*12.4-t*4.);
            float aperture=1.-r+(.45+.79*u)*(n+.84*wobble+swirl*.19);
            float tail=sat((1.-u)*3.17+.41*n+.26*wobble);
            float density=smoothstep(-.35,.49,aperture)*tail;
            float k=sat(.205+.63*aperture+.27*(1.-u)+n*.3);
            vec3 c=mix(vec3(.321,.011,.002),vec3(1.55,.093,.006),smoothstep(.03,.36,k));
            c=mix(c,vec3(2.1,.76,.048),smoothstep(.31,.78,k));
            c=mix(c,vec3(2.76,1.73,.781),smoothstep(.74,.97,k));
            float blue=1.-smoothstep(.021,.197,z+n*.062);
            c=mix(c,vec3(.174,.513,1.86)+vec3(.54,.81,.96)*k,blue*.93);
            float a=1.-exp(-stepLen*density*(16.1-7.*u)*power);
            sum+=(1.-alpha)*c*a;
            alpha+=(1.-alpha)*a;
            if(alpha>.995)break;
          }
        }
        p+=ray*stepLen;
      }
      return vec4(sum/max(alpha,.00001),alpha);
    }
    void main(){
      vec3 ray=normalize(vRay);
      vec3 face=mix(-bounds,bounds,step(vec3(0.),ray))-vec3(0.,0.,bounds.z);
      vec3 distanceToFace=(face-vPoint)/(ray+vec3(1.e-9));
      float limit=min(distanceToFace.x,min(distanceToFace.y,distanceToFace.z));
      if(limit<=.0001)discard;
      vec4 c;
      if(laser>.5)c=charge(vPoint,ray,limit);
      else c=plume(vPoint,ray,limit);
      if(c.a<.002)discard;
      gl_FragColor=c;
      #include <colorspace_fragment>
    }
  `
  const haloVertex=`
    varying vec2 vUV;
    void main(){
      vec4 p=modelViewMatrix*vec4(0.,0.,-.037,1.);
      p.xy+=position.xy*length(modelMatrix[0].xyz);
      vUV=position.xy;
      gl_Position=projectionMatrix*p;
    }
  `
  const haloFragment=`
    varying vec2 vUV;
    uniform float laser,power,clock,heat;
    void main(){
      float r=length(vUV);
      float f=.91+.052*sin(clock*53.)+.038*cos(clock*83.);
      float general=.61*exp(-r*8.6)+.72*exp(-r*18.7);
      float glint=exp(-abs(vUV.y)*128.-abs(vUV.x)*7.3);
      float flare=exp(-abs(r-.126)*157.);
      vec3 tint=mix(vec3(1.,.293,.063),vec3(.078,.627,1.),laser);
      float light=general*(.54+.18*heat)+laser*(glint*.65+.165*flare);
      gl_FragColor=vec4(tint+vec3(.84)*exp(-r*30.),min(1.,power*f*light));
      #include <colorspace_fragment>
    }
  `
  const emberVertex=`
    uniform float clock,laser,power,travel;
    uniform vec3 rise;
    varying vec2 vUV;
    varying float vEnergy;
    float rand(float x){return fract(sin(x*2.1331)*2731.121);}
    vec3 flight(float t,float a,float r){
      float s=sin(a),c=cos(a);
      float rad=mix(.019+(.141+.429*r)*t,.035+.077*r,laser);
      vec3 p=vec3(rad*c,rad*s,-.003-travel*t);
      return p+rise*(1.-laser)*(.39*t*t-.031*t);
    }
    void main(){
      float id=float(gl_InstanceID)+.173;
      float freq=mix(.79+rand(id+.1)*1.81,2.9,laser);
      float t=fract(clock*freq+rand(id+.2));
      float r=rand(id+.3),a=6.283*rand(id+.4)+laser*clock*2.9;
      vec4 p=modelViewMatrix*vec4(flight(t,a,r),1.);
      vec4 q=modelViewMatrix*vec4(flight(t+.009+.027*rand(id+.7),a,r),1.);
      vec2 axis=normalize(q.xy-p.xy+vec2(.00001));
      vec4 point=mix(p,q,uv.x);
      point.xy+=vec2(-axis.y,axis.x)*(uv.y-.5)*(.003+.008*r)*length(modelMatrix[0].xyz);
      vUV=uv;vEnergy=power*(1.-t)*(.41+.59*r);
      gl_Position=projectionMatrix*point;
    }
  `
  const emberFragment=`
    uniform float laser;
    varying vec2 vUV;
    varying float vEnergy;
    void main(){
      float edge=1.-smoothstep(.1,.49,abs(vUV.y-.5));
      vec3 tint=mix(vec3(1.,.51,.073),vec3(.178,.845,1.),laser);
      gl_FragColor=vec4(tint+.47*vUV.x,edge*vUV.x*vEnergy);
      #include <colorspace_fragment>
    }
  `
  function stream(scene){
    let root,noise,volume,halo,embers,dead=false
    const uniforms={
      clock:{value:0},laser:{value:0},power:{value:0},heat:{value:0},travel:{value:0},
      rise:{value:new T.Vector3(0,1,0)},bounds:{value:new T.Vector3()}
    }
    const forward=new T.Vector3(0,0,-1),inverse=new T.Quaternion()
    function init(){
      root=new T.Group();root.name='Continuous muzzle effects';scene.add(root)
      const defines={}
      if(T.Data3DTexture&&T.RedFormat){
        const size=48,data=new Uint8Array(size*size*size)
        let seed=210938
        for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24}
        noise=new T.Data3DTexture(data,size,size,size)
        noise.format=T.RedFormat
        noise.wrapS=noise.wrapT=noise.wrapR=T.RepeatWrapping??1000
        noise.minFilter=noise.magFilter=T.LinearFilter;noise.needsUpdate=true
        uniforms.turbulence={value:noise};defines.FIRE_GRID=1
      }
      const base={uniforms,depthWrite:false,transparent:true}
      const volumeShader=new T.ShaderMaterial({...base,defines,vertexShader:streamVertex,fragmentShader:streamFragment})
      const haloShader=new T.ShaderMaterial({...base,vertexShader:haloVertex,fragmentShader:haloFragment,blending:T.AdditiveBlending})
      const emberShader=new T.ShaderMaterial({...base,vertexShader:emberVertex,fragmentShader:emberFragment,blending:T.AdditiveBlending})
      volume=new T.Mesh(new T.BoxGeometry(2,2,2),volumeShader)
      halo=new T.Mesh(new T.PlaneGeometry(1.28,1.28),haloShader)
      embers=new T.InstancedMesh(new T.PlaneGeometry(1,1),emberShader,56)
      volume.renderOrder=11;halo.renderOrder=12;embers.renderOrder=13
      for(const m of [volume,halo,embers]){
        m.frustumCulled=false
        root.add(m)
      }
    }
    function reset(){if(root)root.visible=false}
    function draw(key,marks,o={}){
      const laser=key==='laser'
      const power=clamp(o.flash||0)
      if(dead||!marks||(!laser&&key!=='flame')||power<.001){reset();return}
      if(!root)init()
      root.visible=true
      root.position.copy(marks.muzzle)
      root.quaternion.setFromUnitVectors(forward,marks.axis)
      root.scale.setScalar(o.scale??1)
      const len=o.length??(laser?3.19:2.02)
      uniforms.clock.value=(o.t||0)*(o.reduced?.54:1)
      uniforms.power.value=power*(o.reduced?.7:1)
      uniforms.heat.value=clamp(o.heat||0)
      uniforms.laser.value=laser?1:0
      uniforms.travel.value=len
      uniforms.rise.value.set(0,1,0).applyQuaternion(inverse.copy(root.quaternion).invert())
      const radius=laser?.45:.94
      uniforms.bounds.value.set(radius,radius,len*(laser?.5:.565))
      embers.count=o.reduced?3:laser?16:56
      halo.visible=!o.reduced
    }
    function dispose(){
      if(dead)return
      dead=true
      if(!root)return
      scene.remove(root)
      for(const m of [volume,halo,embers]){
        m.geometry.dispose();m.material.dispose();m.dispose?.()
      }
      noise?.dispose()
      root=volume=halo=embers=noise=null
    }
    return {draw,reset,dispose}
  }


  const projectileMatrix=new T.Matrix4(),projectileScale=new T.Vector3(.86,.86,.86)
  function projectile(p,key){
    if(key!=='rpg'||!p.weapons)return false
    p.weapons.draw('payload',projectileMatrix.copy(p.stack[p.slot]).scale(projectileScale),{live:false})
    return true
  }
  return Object.freeze({create,draw,keys,info,world,support,projectile,stream})
})()

