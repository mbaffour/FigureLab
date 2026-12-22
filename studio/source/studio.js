import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const $=id=>document.getElementById(id), view=$('viewport'), scene=new THREE.Scene();
let dirty=true;
const status=msg=>{$('status').textContent=msg;dirty=true;};
const MAX_BYTES=25*1024*1024, MAX_VERTICES=1_000_000;
let renderer;
try {renderer=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});}
catch(e) {$('error').hidden=false;$('error').textContent='3D Studio needs WebGL 2. Your browser or graphics device could not initialize it.';status('WebGL unavailable');throw e;}
renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.setClearColor(0,0);
view.appendChild(renderer.domElement);
let camera=new THREE.PerspectiveCamera(40,1,.01,10000), controls;
camera.position.set(3,4,9);
const root=new THREE.Group();scene.add(root);
const ground=new THREE.GridHelper(20,20,0x9aa9bb,0xd1d9e4);ground.position.y=-1.6;scene.add(ground);
const key=new THREE.DirectionalLight(0xfff5e6,3), fill=new THREE.HemisphereLight(0xf3f8ff,0x506788,.8), rim=new THREE.DirectionalLight(0xd5e8ff,.8);
key.position.set(5,9,6);rim.position.set(-5,4,-6);scene.add(key,fill,rim);
scene.background=new THREE.Color($('bg').value);
let selected=null,bounds=null,objects=[],past=[],future=[],counter=0,importing=false,materialState={};
const originals=new WeakMap(), instanceColors=new WeakMap();
function makeControls(target=new THREE.Vector3()){
  controls?.dispose();controls=new OrbitControls(camera,renderer.domElement);controls.target.copy(target);controls.enableDamping=true;controls.dampingFactor=.1;
  controls.minDistance=.01;controls.maxDistance=50000;controls.addEventListener("change",()=>dirty=true);controls.update();
}
makeControls();
function resize(){dirty=true;
 const w=Math.max(1,view.clientWidth),h=Math.max(1,view.clientHeight);
 renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(w,h,false);
 if(camera.isPerspectiveCamera)camera.aspect=w/h;
 else {const half=camera.userData.half||4;camera.left=-half*w/h;camera.right=half*w/h;camera.top=half;camera.bottom=-half;}
 camera.updateProjectionMatrix();$('size').textContent=w+' × '+h+' viewport';previewSize();
}
function previewSize(){const w=Math.round(Number($('width').value)||1600);$('output-size').textContent=w+' × '+Math.round(w*view.clientHeight/Math.max(1,view.clientWidth))+' pixels · PNG';}
new ResizeObserver(resize).observe(view);
function tick(){requestAnimationFrame(tick);const changed=controls.update();if(!dirty&&!changed)return;if(bounds&&selected)bounds.box.setFromObject(selected);renderer.render(scene,camera);dirty=false;}
document.addEventListener("input",()=>dirty=true,true);document.addEventListener("change",()=>dirty=true,true);document.addEventListener("click",()=>dirty=true,true);
requestAnimationFrame(tick);
function finite(n,d=0){return Number.isFinite(Number(n))?Number(n):d;}
function meshMaterials(obj,fn){obj.traverse(o=>{if(o.isMesh){const m=Array.isArray(o.material)?o.material:[o.material];m.forEach(fn);}});}
function rememberMaterials(obj){obj.traverse(o=>{if(o.isInstancedMesh&&o.instanceColor)instanceColors.set(o,o.instanceColor.clone());});meshMaterials(obj,m=>{if(!originals.has(m))originals.set(m,{color:m.color?.clone(),opacity:m.opacity,transparent:m.transparent,depthWrite:m.depthWrite,roughness:m.roughness,vertexColors:m.vertexColors});});}
function applyMaterial(obj){
 const data=obj.userData.material;
 meshMaterials(obj,m=>{const orig=originals.get(m);if(!orig)return;
 if(m.color&&orig.color)m.color.copy(data.color?new THREE.Color(data.color):orig.color);
 if('vertexColors' in m)m.vertexColors=data.color?false:orig.vertexColors;
 m.opacity=data.opacity??orig.opacity;m.transparent=m.opacity<1||orig.transparent;m.depthWrite=m.opacity<1?false:orig.depthWrite;
 if('roughness' in m)m.roughness=data.rough??orig.roughness;m.needsUpdate=true;});
 obj.traverse(o=>{if(o.isInstancedMesh&&instanceColors.has(o)){o.instanceColor.copy(instanceColors.get(o));if(data.color)o.instanceColor.array.fill(1);o.instanceColor.needsUpdate=true;}});
}
function snapshot(){return {objects:objects.map(o=>({o,name:o.name,p:o.position.toArray(),r:o.rotation.toArray(),s:o.scale.toArray(),visible:o.visible,mat:{...o.userData.material}})),selected};}
function checkpoint(){past.push(snapshot());if(past.length>30)past.shift();future=[];historyButtons();}
function historyButtons(){$('undo').disabled=!past.length;$('redo').disabled=!future.length;}
function restore(s){for(const o of objects)root.remove(o);objects=s.objects.map(x=>x.o);
 for(const x of s.objects){const o=x.o;o.name=x.name;o.position.fromArray(x.p);o.rotation.fromArray(x.r);o.scale.fromArray(x.s);o.visible=x.visible;o.userData.material={...x.mat};applyMaterial(o);root.add(o);}
 select(s.selected&&objects.includes(s.selected)?s.selected:null);historyButtons();}
