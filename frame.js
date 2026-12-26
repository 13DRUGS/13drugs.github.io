/* One unit is one centimetre. The inner rectangle is a visual scale reference,
   never a calculation of the allowance required to install a kit. */
function createFrameView(host) {
  const T = WinBlockLibs;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1,1,1,-1,.1,1800);
  camera.position.z = 850;
  const pivot = new T.Group();
  scene.add(pivot, new T.HemisphereLight(0xfff9ed,0x9b8c81,1.58));
  for (const [x,y,z,power,color] of [[-5,8,4,2.4,0xffefd7],[5,1,3,1.35,0xe5f1ff],[4,4,-3,2,0xffdfa9]]) {
    const source = new T.DirectionalLight(color,power);
    source.position.set(x,y,z);
    scene.add(source);
  }
  const layer = document.createElement('canvas');
  layer.className = 'dimensions';
  layer.setAttribute('aria-hidden','true');
  host.append(layer);
  const ctx = layer.getContext('2d');
  const steel = new T.MeshPhongMaterial({color:0x736e68, specular:0xededeb,shininess:47});
  const black = new T.MeshPhongMaterial({color:0x292621,specular:0x595449,shininess:24,side:T.DoubleSide});
  const pet = new T.MeshPhongMaterial({color:0x25543f,specular:0x426e52,shininess:13});
  // Rail-local texture coordinates turn the walnut grain at each mitre.
  const walnut = new T.ShaderMaterial({
    side:T.DoubleSide,
    vertexShader:`
      varying vec2 grain;
      varying vec3 n;
      void main(){
        n = normalMatrix * normal;
        grain = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 grain;
      varying vec3 n;
      float hash(vec2 p) {return fract(sin(dot(mod(p,89.),vec2(12.7,41.4)))*4258.54);}
      float noise(vec2 p){
        vec2 i=floor(p), d=fract(p);
        d=d*d*(3.-2.*d);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),d.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),d.x),d.y);
      }
      void main(){
        vec2 p=grain;
        p.y+=.36*noise(p*vec2(.082,.57))+.055*sin(p.x*1.3);
        float s=.54*noise(p*vec2(.09,3.8))+.28*noise(p*vec2(.65,12.))+.18*noise(p*vec2(3.2,38.));
        vec3 base=mix(vec3(.18,.087,.042),vec3(.55,.325,.174),s);
        vec3 light=normalize(vec3(-.44,.52,.9));
        vec3 normalView=normalize(n);
        float gloss=pow(max(0.,dot(normalView,normalize(light+vec3(0.,0.,1.)))),40.);
        gl_FragColor=vec4(base*(.62+.52*max(dot(normalView, light),0.))+.16*gloss,1.);
      }`
  });
  const unit = new T.Object3D();
  function batch(geom,material,instances){
    const mesh = new T.InstancedMesh(geom,material,instances.length);
    instances.forEach(([x,y,z,a,sx,sy,sz],i)=>{
      unit.position.set(x,y,z);
      unit.rotation.set(0,0,a);
      unit.scale.set(sx,sy,sz);
      unit.updateMatrix();
      mesh.setMatrixAt(i,unit.matrix);
    });
    pivot.add(mesh);
  }
  const rim = 7.2;
  function profile(w,h,points,material) {
    const xyz=[],uv=[];
    function point(side,end,index) {
      const [inset,z]=points[index];
      const u=end*((side%2?h:w)*.5+inset-.034);
      const v=(side%2?w:h)*.5+inset;
      const [x,y]=[[u,v],[-v,u],[-u,-v],[v,-u]][side];
      xyz.push(x,y,z);
      uv.push(u+side*25,inset+z*.48+10*side);
    }
    for(let side=0;side<4;side++){
      for(let j=1;j<points.length;j++){
        point(side,-1,j-1);point(side,1,j-1);point(side,1,j);
        point(side,-1,j-1);point(side,1,j);point(side,-1,j);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.computeVertexNormals();
    pivot.add(new T.Mesh(geo,material));
  }
  const coords=(length,step)=>{
    const count=Math.max(1,Math.round(length/step)-1);
    return Array.from({length:count},(_,i)=>(i-(count-1)/2)*step);
  };
  let key='',xs,ys;
  function rebuild({w,h,kind,gap},minLine,gl){
    for (const obj of pivot.children) {
      obj.geometry.dispose();
      if(obj.isInstancedMesh) obj.dispose();
    }
    pivot.clear();
    xs=coords(w,kind?3.5:gap[0]);
    ys=coords(h,kind?3.5:gap[1]);
    if(!gl) return;
    profile(w,h,[[.5,-4],[.5,1.55],[.95,1.95],[1.22,1.95],[1.3,1.83],[1.43,1.95],
      [1.86,3.12],[2.25,3.48],[6.76,3.48],[7.12,3.28],[rim,3.06],[rim,-3.48],
      [6.9,-4],[.5,-4]],walnut);
    profile(w,h,[[0,-2.8],[0,1.3],[.4,1.8],[.63,1.55],[.63,-3],[0,-2.8]],black);
    const cables=[],joins=[],clasps=[],pins=[];
    const thickness=Math.max(kind?.105:.147,minLine);
    function clip(x,y,a){
      clasps.push([x,y,.15,a,1.28,1.56,1.9]);
      pins.push([x,y,1.12,a,.33,.33,.14]);
    }
    for (const x of xs) {
      cables.push([x,0,-.11,0,thickness,h,thickness]);
      for(const y of ys) joins.push([x,y,.04,0,1,1,1]);
      if(!kind || (xs.indexOf(x)%2===0)) for(const s of [-1,1]) clip(x,s*(h/2-.4),0);
    }
    for (const y of ys) {
      cables.push([0,y,.1,Math.PI/2,thickness,w,thickness]);
      if(!kind || (ys.indexOf(y)%2===0)) for(const s of [-1,1]) clip(s*(w/2-.4),y,Math.PI/2);
    }
    batch(new T.CylinderGeometry(1,1,1,8),kind?pet:steel,cables);
    batch(new T.BoxGeometry(),steel,clasps);
    batch(new T.CylinderGeometry(1,1,1,6).rotateX(Math.PI/2),black,pins);
    if(kind){
      batch(new T.SphereGeometry(Math.max(.275,thickness*1.75),5,4),pet,joins);
    }else{
      const disc=new T.LatheGeometry([[0,-.35],[.69,-.35],[.81,-.21],[.81,.23],[.69,.39],[0,.39]].map(q=>new T.Vector2(...q)),14);
      batch(disc.rotateX(Math.PI/2),steel,joins);
      batch(new T.CylinderGeometry(.28,.28,.8,6).rotateX(Math.PI/2),black,joins);
    }
  }

  function render(gl,config,pose) {
    const {w,h,kind,gap}=config;
    const {yaw,tilt,zoom}=pose;
    const W=host.clientWidth,H=host.clientHeight;
    if(!W || !H) return;
    const dpr=Math.min(2,window.devicePixelRatio || 1);
    if(layer.width!==Math.round(W*dpr) || layer.height!==Math.round(H*dpr)){
      layer.width=Math.round(W*dpr);
      layer.height=Math.round(H*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,W,H);
    const scale=Math.min((W-96)/(w+rim*2),(H-76)/(h+rim*2));
    const k=scale*zoom;
    const next=[w,h,kind,...gap,W,H,!!gl].join('/');
    if(next!==key) {
      rebuild(config,.43/scale,gl);
      key=next;
    }
    pivot.rotation.set(tilt,yaw,0,'YXZ');
    pivot.updateMatrixWorld();
    camera.left=(-W*.5+14)/k;
    camera.right=(W*.5+14)/k;
    camera.top=(H*.5+9)/k;
    camera.bottom=(-H*.5+9)/k;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const p=new T.Vector3();
    function point(x,y,z=0){
      p.set(x,y,z).applyMatrix4(pivot.matrixWorld).project(camera);
      return [(p.x+1)*W*.5,(1-p.y)*H*.5];
    }
    function line(a,b,color,weight=1){
      ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);
      ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.stroke();
    }
    const a=w/2,b=h/2;
    // The projected drawing keeps the size selector usable without a GPU.
    if(gl) gl.render(scene,camera);
    else {
      const ink=kind?'#335e48':'#756f65';
      for(const x of xs) line(point(x,-b),point(x,b),ink);
      for(const y of ys) line(point(-a,y),point(a,y),ink);
      ctx.fillStyle=kind?'#224530':'#55504a';
      for(const x of xs)for(const y of ys){
        const [u,v]=point(x,y);
        const r=Math.max(kind?1:1.55,(kind?.27:.76)*k);
        ctx.fillRect(u-r,v-r,2*r,2*r);
      }
      function ring(r,z){
        return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>point(i*(a+r),j*(b+r),z));
      }
      const outer=ring(rim,3),inner=ring(0,3),back=ring(rim,-4);
      function rail(i,from,to,fill) {
        const j=(i+1)%4;
        ctx.beginPath();ctx.moveTo(...from[i]);
        for(const pt of [to[i],to[j],from[j]]) ctx.lineTo(...pt);
        ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle='#351c12';ctx.lineWidth=1;ctx.stroke();
      }
      for(let i=0;i<4;i++)rail(i,outer,back,'#3f2517');
      for(let i=0;i<4;i++)rail(i,inner,outer,['#623a24','#805132','#865939','#744729'][i]);
    }
    // Dimension extensions originate at the clear inner edges, at any camera angle.
    function dimension(start,end,axis,measurement) {
      const vertical=axis===1;
      const offset=(rim+3.5)*k+9;
      const far=vertical ? Math.min(W-16,Math.max(start[0],end[0])+offset)
                         : Math.max(15,Math.min(start[1],end[1])-offset);
      const pt=u=>vertical?[far,u]:[u,far];
      const limit=vertical?H:W;
      const low=Math.max(12,start[axis]), high=Math.min(limit-12,end[axis]);
      const ink='#534b42';
      for(const [v,anchor] of [[low,start],[high,end]]){
        const [x,y]=pt(v);
        line(pt(v),anchor,'rgba(61,50,37,.32)',.85);
        line([x-3.5,y+3.5],[x+3.5,y-3.5],ink,1.3);
      }
      ctx.save();
      const centre=(low+high)*.5;
      const label=String(measurement).replace('.',',')+' см';
      ctx.font='600 13px Onest, sans-serif';
      const space=ctx.measureText(label).width/2+6;
      if(high-low>2*space+2) {
        line(pt(low),pt(centre-space),ink);
        line(pt(centre+space),pt(high),ink);
      }
      ctx.translate(...pt(centre));
      if(vertical) ctx.rotate(-Math.PI/2);
      ctx.fillStyle='#efeae1';ctx.fillRect(-space,-10,space*2,20);
      ctx.fillStyle='#2d241e';ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(label,0,.5);ctx.restore();
    }
    if(zoom<=1.05) {
      dimension(point(-a,b,3),point(a,b,3),0,w);
      dimension(point(a,b,3),point(a,-b,3),1,h);
    } else {
      ctx.font='600 14px Onest, sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillStyle='#efeae1';ctx.fillRect(W/2-82,8,164,26);
      ctx.fillStyle='#2d241e';ctx.fillText((w+' × '+h+' см').replaceAll('.',','),W/2,21);
    }
    if(host.dataset.size!==w+'×'+h)host.dataset.size=w+'×'+h;
  }
  return render;
}
