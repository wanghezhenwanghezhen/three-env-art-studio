import {createLookStudio} from './look-studio.js';
import {createMapCamera} from './map-camera.js';
import {createPost} from './post.js';
import {artIds,channels,styleOptions,styleControls,styleDefaults,migrateStyle,validateStyle,visibleControl} from './style-channels.js';
import {disposeSampleTree} from './dispose.js';

const T=window.THREE,$=id=>document.getElementById(id);
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'});
renderer.outputColorSpace=T.SRGBColorSpace;
const post=createPost(T,renderer),scene=new T.Scene();
scene.background=new T.Color('#d5dfe0');
const key=new T.DirectionalLight('#fff3e2',2.45);key.position.set(-4,7,5);
const baseLights=new T.Group();baseLights.add(key,new T.HemisphereLight('#fffcf6','#a6aba6',1.65));scene.add(baseLights);
const studio=createLookStudio(T,renderer,scene),query=new URLSearchParams(location.search);
$('illumination').value=query.get('studio')==='1'?'studio':'source';
const requestedLook=migrateStyle(query.get('look')),initialLook=Object.hasOwn(styleOptions,requestedLook)?requestedLook:'party';
let brushWorldUnit=1;
function setLighting(){const on=$('illumination').value==='studio';studio.setEnabled(on);baseLights.visible=!on;invalidate();}
$('illumination').onchange=setLighting;
let copy={...styleDefaults,style:initialLook},original=false,model=null,serial=0,pending=0,frames=0;
const rig=createMapCamera(T,invalidate);
function resize(){
  const width=Math.max(1,$('view').clientWidth),height=Math.max(1,$('view').clientHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,Math.sqrt(1900000/(width*height))));
  renderer.setSize(width,height,false);rig.resize(width,height);
}
function invalidate(){if(!pending)pending=requestAnimationFrame(()=>{
  pending=0;if(!model)return;
  post.render(scene,rig.camera,original?{}:{...copy,brushWorldUnit},undefined,{subject:model,isolatedStage:true});frames++;
  const r=post.read();$('renderInfo').textContent='Three r'+T.REVISION+'　·　'+(r.active?(r.inputs.includes('subjectDepth')?'颜色 + 深度 + 主体遮罩':r.inputs.includes('depth')?'颜色 + 深度':'颜色')+'　·　1 次全屏绘制':'直出');
});}
$('projection').onchange=()=>{
  rig.setMode($('projection').value);
  $('gesture').textContent=rig.mode==='iso'?'拖动平移　·　滚轮缩放':'拖动环视　·　方向键移动';
  $('navigation').hidden=rig.mode==='iso';
};
$('home').onclick=rig.home;
const directions={left:[-1,0],right:[1,0],up:[0,1],down:[0,-1]};
for(const b of $('navigation').children)b.onclick=()=>rig.step(...directions[b.dataset.move]);
const canvas=$('view'),ray=new T.Raycaster();
function pick(e){
  if(!model)return;
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera(new T.Vector2(2*(e.clientX-r.left)/r.width-1,1-2*(e.clientY-r.top)/r.height),rig.camera);
  const hit=ray.intersectObject(model,true)[0];
  $('hit').textContent=hit?'网格 · '+(hit.object.name||hit.object.type)+'　｜　位置 '+hit.point.toArray().map(n=>n.toFixed(2)).join(', '):'当前位置未命中模型。';
}
let drag=null;
canvas.onpointerdown=e=>{if(drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY,total:0};canvas.setPointerCapture(e.pointerId);canvas.focus();};
canvas.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;drag.total+=Math.abs(dx)+Math.abs(dy);
  rig.drag(dx,dy);
};
canvas.onpointerup=e=>{if(drag?.id===e.pointerId){if(drag.total<4)pick(e);drag=null;}};
canvas.onpointercancel=()=>drag=null;
canvas.addEventListener('wheel',e=>{e.preventDefault();rig.zoom(Math.exp(T.MathUtils.clamp(e.deltaY,-160,160)*.0015));},{passive:false});
canvas.onkeydown=e=>{
  const dir=directions[e.key.replace('Arrow','').toLowerCase()];
  if(dir){e.preventDefault();rig.step(...dir);}
  else if(e.key==='+'||e.key==='=')rig.zoom(.92);else if(e.key==='-')rig.zoom(1.09);
  else if(e.key.toLowerCase()==='a')showOriginal(true);else if(e.key.toLowerCase()==='b')showOriginal(false);
};
function showOriginal(on){
  original=on;$('original').setAttribute('aria-pressed',String(on));$('styled').setAttribute('aria-pressed',String(!on));invalidate();
}
$('original').onclick=()=>showOriginal(true);$('styled').onclick=()=>showOriginal(false);
function filterStyles(){for(const b of $('styles').children)b.hidden=$('collection').value==='directions' && b.dataset.style!=='none'&&!artIds.includes(b.dataset.style);}
$('collection').onchange=()=>{if($('collection').value==='directions'&&copy.style!=='none'&&!artIds.includes(copy.style)){copy.style='painted';showOriginal(false);showSettings();}else filterStyles();};
function showSettings(){
  if(copy.style!=='none'&&!artIds.includes(copy.style))$('collection').value='all';
  filterStyles();
  $('styleHint').textContent=channels.find(ch=>ch.id===copy.style)?.hint??'模型原材质与当前场景光照。';
  for(const b of $('styles').children)b.setAttribute('aria-pressed',String(b.dataset.style===copy.style));
  $('parameters').replaceChildren();
  for(const d of styleControls.slice(1).filter(d=>visibleControl(d,copy.style))){
    const row=document.createElement('div'),top=document.createElement('div'),label=document.createElement('label');
    const value=document.createElement('output'),input=document.createElement('input');
    row.className='param';top.className='top';input.type='range';input.id='lab-'+d.key;
    label.htmlFor=input.id;label.textContent=d.label;input.min=d.min;input.max=d.max;input.step=d.step;input.value=copy[d.key];
    const refresh=()=>value.textContent=input.value+' '+d.unit;
    input.oninput=()=>{copy[d.key]=input.valueAsNumber;refresh();showOriginal(false);};
    refresh();top.append(label,value);row.append(top,input);$('parameters').append(row);
  }
}
for(const [id,label] of Object.entries(styleOptions)){
  const b=document.createElement('button'),i=document.createElement('img');i.alt='';i.src='assets/style-thumbs/'+id+'.webp';i.width=96;i.height=52;
  b.dataset.style=id;b.append(i,document.createTextNode(label));b.onclick=()=>{copy.style=id;showOriginal(false);showSettings();};$('styles').append(b);
}
function preset(){return {format:'env-art.post',version:1,values:{...copy}};}
$('writePreset').onclick=()=>{
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(preset(),null,2)],{type:'application/json'}));
  a.href=url;a.download='post-'+copy.style+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('readPreset').onclick=()=>$('presetFile').click();
