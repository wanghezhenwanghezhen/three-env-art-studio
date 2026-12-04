import {createLookStudio} from './look-studio.js';
import {createMapCamera} from './map-camera.js';
import {createPost} from './post.js';
import {styleOptions,migrateStyle,validateStyle} from './style-channels.js';
import {disposeSampleTree} from './dispose.js';
import {createArchitecture} from './architecture.js';
import {createDistrict} from './district.js';
import {createAtmosphere,materialLightMapPlugin} from './lighting-weather.js';
import {createEditorPanel} from './editor-panel.js';
import {studioDocument,restoreDocument,writeDocument,defaultMaterial,defaultEnvironment,effectiveEnvironment} from './editor-settings.js';

const T=window.THREE,$=id=>document.getElementById(id),query=new URLSearchParams(location.search);
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;
const post=createPost(T,renderer),scene=new T.Scene();
scene.background=new T.Color('#d5dfe0');
const originalLights=new T.Group(),key=new T.DirectionalLight('#fff3e2',2.45);key.position.set(-4,7,5);
originalLights.add(key,new T.HemisphereLight('#fffcf6','#a6aba6',1.65));scene.add(originalLights);
const studio=createLookStudio(T,renderer,scene);
const atmosphere=createAtmosphere(T,renderer,scene);
let doc=restoreDocument(),record=null,model=null,arch=null,serial=0,pending=0,frames=0,original=false,sceneKey='';
let panel,activeRig='',saveTimer=0,boundsSphere=new T.Sphere(),brushWorldUnit=1;
let paintSubject=null,currentEnv={},styleSettings={},queryLook=migrateStyle(query.get('look'));
const eye=new T.Vector3(),rig=createMapCamera(T,invalidate);
$('illumination').value=query.get('studio')==='1'?'studio':'source';
function save(){clearTimeout(saveTimer);try{writeDocument(doc);return true;}catch{panel?.notice('浏览器存储不可用；可导出 JSON 保存本次调节。');return false;}}
function queueSave(){clearTimeout(saveTimer);saveTimer=setTimeout(save,250);}
function resize(){
  const width=Math.max(1,$('view').clientWidth),height=Math.max(1,$('view').clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(1900000/(width*height))));
  renderer.setSize(width,height,false);rig.resize(width,height);post.resetHistory?.();
}
function invalidate(){if(!pending)pending=requestAnimationFrame(time=>{
  pending=0;if(!model)return;
  if(activeRig==='environment')atmosphere.tick(time/1000);
  const z=-eye.copy(boundsSphere.center).applyMatrix4(rig.camera.matrixWorldInverse).z;
  const span=[Math.max(rig.camera.near,z-boundsSphere.radius),Math.max(rig.camera.near+.001,z+boundsSphere.radius)];
  post.render(scene,rig.camera,original?{}:styleSettings,span,{subject:paintSubject,isolatedStage:true});frames++;
  const r=post.read();
  $('renderInfo').textContent='Three.js r'+T.REVISION+' · '+(r.active?(r.inputs??[]).join(' + ')+' · 后期':'直接渲染');
  if(!document.hidden&&((activeRig==='environment'&&atmosphere.active)||r.cameraMotion))invalidate();
});}
function applyLighting(){
  if(!record)return;
  currentEnv=effectiveEnvironment(record.env);
  const multiplier=record.recipeLight??defaultMaterial(doc,record.style).values.light??1;
  styleSettings={...record.env.look,...currentEnv,brushWorldUnit};
  const lightRig=$('illumination').value==='studio'?'studio':original?'original':'environment';
  if(activeRig!==lightRig){
    if(activeRig==='studio')studio.setEnabled(false);
    atmosphere.setEnabled(lightRig==='environment');
    originalLights.visible=lightRig==='original';
    if(lightRig==='studio')studio.setEnabled(true);
    activeRig=lightRig;
  }
  if(lightRig==='environment')atmosphere.apply({...currentEnv,keyIntensity:currentEnv.keyIntensity*multiplier});
  invalidate();
}
function placeLights(){
  if(!record?.lightAnchor){atmosphere.setLightAnchor(null);return;}
  const box=new T.Box3(),ids=new Set(record.lightAnchor.ids);
  for(const e of arch.entities)if(ids.has(e.id))for(const mesh of e.members)box.expandByObject(mesh);
  if(box.isEmpty()){record.lightAnchor=null;atmosphere.setLightAnchor(null);return;}
  const s=box.getBoundingSphere(new T.Sphere());atmosphere.setLightAnchor(s.center,Math.max(.001,s.radius));
}
function paint(entities){
  if(!arch)return;
  for(const e of entities){
    const item=record.entities[e.id];
    if(original)arch.apply(e,'none',{},{});else arch.apply(e,item.style,item.values,item.palette);
  }
  if($('diagnostic').value!=='color'&&!original)arch.setDiagnostic($('diagnostic').value);
  if(record.lightAnchor)placeLights();
  if(activeRig==='environment')atmosphere.refresh();
  renderer.shadowMap.needsUpdate=true;
}
function setCompare(on){
  original=on;$('original').setAttribute('aria-pressed',String(on));$('styled').setAttribute('aria-pressed',String(!on));post.resetHistory?.();
}
function change(entities,materials){
  const wasOriginal=original;
  if(original)setCompare(false);
  if(wasOriginal||materials)paint(wasOriginal?arch.entities:entities);
  applyLighting();queueSave();
}
function showOriginal(on){
  if(on!==original){if(on)arch?.setDiagnostic('color');setCompare(on);paint(arch?.entities??[]);applyLighting();panel?.refresh();}
}
$('original').onclick=()=>showOriginal(true);$('styled').onclick=()=>showOriginal(false);
$('illumination').onchange=()=>{applyLighting();panel.refresh();};
panel=createEditorPanel({doc:()=>doc,scene:()=>record,arch:()=>arch,atmosphere:()=>atmosphere.read(),anchor:()=>{placeLights();applyLighting();queueSave();},save,change,diagnose:id=>{if(original)showOriginal(false);arch?.setDiagnostic(id);atmosphere.refresh();invalidate();}});
function frameDistrict(){if(sceneKey==='district')rig.zoom(.84);}
function setProjection(){rig.setMode($('projection').value);frameDistrict();post.resetHistory?.();
  $('gesture').textContent=rig.mode==='iso'?'点选物件 · 拖动平移 · 滚轮缩放':'点选物件 · 拖动环视 · 方向键移动';$('navigation').hidden=rig.mode==='iso';}
