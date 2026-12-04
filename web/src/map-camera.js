// Camera layer only. Gameplay coordinates, selection and rendering belong to the host.
export function createMapCamera(T,onChange=()=>{}){
  const iso=new T.OrthographicCamera(),roam=new T.PerspectiveCamera(36,1,.1,2000);
  const center=new T.Vector3(),pivot=new T.Vector3(),sphere=new T.Spherical(4);
  const right=new T.Vector3(),forward=new T.Vector3();
  let active=iso,radius=1,aspect=1,height=1;
  function update(){
    if(active===iso){sphere.theta=Math.PI/4;sphere.phi=Math.acos(1/Math.sqrt(3));}
    const half=sphere.radius*Math.tan(Math.PI/10);
    iso.top=half;iso.bottom=-half;iso.left=-half*aspect;iso.right=half*aspect;
    roam.aspect=aspect;active.near=Math.max(.0001,radius*.006);
    active.far=Math.max(sphere.radius+radius*25,pivot.distanceTo(center)+sphere.radius+radius*4);
    active.position.setFromSpherical(sphere).add(pivot);active.lookAt(pivot);
    active.updateProjectionMatrix();active.updateMatrixWorld();onChange();
  }
  function home(){
    pivot.copy(center);sphere.set(radius*1.12/Math.sin(Math.PI/10)/Math.min(1,aspect),Math.PI*.38,.48);
    update();
  }
  function move(dx,dz){
    right.set(Math.cos(sphere.theta),0,-Math.sin(sphere.theta));
    forward.set(-Math.sin(sphere.theta),0,-Math.cos(sphere.theta));
    pivot.addScaledVector(right,dx).addScaledVector(forward,dz);update();
  }
  return {
    get camera(){return active;},get mode(){return active===iso?'iso':'roam';},
    read:()=>({position:active.position.toArray(),look:pivot.toArray()}),
    resize(w,h){height=Math.max(1,h);aspect=Math.max(1,w)/height;update();},
    frame(point,boundingRadius){center.copy(point);radius=boundingRadius;home();},
    setMode(mode){
      if(!['iso','roam'].includes(mode))throw new RangeError('未知地图视角');
      active=mode==='iso'?iso:roam;home();
    },
    home,move,
    step(right,forward){move(right*sphere.radius*.075,forward*sphere.radius*.075);},
    drag(dx,dy){
      if(active===iso){const scale=2*iso.top/height;move(-dx*scale,dy*scale/Math.cos(sphere.phi));}
      else{sphere.theta-=dx*.008;sphere.phi=T.MathUtils.clamp(sphere.phi-dy*.008,.12,Math.PI-.12);update();}
    },
    zoom(factor){sphere.radius=T.MathUtils.clamp(sphere.radius*factor,radius*.12,radius*24);update();}
  };
}