$('presetFile').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{const p=JSON.parse(await f.text());if(p.format!=='env-art.post'||p.version!==1||!p.values||typeof p.values!=='object'||Array.isArray(p.values))throw Error('风格预设版本或格式不匹配');
    copy=validateStyle(p.values);showSettings();showOriginal(false);$('notice').textContent='已读入 '+f.name+(p.values.style!==migrateStyle(p.values.style)?'，已退役的画风已回到原始着色。':'');}
  catch(err){$('notice').textContent=err.message;}finally{e.target.value='';}
};
function inspectGLB(bytes){
  const v=new DataView(bytes);
  if(v.byteLength<20||v.getUint32(0,true)!==0x46546c67||v.getUint32(4,true)!==2||
     v.getUint32(8,true)!==v.byteLength||v.getUint32(16,true)!==0x4e4f534a)throw Error('请选择完整的 GLB 2.0 文件');
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,v.getUint32(12,true))));
  if([...(doc.buffers??[]),...(doc.images??[])].some(x=>x.uri&&!x.uri.startsWith('data:')))throw Error('请将外部纹理和缓冲嵌入 GLB');
}
function releaseModel(root){
  const skeletons=new Set();root.traverse(o=>{if(o.skeleton)skeletons.add(o.skeleton);});
  for(const s of skeletons)s.dispose();
  disposeSampleTree(root);
}
async function loadModel(getBytes,name,sampleId){
  const id=++serial;$('load').hidden=false;$('load').textContent='正在读取 GLB…';
  let next=null;
  try{
    const bytes=await getBytes();if(id!==serial)return;
    inspectGLB(bytes);next=await window.decodeAssetBytes(bytes);
    if(id!==serial)return;
    const bounds=new T.Box3().setFromObject(next,true),ball=bounds.getBoundingSphere(new T.Sphere());
    if(!Number.isFinite(ball.radius)||ball.radius<=0)throw Error('模型没有可显示的几何范围');
    let count=0;next.traverse(o=>{if(o.isMesh)count++;});if(!count)throw Error('模型没有可显示的网格');
    if(model){scene.remove(model);releaseModel(model);}
    model=next;next=null;scene.add(model);studio.fit(model,bounds);brushWorldUnit=Math.max(.00001,ball.radius*.025);setLighting();
    let local=$('sample').querySelector('[value="local"]');
    if(!sampleId){if(!local){local=new Option(name,'local');$('sample').add(local);}local.textContent=name;}
    else local?.remove();
    $('sample').value=sampleId??'local';$('modelName').textContent=name;$('meshCount').textContent=count+' 个网格';$('hit').textContent='点击模型可读取网格。';
    $('notice').textContent='';rig.frame(ball.center,ball.radius);
  }catch(e){if(id===serial)$('notice').textContent='载入失败 · '+e.message;}
  finally{if(next)releaseModel(next);if(id===serial)$('load').hidden=true;}
}
$('openModel').onclick=()=>$('modelFile').click();
$('modelFile').onchange=e=>{const f=e.target.files[0];if(f)loadModel(()=>f.arrayBuffer(),f.name);e.target.value='';};
new ResizeObserver(resize).observe($('viewport'));
showSettings();resize();
const samples={postbox:'搪瓷邮筒'};
function loadSample(id){
  if(!Object.hasOwn(samples,id))return;
  return loadModel(async()=>{const r=await fetch(new URL('../assets/'+id+'.glb',import.meta.url));if(!r.ok)throw Error('HTTP '+r.status);return r.arrayBuffer();},samples[id],id);
}
$('sample').onchange=e=>loadSample(e.target.value);
loadSample('postbox');
window.styleLab={read:()=>({frames,model:$('modelName').textContent,camera:rig.camera.type,lighting:studio.read(),...rig.read(),preset:preset(),original,post:post.read(),memory:{...renderer.info.memory}})};
window.addEventListener('pagehide',event=>{
  if(event.persisted)return;
  ++serial;cancelAnimationFrame(pending);studio.dispose();post.dispose();
  if(model){scene.remove(model);releaseModel(model);model=null;}
  renderer.dispose();
});
