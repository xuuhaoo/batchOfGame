export default [
 {id:'01',dir:'01-load-bridge',title:'峡谷造桥局',tag:'画桥承重',color:'#4aafe5',ink:'#103963',extra:['valley','truss','traffic','dynamics','planck','collapse','bridge-art','workshop','trials']},
 {id:'02',dir:'02-ink-road',title:'小车飞越记',tag:'一笔画路',color:'#ff9640',ink:'#813f28',extra:['planck','stroke','valley']},
 {id:'03',dir:'03-honey-rescue',title:'柴柴别怕',tag:'画线护狗',color:'#ffb22b',ink:'#854422',extra:['planck','stroke']},
 {id:'05',dir:'05-arsenal-run',title:'火力突围',tag:'组队抗尸潮',color:'#ff6630',ink:'#352947',saveVersion:2,intro:'左右滑动带队过门，打开空投箱给全队换枪。',extra:['three','gunfx','weapons','armory','sculpt','humans','mini3d','front','campaign'],onDemand:{models:['weapons','sculpt','humans'],armory:['armory']},atlases:[['combat'],['portrait','infected'],['attire','attireBack']]},
 {id:'11',dir:'11-bolt-rescue',title:'拆板救援队',tag:'移孔拆螺丝',color:'#ef7543',ink:'#633948',extra:[]},
 {id:'15',dir:'15-frost-camp',title:'帝国之冬',tag:'冬季即时战略',color:'#c29c56',ink:'#1a2529',session:true,saveVersion:4,intro:'沿河建城，开辟商路，抵御来敌。',skin:'winter',art:['camp','citadel','army','town','realm','cavalry','fleet','wreck','ranged','stride','labor','infantry','advance','support','standards'],vendor:{three:{from:'three/src/Three.Core.js',exports:[
   'BoxGeometry','BufferGeometry','CylinderGeometry','DoubleSide','Float32BufferAttribute','Group','Matrix3',
   'Mesh','MeshLambertMaterial','Quaternion','SphereGeometry','TorusGeometry','Vector3'
 ]}},extra:['three','mounts','vessels','wagons','models','powder','mini3d','camp','defense','fishing','town','realm']}
]
