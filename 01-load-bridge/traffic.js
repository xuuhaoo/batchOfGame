'use strict'
// A reproducible stream of independently weighed trucks. Distances are in grid
// cells. There is no last vehicle or bridge reset between two loads.
const Traffic=(()=>{
 const minGap=1.62
 const limits=l=>l.span<=4?6:l.span<=6?7:l.span<=9?8:l.span<=12?10:l.span<=16?12:l.span<=20?14:16
 const tenth=n=>Math.max(.1,Math.round(n*10)/10)
 function schedule(l){
   const weights=l.vehicles,n=weights.length,quota=limits(l),max=Math.max(...weights)
   const factor=l.free?1:(l.flowScale??Math.min(1,(n+.45)/(.25*l.span+.65)))
   const seed=l.span*173+Math.round(max*17)+17*n+(l.mode||0)*313+l.title?.length*7||1
   let index=0,offset=0,rand=seed>>>0
   const random=()=>((rand=Math.imul(rand,1664525)+1013904223>>>0)/4294967296)
   const columns=Math.min(n+1,Math.max(2,Math.floor(l.span/2)))
   // Even a former one-truck crossing must carry a compact pair. Make the
   // peak pack arrive together and bookend it with lighter service vehicles.
   const cluster=l.free?n:columns
   const head=quota-cluster-1
   const opening=[.46,.71,.38,.62,.55,.78,.42,.63,.53,.69]
   const top=quota+Math.ceil(l.span/minGap)+1
   function next(){
     const i=index++,stage=i<top?0:1+Math.floor((i-top)/quota),slot=stage?(i-top)%quota:i
     let ratio,gap
     if(!stage){
       const heavy=slot-head
       if(heavy>=0&&heavy<cluster){
         ratio=heavy===0?1:Math.max(.74,.93-.047*heavy)
         gap=heavy===0?2.35:1.69
         // On long crossings keep the order and spacing of the specified
         // convoy. An escort precedes it, followed by the lighter queue.
         if(!l.free&&l.span>12){
           ratio=heavy===0?.58:weights[heavy-1]/max
           if(heavy>0)gap=l.gap
         }
       }else{
         ratio=slot>=quota?.32+random()*.19:opening[slot%opening.length]
         gap=slot%3===1?2.35:slot%3===2?1.93:2.8
       }
     }else{
       const packed=slot>=1&&slot<=Math.min(quota-2,2+Math.ceil(l.span/4))
       const gain=1+.095*Math.min(16,stage)
       ratio=gain*(packed?(slot===2?1:.8+.18*random()):.32+.31*random())
       gap=packed?minGap+.22*random():2.2+random()*1.04
     }
     if(i)offset+=gap
     return {index:i,offset,weight:tenth(max*factor*ratio),stage}
   }
   return {next,quota,ceiling:tenth(max*factor),maximum:tenth(max*factor*2.52)}
 }
 return {schedule,minGap}
})()
if(typeof module!=='undefined')module.exports=Traffic