$('projection').onchange=setProjection;$('home').onclick=()=>{rig.home();frameDistrict();post.resetHistory?.();};
const directions={left:[-1,0],right:[1,0],up:[0,1],down:[0,-1]};
for(const b of $('navigation').children)b.onclick=()=>rig.step(...directions[b.dataset.move]);
const canvas=$('view'),ray=new T.Raycaster();
function pick(e){
  if(!model)return;const r=canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),rig.camera);
  for(const h of ray.intersectObject(model,true)){const entity=arch.pick(h.object)??arch.pick(h);if(entity){panel.pick(entity);$('hit').textContent=entity.name+' · '+(h.object.name||'网格');return;}}
  $('hit').textContent='未点中物件';
}
let drag=null;canvas.onpointerdown=e=>{if(drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0};canvas.setPointerCapture(e.pointerId);canvas.focus();};
canvas.onpointermove=e=>{if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.total+=Math.abs(dx)+Math.abs(dy);
  if(drag.total>=4)rig.drag(dx,dy);};
canvas.onpointerup=e=>{if(drag?.id===e.pointerId){if(drag.total<4)pick(e);drag=null;}};
canvas.onpointercancel=()=>drag=null;
canvas.addEventListener('wheel',e=>{e.preventDefault();rig.zoom(Math.exp(T.MathUtils.clamp(e.deltaY,-160,160)*.0015));},{passive:false});
canvas.onkeydown=e=>{const dir=directions[e.key.replace('Arrow','').toLowerCase()];
  if(dir){e.preventDefault();rig.step(...dir);}else if(e.key==='+'||e.key==='=')rig.zoom(.92);else if(e.key==='-')rig.zoom(1.09);
  else if(e.key.toLowerCase()==='a')showOriginal(true);else if(e.key.toLowerCase()==='b')showOriginal(false);
};
function inspectGLB(bytes){
  const v=new DataView(bytes);
  if(v.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||v.getUint32(8,true)!==v.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error('请选择完整的 GLB 2.0 文件');
  const json=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,v.getUint32(12,true))));
  if([...(json.buffers??[]),...(json.images??[])].some(x=>x.uri&&!x.uri.startsWith('data:')))throw Error('请将外部纹理和缓冲嵌入 GLB');
}
function release(root){
  const skeletons=new Set();root.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});
  for(const s of skeletons)s.dispose();disposeSampleTree(root);
}
function bindRecord(){
  const initial=sceneKey==='district'?'soft':'none';
  record=doc.scenes[sceneKey]??={style:initial,entities:{},env:defaultEnvironment(doc,initial)};
  for(const e of arch.entities){
    if(!Object.hasOwn(record.entities,e.id))record.entities[e.id]=defaultMaterial(doc,record.style);
    else{const m=record.entities[e.id];m.values={...defaultMaterial(doc,m.style).values,...m.values};}
  }
  if(Object.hasOwn(styleOptions,queryLook)){record.env.look.style=queryLook;queryLook=null;}
}
async function loadModel(id,file=null){
  const request=++serial;$('load').hidden=false;let next=null;
  try{
    let name,key;
    if(id==='district'){next=createDistrict(T);name='街角街区';key='district';}
    else{
      const bytes=file?await file.arrayBuffer():await fetch('assets/postbox.glb').then(r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer();});
      inspectGLB(bytes);
      key=file?'glb-'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join(''):'postbox';
      if(request!==serial)return;next=await window.decodeAssetBytes(bytes,[materialLightMapPlugin]);name=file?.name??'搪瓷邮筒';
    }
    if(request!==serial)return;
    const bounds=new T.Box3().setFromObject(next,true),sphere=bounds.getBoundingSphere(new T.Sphere());
    let count=0;next.traverse(o=>{if(o.isMesh)count++;});
    if(!count||!Number.isFinite(sphere.radius)||sphere.radius<=0)throw Error('模型没有可显示的几何范围');
    studio.setEnabled(false);atmosphere.setEnabled(false);activeRig='';originalLights.visible=false;
    if(model){arch.dispose();scene.remove(model);release(model);}
    model=next;next=null;scene.add(model);arch=createArchitecture(T,model);sceneKey=key;
    const buildings=arch.entities.filter(e=>e.category!=='ground');
    paintSubject=buildings.length&&arch.entities.some(e=>e.category==='ground')?buildings.flatMap(e=>e.roots):model;
    bindRecord();setCompare(false);$('diagnostic').value='color';boundsSphere.copy(sphere);
    studio.fit(model,bounds);atmosphere.fit(sphere.center,sphere.radius);placeLights();brushWorldUnit=Math.max(.00001,sphere.radius*.025);
    const local=$('sample').querySelector('[value="local"]');local?.remove();if(file)$('sample').add(new Option(name,'local'));
    $('sample').value=id;doc.lastSample=id==='local'?'district':id;$('modelName').textContent=name;$('meshCount').textContent=count+' 个网格';$('hit').textContent='';
    panel.notice('');paint(arch.entities);applyLighting();rig.frame(sphere.center,sphere.radius);frameDistrict();panel.reset();queueSave();
  }catch(error){if(request===serial){panel.notice('载入失败 · '+error.message);console.error(error);if(model)$('sample').value=sceneKey.startsWith('glb-')?'local':sceneKey;}}
  finally{if(next)release(next);if(request===serial)$('load').hidden=true;}
}
$('openModel').onclick=()=>$('modelFile').click();$('modelFile').onchange=e=>{const f=e.target.files[0];if(f)loadModel('local',f);e.target.value='';};
$('sample').onchange=e=>{if(e.target.value!=='local')loadModel(e.target.value);};
$('writePreset').onclick=()=>{
  if(!record)return;const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify({format:'env-art.studio',version:2,sceneKey,document:doc},null,2)],{type:'application/json'}));
  a.href=url;a.download='street-studio-'+record.style+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('readPreset').onclick=()=>$('presetFile').click();