$('undo').onclick=()=>{if(!past.length)return;future.push(snapshot());restore(past.pop());status('Undid scene edit');};
$('redo').onclick=()=>{if(!future.length)return;past.push(snapshot());restore(future.pop());status('Redid scene edit');};
function select(obj){dirty=true;selected=obj;
 if(bounds){scene.remove(bounds);bounds.geometry.dispose();bounds.material.dispose();bounds=null;}
 if(obj?.visible){bounds=new THREE.Box3Helper(new THREE.Box3().setFromObject(obj),0x5b8dee);scene.add(bounds);}
 refresh();
}
function refresh(){
 $('objects').replaceChildren();$('count').textContent=objects.length;
 for(const o of objects){const li=document.createElement('li'),btn=document.createElement('button'),dot=document.createElement('i'),name=document.createElement('span');dot.className='object-dot';dot.style.opacity=o.visible?'1':'.25';name.textContent=o.name;btn.append(dot,name);btn.setAttribute('aria-selected',String(selected===o));btn.onclick=()=>select(o);li.append(btn);$('objects').append(li);}
 $('object-edit').disabled=$('mat-edit').disabled=$('remove').disabled=!selected;
 if(!selected){$('name').value='';return;}
 $('name').value=selected.name;
 const nums=[...selected.position.toArray(),...selected.rotation.toArray().slice(0,3).map(THREE.MathUtils.radToDeg),...selected.scale.toArray()];
 ['px','py','pz','rx','ry','rz','sx','sy','sz'].forEach((id,i)=>{$(id).value=Number(nums[i].toFixed(4));});
 $('visible').checked=selected.visible;
 $('color').value=selected.userData.material.color||'#5b8dee';$('opacity').value=selected.userData.material.opacity??1;$('rough').value=selected.userData.material.rough??.45;
}
function boxFor(os){const box=new THREE.Box3();for(const o of os)if(o.visible)box.union(new THREE.Box3().setFromObject(o));return box;}
function frame(os=objects){const box=boxFor(os);if(box.isEmpty()){status('Nothing visible to frame');return;}
 const center=box.getCenter(new THREE.Vector3()),radius=Math.max(.05,box.getBoundingSphere(new THREE.Sphere()).radius),aspect=view.clientWidth/Math.max(1,view.clientHeight);
 const dir=camera.position.clone().sub(controls.target).normalize();
 if(dir.lengthSq()<.1)dir.set(.6,.4,.7).normalize();
 const distance=radius/Math.sin(THREE.MathUtils.degToRad(40/2)*Math.min(1,aspect))*1.1;
 camera.position.copy(center).addScaledVector(dir,distance);camera.near=Math.max(.0001,radius/10000);camera.far=Math.max(1000,distance+radius*100);
 if(camera.isOrthographicCamera){camera.userData.half=radius*1.22/Math.min(1,aspect);camera.zoom=1;}
 controls.target.copy(center);controls.minDistance=radius*.005;controls.maxDistance=radius*200;controls.update();resize();ground.position.y=box.min.y-.03*radius;status('Framed '+os.length+' object(s)');
}
$('fit').onclick=()=>frame();$('focus').onclick=()=>frame([selected]);
function addObj(content,name,kind,{center=true,position}={}){
 const box=new THREE.Box3().setFromObject(content);
 if(box.isEmpty()||!Number.isFinite(box.min.x+box.max.x+box.min.y+box.max.y+box.min.z+box.max.z))throw new Error('No finite renderable geometry found');
 let verts=0;content.traverse(o=>{if(o.isMesh){verts+=(o.geometry?.attributes?.position?.count||0)*(o.isInstancedMesh?o.count:1);}});
 if(!verts)throw new Error("No supported mesh geometry found");
 if(verts>MAX_VERTICES)throw new Error('Model exceeds the 1,000,000 rendered-vertex preview limit');
 const group=new THREE.Group();group.name=name;group.userData={kind,material:{}};
 if(center)content.position.sub(box.getCenter(new THREE.Vector3()));
 group.add(content);if(position)group.position.copy(position);rememberMaterials(group);root.add(group);objects.push(group);select(group);return group;
}
function shapeMesh(type,color){const shapes={sphere:()=>new THREE.SphereGeometry(1,36,24),cube:()=>new THREE.BoxGeometry(1.5,1.5,1.5),torus:()=>new THREE.TorusGeometry(.95,.28,24,60),cylinder:()=>new THREE.CylinderGeometry(.75,.75,1.7,36)};
 return new THREE.Mesh(shapes[type](),new THREE.MeshStandardMaterial({color,roughness:.38,metalness:.05}));}
