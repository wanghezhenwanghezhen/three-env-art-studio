// Original vector mark drawn once per building. Paint is projected onto bound wall fragments.
const alphabets=[
  ['#ffca54','#e8505a','#334f80'],['#39d7cb','#f573b0','#294766'],
  ['#ffda70','#fb7762','#654a85'],['#f8b35e','#5ecbc4','#614b76']
];
export function createWallArt(T,name,id){
  let seed=2166136261;for(const c of id+' '+name)seed=Math.imul(seed^c.codePointAt(0),16777619)>>>0;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
  const colors=alphabets[seed%alphabets.length];
  const canvas=document.createElement('canvas');canvas.width=768;canvas.height=384;
  const ctx=canvas.getContext('2d');
  function path(points,color,stroke=false,width=8){
    ctx.beginPath();for(let i=0;i<points.length;i++)ctx[i?'lineTo':'moveTo'](...points[i]);
    if(stroke){ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();}else{ctx.closePath();ctx.fillStyle=color;ctx.fill();}
  }
  ctx.lineJoin='round';ctx.lineCap='round';
  for(let i=0;i<58;i++){
    const x=35+random()*685,y=30+random()*290,r=random()*8+.9;
    ctx.fillStyle=colors[i%3];ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
  }
  for(let i=0;i<8;i++){
    const x=88+random()*540,y=55+random()*190;
    path([[x-20,y+24],[x+22,y-12],[x+41,y-16],[x-8,y+41]],colors[i%3]);
  }
  const subject=name+' '+id;
  const motif=/书|book/i.test(subject)?0:/茶|咖啡|tea|cafe/i.test(subject)?1:
    /报时|钟|clock|meridian/i.test(subject)?2:/杏|花园|orchard/i.test(subject)?3:seed%5;
  ctx.save();ctx.translate(213,154);ctx.rotate(-.12);
  const points=[];
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,r=i%2?54+random()*13:99+random()*16;
    points.push([Math.cos(a)*r,Math.sin(a)*r]);
  }
  path(points,colors[2]);ctx.scale(.84,.84);path(points,colors[0]);
  if(motif===0){ // folded pages
    path([[-60,-17],[-18,-33],[0,-20],[25,-39],[64,-29],[54,29],[15,23],[-1,39],[-18,26],[-58,33]],colors[2]);
    path([[-49,-12],[-23,-23],[-6,-13],[-4,23],[-22,13],[-48,17]],'#fff4d1');
    path([[6,-12],[29,-27],[51,-20],[45,15],[22,11],[7,23]],colors[1]);
  }else if(motif===1){ // a little crescent over a teacup
    ctx.fillStyle=colors[2];ctx.beginPath();ctx.arc(0,0,47,0,Math.PI);ctx.fill();
    ctx.strokeStyle=colors[2];ctx.lineWidth=9;ctx.beginPath();ctx.arc(45,12,15,-Math.PI/2,Math.PI/2);ctx.stroke();
    path([[-18,-8],[-7,-22],[-15,-40],[0,-57]],colors[1],true,8);
  }else if(motif===2){ // circular dial
    ctx.strokeStyle=colors[2];ctx.lineWidth=12;ctx.beginPath();ctx.arc(0,0,47,0,2*Math.PI);ctx.stroke();
    path([[-2,-35],[-2,0],[24,13]],colors[2],true,11);
  }else if(motif===3){ // apricot leaves and fruit for the orchard house
    path([[-37,42],[-2,-6],[27,-39]],colors[2],true,9);
    path([[-6,0],[-36,-5],[-49,-29],[-20,-24]],colors[2]);
    path([[7,-14],[17,-44],[44,-53],[34,-27]],colors[2]);
    ctx.fillStyle=colors[1];ctx.beginPath();ctx.arc(23,18,26,0,2*Math.PI);ctx.fill();
    path([[15,0],[8,5],[5,13]],'#fff4d1',true,5);
  }else{ // paper plane
    path([[-59,19],[53,-44],[23,46],[-4,22],[-18,34],[-15,14]],colors[2]);
    path([[-37,14],[36,-30],[-11,10]],'#fff4d1');
  }
  ctx.restore();
  ctx.save();ctx.transform(1,-.105,-.13,1,0,0);ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='900 86px "Microsoft YaHei", sans-serif';ctx.lineWidth=16;ctx.strokeStyle=colors[2];ctx.strokeText(name,485,205,425);
  ctx.fillStyle=colors[1];ctx.fillText(name,489,210,425);ctx.fillStyle='#fff1bb';ctx.fillText(name,485,202,425);
  path([[289,275],[629,250],[570,267],[661,261]],colors[0],true,9);ctx.restore();
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.name=name+' · 墙绘';return texture;
}

