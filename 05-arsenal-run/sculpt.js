'use strict'
// Character meshes are built as continuous anatomical cross sections in bind pose.
// Each vertex carries a pair of atlas coordinates (front and back), depth blending,
// and two joint indices. All atlases are original, embedded local artwork.
const Sculpt=(()=>{
 const W=1774,H=887,PI=Math.PI,TAU=PI*2
 const sat=x=>Math.max(0,Math.min(1,x)),ramp=(a,b,x)=>sat((x-a)/(b-a))
 const h=y=>(849-y)/438
 const square=x=>x*x
 function cast(builder){
   const {push,indices,vertices,orb,box,strip,mid,fine,z,job,boss,which,half,pelvis}=builder
   const bodyCenter=250,backCenter=647
   const N=fine?40:mid?17:9,limb=fine?24:mid?12:7
   const black=0x10121a,blue=0x113b94,leather=0x252527
   const faceColor=z?0x7da445:0xb36e4c
   const trouser=0x50593d
   const skull=2,spine=1,hip=0
   // A section is [height, rx, rz, centerZ, skinJoint, centreX, atlasY, atlasX, atlasRadius].
   function shell(rows,material,texture,n=N,warp=null,weight=1){
     const start=vertices.length/3
     for(let j=0;j<rows.length;j++){
       const row=rows[j]
       let [y,w,d,cz,bone,cx=0,py=0,px=0,r=w*438]=row
       for(let i=0;i<n;i++){
         const a=i/n*TAU,si=Math.sin(a),co=Math.cos(a)
         const pt=[cx+w*si,y,cz-d*co]
         let tone=1,gloss=.12
         if(warp)tone=warp(pt,si,co,row,j,a)||1
         const tex=texture?texture(si,co,row,j,pt):null
         if(tex)gloss=tex[7]??.12
         push(...pt,material,bone,tone,gloss,tex)
         if(j){
           const prev=start+(j-1)*n+i,adj=start+(j-1)*n+(i+1)%n
           indices.push(prev,prev+n,adj,adj,prev+n,adj+n)
         }
       }
     }
     const last=start+(rows.length-1)*n
     for(let i=2;i<n;i++)indices.push(start,start+i-1,start+i,last,last+i,last+i-1)
   }
   const coord=(frontX,frontY,backX,backY,atlas,back,alpha,gloss=.14)=>{
    if(atlas===3)return [frontX/W,frontY/H,backX/W,backY/H,atlas,back,alpha,gloss]
    // Square, single-character maps. The face has its own registration at the eyes.
    if(atlas===2)return [frontX/H,(frontY*.983-3.2)/H,backX/H,backY/H,atlas,back,alpha,gloss]
    return [frontX/H,(frontY*.978+1)/H,backX/H,(backY*.979+1)/H,atlas,back,alpha,gloss]
   }
   // Taper the sampling near the tangent to avoid pulling the studio backdrop into a seam.
   function suit(si,co,row){
      const [,w,,,j,,py,px=0,width=w*438,alt=px,bw=width,v=py]=row
      const fade=ramp(-.14,.14,co)
      return coord(bodyCenter-px-si*width,py,backCenter+alt+si*bw,v,1,1-fade,.982)
   }
   function locks(parent,points,color,thick,shine=.18){
    if(fine){
      const curve=[]
      for(let i=0;i<points.length-1;i++){
        const p0=points[Math.max(0,i-1)],p1=points[i],p2=points[i+1],p3=points[Math.min(points.length-1,i+2)]
        for(let j=0;j<4;j++){
          const a=j*.25,b=a*a,c=b*a
          curve.push(p1.map((v,k)=>.5*((2*v)+(-p0[k]+p2[k])*a+(2*p0[k]-5*v+4*p2[k]-p3[k])*b+(-p0[k]+3*v-3*p2[k]+p3[k])*c)))
        }
      }
      points=curve.concat([points.at(-1)])
    }
    const steps=fine?8:4
    const v0=vertices.length/3
    for(let j=0;j<points.length;j++){
     const [x,y,z,w]=points[j]
     const lo=points[Math.max(0,j-1)],hi=points[Math.min(points.length-1,j+1)]
     let dx=hi[0]-lo[0],dy=hi[1]-lo[1],dz=hi[2]-lo[2]
     const len=Math.hypot(dx,dy,dz)||1
     dx/=len;dy/=len;dz/=len
     const den=Math.hypot(dy,dz)||1,uy=dz/den,uz=-dy/den
     const vx=dy*uz-dz*uy,vy=-dx*uz,vz=dx*uy
     for(let k=0;k<steps;k++){
       const u=Math.cos(TAU*k/steps)*thick*w,v=Math.sin(TAU*k/steps)*thick*w
       push(x+v*vx,y+u*uy+v*vy,z+u*uz+v*vz,color,parent,.98+.11*Math.cos(TAU*k/steps),shine)
       if(j){
        const i=v0+(j-1)*steps+k,q=v0+(j-1)*steps+(k+1)%steps
        indices.push(i,q,i+steps,q,q+steps,i+steps)
       }
     }
    }
   }
   function head(){
     const bc=454
     const kind=job==='medic'?2:job==='worker'||job==='mechanic'||job==='armor'?1:job==='runner'||job==='shirt'||job==='biker'?3:boss?4:0
     const [zc,zy,zw,jawY,topY]=[[183,318,110,504,92],[531,305,115,497,116],[892,327,116,494,95],[1245,317,106,503,95],[1597,294,126,511,100]][kind]
     const bottom=1.603,size=boss?1.196:1
     const ratios=[
       // y relative to eyes, half-width, crown/face depth, z, and registration to the detailed portrait.
       [-.149,.029,.043,-.061,570,40],
       [-.14,.049,.066,-.043,559,64],
       [-.127,.066,.081,-.03,537,91],
       [-.107,.083,.097,-.016,500,119],
       [-.09,.091,.106,-.008,471,137],
       [-.079,.095,.11,-.003,448,141],
       [-.068,.098,.112,0,428,143],
       [-.061,.1,.113,0,409,145],
       [-.052,.102,.115,.001,389,147],
       [-.036,.106,.119,.002,364,150],
       [-.022,.108,.12,.003,347,152],
       [-.011,.108,.119,.004,332,152],
       [0,.107,.118,.005,318,151],
       [.013,.106,.118,.006,300,152],
       [.025,.108,.122,.007,279,154],
       [.044,.109,.124,.008,254,155],
       [.063,.11,.127,.01,227,157],
       [.081,.111,.127,.012,198,159],
       [.098,.118,.131,.014,174,173],
       [.12,.126,.138,.015,145,182],
       [.14,.124,.138,.02,112,180],
       [.155,.114,.126,.023,82,162],
       [.17,.089,.103,.021,54,129],
       [.182,.049,.069,.017,34,69],
       [.187,.008,.019,.019,25,24]
     ]
     const cy=bottom+.15
     let face=ratios.map(([e,w,d,z0,faceY,faceWidth],i)=>{
        const infY=e<0?zy+(jawY-zy)*-e/.152:zy-(zy-topY)*e/.189
        const infW=zw*Math.min(1,w/.104)
        return [cy+e*(boss?1.07:1),w*size,d*size,z0*size,z&&i<5?[17,skull,ramp(0,4,i)]:skull,0,z?infY:faceY,0,z?infW:faceWidth,e]
     })
     if(!mid)face=face.filter((_,i)=>i%2===0)
     shell(face,faceColor,(si,co,row,j,pt)=>{
       const py=row[6],r=row[8],e=row[9]
       if(z)return coord(zc-si*r,py,zc-si*r,py,3,0,ramp(-.065,.46,co),.08)
       const front=bc-si*r
       // Behind the temples the material transitions into the nape, not a second face.
       const v=131-(e+.12)*348
       const fade=1-ramp(.04,.47,co)
       return coord(front,py,backCenter+si*Math.min(32,row[1]*270),Math.max(29,v),2,fade,.995,.11)
     },fine?56:mid?28:12,(p,s,c,row,i)=>{
       const e=row[9],ax=Math.abs(p[0])/size,front=ramp(.1,.92,c)
       if(front>0){
        const gauss=(dx,dy,w,h)=>Math.exp(-square(dx/w)-square(dy/h))
        const nose=gauss(ax,e+.053,.014,.019)*(.032)+gauss(ax,e+.032,.011,.043)*.017
        const socket=gauss(ax-.046,e-.001,.024,.013)*.008
        const cheek=gauss(ax-.058,e+.027,.03,.018)*.012
        const brow=gauss(ax-.046,e-.023,.042,.009)*(.007)
        const lips=gauss(ax,e+.088,.035,.011)*.007
        p[2]-=front*(nose+cheek+brow+lips-socket+.011*gauss(ax,e+.113,.038,.04))
       }
       // Hairline is higher at the temples, with a natural asymmetry at the part.
       if(e>.095&&fine)p[1]+=.005*Math.sin(22*s+.8)*Math.sin(14*c)+s*.006
       return 1
     })
     for(const side of [-1,1]){
       orb(skull,faceColor,side*.11*size,cy-.003,.001,.018*size,.038,.024,-.18,0,-side*.062,.12)
       if(mid)orb(skull,z?0x526337:0x8d4e3a,side*.125*size,cy-.002,.002,.006,.022,.014)
     }
     if(z){
       if(kind===2)for(let d of [-1,1]){
        orb(skull,0x27242a,d*.105,1.769,.018,.043,.125,.109,.19,.27*d,.05)
        locks(skull,[[d*.104,1.813,-.038,.97],[d*.119,1.734,-.065,.79],[d*.128,1.67,-.009,.54],[d*.075,1.599,.02,.06]],0x352c29,.035)
       }
       if(kind===3){
         for(let i=0;i<7;i++)locks(skull,[[.005,1.885,-.065+.021*i,.87],[-.005,1.932,-.067+.022*i,.68],[-.031,1.968-.035*Math.cos(i),-.033+.018*i,.03]],0xbb4816,.025)
       }
       return
     }
     // In-ear comms with a contoured shell, padded rim and recessed grille.
     // The short braided loop stays pinned to the skull when he turns.
     if(mid){
       for(const d of [-1,1]){
         orb(skull,0x322f2c,d*.119,1.753,.004,.023,.043,.032,-.22,0,d*.072,.086)
         orb(skull,0x19202a,d*.128,1.754,.001,.021,.037,.029,-.22,0,d*.096,.132)
         orb(skull,0x3d4856,d*.144,1.757,-.001,.009,.028,.021,-.22,0,d*.109,.16)
         orb(skull,0x181d25,d*.151,1.757,-.002,.005,.023,.017,-.18,0,d*.086,.13)
         if(fine)for(let k=-1;k<=1;k++)box(skull,0x4f5f6c,d*.156,1.758+k*.007,-.003,.0017,.002,.024,0,-.045*d,-d*.116,.21)
         orb(skull,0xf4a145,d*.153,1.744,-.006,.0039,.0031,.0036,0,0,0,.64)
         locks(skull,[[d*.122,1.779,.01,1],[d*.12,1.78,.041,1],[d*.112,1.727,.061,1],[d*.099,1.688,.048,.94],[d*.071,1.65,.037,.77]],0x242831,.0047)
       }
     }
     // Swept, tapered locks break up the contour without hiding the hairline.
     if(mid)for(let i=0;i<(fine?46:9);i++){
       const u=i/(fine?45:8)*2-1
       const x=.103*u,a=1-u*u,tuft=.004*Math.sin(i*13.71)
       const tip=1.895+.048*a+tuft+sCurve(u)
       locks(skull,[[x*.94,1.84+.023*a,-.076,.83],[x+.006,tip-.029,-.054,.93],
        [x+.003,tip-.011,-.023,.86],[x-.006,tip+.002,.006,.53],[x-.019,tip-.004,.044,.01]],
        [0x251e1e,0x322425,0x191419,0x261d1d,0x281d1b][i%5],fine?.0061:.012,.115)
     }
     function sCurve(x){return .006*x-.005*Math.sin(x*4.6)}
   }

   function suitBody(){
    const geometry=[
      [439,87,55,4],[415,86,56,5],[384,81,55,3],[355,73,54,2],[335,69,52,0],[315,70,53,1],
      [297,75,55,2],[276,84,59,2],[254,91,64,1],[229,100,69,-3],[211,105,71,-2],
      [193,102,67,0],[174,94,59,2],[159,84,52,1],[149,68,45,1],[135,44,41,0]
    ]
    const rows=geometry.map(([y,w,d,z0])=>{
      const alpha=ramp(432,332,y)
      let joint=alpha===1?spine:alpha? [0,1,alpha]:hip
      return [h(y),w/436,d/436,z0/436,joint,0,y,0,w*(.879),0,w*.88,y]
    })
    shell(rows,blue,suit,N,(p,si,co,row,j)=>{
     const y=row[6]
     if(co>.01&&y<260&&y>194)p[2]-=Math.sin(PI*Math.abs(si))*(.016)*co
     if(co<0&&y<253&&y>170)p[2]+=Math.abs(Math.sin(2.4*PI*si))*.011*(-co)
     if(co<0&&y>379)p[2]+=Math.sin(PI*Math.abs(si))*.014*(-co)
     if(y>385&&y<432)p[1]+=.016*Math.sin(PI*Math.abs(si))
     if(y>337&&y<366)p[2]*=1.03
    })
    // Part of the torso below the head, with a supple collar and a fitted utility belt.
    const neck=.085
    shell([[1.53,neck*1.47,.094,0,spine],[1.594,neck*1.06,.082,.005,spine],
      [1.644,neck,.072,.01,[spine,skull,.25]],[1.714,neck,.071,.02,skull]],faceColor,null,N)
    const waist=.191
    shell([[1.063,waist,.139,.008,hip,0,376,0,75],
       [1.078,waist*1.025,.142,.006,hip,0,369,0,78],
       [1.122,waist,.134,.003,hip,0,350,0,77],
       [1.136,waist*.98,.13,.003,hip,0,342,0,75]],black,suit,limb)
    // Buckles and side pouches project from the belt instead of being painted rectangles.
    for(const d of [-1,1]){
      const xx=d*waist*.9
      const w=.046
      shell([[1.012,w*.7,.033,0,hip,xx,392,d*(68),w*208],
             [1.024,w,.053,0,hip,xx,382,d*(68),w*241],
             [1.12,w,.056,0,hip,xx,346,d*(68),w*257],
             [1.132,w*.92,.044,0,hip,xx,342,d*(68),w*246]],armorColor(),suit,mid?10:6)
      if(mid){
       for(let i=0;i<3;i++){
        const x=.074+.019*i,y=1.328-.014*i
        strip(spine,0xd9a34e,[d*x,y,.146],[d*(x+.031),y+.044,.136],.014,.014,.75)
       }
      }
    }
    const w=.055
    box(hip,0x767779,0,1.093,-.14,w*1.9,.044,.011,0,0,0,.54)
    box(hip,0x292725,0,1.093,-.148,w*1.51,.032,.009)
    function armorColor(){return 0x342f27}
   }
   function bootsAndLegs(){
    for(const side of [-1,1]){
      const thigh=side<0?4:7,knee=thigh+1,foot=thigh+2,x=side*pelvis
      const leg=[
        [790,23,28,0,78],[758,24,31,2,76],[724,25,34,2,76],[710,34,36,4,75],
        [696,33,36,6,73],[674,37,41,5,72],[649,39,42,5,71],[624,34,36,3,68],
        [605,32,39,-2,65],[583,32,40,-5,62],[559,36,40,-4,59],[540,41,43,-5,57],
        [513,43,49,-1,53],[472,46,54,0,50],[435,48,57,1,46],[407,45,55,3,43],[389,41,52,4,41]
      ]
      const rows=leg.map(([y,w,depth,offset,cx])=>{
       let j=thigh
       if(y>540){
         const k=ramp(548,642,y)
         j=k===1?knee:[thigh,knee,k]
       }else if(y<442)j=[thigh,hip,ramp(440,377,y)*.88]
       const px=side*cx,rad=(w-3)*.94
       return [h(y),w/409,depth/430,offset/438,j,x*(y<435?.91:1),y,px,rad,px+(side*2),rad*.95,y]
      })
      shell(rows,trouser,suit,limb,(p,si,co,row,i)=>{
        const yy=row[6]
        if(yy>629&&yy<718)p[1]+=.005*Math.sin(si*7+i)
        if(yy>556&&yy<613&&co>0)p[2]-=.022*co*co
        if(yy<508&&yy>410)p[0]+=.007*side*Math.sin((yy-410)/99*PI)
      })
      const bw=.062,src=85
      const shoe=[
       [0,bw*.92,.153,-.057,foot,x,846,side*src,bw*351],
       [.022,bw,.157,-.061,foot,x,837,side*src,bw*378],
       [.055,bw*1.02,.154,-.057,foot,x,823,side*src,bw*368],
       [.073,bw,.128,-.036,foot,x,814,side*(src-2),bw*369],
       [.099,bw*.94,.102,-.022,foot,x,804,side*(src-4),bw*332],
       [.129,bw*.92,.073,.003,foot,x,788,side*(src-6),bw*316],
       [.183,bw*.86,.069,.003,[foot,knee,.73],x,754,side*(src-7),bw*323],
       [.228,bw*1.03,.075,.004,knee,x,721,side*(src-8),bw*346],
       [.25,bw*.98,.073,.004,knee,x,718,side*(src-9),bw*306]
      ]
      shell(shoe,black,suit,limb,(p,si,co,row,j)=>{
       if(j<3&&co>.12)p[1]+=.006*co
      })
      if(mid){
        // Tread, ankle reinforcement, strapped holster and calf plate.
        box(foot,black,x,.018,-.034,bw*1.81,.027,.244,0,0,0,.08)
        for(let i=0;i<3;i++)box(foot,0x484d57,x,.016,-.095+i*.077,bw*1.85,.018,.03)
        {
          const a=thigh
          const xx=x+side*(.114)
          box(a,black,xx,.85,.004,.058,.173,.118,.07)
          box(a,0x494c39,xx+side*.013,.842,.001,.046,.15,.115,.11)
          box(a,0x626467,xx+side*.024,.896,-.001,.028,.027,.13,.02)
          if(side>0)box(a,0x1f2933,xx,.957,.024,.043,.083,.067,-.38)
        }
        if(fine)for(let j=0;j<2;j++){
           box(knee,0x364050,x+side*.066,.523+j*.049,0,.013,.012,.102,-.024)
        }
      }
    }
   }
   function sleeves(){
     for(let side of [-1,1]){
       const arm=side<0?10:13,fore=arm+1,hand=fore+1,x=side*half
       const elbow=[arm,fore,.5],shoulder=[arm,spine,.23]
       const shape=[
         [.878,.048,.048,0,[fore,hand,.12],415,168,15],[.911,.05,.054,0,fore,391,162,18],
         [.968,.057,.06,0,fore,371,155,19],[1.017,.064,.068,-.002,fore,351,149,21],
         [1.064,.075,.083,-.003,fore,329,144,23],[1.105,.075,.085,.003,fore,313,140,23],
         [1.161,.063,.072,.005,elbow,293,130,23],[1.212,.072,.086,.001,arm,277,123,25],
         [1.256,.085,.099,-.006,arm,263,116,25],[1.321,.089,.112,-.005,arm,245,104,24],
         [1.362,.083,.09,.001,arm,231,101,23],[1.403,.101,.11,0,arm,219,99,24],
         [1.455,.106,.118,-.005,arm,202,98,22],[1.502,.095,.103,-.005,shoulder,186,91,20],
         [1.543,.069,.073,0,[arm,spine,.39],175,88,13],[1.566,.029,.043,0,[arm,spine,.75],165,81,6]
       ]
       const rows=shape.map(([y,w,d,cz,b,py,cx,r])=>{
        const off=ramp(1.46,1.567,y)
        return [y,w,d,cz,b,x*(1-.18*off),py,cx*side*.986,r*.82,cx*side*.99,r*.80,py]
       })
       shell(rows,faceColor,suit,limb,(p,si,co,row,j,a)=>{
         {
           const y=row[0],belly=Math.exp(-square((y-1.292)/.083))
           p[2]-=Math.max(0,co)*.018*belly
           p[0]+=Math.sin(a*3)*.007*(belly+Math.exp(-square((y-1.458)/.063)))
         }
       })
       if(mid){
         const radius=.057
         shell([[.869,radius,.053,.002,fore,x],[.893,radius*1.04,.057,0,fore,x],[.91,radius,.055,.003,fore,x]],leather,null,limb)
         orb(fore,0x22242a,x+side*radius,.897,0,.009,.026,.031,0,0,0,.19)
         orb(fore,0x617383,x+side*.064,.897,0,.005,.022,.025,0,0,0,.26)
         orb(fore,0x141f25,x+side*.067,.897,0,.005,.019,.022,0,0,0,.25)
         if(fine){
           box(fore,0x9ad9c1,x+side*.072,.897,.003,.002,.0028,.022,-.46,0,0,.33)
           box(fore,0xbed8dd,x+side*.072,.891,.001,.002,.015,.002,.32,0,0,.33)
         }
       }
       // Fingerless gloves wrap the grip. The palm and last two knuckles
       // are anchored to the weapon, with the wrist meeting the arm IK.
       const glove=0x252327,knuckle=0x413936
       orb(hand,glove,x,.875,-.024,.039,.046,.048,.011,0,0,.149)
       orb(hand,leather,x+side*.006,.874,-.059,.026,.05,.042,.086,.14*side,0,.18)
       orb(hand,glove,x-side*.028,.909,-.031,.022,.019,.038,.20,.38*side,0,.12)
       if(mid){
         orb(hand,faceColor,x-side*.051,.914,-.055,.014,.013,.025,-.094,.483*side)
         orb(hand,black,x+side*.023,.873,-.051,.013,.035,.03,.18)
         for(let f=0;f<4;f++){
           const y=.841+f*.0224,k=f===3&&side>0
           const z0=-.071-.007*f
           orb(hand,knuckle,x+side*.008,y,z0,.016,.013,.022,-.12,side*.15,.032,.16)
           orb(hand,leather,x-side*.011,y+.001,z0-.016,.027,.012,.014,-.04,-side*.364,.01)
           if(fine){
             const fingertip=k?-.12:z0-.021
             orb(hand,faceColor,x-side*.035,y+.001,fingertip,.021,.0105,.011,.044,side*(k?-.284:.429))
             orb(hand,faceColor,x-side*.051,y+.003,k?-.121:z0-.009,.011,.010,.015,0,-side*.289)
           }
         }
       }
     }
   }
   if(!z){suitBody();bootsAndLegs();sleeves()}
   head()
 }
 // The front and rear views have independent landmark registrations. Mapping
 // happens on each limb before skinning, so fabric travels with the wearer.
 const outfits={
   // X, collar, waist, toe, chest radius, wrist and knee distance from center.
   suit:    [146,109,272,571,53,94,43],
   worker:  [393,107,280,571,54,97,41],
   medic:   [626,111,282,571,51,89,42],
   shirt:   [858,109,280,571,51,91,45],
   biker:   [1105,108,278,571,54,97,43],
   mechanic:[143,717,871,1184,51,86,43],
   runner:  [368,718,877,1184,43,86,41],
   armor:   [594,715,868,1184,49,96,43],
   hazmat:  [834,718,859,1184,50,93,45],
   brute:   [1099,707,867,1184,66,116,55]
 }
 const backs={...outfits,worker:[391,102,275,571,54,97,41],
   shirt:[859,108,277,570,52,90,44],medic:[626,107,284,570,54,89,42],
   armor:[595,717,866,1184,48,95,43],brute:[1099,699,852,1184,66,116,55]}
 function wardrobe(job){
   const art=(type,y,x,si,co,w,back)=>{
     const [cx,neck,belt,toe,chest,wrist,knee]=(back?backs:outfits)[job]
     const side=x<0?-1:1
     let offset=0,r=0,v=y>1.04?neck+(belt-neck)*ramp(1.59,1.04,y):belt+(toe-belt)*ramp(1.04,.02,y)
     let amount=.956
     switch(type){
       case 'torso':
         r=chest*clampWidth(w)*(y<1.29?.97:1)
         if(y>1.54)r*=.68
         if(y<.87)r*=1.16
         break
       case 'waist':
         r=chest*.94
         if(y<.893)amount*=.41
         break
       case 'leg':
         offset=side*knee*(.54+.67*ramp(1,.184,y))
         r=(job==='brute'?1.23:1)*(.70+.30*ramp(.32,.89,y))*(job==='runner'?18:22)
         if(y>.842)r*=.94
         break
       case 'boot':
         offset=side*knee*(1.24+.22*ramp(.14,.02,y))
         r=y>.092?11:16
         break
       case 'arm':{
         const t=ramp(1.515,.87,y)
         offset=side*(chest*.98+7+(wrist-chest-7)*t)
         r=(t<.52?9:7)*(job==='brute'?1.31:1)
         v=neck+32+t*(belt-neck-11)
         const skinAt=({biker:1.6,brute:1.6,runner:1.6,shirt:1.29,worker:1.13,mechanic:1.13})[job]
         if(skinAt)amount*=ramp(skinAt-.018,skinAt+.035,y)
         break
       }
     }
     const dir=back?1:-1
     return [(cx+dir*(offset+si*r))/1254,v/1254,amount]
   }
   return (type,y,x,si,co,w)=>{
     const f=art(type,y,x,si,co,w,false),b=art(type,y,x,si,co,w,true)
     return [f[0],f[1],b[0],b[1],4,1-ramp(-.19,.19,co),f[2]]
   }
   function clampWidth(r){return Math.max(.45,Math.min(1.045,r/(job==='brute'?.318:job==='armor'?.26:.216)))}
 }
 return {cast,wardrobe}
})()