$('add').onclick=()=>{checkpoint();const type=$('shape').value;addObj(shapeMesh(type,0x5b8dee),type+' '+(++counter),'illustrative shape',{position:new THREE.Vector3(objects.length?1.5:0,0,0)});frame();status('Created an illustrative '+type);};
$('remove').onclick=()=>{if(!selected)return;checkpoint();root.remove(selected);objects=objects.filter(o=>o!==selected);select(objects.at(-1)||null);status('Object removed');};
function demo(){
 checkpoint();for(const obj of objects)root.remove(obj);objects=[];
 const p=addObj(shapeMesh('torus',0x527ec8),'01 · Torus','illustrative shape',{position:new THREE.Vector3(-2,0,0)});
 p.rotation.x=Math.PI*.14;
 const s=addObj(shapeMesh('sphere',0xf2a567),'02 · Sphere','illustrative shape',{position:new THREE.Vector3(.1,0,0)});s.scale.setScalar(.74);
 const c=addObj(shapeMesh('cylinder',0x65b5ab),'03 · Cylinder','illustrative shape',{position:new THREE.Vector3(1.9,-.15,0)});c.rotation.z=.45;c.scale.setScalar(.63);
 select(p);frame();status('Illustrative geometric example · no experimental structure');
}
$('demo').onclick=demo;
$('empty').onclick=()=>{if(!objects.length)return;checkpoint();for(const o of objects)root.remove(o);objects=[];select(null);status('Empty scene · import or add a shape');};
for(const id of ['px','py','pz','rx','ry','rz','sx','sy','sz','name','visible']){
 $(id).onchange=()=>{if(!selected)return;if(id!=='name'&&id!=='visible'&&(!$(id).value||!Number.isFinite(Number($(id).value)))){refresh();return;}
 checkpoint();if(id==='name')selected.name=$('name').value.trim()||'Untitled object';
 else if(id==='visible')selected.visible=$('visible').checked;
 else{const axis=id[1],n=finite($(id).value);if(id[0]==='p')selected.position[axis]=n;else if(id[0]==='r')selected.rotation[axis]=THREE.MathUtils.degToRad(n);else selected.scale[axis]=Math.max(.01,n);}
 select(selected);status('Updated '+selected.name);};
}
for(const [id,prop] of [['color','color'],['opacity','opacity'],['rough','rough']])$(id).onchange=()=>{if(!selected)return;checkpoint();selected.userData.material[prop]=id==='color'?$(id).value:finite($(id).value,1);applyMaterial(selected);refresh();status('Updated material');};
$('material-reset').onclick=()=>{if(!selected)return;checkpoint();selected.userData.material={};applyMaterial(selected);refresh();status('Restored original materials');};
$('key').oninput=()=>key.intensity=finite($('key').value,3);
$('fill').oninput=()=>fill.intensity=finite($('fill').value,.8);
$('bg').oninput=()=>scene.background=new THREE.Color($('bg').value);
$('grid').onchange=()=>ground.visible=$('grid').checked;
$('theme').onclick=()=>document.documentElement.dataset.theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
$('camera-mode').onclick=()=>{const target=controls.target.clone(),pos=camera.position.clone(),ortho=camera.isPerspectiveCamera;
 if(ortho){camera=new THREE.OrthographicCamera(-4,4,4,-4,.001,10000);camera.userData.half=pos.distanceTo(target)*Math.tan(THREE.MathUtils.degToRad(20));}
 else{const oldHalf=camera.userData.half/camera.zoom;const dir=pos.clone().sub(target).normalize();pos.copy(target).addScaledVector(dir,oldHalf/Math.tan(THREE.MathUtils.degToRad(20)));camera=new THREE.PerspectiveCamera(40,1,.001,10000);}
 camera.position.copy(pos);makeControls(target);resize();$('camera-mode').textContent=ortho?'Orthographic':'Perspective';status('Camera: '+$('camera-mode').textContent);
};
let pointerDown;
renderer.domElement.addEventListener('pointerdown',e=>{pointerDown=[e.clientX,e.clientY]});
renderer.domElement.addEventListener('pointerup',e=>{if(!pointerDown||Math.hypot(e.clientX-pointerDown[0],e.clientY-pointerDown[1])>5)return;
 const r=renderer.domElement.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);
 const hit=ray.intersectObjects(objects.filter(o=>o.visible),true)[0];if(hit){let o=hit.object;while(o.parent&&o.parent!==root)o=o.parent;if(objects.includes(o))select(o);}
});
function checkGLTF(buffer,ext){
 let doc;if(ext==='gltf'){doc=JSON.parse(new TextDecoder().decode(buffer));}
 else {const v=new DataView(buffer);if(v.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(16,true)!==0x4e4f534a)throw new Error('Invalid GLB container');const n=v.getUint32(12,true);if(n>buffer.byteLength-20)throw new Error('Truncated GLB');doc=JSON.parse(new TextDecoder().decode(buffer.slice(20,20+n)));}
 for(const item of [...(doc.buffers||[]),...(doc.images||[])])if(item.uri&&!item.uri.startsWith('data:'))throw new Error('External asset references are not supported; export a self-contained GLB or embedded GLTF');
 if((doc.extensionsRequired||[]).some(x=>['KHR_draco_mesh_compression','EXT_meshopt_compression','KHR_texture_basisu'].includes(x)))throw new Error('Compressed assets are not supported in this preview; export an uncompressed GLB');
}
function loadPDB(text){
 const palette={C:0x64748b,N:0x386bd8,O:0xe35d61,S:0xe4bc49,P:0xd58a45,H:0xe6eaf0};
 const atoms=[];let model=false;
 for(const line of text.split(/\r?\n/)){
  if(line.startsWith('MODEL ')){if(model)break;model=true;}
  if(line.startsWith('ENDMDL'))break;
  if(!/^(ATOM  |HETATM)/.test(line)||![' ','A',''].includes(line[16]||''))continue;
  const xyz=[line.slice(30,38),line.slice(38,46),line.slice(46,54)];if(xyz.some(x=>!x.trim()||!Number.isFinite(Number(x))))continue;
  const e=line.slice(76,78).trim().toUpperCase()||line.slice(12,16).trim().replace(/^\d+/,'')[0]?.toUpperCase();
  atoms.push({p:xyz.map(Number),color:palette[e]||0x65b5ab});
 }
 if(!atoms.length)throw new Error('No valid ATOM or HETATM coordinates in this PDB');
 if(atoms.length>3500)throw new Error('PDB preview accepts up to 3,500 atom positions; use a smaller coordinate file');
 const group=new THREE.Group(),geo=new THREE.SphereGeometry(.5,12,8),mat=new THREE.MeshStandardMaterial({roughness:.45});
 const mesh=new THREE.InstancedMesh(geo,mat,atoms.length),matrix=new THREE.Matrix4();
 atoms.forEach((a,i)=>{matrix.makeTranslation(...a.p);mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new THREE.Color(a.color));});
 mesh.computeBoundingBox();mesh.computeBoundingSphere();group.add(mesh);
 group.userData.atomCount=atoms.length;return group;
}
async function readModel(file){
 if(file.size>MAX_BYTES)throw new Error('File exceeds 25 MiB preview limit');
 const ext=file.name.split('.').pop().toLowerCase();
 if(ext==='obj'){const data=await file.text();const obj=new OBJLoader().parse(data);obj.traverse(o=>{if(!o.isMesh)return;const convert=m=>new THREE.MeshStandardMaterial({color:m.color,side:m.side,vertexColors:m.vertexColors,roughness:.45});o.material=Array.isArray(o.material)?o.material.map(convert):convert(o.material);});return {obj,kind:'mesh · OBJ'};}
 if(ext==='stl'){const geo=new STLLoader().parse(await file.arrayBuffer());return {obj:new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0x7198d4,roughness:.45})),kind:'mesh · STL'};}
 if(ext==='glb'||ext==='gltf'){const buf=await file.arrayBuffer();checkGLTF(buf,ext);const manager=new THREE.LoadingManager();manager.setURLModifier(url=>{if(!url.startsWith('blob:')&&!url.startsWith('data:'))throw new Error('External asset blocked');return url;});const data=await new GLTFLoader(manager).parseAsync(ext==='gltf'?new TextDecoder().decode(buf):buf,'');return {obj:data.scene,kind:'mesh · '+ext.toUpperCase()};}
 if(ext==='pdb')return {obj:loadPDB(await file.text()),kind:'PDB · coordinate preview'};
 throw new Error('Unsupported format');
}
async function importFiles(files){
 if(importing)return;importing=true;$('import').disabled=true;let ok=0,errors=[];
 for(const file of files){try{const {obj,kind}=await readModel(file);checkpoint();addObj(obj,file.name,kind);ok++;}catch(e){errors.push(file.name+': '+e.message);}}
 if(ok)frame();status([ok?('Imported '+ok+' file(s)'):'',...errors].filter(Boolean).join(' · ')||'No files selected');importing=false;$('import').disabled=false;
}
$('import').onclick=()=>$('file').click();$('file').onchange=async()=>{await importFiles(Array.from($('file').files));$('file').value='';};
view.ondragover=e=>{e.preventDefault();view.classList.add('dragging')};view.ondragleave=()=>view.classList.remove('dragging');view.ondrop=async e=>{e.preventDefault();view.classList.remove('dragging');await importFiles(Array.from(e.dataTransfer.files));};
$('width').oninput=previewSize;
let exporting=false;
$('export').onclick=async()=>{
 if(exporting)return;const width=Math.round(Number($('width').value)),height=Math.round(width*view.clientHeight/Math.max(1,view.clientWidth));
 if(!Number.isFinite(width)||width<256||width>3072||height<1||height>4096){status('Use width 256–3072 px and output height at most 4096 px');return;}
 const max=renderer.capabilities.maxTextureSize;if(width>max||height>max){status('Output exceeds graphics-device limit');return;}
 exporting=true;$('export').disabled=true;const oldGrid=ground.visible,oldBox=bounds?.visible,background=scene.background;
 try{ground.visible=false;if(bounds)bounds.visible=false;if($('transparent').checked)scene.background=null;
 renderer.setPixelRatio(1);renderer.setSize(width,height,false);renderer.render(scene,camera);
 const blob=await new Promise((resolve,reject)=>renderer.domElement.toBlob(b=>b?resolve(b):reject(Error('Could not encode PNG')),'image/png'));
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.download='figurelab-3d-'+width+'x'+height+'.png';a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);status('Exported '+width+' × '+height+' PNG · import into FigureLab');
 }catch(e){status('Export failed: '+e.message);}
 finally{scene.background=background;ground.visible=oldGrid;if(bounds)bounds.visible=oldBox;resize();exporting=false;$('export').disabled=false;}
};
document.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!['INPUT','TEXTAREA'].includes(document.activeElement.tagName)){e.preventDefault();$(e.shiftKey?'redo':'undo').click();}});
demo();past=[];future=[];historyButtons();
