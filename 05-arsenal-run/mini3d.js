'use strict'
// Local renderer for this game. All distances passed to p() point up the road.
// Model builders use right-handed Three coordinates, so their local forward is -z.
const Causeway = (() => {
  const T=THREE, {PI,clamp,rng,layer,rect,path,line,grad}=Art
  const tilt=.676, F=966, D=20.15, S=Math.sin(tilt), C=Math.cos(tilt)
  const y0=203/F, cy=D*(S+y0*C), cz=D*(C-y0*S)
  const scale=(d,y=0)=>F/(D+C*d-y*S)
  function project(x,d,y=0){
    const k=scale(d,y)
    return {x:216+x*k,y:400+(D*y0-S*d-C*y)*k,k}
  }
  const materials=new Map()
  const color=hex=>{
    let value=materials.get(hex)
    if(!value){value=new T.Color(hex);materials.set(hex,value)}
    return value
  }
  const texture=canvas=>{
    const t=new T.CanvasTexture(canvas)
    t.colorSpace=T.SRGBColorSpace
    return t
  }
  function plane(scene,canvas,x,y,z,w,h){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture(canvas)}))
    m.rotation.x=-PI/2;m.position.set(x,y,z);scene.add(m)
    return m
  }
  function shadowTexture(){
    return layer(c=>{
      const g=c.createRadialGradient(32,32,0,32,32,32)
      g.addColorStop(0,'#fff');g.addColorStop(.55,'#fffd');g.addColorStop(.83,'#fff6');g.addColorStop(1,'#fff0')
      c.fillStyle=g;c.fillRect(0,0,64,64)
    },64,64,1)
  }
  function asphalt(){
    // Longitudinal tile. The extra road surface in the gutters catches shadows.
    return layer(c=>{
      const random=rng(107)
      const road=c.createLinearGradient(0,0,512,0)
      for(const [p,v] of [[0,'#596374'],[.028,'#738097'],[.075,'#8e99ab'],[.12,'#949eaf'],[.36,'#a6afbc'],[.6,'#a6afbc'],[.89,'#949eaf'],[1,'#747f95']])road.addColorStop(p,v)
      rect(c,0,0,512,1024,0,road)
      for(let j=0;j<10900;j++)rect(c,random()*512,random()*1024,random()*2+1,random()*3,0,j%2?'#f3fcff19':'#16294812')
      for(const u of [69,122,201,311,385,443])for(let j=0;j<40;j++){
        rect(c,u+random()*14,random()*1024,2+random()*8,12+random()*150,0,'#31425605')
      }
      for(const x of [0,512]){
        const sign=x?-1:1
        rect(c,x,0,sign*28,1024,0,'#607087')
        rect(c,x+sign*27,0,sign*4,1024,0,'#f1f5f4')
        rect(c,x+sign*33,0,sign*6,1024,0,'#ffca42')
      }
      for(let j=0;j<4;j++){
        for(const x of [178,334])rect(c,x-3.6,43+j*256,7.2,110,2,'#f1f2ef')
      }
      for(let j=0;j<2;j++){
        const y=255+j*512
        rect(c,0,y,512,3,0,'#3642574a')
        rect(c,0,y+3,512,2,0,'#d6e2eb95')
        for(let x=10;x<512;x+=35)rect(c,x,y-2,4,7,0,'#394b5f35')
      }
      for(const x of [98,414]){
        for(const y of [638,674])path(c,[x-30,y+24,x,y-4,x+30,y+24,x+30,y+39,x,y+12,x-30,y+39],'#eef6f68a')
      }
      for(let j=0;j<3;j++) {
        let x=44+random()*425,y=random()*950
        for(let i=0;i<7;i++){
          const v=x+random()*16-9,u=y+random()*19
          line(c,x,y,v,u,'#39466038',1+random());x=v;y=u
        }
      }
    },512,1024,1)
  }
  function water(){
    return layer(c=>{
      const random=rng(445)
      rect(c,0,0,1024,1536,0,grad(c,0,1536,'#aaeaff','#78dcff','#16bdf9','#00b6f4','#0ed3e8','#55edeb'))
      for(let j=0;j<6300;j++){
        const x=random()*1024,y=random()*1536
        const bright=random()>.82
        rect(c,x,y,3+random()*24,1+random()*3,2,bright?'#efffff83':j%2?'#068ed735':'#66fafa42')
        if(bright&&j%4===0)rect(c,x+10,y+4,12,1.5,1,'#dfffffce')
      }
      for(let side of [-1,1]){
        let x=512+side*71
        const g=c.createLinearGradient(x,0,x+side*68,0)
        g.addColorStop(0,'#0471baa4');g.addColorStop(1,'#0471ba00')
        rect(c,x,0,68*side,1536,0,g)
      }
    },1024,1536,1)
  }

  // Water is sampled in bridge coordinates, so it glides smoothly at tile
  // boundaries. Waves and narrow sun glints depend on space and simulation time.
  function seaEffect(material){
    const time={value:0},distance={value:0}
    material.onBeforeCompile=shader=>{
      shader.uniforms.seaTime=time
      shader.uniforms.seaScroll=distance
      shader.vertexShader='varying vec2 seaPos;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        seaPos=(modelMatrix*vec4(position,1.)).xz;
      `)
      shader.fragmentShader=`
        varying vec2 seaPos;
        uniform float seaTime;
        uniform float seaScroll;
        float seaHeight(vec2 p) {
          float t=seaTime;
          float a=sin(p.y*3.2+p.x*.63+t*1.61);
          float b=cos(p.y*5.13-p.x*1.616-t*1.14+a*.89);
          float c=sin(p.y*11.15+p.x*2.17+t*1.36+a+b*.92);
          return a*.41+b*.27+c*.18+sin(p.y*24.4-p.x*3.86+b-c+t*2.37)*.14;
        }
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 surface=seaPos-vec2(0.,seaScroll);
        float h=seaHeight(surface);
        float shade=smoothstep(4.1,7.31,abs(surface.x));
        float swell=sin(surface.y*.316+cos(surface.x*.751-seaTime*.46)*1.7);
        vec3 sea=mix(vec3(.002,.311,.89),vec3(.001,.667,.97),.48+swell*.16+.42*h);
        sea*=mix(.44,1.,shade);
        float sun=smoothstep(.61,.955,h+sin(surface.x*3.65+surface.y*2.65)*.12);
        vec2 ripple=vec2(seaHeight(surface+vec2(.19,0.)),seaHeight(surface+vec2(0.,.034)))-h;
        float glint=smoothstep(.13,.22,ripple.y-.336*ripple.x);
        sea+=vec3(.23,.436,.46)*sun+glint*vec3(.29,.31,.34);
        diffuseColor.rgb*=sea;
      `)
    }
    return (s,t)=>{distance.value=s*.69;time.value=t}
  }

  class Batch {
    constructor(scene){
      const solid=new T.MeshLambertMaterial()
      const luminous=new T.MeshBasicMaterial()
      const blob=new T.MeshBasicMaterial({map:texture(shadowTexture()),transparent:true,opacity:.53,depthWrite:false})
      const band=new T.MeshBasicMaterial({transparent:true,opacity:.53,depthWrite:false})
      const make=(g,cap,m=solid)=>{
        const mesh=new T.InstancedMesh(g,m,cap)
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
        mesh.count=0;mesh.frustumCulled=false
        scene.add(mesh)
        return mesh
      }
      this.pools={
        b:make(new T.BoxGeometry(),4360),
        q:make(new T.RoundedBoxGeometry(1,1,1,1,.19),4800),
        h:make(new T.SphereGeometry(.5,10,7),2400),
        o:make(new T.SphereGeometry(.5,16,12),110),
        c:make(new T.CylinderGeometry(.5,.5,1,10),1870),
        v:make(new T.ConeGeometry(.5,1,9),165),
        m:make(new T.DodecahedronGeometry(.5),405),
        f:make(new T.BoxGeometry(),320,luminous),
        g:make(new T.SphereGeometry(.5,9,5),660,luminous),
        t:make(new T.TorusGeometry(.43,.07,6,21),80,luminous),
        u:make(new T.TorusGeometry(.481,.019,6,48),218,luminous),
        p:make(new T.PlaneGeometry(),550,blob),
        w:make(new T.PlaneGeometry(),26,band)
      }
      this.stack=Array.from({length:8},()=>new T.Matrix4())
      this.local=new T.Matrix4()
      this.euler=new T.Euler(0,0,0,'YXZ')
      this.quat=new T.Quaternion()
      this.xyz=new T.Vector3()
      this.sizes=new T.Vector3()
      this.slot=0
      this.overflow=0
    }
    transform(x,y,z,w,h,d,pitch,yaw,roll){
      const m=this.local
      if(!pitch&&!yaw&&!roll)return m.makeScale(w,h,d).setPosition(x,y,z)
      this.quat.setFromEuler(this.euler.set(pitch,yaw,roll))
      return m.compose(this.xyz.set(x,y,z),this.quat,this.sizes.set(w,h,d))
    }
    push(x,y,z,s=1,pitch=0,yaw=0,roll=0){
      this.stack[this.slot+1].multiplyMatrices(this.stack[this.slot],this.transform(x,y,z,s,s,s,pitch,yaw,roll))
      this.slot++
    }
    pop(){this.slot--}
    part(shape,col,x,y,z,w,h,d,pitch=0,yaw=0,roll=0){
      const mesh=this.pools[shape]
      if(mesh.count>=mesh.instanceMatrix.count){this.overflow++;return}
      const t=this.transform(x,y,z,w,h,d,pitch,yaw,roll)
      if(this.slot)t.premultiply(this.stack[this.slot])
      mesh.setMatrixAt(mesh.count,t);mesh.setColorAt(mesh.count++,color(col))
    }
    shade(x,z,w,d,a=0,col=0x24354a,y=.022){
      this.part('p',col,x,y,z,w,d,1,-PI/2,a)
    }
    clear(){
      for(const o of Object.values(this.pools))o.count=0
      this.overflow=0;this.slot=0
    }
    seal(){
      for(const o of Object.values(this.pools)){
        o.visible=o.count>0
        if(!o.visible)continue
        o.instanceMatrix.needsUpdate=true
        o.instanceColor.needsUpdate=true
        o.instanceMatrix.clearUpdateRanges()
        o.instanceMatrix.addUpdateRange(0,o.count*16)
        o.instanceColor.clearUpdateRanges()
        o.instanceColor.addUpdateRange(0,o.count*3)
      }
    }
  }

  function skyline(p,phase){
    const r=rng(45924+phase*757)
    for(const side of [-1,1]){
      for(let i=0;i<15;i++){
        const row=i%3, d=26+Math.floor(i/3)*5.5+2.3*r()+row*1.65
        const x=side*(7.4+row*3.5+r()*1.3), height=3.3+5*r()+row*1.4
        const body=phase===2?[0x455689,0x496995,0x426287,0x384670,0x39507c][i%5]:
          [0x83bad7,0xb1dcf2,0x639dbc,0x5a96ba,0x76cee9][i%5]
        const w=2.22+r()*1.7
        p.part('b',0x45688c,x,-5.8,-d,w+1.2,1,w+1)
        p.part('b',0x87b1be,x,-5.28,-d,w+1.1,.12,w+.95)
        p.part('b',body,x,-5.2+height/2,-d,w,height,3.15)
        p.part('b',0xd5e9e7,x,-5.12+height,-d,w+.17,.28,3.34)
        p.part('b',0x8dbad1,x,-4.93+height,-d,w-.6,.3,2.26)
        for(let j=1;j<height/.85;j++){
          p.part('b',i%4===0?0x6e9bb6:0x436e8f,x,-5.45+.85*j,1.59-d,w-.45,.34,.05)
          p.part('b',0x6395bc,x-side*w*.5,-5.45+.85*j,-d,.06,.34,2.52)
          if(phase===2&&j%3!==0)p.part('f',(j+i)%3?0x87d8ff:0xffde87,x+((j+i)%3-1)*w*.255,-5.45+.85*j,1.63-d,w*.193,.227,.033)
        }
        if(i%3===1){
          p.part('c',0xf6efd7,x,-4.6+height,-d,.1,2,.1)
          p.part('g',0xff7541,x,-3.54+height,-d,.18,.18,.18)
        }
        for(const j of [-1,1]){
          p.part('b',0xd9e8ea,x+w*.31*j,-5.14+height/2,1.65-d,.092,height-.35,.12)
          p.part('b',0x97b8c9,x-side*(w*.5+.04),-5.14+height/2,j-d,.15,height-.35,.12)
          p.part('b',0x6993ac,x+.54*j,-4.64+height,-d-.33,.75,.243,.691)
          p.part('c',0xacc1d3,x+.54*j,-4.491+height,-d-.33,.56,.14,.56)
        }
      }
      for(let j=0;j<9;j++){
        const d=24+j*.15, x=side*(6.3+j*1.32), s=1+r()
        p.part('c',0x5ba6a7,x,-5.95,-d,2.2,1,2.8)
        p.part('m',0x3a996a,x,-5.1,-d,s*1.05,s*1.41,s)
        p.part('m',0x62cb71,x+r()*.34,-4.61,-d-.21,s*.84,s*1.11,s*.83)
        p.part('m',0x83cf68,x-.41,-4.72,-d+.13,s*.62,s*.72,s*.59)
      }
    }
  }
  // Distant silhouettes distinguish the four bridge districts. Keep all
  // structures outside the playable lanes, even in a narrow portrait crop.
  function port(p,t,phase){
    const ink=0x34526b,marine=0x738ba8,white=0xf2f4f4,red=0xe0442e
    for(const side of [-1,1]){
      const x=side*(side===1?7.12:7.27)
      const d=side===1?21.8:19.7
      p.push(x,-5.79,-d,1,0,-side*.19)
      // Foam rim, stone breakwater and a dark band just above the waterline.
      p.part('c',0x82efee,0,-.015,0,2.75,.11,3.87)
      p.part('c',0x2c6884,0,.033,0,2.49,.32,3.65)
      p.part('c',0x5a8999,0,.31,0,2.48,.49,3.59)
      p.part('c',0xb0ced1,0,.569,0,2.53,.081,3.63)
      if(phase===0&&side<0){
        // Harbour lighthouse, rubber fenders and the gallery over the lantern.
        for(let j=0;j<5;j++)p.part('c',j%2?red:white,0,1.01+j*.788,0,1.45-.095*j,.805,1.45-.095*j)
        for(let j=0;j<3;j++)p.part('q',ink,.065,1.143+j*1.57,.697-j*.092,.218,.4,.07)
        p.part('c',ink,0,4.583,0,1.49,.141,1.49)
        p.part('c',white,0,4.71,0,1.35,.179,1.35)
        p.part('c',0x24607c,0,5.14,0,.872,.79,.872)
        p.part('g',Math.cos(t*3)>.12?0xffed89:0xffae42,0,5.17,0,.946,.387,.939)
        for(let i=0;i<8;i++){
          const a=i*PI/4
          p.part('b',ink,Math.sin(a)*.568,4.963,Math.cos(a)*.568,.057,.478,.062)
        }
        p.part('v',red,0,5.829,0,1.27,.784,1.27)
        p.part('g',0xffeda7,0,6.272,0,.147,.147,.147)
      }else if(phase===1){
        // Offshore wind farm. The hub faces slightly towards the road.
        p.part('c',0x9aaac9,0,1.05,0,.56,1.15,.56)
        p.part('c',white,0,3.56,0,.248,4.65,.248)
        p.part('q',white,0,5.833,0,.43,.449,.881)
        p.push(0,5.84,.451,1,0,0,-t*.78+side*.67)
        for(let j=0;j<3;j++){
          p.push(0,0,0,1,0,0,j*2*PI/3)
          p.part('q',white,0,.898,0,.174,1.6,.085)
          p.part('q',red,0,1.688,0,.163,.187,.081)
          p.pop()
        }
        p.part('h',0xffecdc,0,0,.096,.39,.39,.309)
        p.pop()
      }else if(phase===2){
        // Blue-hour coastguard station with a rotating radar array.
        p.part('q',ink,0,.861,0,2.09,.53,2.92)
        p.part('c',marine,0,2.31,0,1.076,3.16,1.076)
        for(let i=0;i<3;i++)p.part('c',ink,0,1.32+.81*i,0,1.11,.12,1.11)
        p.part('q',ink,0,4.045,0,2.01,1.03,1.82)
        for(let i=-1;i<=1;i++){
          p.part('f',0x8ee9ff,i*.611,4.088,.926,.529,.329,.043)
          p.part('f',0x85bcff,-side*1.011,4.088,i*.543,.039,.329,.433)
        }
        p.part('q',0x8dacbe,0,4.63,0,2.13,.218,1.95)
        p.part('c',ink,0,5.016,0,.161,.779,.16)
        p.push(0,5.287,0,1,0,t*.765+side)
        p.part('b',0x254469,0,0,0,1.86,.582,.157)
        for(let j=-2;j<=2;j++)p.part('f',0x83e8ff,j*.35,0,0,.161,.27,.174)
        p.pop()
        p.part('g',Math.sin(t*4)>0?0xff6065:0xffb690,0,5.775,0,.19,.19,.19)
      }else if(phase===3&&side===1){
        // Industrial cut. Three rust-banded exhaust stacks of varying height.
        for(let j=0;j<3;j++){
          const x0=(j-1)*.68,z0=(j-1)*.67,h=[3.93,5.71,4.69][j]
          p.part('c',ink,x0,1.05,z0,.86,.93,.86)
          for(let k=0;k<6;k++)p.part('c',k%2?0xce573b:0xecd2af,x0,1.51+(k+.51)*h/6,z0,.61,h/6+.013,.61)
          p.part('c',ink,x0,1.5+h,z0,.686,.193,.686)
          p.part('c',0x122d45,x0,1.616+h,z0,.504,.049,.504)
          p.part('g',0xff7134,x0-.231,1.718+h,z0,.126,.126,.126)
        }
      }else{
        // Gantry struts and cable over a stack of freight containers.
        const paint=phase===3?0xf5922c:0xffae32
        for(const side0 of [-1,1]){
          p.part('b',ink,side0*.62,.907,-.46,.47,.63,.73)
          p.part('b',paint,side0*.51,2.623,-.46,.17,3.43,.26,0,0,side0*.074)
        }
        for(let j=0;j<4;j++)p.part('b',paint,0,1.48+j*.745,-.455,.116,1.207,.157,0,0,j%2 ? .909:-.909)
        p.part('q',ink,0,4.404,-.421,1.424,.343,.951)
        p.part('q',paint,0,4.839,-.451,1.196,.676,.97)
        p.part('b',0x367198,0,4.92,.044,.98,.253,.048)
        p.part('b',paint,0,5.498,.085,.366,.346,2.797,-.284)
        p.part('b',paint,0,5.498,-.441,.243,1.474,.28)
        p.part('b',ink,0,4.679,1.357,.046,2.284,.046)
        p.part('q',0xc24b35,0,3.216,1.357,1.618,.657,.746)
        for(let j=-2;j<=2;j++)p.part('b',0xee8767,j*.258,3.216,1.734,.067,.557,.017)
        for(let j=0;j<2;j++)p.part('q',j?0x4783a8:0xbd5349,0,.976+j*.687,.786,1.94,.658,.846)
      }
      p.pop()
    }
  }
  function furnishings(p,s,t,phase){
    port(p,t,phase)
    const lane=0xeff3fa,metal=0x7891aa,red=phase===2?0xff6536:0xf5452a
    for(const side of [-1,1]){
      const edge=side*4.38
      p.part('b',0x475375,edge,-.385,-19,.6,1,58)
      p.part('b',0xd8e1ea,edge,.125,-19,.54,.25,58)
      p.part('b',0x708294,edge,.48,-19,.13,.13,58)
      p.part('b',0xbaccd8,edge,.81,-19,.2,.15,58)
      p.part('b',0xf5f6f5,edge-side*.035,.889,-19,.09,.022,58)
      for(let i=-2;i<19;i++){
        const z=s%2.85-i*2.85
        p.part('b',metal,edge,.51,z,.19,.67,.16)
        p.part('b',lane,edge,.89,z,.245,.09,.22)
        p.part('b',i%2?0xffc029:red,edge-side*.115,.57,z,.05,.15,.15)
        p.part('b',red,edge-side*.01,.192,z+.4,.535,.215,1.31)
        p.part('b',0x465774,edge-side*.26,.139,z-.48,.031,.09,.48)
      }
      for(let i=0;i<4;i++){
        const z=(s+9.3+(side===1?0:2.8))%13.4-i*13.4-6.8
        // Heavy safety barriers, alternating with cones along the shoulder.
        p.push(edge-side*.31,0,z)
        p.part('b',0x424c66,0,.12,0,.46,.23,2.23)
        p.part('q',0xf6f4e5,0,.42,0,.35,.7,2.12)
        for(let j=-1;j<2;j++)p.part('b',red,-side*.177,.455,j*.65,.022,.62,.32,-.29)
        p.part('b',red,0,.771,0,.34,.02,.41)
        for(const j of [-1,1]){
          p.part('b',0x263953,0,.828,j*.81,.16,.14,.16)
          p.part('g',0xffaf19,0,.933,j*.81,.17,.17,.17)
        }
        p.pop()
        if(phase!==3){
          p.push(edge-side*.44,0,z+4.7)
          p.part('b',0x4b4960,0,.04,0,.45,.08,.45)
          p.part('v',0xff5e12,0,.398,0,.405,.71,.405)
          p.part('c',0xfff6eb,0,.362,0,.237,.107,.237)
          p.pop()
        }
      }
    }
    for(const side of [-1,1]){
      for(let j=0;j<3;j++) {
        const z=(s*.59+(side===1?3:9))%12.7-j*12.7-4
        const x=side*(6.45+j*1.73)
        p.push(x,-5.75+Math.sin(t*2+j)*.1,z,1,0,side*-.42,Math.sin(t*1.8+j)*.07)
        p.part('f',0xbeffff,0,-.07,0,1.45,.075,.73)
        p.part('c',0xfa6734,0,.12,0,.75,.31,.75)
        p.part('c',0xfff6d9,0,.26,0,.72,.07,.72)
        p.part('c',0xbd3832,0,.51,0,.21,.5,.21)
        p.part('g',0xfff27d,0,.86,0,.2,.26,.2)
        p.pop()
      }
    }
  }

  // WebGL2 is unavailable in some in-app browsers. Keep the same bridge,
  // target coordinates and gameplay via a local z-buffer, with simpler models.
  function software(canvas,roadCanvas,oceanCanvas){
    const W=432,H=800,ctx=canvas.getContext('2d',{alpha:false})
    canvas.width=W;canvas.height=H
    const image=ctx.createImageData(W,H),pixels=new Uint32Array(image.data.buffer)
    const zbuffer=new Float32Array(W*H)
    const read=c=>new Uint32Array(c.getContext('2d').getImageData(0,0,c.width,c.height).data.buffer)
    const road=read(roadCanvas),ocean=read(oceanCanvas)
    const geom={
      b:new T.BoxGeometry(),q:new T.RoundedBoxGeometry(1,1,1,1,.18),
      h:new T.SphereGeometry(.5,7,4),o:new T.SphereGeometry(.5,12,8),
      c:new T.CylinderGeometry(.5,.5,1,8),v:new T.ConeGeometry(.5,1,7),
      m:new T.DodecahedronGeometry(.5),t:new T.TorusGeometry(.43,.07,4,15),u:new T.TorusGeometry(.48,.02,4,28),
      w:new T.PlaneGeometry()
    }
    geom.g=geom.h;geom.f=geom.b
    const screen=new Float64Array(4096),gamma=new Uint8Array(1025)
    for(let i=0;i<1025;i++){
      const n=i/1024
      gamma[i]=Math.round(255*(n<.0031308?12.92*n:1.055*Math.pow(n,1/2.4)-.055))
    }
    let calls=0,triangles=0
    function fillGround(s){
      // Back-project every row once. Perspective is exact for these horizontal
      // surfaces and no texture fetches go through Canvas readback in a frame.
      for(let row=0,i=0;row<H;row++){
        const h=(row+.5-400)/F
        const d=D*(y0-h)/(h*C+S)
        const waterD=(D*(y0-h)-5.85*(h*S-C))/(h*C+S)
        const deep=(D+C*waterD+5.85*S)
        const roadZ=D+C*d
        const yroad=Math.floor(((-d-s+9)/18%1+1)%1*1024)*512
        const yw=clamp(Math.floor(((-waterD+20-s*.56%8)/93+.5)*1536),0,1535)*1024
        for(let x=-215.5;x<216;x++,i++){
          const u=x*roadZ/F
          if(Math.abs(u)<4.5){
            pixels[i]=road[yroad+Math.floor((u/9+.5)*512)]
            zbuffer[i]=1/roadZ
          }else{
            pixels[i]=ocean[yw+clamp(Math.floor((x*deep/F/62+.5)*1024),0,1023)]
            zbuffer[i]=1/deep
          }
        }
      }
    }
    function drawTriangle(a,b,c,red,green,blue,glow,opacity,fog){
      const ax=screen[a],ay=screen[a+1],bx=screen[b],by=screen[b+1],cx=screen[c],cy=screen[c+1]
      const x1=bx-ax,y1=by-ay,x2=cx-ax,y2=cy-ay
      const det=x1*y2-x2*y1
      if(det>=-.0001)return
      const xMin=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),xMax=Math.min(W-1,Math.floor(Math.max(ax,bx,cx)))
      const yMin=Math.max(0,Math.ceil(Math.min(ay,by,cy))),yMax=Math.min(H-1,Math.floor(Math.max(ay,by,cy)))
      if(xMin>xMax||yMin>yMax)return
      triangles++
      const z=screen[a+2], dz1=screen[b+2]-z, dz2=screen[c+2]-z
      const du=y2/det,dv=-y1/det
      let brightness=1
      if(!glow){
        const u=screen[b+3]-screen[a+3],v=screen[b+4]-screen[a+4],w=screen[b+5]-screen[a+5]
        const l=screen[c+3]-screen[a+3],m=screen[c+4]-screen[a+4],n=screen[c+5]-screen[a+5]
        const nx=v*n-w*m,ny=w*l-u*n,nz=u*m-v*l
        const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-15)
        brightness=.45+inv*(.17*ny+Math.max(0,-.32*nx+.64*ny+.36*nz)+Math.max(0,.15*nx+.19*ny-.23*nz))
      }
      const haze=clamp((1/z-31)/35,0,1)
      const k=brightness*(1-haze)*1024
      const r=gamma[Math.min(1024,Math.floor(red*k+fog.r*haze*1024))]
      const g=gamma[Math.min(1024,Math.floor(green*k+fog.g*haze*1024))]
      const bl=gamma[Math.min(1024,Math.floor(blue*k+fog.b*haze*1024))]
      const out=0xff000000|(bl<<16)|(g<<8)|r
      for(let y=yMin;y<=yMax;y++){
        let u=((xMin-ax)*y2-(y-ay)*x2)/det
        let v=((y-ay)*x1-(xMin-ax)*y1)/det
        let i=y*W+xMin
        for(let x=xMin;x<=xMax;x++,i++,u+=du,v+=dv){
          if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue
          const depth=z+dz1*u+dz2*v
          if(depth<=zbuffer[i])continue
          if(opacity){
            const old=pixels[i]
            pixels[i]=0xff000000|(((old&0xfefefe)+(out&0xfefefe))>>1)
          }else{
            pixels[i]=out
            zbuffer[i]=depth
          }
        }
      }
    }
    function batchRender(p,fog){
      for(const shape of ['p','b','q','h','o','c','v','m','f','g','t','u','w']){
        const mesh=p.pools[shape]
        if(!mesh.count)continue
        calls++
        const mat=mesh.instanceMatrix.array,col=mesh.instanceColor.array
        for(let i=0,m=0;i<mesh.count;i++,m+=16){
          const x=mat[m+12],y=mat[m+13],z=mat[m+14]
          const centre=project(x,-z,y)
          if(shape==='p'){
            const rx=centre.k*Math.abs(mat[m])*.49,ry=centre.k*Math.abs(mat[m+6])*.38
            if(rx<1||ry<1)continue
            for(let row=Math.max(0,Math.floor(centre.y-ry));row<Math.min(H,centre.y+ry);row++){
              const dy=(row-centre.y)/ry
              for(let u=Math.max(0,Math.floor(centre.x-rx));u<Math.min(W,centre.x+rx);u++){
                const dx=(u-centre.x)/rx,w=1-dx*dx-dy*dy
                if(w<=0)continue
                const index=row*W+u,old=pixels[index],f=1-w*.46
                pixels[index]=0xff000000|(((old&255)*f)|0)|((((old>>8&255)*f)|0)<<8)|((((old>>16&255)*f)|0)<<16)
              }
            }
            continue
          }
          if(shape!=='b'&&shape!=='w'&&shape!=='f'&&(centre.x< -90||centre.x>W+90||centre.y< -110||centre.y>H+120))continue
          const model=geom[shape],v=model.attributes.position.array,indices=model.index?.array
          for(let j=0,h=0;j<v.length;j+=3,h+=6){
            const a=v[j],b=v[j+1],c=v[j+2]
            const X=mat[m]*a+mat[m+4]*b+mat[m+8]*c+x
            const Y=mat[m+1]*a+mat[m+5]*b+mat[m+9]*c+y
            const Z=mat[m+2]*a+mat[m+6]*b+mat[m+10]*c+z
            const inv=1/Math.max(.3,D-C*Z-S*Y)
            screen[h]=216+F*X*inv-.5
            screen[h+1]=400+F*(D*y0-C*Y+S*Z)*inv-.5
            screen[h+2]=inv
            screen[h+3]=X;screen[h+4]=Y;screen[h+5]=Z
          }
          const r=col[i*3],g=col[i*3+1],b=col[i*3+2]
          const glow='fgtuw'.includes(shape),opacity=shape==='w'
          if(indices){
            for(let j=0;j<indices.length;j+=3)drawTriangle(indices[j]*6,indices[j+1]*6,indices[j+2]*6,r,g,b,glow,opacity,fog)
          }else{
            for(let j=0;j<v.length*2;j+=18)drawTriangle(j,j+6,j+12,r,g,b,glow,opacity,fog)
          }
        }
      }
    }
    function render(fixed,batch,s,fog){
      calls=0;triangles=0
      fillGround(s)
      batchRender(fixed,fog)
      batchRender(batch,fog)
      ctx.putImageData(image,0,0)
    }
    return {render,stats:()=>({calls,triangles})}
  }

  const settings=[
    [0xffffff,0xfff1d4,0xc2eaff,0xaadcf8,0xffffff],
    [0xffefd9,0xffd995,0xaed3ff,0xffcc9e,0x99e5ff],
    [0xf3f0ff,0xffdfef,0x8dceff,0x75acfa,0x4496df],
    [0xfffaee,0xffe5ba,0x8bdcff,0xffddad,0x74d6ff]
  ]
  function create(api){
    const canvas=api.scene
    let renderer=null,context
    try{
      context=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'})
      if(context)renderer=new T.WebGLRenderer({canvas,context,alpha:false,antialias:true})
    }catch{}
    const ratio=clamp(devicePixelRatio||1,1.5,2.5)
    if(renderer)renderer.setSize(Math.round(432*ratio),Math.round(800*ratio),false)
    const scene=new T.Scene()
    const camera=new T.PerspectiveCamera(2*Math.atan(400/F)*180/PI,432/800,.3,130)
    camera.position.set(0,cy,cz);camera.rotation.x=-tilt
    camera.updateMatrixWorld()
    const sky=new T.HemisphereLight(0xffffff,0xb6c5df,1.89)
    const key=new T.DirectionalLight(0xfff5df,2.34)
    key.position.set(-7,14,8)
    const rim=new T.DirectionalLight(0xbeefff,.96)
    rim.position.set(7,10,-12)
    scene.add(sky,key,rim)
    scene.fog=new T.Fog(0xaadcf8,31,66)
    scene.background=new T.Color(0xccf2ff)
    const seaTile=water()
    const ocean=plane(scene,seaTile,0,-5.85,-20,62,93)
    const animateSea=seaEffect(ocean.material)
    const tile=asphalt()
    let softwareStage=null,recovery=null,offset=0,body,rack,stream
    function fallback(){
      if(softwareStage)return
      let target=canvas
      if(context){
        recovery=document.createElement('canvas')
        recovery.setAttribute('aria-hidden','true')
        recovery.style.pointerEvents='none'
        canvas.after(recovery)
        target=recovery
      }
      softwareStage=software(target,tile,seaTile)
    }
    if(!renderer)fallback()
    else{
      canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()})
      canvas.addEventListener('webglcontextrestored',()=>{
        // If the context failed before startup, keep the working Canvas
        // scene until a full scene has actually been prepared.
        if(!body)return
        recovery?.remove();recovery=null;softwareStage=null
      })
    }
    // The startup screen covers the first real draw. Geometry and animation
    // are required on WebGL; texture streaming continues after that frame.
    async function prepare(report){
      if(!softwareStage&&!body){
        const ok=await api.loadScripts('models','high',report)
        if(!ok&&!softwareStage)return false
      }
      if(!softwareStage&&!body){
        rack=Weapons.create(scene,{close:true})
        stream=Weapons.stream(scene)
        body=Humans.create(scene,{crowd:false})
        Humans.ready.then(()=>{
          api.draw()
          // The range can share all of the live weapon resources. Use the
          // opening lull for its small UI script after the combat textures.
          const warmRange=()=>{
            if(document.hidden){
              document.addEventListener('visibilitychange',warmRange,{once:true})
            }else if(!softwareStage&&typeof Armory==='undefined')api.loadScripts('armory')
          }
          if(window.requestIdleCallback)window.requestIdleCallback(warmRange,{timeout:900})
          else setTimeout(warmRange,120)
        })
      }
      api.draw()
      return true
    }
    // The HUD uses a side view of the exact same weapon. Photograph it once
    // per unlock with the stage renderer, before rendering the regular view.
    // This avoids another WebGL context, network resources or external icons.
    const portraits=new Map()
    let studio,stand
    function portrait(key){
      if(!rack||softwareStage)return null
      if(portraits.has(key))return portraits.get(key)
      if(!studio){
        studio=new T.Scene()
        studio.background=new T.Color(0x98b4c8)
        stand=Weapons.create(studio,{close:true,keyDir:new T.Vector3(.82,.79,.36)})
      }
      const info=Weapons.info(key)
      const cam=new T.OrthographicCamera(-1,1,1,-1,.03,24)
      cam.position.set(4,.61,-.81)
      cam.lookAt(...info.center)
      cam.updateMatrixWorld(true)
      stand.begin()
      stand.draw(key,{x:0,y:0,z:0,scale:1},{close:true,cycle:1,t:0,live:false})
      stand.end()
      // Fit the projected silhouette, including protruding magazines, sights
      // and grips. The mesh at rest is in the studio's coordinate frame.
      const m=cam.matrixWorldInverse.elements
      let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
      for(const mesh of studio.children){
        if(!mesh.visible||!mesh.geometry)continue
        const p=mesh.geometry.attributes.position.array
        for(let j=0;j<p.length;j+=3){
          const x=m[0]*p[j]+m[4]*p[j+1]+m[8]*p[j+2]+m[12]
          const y=m[1]*p[j]+m[5]*p[j+1]+m[9]*p[j+2]+m[13]
          left=Math.min(left,x);right=Math.max(right,x)
          bottom=Math.min(bottom,y);top=Math.max(top,y)
        }
      }
      const half=Math.max((right-left)*.545,(top-bottom)*118/74)
      const cx=(right+left)*.5,cy=(top+bottom)*.5,h=half*800/432
      cam.left=cx-half;cam.right=cx+half;cam.top=cy+h;cam.bottom=cy-h
      cam.updateProjectionMatrix()
      renderer.render(studio,cam)
      const frame=renderer.domElement,w=frame.width,crop=w*44/118
      const photo=layer(c=>{
        c.drawImage(frame,0,(frame.height-crop)*.5,w,crop,0,0,118,44)
      },118,44,3)
      portraits.set(key,photo)
      return photo
    }
    const road=Array.from({length:5},()=>plane(scene,tile,0,0,0,9,18))
    const scenery=new Batch(scene), batch=new Batch(scene)
    if(renderer){
      renderer.shadowMap.enabled=true
      renderer.shadowMap.type=T.PCFSoftShadowMap
      key.castShadow=true
      key.position.set(-9.8,19,-4.7)
      key.target.position.set(0,0,-11.5)
      scene.add(key.target)
      Object.assign(key.shadow.camera,{left:-20,right:20,top:19,bottom:-19,near:.35,far:52})
      key.shadow.mapSize.set(2048,2048)
      key.shadow.bias=-.00019;key.shadow.normalBias=.017
      for(const deck of road){
        const old=deck.material
        deck.material=new T.MeshLambertMaterial({map:old.map,color:0xe1e3e9})
        deck.receiveShadow=true
        old.dispose()
      }
      for(const k of ['b','q','h','o','c','v','m'])batch.pools[k].castShadow=true
      batch.pools.p.material.opacity=.31
    }
    // Each outfit uses the same animated vertex shader for depth and colour.
    // Sharing the palette keeps the shadow aligned with individual limbs.
    function setupCharacterShadows(){
      if(!renderer||!body)return
      for(const mesh of scene.children){
        if(!mesh.material?.uniforms?.palette||mesh.customDepthMaterial)continue
        mesh.castShadow=true
        // Fade a defeated character as one silhouette. Its pose remains above
        // the road during the fall. Dithering keeps the depth buffer coherent.
        const mask='if(vParams.w>0. && fract(dot(floor(gl_FragCoord.xy),vec2(.754878,.56984)))<vParams.w)discard;'
        mesh.material.fragmentShader=mesh.material.fragmentShader.replace('void main(){','void main(){'+mask)
        mesh.customDepthMaterial=new T.ShaderMaterial({
          uniforms:mesh.material.uniforms,
          vertexShader:mesh.material.vertexShader,
          fragmentShader:`
            #include <common>
            #include <packing>
            varying vec4 vParams;
            void main(){ ${mask} gl_FragColor=packDepthToRGBA(gl_FragCoord.z); }
          `
        })
      }
    }
    let phase=-1
    function start(variant,s,t){
      if(variant!==phase){
        phase=variant
        const v=settings[variant]
        sky.color.setHex(v[0]);key.color.setHex(v[1]);rim.color.setHex(v[2])
        scene.fog.color.setHex(v[3]);ocean.material.color.setHex(v[4])
        if(renderer)for(const deck of road)deck.material.color.setHex([0xe1e3e9,0xead2ca,0x9bb6e2,0xe5dad1][phase])
        scenery.clear();skyline(scenery,phase);scenery.seal()
      }
      animateSea(s,t)
      for(let i=0;i<road.length;i++)road[i].position.z=(s%18)-i*18
      offset=s
      batch.clear()
      batch.body=softwareStage?null:body
      batch.weapons=softwareStage?null:rack
      batch.stream=softwareStage?null:stream
      stream?.reset()
      batch.weapons?.begin()
      batch.body?.begin()
      furnishings(batch,s,t,phase)
      return batch
    }
    function finish(){
      batch.weapons?.end()
      batch.body?.end()
      setupCharacterShadows()
      batch.seal()
      if(softwareStage)softwareStage.render(scenery,batch,offset,scene.fog.color)
      else renderer.render(scene,camera)
    }
    function stats(){
      const {calls,triangles}=softwareStage?softwareStage.stats():renderer.info.render
      return {calls,triangles,weapons:!!rack&&!softwareStage,overflow:batch.overflow+scenery.overflow,software:!!softwareStage}
    }
    return {start,finish,stats,portrait,prepare,get software(){return !!softwareStage},get actors(){return !!body&&!softwareStage}}
  }
  return {project,scale,create}
})()