$('presetFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const p=JSON.parse(await f.text());
    if(p.format==='env-art.post'&&p.version===1&&p.values&&typeof p.values==='object'&&!Array.isArray(p.values))record.env.look=validateStyle(p.values);
    else if(p.format==='env-art.studio'&&p.version===2&&p.document&&p.document.scenes?.[p.sceneKey]){
      const next=studioDocument(p.document);doc.defaults={...doc.defaults,...next.defaults};doc.scenes={...doc.scenes,...next.scenes};
      if(p.sceneKey==='district'||p.sceneKey==='postbox'){await loadModel(p.sceneKey);}
      else bindRecord();
      if(p.sceneKey!==sceneKey)panel.notice('已导入；打开同一 GLB 后将按文件指纹绑定。');
    }else throw Error('请选择风格台工程或 v1 后处理预设');
    change(arch.entities,true);panel.refresh();if(!p.sceneKey||p.sceneKey===sceneKey)panel.notice('已读入 '+f.name);
  }catch(err){panel.notice(err.message);}finally{e.target.value='';}
};
new ResizeObserver(resize).observe($('viewport'));document.addEventListener('visibilitychange',()=>{if(!document.hidden){post.resetHistory?.();invalidate();}});
resize();loadModel(query.get('sample')==='postbox'?'postbox':doc.lastSample);
window.styleLab={read:()=>({frames,model:$('modelName').textContent,camera:rig.camera.type,...rig.read(),selection:panel.read(),lighting:studio.read(),atmosphere:atmosphere.read(),
  original,preset:{format:'env-art.post',version:1,values:{...record?.env.look}},sceneKey,sceneStyle:record?.style,environment:currentEnv,entities:arch?.entities.map(e=>({id:e.id,name:e.name,category:e.category,...arch.read(e)})),post:post.read(),memory:{...renderer.info.memory}})};
window.addEventListener('pagehide',event=>{if(event.persisted)return;save();++serial;cancelAnimationFrame(pending);studio.dispose();atmosphere.dispose();post.dispose();arch?.dispose();if(model){scene.remove(model);release(model);model=null;}renderer.dispose();});
