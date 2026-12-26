/* A single transparent canvas moves between the scroll sequence and the detail viewer. */
function createNetRenderer(host, onLoss) {
  const T = WinBlockLibs;
  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl) return null;

  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(38, 1, .05, 48);
  const pivot = new T.Group();
  scene.add(pivot);
  // A single screen-space triangle supplies the moving warm backlight in the macro shots.
  const backdrop = new T.BufferGeometry();
  backdrop.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0, 3,-1,0, -1,3,0],3));
  const glow = new T.ShaderMaterial({
    depthWrite:false, depthTest:false,
    uniforms:{ warmth:{value:0}, location:{value:new T.Vector2(.82,.82)} },
    vertexShader:`
      varying vec2 uvScreen;
      void main(){
        uvScreen = position.xy * .5 + .5;
        gl_Position = vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 uvScreen;
      uniform float warmth;
      uniform vec2 location;
      void main(){
        vec2 delta = uvScreen - location;
        float distanceFromSun = length(delta * vec2(1.13, .94));
        vec3 rim = mix(vec3(.92,.77,.55),vec3(.95,.74,.47),warmth);
        vec3 shade = mix(vec3(.39,.30,.21),vec3(.54,.37,.22),warmth);
        vec3 light = mix(rim, shade, smoothstep(.0,.38,distanceFromSun));
        light = mix(light,vec3(.085,.074,.060),smoothstep(.26,.8,distanceFromSun));
        gl_FragColor = vec4(light,1.);
      }`
  });
  const background = new T.Mesh(backdrop,glow);
  background.frustumCulled = false;
  background.renderOrder = -1;
  scene.add(background);
  host.append(canvas);
  canvas.setAttribute('aria-hidden', 'true');
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    canvas.remove();
    onLoss();
  });

  // Long, narrow highlights on the round edges come from opposing lights.
  scene.add(new T.HemisphereLight(0xffefdb, 0x746357, 1.45));
  function light(color, power, x, y, z) {
    const source = new T.DirectionalLight(color, power);
    source.position.set(x,y,z);
    scene.add(source);
    return source;
  }
  const key = light(0xffedcd, 3.2, 4, 5, 2);
  light(0xffbe6e, 4.3, 5, 3, -3);
  light(0xdaeaff, 2, -3, 2, 2);
  light(0xfff0d7, .85, -1, -3, 1);

  const silver = new T.MeshPhongMaterial({color:0x88857d, specular:0xffffff, shininess:58});
  const graphite = new T.MeshPhongMaterial({color:0x282625, specular:0xb8a794, shininess:30});
  const black = new T.MeshPhongMaterial({color:0x0d0e0e, specular:0x514f4b, shininess:25});
  const cord = new T.MeshPhongMaterial({color:0x2a553e, specular:0x74997c, shininess:18});
  const unit = new T.Object3D();

  function batch(group, geometry, material, transforms) {
    const mesh = new T.InstancedMesh(geometry,material,transforms.length);
    transforms.forEach(([x,y,z,angle=0],i) => {
      unit.position.set(x,y,z);
      unit.rotation.set(0,0,angle);
      unit.updateMatrix();
      mesh.setMatrixAt(i,unit.matrix);
    });
    group.add(mesh);
  }

  function build(kind) {
    const group = new T.Group();
    const pets = kind === 1;
    const spacing = pets ? .47 : 1;
    const count = pets ? 7 : 4;
    const thickness = pets ? .009 : .0125;
    const cables = [], joints = [];
    const size = (count * 2 + 1) * spacing;
    for (let i = -count; i <= count; i++) {
      const offset = i * spacing;
      cables.push([offset,0,-thickness],[0,offset,thickness,Math.PI/2]);
      for (let j = -count; j <= count; j++) joints.push([offset, j * spacing, 0]);
    }
    const cable = new T.CylinderGeometry(thickness,thickness,size,12);
    batch(group,cable,pets ? cord : silver,cables);
    if (pets) {
      // Two crossing strands tied at each intersection.
      const loop = new T.TorusGeometry(.021,.009,7,12);
      loop.rotateX(.72);
      batch(group,loop,cord,joints.map(([x,y,z])=>[x,y,z,Math.PI/4]));
      batch(group,new T.SphereGeometry(.021,7,5),cord,joints);
    } else {
      const profile = [
        [.012,-.041],[.048,-.041],[.063,-.035],[.068,-.024],[.068,-.019],
        [.057,-.014],[.057,.015],[.068,.022],[.067,.03],[.058,.039],[.04,.042],[.03,.04],[.027,.034]
      ];
      const clip = new T.LatheGeometry(profile.map(([r,z]) => new T.Vector2(r,z)),36);
      clip.rotateX(Math.PI/2);
      batch(group,clip,silver,joints);
      batch(group,new T.SphereGeometry(.041,22,14),graphite,joints.map(([x,y])=>[x,y,.013]));
      batch(group,new T.CylinderGeometry(.017,.017,.007,6).rotateX(Math.PI/2),black,
        joints.map(([x,y])=>[x,y,.052]));
    }
    pivot.add(group);
    return group;
  }
  const models = [build(0),build(1)];
  const motes = new T.BufferGeometry();
  const coords = [];
  for (let i=0;i<60;i++) coords.push(Math.sin(i*28.5)*3.1, Math.cos(i*13.47)*2, Math.sin(i*4.3)*.65);
  motes.setAttribute('position', new T.Float32BufferAttribute(coords,3));
  const dust = new T.Points(motes,new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      void main(){
        vec4 mv = modelViewMatrix * vec4(position,1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp((8. + 6. * sin(position.x * 17.)) / -mv.z,1.,7.);
      }`,
    fragmentShader:`
      void main(){
        float r = length(gl_PointCoord - .5);
        gl_FragColor = vec4(1.,.79,.49,.42 * (1.-smoothstep(.0,.5,r)));
      }`
  }));
  scene.add(dust);

  let width = 0, height = 0, inspecting = false;
  function fit() {
    const w = canvas.parentElement.clientWidth;
    const h = canvas.parentElement.clientHeight;
    if (!w || !h) return;
    width = w;
    height = h;
    const pixels = inspecting ? 1350000 : 1550000;
    const scale = Math.min(inspecting ? 2 : Math.min(1.7,devicePixelRatio),Math.sqrt(pixels/(w*h)));
    if(renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale);
    if (canvas.width !== Math.floor(w*scale) || canvas.height !== Math.floor(h*scale)) {
      renderer.setSize(w,h,true);
    }
    camera.aspect = w/h;
    camera.updateProjectionMatrix();
  }
  fit();
  function draw(kind, yaw, tilt, roll, z, offset) {
    if (!width || !height) return;
    background.visible = !inspecting;
    models[0].visible = kind === 0;
    models[1].visible = kind === 1;
    pivot.rotation.set(tilt,yaw,roll);
    pivot.position.x = offset*z*camera.aspect;
    key.position.x = 3 + yaw*2;
    camera.position.set(0,0,z);
    dust.rotation.z = roll*2;
    dust.visible = !inspecting;
    renderer.render(scene,camera);
  }

  // Populate the GPU buffers once while the canvas is still covered by the opening frame.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    camera.position.z = 3.8;
    renderer.render(scene,camera);
  }
  function passage(kind, t, compact) {
    if (inspecting) return;
    // The lens closes in on a joint, then moves past it toward the next scene.
    const z = 6.2 * Math.exp(-2.6*t);
    glow.uniforms.warmth.value = kind;
    glow.uniforms.location.value.set(.9-t*.16,.85-.18*kind-t*.08);
    const shift = compact ? 0 : .155;
    draw(kind, .63 - 1.02*t, .24 - .34*t, .15 - .20*t, z, shift + (.5-t)*.14);
  }
  function inspect(target) {
    inspecting = true;
    target.prepend(canvas);
    fit();
  }
  function returnToStage() {
    inspecting = false;
    host.append(canvas);
    fit();
  }
  return { fit, inspect, returnToStage, passage, renderer };
}