export function installArchitectureShader(T,material,slot,entity){
  const uniforms={
    aRelative:{value:new T.Matrix4()},aBounds:{value:new T.Vector4()},aSide:{value:0},
    aAnchor:{value:new T.Vector3()},aGraffiti:{value:null},aOpacity:{value:0},aSize:{value:1},
    aInk:{value:0},aTone:{value:0},aDiagnostic:{value:0},aContrast:{value:1},aSun:{value:1},
    aLit:{value:new T.Vector2(1,0)},aShade:{value:new T.Vector3(1,0,1)},
    aTone0:{value:new T.Color()},aTone1:{value:new T.Color()},aTone2:{value:new T.Color()},aTone3:{value:new T.Color()}
  };
  const proj=Boolean(slot.wall&&entity.paint),local=proj||slot.role==='tower';
  const hooks=material.onBeforeCompile;
  material.onBeforeCompile=function(shader,renderer){
    hooks.call(this,shader,renderer);
    Object.assign(shader.uniforms,uniforms);
    if(local){
      shader.vertexShader='uniform mat4 aRelative; varying vec3 aBuildingPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vec4 aLocal=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          aLocal=instanceMatrix*aLocal;
        #endif
        aBuildingPos=(aRelative*aLocal).xyz;`);
    }
    shader.fragmentShader=(local?'varying vec3 aBuildingPos;\n':'')+`
      uniform float aTone,aDiagnostic,aContrast,aSun;
      uniform vec2 aLit;uniform vec3 aShade;
      uniform vec3 aTone0,aTone1,aTone2,aTone3;
      `+(proj?'uniform sampler2D aGraffiti;uniform vec4 aBounds;uniform vec3 aAnchor;uniform float aSide,aOpacity,aSize;\n':'')+
      (slot.role==='tower'?'uniform float aInk;\n':'')+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>');
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 aN=normalize(inverseTransformDirection(normal,viewMatrix));
      // Source uses Z up. In the r160 Y-up scene the frozen light becomes (-X,+Y,+Z).
      vec3 aLight=normalize(vec3(-.4055798,.819152,.4055798));
      float aDot=dot(aN,aLight);
      float aRegion=.17+.14*max(aN.y,0.)+.055*(1.+aN.y)+.07*max(aDot+.5,0.)+.58*max(aDot,0.)*getShadowMask()*aSun;
      float aBand=aRegion>=.78?0.:aRegion>=.48?1.:aRegion>=.285?2.:3.;
      vec3 aChosen=aBand<.5?aTone0:aBand<1.5?aTone1:aBand<2.5?aTone2:aTone3;
      if(aTone>.5){
        if(aTone<3.5){aChosen=aRegion>=.78?aTone0:aRegion>=.285?aTone1:aTone3;}
        outgoingLight=aChosen;
        #ifdef USE_MAP
          outgoingLight*=sampledDiffuseColor.rgb;
        #endif
        #ifdef USE_COLOR
          outgoingLight*=vColor.rgb;
        #endif
        #ifdef USE_COLOR_ALPHA
          outgoingLight*=vColor.rgb;
        #endif
      }
      if(aLit.x!=1.||aLit.y!=0.||aShade.x!=1.||aShade.y!=0.||aShade.z!=1.){
        float aLitWeight=0.;
        #if NUM_DIR_LIGHTS > 0
          aLitWeight=smoothstep(-.15,.70,dot(normal,directionalLights[0].direction))*getShadowMask();
        #endif
        // Temperature modifies the red / blue balance in linear space. Pivoted luminance
        // contrast retains the hue ratios inside the screened shadow region.
        vec3 aLitTint=exp2(aLit.y*vec3(.49,.025,-.65));
        vec3 aShadeTint=exp2(aShade.y*vec3(.49,.025,-.65));
        float aY=dot(max(outgoingLight,vec3(0.)),vec3(.2126,.7152,.0722));
        float aShadeGain=exp2(1.-aShade.x)*pow(clamp(aY/.18,.015,32.),aShade.z-1.);
        outgoingLight*=mix(aShadeTint*aShadeGain,aLitTint*aLit.x,aLitWeight);
      }
      outgoingLight=max(vec3(0.),(outgoingLight-.18)*aContrast+.18);
      `+(slot.role==='tower'?`
      float aPhase=dot(aBuildingPos,vec3(.83,1.25,.55))*8.;
      float aAA=max(fwidth(aPhase),.001);
      float aStripe=(1.-smoothstep(.07,.07+aAA,abs(fract(aPhase)-.5)))*(1.-smoothstep(.26,.65,aAA));
      outgoingLight*=1.-aInk*aStripe*smoothstep(-.5,.5,aN.x-aN.z)*(1.-abs(aN.y))*.85;
      `:'')+(proj?`
      if(aOpacity>0.) {
        vec2 aCoord=vec2(aSide>.5?aBuildingPos.z:aBuildingPos.x,aBuildingPos.y);
        vec2 aUV=(aCoord-aBounds.xy)/max(aBounds.zw,vec2(.00001));
        if(aSide>.5)aUV.x=1.-aUV.x;
        vec2 aScale=vec2(aAnchor.z,aAnchor.z*.50*aBounds.z/aBounds.w)*aSize;
        vec2 aDecal=(aUV-aAnchor.xy)/max(aScale,vec2(.00001))+.5;
        if(all(greaterThanEqual(aDecal,vec2(0.)))&&all(lessThanEqual(aDecal,vec2(1.)))) {
          // Plane normals inferred in entity space. Mip derivatives keep distant signs readable.
          vec3 face=cross(dFdx(aBuildingPos),dFdy(aBuildingPos));
          float visible=dot(normalize(face),aSide>.5?vec3(1.,0.,0.):vec3(0.,0.,1.));
          vec4 paint=texture2D(aGraffiti,aDecal);
          outgoingLight=mix(outgoingLight,paint.rgb*clamp(.65+.40*aRegion,.58,1.08),paint.a*aOpacity*smoothstep(.73,.94,visible));
        }
      }`:'')+`
      if(aDiagnostic==1.)outgoingLight=aTone>.5?aTone0:diffuseColor.rgb;
      if(aDiagnostic==2.)outgoingLight=.5+.5*aN;
      if(aDiagnostic==3.)outgoingLight=aBand<.5?vec3(.90,.77,.45):aBand<1.5?vec3(.45,.67,.51):aBand<2.5?vec3(.25,.40,.58):vec3(.12,.13,.22);
      if(aDiagnostic==4.)outgoingLight=vec3(1.);
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>'architecture-v4-'+Number(proj)+'-'+Number(slot.role==='tower')+'-'+slot.programVariant;
  return uniforms;
}
