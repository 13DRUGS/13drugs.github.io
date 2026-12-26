(() => {
  'use strict';
  const { gsap, ScrollTrigger } = WinBlockLibs;
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });
  const $ = (selector, root = document) => root.querySelector(selector);
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = gsap.utils.clamp(0,1);
  function ease(t) {
    t = clamp(t);
    return t*t*(3-2*t);
  }

  // Catalog sizes are those of the packaged kits, not the clear window opening.
  const kinds = ['Kids','Pets'];
  const catalog = [
    [
      ['60 × 140','11 × 11',220],
      ['70 × 140','11 × 11',240],
      ['80 × 140','11 × 11',270],
      ['90 × 150','11 × 17',230],
      ['120 × 140','11 × 11',360]
    ],
    [
      ['80 × 140','Окно',200],
      ['110 × 140','Окно',220],
      ['150 × 200','Балкон',300]
    ]
  ];
  let category = 0;
  const selections = [0,0];
  const options = $('#options');
  const prices = $('#prices');
  const pictures = all('.price-photo img');
  function orderLink() {
    const [size,cell,price] = catalog[category][selections[category]];
    const description = category ? cell.toLowerCase() : 'ячейка ' + cell + ' см';
    const message = 'Здравствуйте! Хочу заказать WinBlock ' + kinds[category] + ' ' + size +
      ' см (' + description + ') за ' + price + ' BYN. Помогите проверить размер комплекта.';
    $('#order').href = 'https://t.me/winblockgomel?text=' + encodeURIComponent(message);
  }
  function select(kind) {
    category = kind;
    all('[data-kind]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===kind)));
    pictures.forEach((photo,i)=>photo.hidden = i!==kind);
    $('#spec').textContent = kind ? 'Проём' : 'Ячейка, см';
    all('.price-option',options).forEach(label=>label.remove());
    catalog[kind].forEach(([size,info,price],index)=>{
      const label = document.createElement('label');
      label.className = 'price-option';
      label.innerHTML = '<span><input type="radio" name="kit">' + size + '</span><span>' +
        info + '</span><strong>' + price + ' BYN</strong>';
      const radio = $('input',label);
      radio.value = index;
      radio.checked = selections[kind]===index;
      options.append(label);
    });
    orderLink();
  }
  all('[data-kind]').forEach((button,i)=>button.addEventListener('click',()=>select(i)));
  options.addEventListener('change',event=>{
    selections[category] = Number(event.target.value);
    orderLink();
  });
  select(0);

  const stage = $('.stage');
  const visual = $('.visual');
  const stageHost = $('#stage-gl');
  const viewer = $('#viewer');
  const model = $('#model');

  const shadow = $('.transition-shadow');
  const spot = $('.hotspot');
  const headings = all('.headline');
  const stills = all('.still');
  const tabs = all('.chapters button');
  const story = $('.story');
  let active = 0;
  let net = null;
  let modelKind = 0;
  let dragging = null;
  const angle = { yaw:-.19, tilt:.075, zoom:1 };
  const neutral = { ...angle };
  const size = $('#size');
  const fitLink = $('#fit-order');
  const measurements = [$('#width'),$('#height')];
  let drawFrame, frameSpec;
  const dimensions = value=>value.split(' × ').map(Number);

  function updateModel() {
    if (!viewer.open || !frameSpec) return;
    if (!drawFrame) drawFrame = createFrameView(model);
    drawFrame(net?.renderer,frameSpec,angle);
  }
  function sizeChanged() {
    const custom = size.value==='custom';
    $('.custom').hidden = !custom;
    const valid = !custom || measurements.every(input=>input.validity.valid);
    fitLink.setAttribute('aria-disabled',String(!valid));
    if (!valid) {
      fitLink.removeAttribute('href');
      $('.description').textContent = 'Для примерки введите оба размера от 15 до 300 см с точностью до 0,1 см.';
      return;
    }
    const kind = modelKind;
    if(!custom){
      selections[kind]=Number(size.value);
      select(kind);
    }
    const [label,info] = catalog[kind][selections[kind]];
    const [w,h] = custom ? measurements.map(input=>input.valueAsNumber) : dimensions(label);
    frameSpec = {w,h,kind,gap:kind?[]:dimensions(info)};
    const description = kind ? 'Мелкая сетка для питомцев. Размер ячеек показан условно.' :
      'Стальной трос в оболочке. Ячейки ' + info + ' см.';
    $('.description').textContent = description + (custom ?
      ' Показаны ваши мерки. Комплект подберём с запасом.' :
      ' На схеме указан размер комплекта. Перед заказом сверим ваши мерки.');
    const summary = w+' × '+h+' см';
    model.setAttribute('aria-label','WinBlock '+kinds[kind]+', '+summary+'. Вращайте раму пальцем или стрелками. Плюс и минус меняют масштаб.');
    fitLink.href = custom ? 'https://t.me/winblockgomel?text='+encodeURIComponent(
      'Здравствуйте! Мой проём '+summary+'. Помогите подобрать WinBlock '+kinds[kind]+' и уточните цену.') : $('#order').href;
    $('span',fitLink).textContent=custom?'Отправить замеры':'Заказать в Telegram';
    gsap.killTweensOf(angle);
    Object.assign(angle, neutral);
    updateModel();
  }
  function chooseModel(kind,keepCustom=false) {
    const custom = keepCustom && size.value==='custom';
    modelKind = kind;
    $('#view-title em').textContent = kinds[kind];
    all('[data-model]').forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===kind)));
    size.replaceChildren();
    catalog[kind].forEach(([name,cell,price],index)=>{
      size.add(new Option(name+' см  ·  '+price+' BYN',String(index)));
    });
    size.add(new Option('Свой размер окна','custom'));
    size.value=custom?'custom':String(selections[kind]);
    sizeChanged();
  }
  size.addEventListener('change',sizeChanged);
  measurements.forEach(input=>input.addEventListener('input',sizeChanged));
  function useDrawing() {
    net=null;
    document.body.classList.add('still-mode');
    all('.explore span, [data-catalog-view] span').forEach(label=>label.textContent='Примерить');
    if(viewer.open) updateModel();
  }
  try {
    net = createNetRenderer(stageHost, useDrawing);
  } catch (error) {
    console.warn('Открыт режим схемы.',error);
  }
  if (!net) useDrawing();
  function openViewer(kind) {
    cancelTravel();
    viewer.showModal();
    net?.inspect(model);
    chooseModel(kind);
  }
  all('[data-view]').forEach(button=>button.addEventListener('click',()=>openViewer(active===1?1:0)));
  $('[data-catalog-view]').addEventListener('click',()=>openViewer(category));
  all('[data-model]').forEach((btn,i)=>btn.addEventListener('click',()=>chooseModel(i,true)));
  new ResizeObserver(()=>{
    if(!viewer.open) return;
    net?.fit();
    updateModel();
  }).observe(model);
  function moveModel(yaw,tilt,zoom) {
    gsap.to(angle, {
      yaw:gsap.utils.clamp(-1.16,1.16,yaw),
      tilt:gsap.utils.clamp(-.79,.79,tilt),
      zoom:gsap.utils.clamp(.7,3.8,zoom),
      overwrite:true, duration:reduced.matches?0:.19, ease:'power2.out', onUpdate:updateModel
    });
  }
  $('[data-reset]').addEventListener('click',()=>moveModel(0,0,1));
  const fingers=new Map();
  function distance() {
    const [p,q]=Array.from(fingers.values());
    return Math.max(1,Math.hypot(p.x-q.x,p.y-q.y));
  }
  model.addEventListener('pointerdown',event=>{
    if(event.button!==0) return;
    model.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    dragging = { x:event.clientX, y:event.clientY, ...angle, distance:fingers.size>1?distance():0 };
  });
  function drop(event) {
    fingers.delete(event.pointerId);
    const first = fingers.values().next().value;
    dragging=first?{...first,...angle,distance:fingers.size>1?distance():0}:null;
  }
  for(const name of ['pointercancel','pointerup','lostpointercapture']) model.addEventListener(name,drop);
  model.addEventListener('pointermove',event=>{
    if(!dragging || !fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId,{x:event.clientX,y:event.clientY});
    if(fingers.size>1) return moveModel(angle.yaw,angle.tilt,dragging.zoom*distance()/dragging.distance);
    moveModel(dragging.yaw+(event.clientX-dragging.x)*.008,
      dragging.tilt+(event.clientY-dragging.y)*.008,angle.zoom);
  });
  all('[data-zoom]').forEach(button=>button.addEventListener('click',()=>{
    moveModel(angle.yaw, angle.tilt, angle.zoom * Math.pow(1.45,Number(button.dataset.zoom)));
  }));
  model.addEventListener('keydown',event=>{
    const moves = { ArrowRight:[.16,0,1], ArrowLeft:[-.16,0,1], ArrowUp:[0,-.16,1],
      ArrowDown:[0,.16,1], '+':[0,0,1.3], '=':[0,0,1.3], '-':[0,0,.77] };
    const delta = moves[event.key];
    if (!delta) return;
    event.preventDefault();
    moveModel(angle.yaw+delta[0],angle.tilt+delta[1],angle.zoom*delta[2]);
  });

  all('[data-dialog]').forEach(button=>button.addEventListener('click',()=>{
    document.getElementById(button.dataset.dialog).showModal();
  }));
  all('dialog').forEach(dialog=>{
    $('.dismiss',dialog).addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',event=>{
      if (event.target!==dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) dialog.close();
    });
  });
  viewer.addEventListener('close',()=>{
    dragging = null;
    fingers.clear();
    gsap.killTweensOf(angle);
    net?.returnToStage();
    drawStory();
  });

  // Hotspots follow a photographed fixing on the moving, cover-cropped background.
  const anchors = [[1417/1672,364/941],[1445/1672,424/941],[1168/1672,371/941]];
  const layout = { compact:false, width:0, height:0, top:0 };
  function measure() {
    layout.width = visual.clientWidth;
    layout.height = visual.clientHeight;
    layout.top = visual.offsetTop;
    layout.compact = layout.top>0;
    net?.fit();
    if (viewer.open) updateModel();
  }
  function positionSpot(index,scale) {
    const {width:w, height:h, compact, top} = layout;
    const iw = Math.max(w,h*1672/941);
    const ih = Math.max(h,w*941/1672);
    const [cx,cy] = anchors[index];
    const x = (w-iw)*(compact ? .88 : .70) + cx*iw;
    const y = (h-ih)*(compact ? .5 : .45) + cy*ih;
    const sx = (x-w*.72)*scale+w*.72;
    const sy = (y-h*(compact ? .50 : .45))*scale+h*(compact ? .50 : .45);
    spot.style.transform = 'translate3d('+sx+'px,'+(top+sy)+'px,0) translate(-50%,-50%)';
    const onScreen = sx < w-28 && sy > h*.12 && sy < h*.82;
    spot.hidden = !onScreen;
  }
  let previous = -1;
  function setChapter(index) {
    if (previous===index) return;
    previous=active=index;
    headings.forEach((el,i)=>{
      el.setAttribute('aria-hidden',String(index!==i));
      if (i===index) tabs[i].setAttribute('aria-current','step');
      else tabs[i].removeAttribute('aria-current');
    });
    $('.select-kit').firstChild.textContent = index===2?'Как заказать':'Подобрать сетку';
    $('.select-kit').setAttribute('href',index===2?'#how':'#prices');
    $('.scroll-hint').setAttribute('aria-label',index===2?'Перейти к ценам':'Следующая сцена');
  }
  const motion = { position:0 };
  // Open on a close view of the hardware and pull back to the first window.
  const opening = { distance:0 };
  function drawStory() {
    const pos = motion.position + opening.distance * (1 - ease(motion.position/.2));
    const frame = Math.min(1,Math.floor(pos));
    const t = clamp((pos-frame-.20)/.60);
    const focus = frame + (t >= .50 ? 1:0);
    setChapter(focus);
    const still = reduced.matches;
    const blend = still ? Number(t>=.50) : ease(t);
    const flash = !still ? ease((.48-Math.abs(t-.5))/.31) : 0;
    const textMix = still ? 1 : ease(Math.abs(t-.50)/.17);
    for(let i=0;i<3;i++){
      const delta = pos-i;
      const intensity = i===frame ? 1-blend : i===frame+1 ? blend : 0;
      const scale = still ? 1 : 1 + .23*ease((delta+.5)/1.31);
      const photo = stills[i];
      photo.style.opacity = intensity;
      if (intensity) photo.style.transform = 'scale('+scale+')';
      headings[i].style.opacity = i===focus ? textMix : 0;
      if(i===focus) {
        const shift = (1-textMix)*(i===frame?-28:28);
        headings[i].style.transform = 'translateY('+shift+'px)';
        positionSpot(i,scale);
      }
    }
    const showSpot = Math.abs(t-.5)>.33 || still;
    spot.style.opacity = showSpot?1:0;
    spot.inert = !showSpot;
    shadow.style.opacity = flash;
    stageHost.style.opacity = flash;
    if(!net && flash>0) {
      stageHost.style.setProperty('--swatch',frame?'#608568':'#eedec0');
      stageHost.style.setProperty('--stride',frame?'29px':'63px');
      stageHost.style.setProperty('--pass','perspective(900px) rotateY('+(28-53*t)+'deg) rotateZ('+(6-9*t)+'deg) scale('+(1+2.6*t*t)+')');
    }
    if(flash>0 && net && !viewer.open) {
      net.passage(frame,t,layout.compact);
    }
  }
  measure();
  drawStory();
  const duration = 2.15;
  const touch = navigator.maxTouchPoints>0;
  let swipe=null;
  const timeline = gsap.to(motion, {
    position:duration, ease:'none', onUpdate:drawStory,
    scrollTrigger:{
      trigger:story, start:'top top', end:()=>'+='+(story.offsetHeight-stage.offsetHeight),
      scrub:reduced.matches ? true : (touch ? .20 : .44),
      onRefresh:()=>{measure();drawStory();},
      snap:reduced.matches ? false : {
        snapTo:(progress,self)=>{
          const p = progress*duration;
          const part = p%1;
          if (swipe || part<=.095 || part>=.905 || p>=2 || reduced.matches || viewer.open) return progress;
          return (self.direction>0 ? Math.ceil(p) : Math.floor(p))/duration;
        },
        delay:.18, duration:{min:.22,max:.56}, inertia:false, ease:'power2.out'
      }
    }
  });
  const trigger = timeline.scrollTrigger;
  if (!reduced.matches && scrollY===0 && !location.hash) {
    opening.distance = .34;
    drawStory();
    gsap.to(opening,{distance:0,duration:1.04,ease:'power1.inOut',onUpdate:drawStory});
  }
  new ResizeObserver(()=>{
    measure();
    drawStory();
  }).observe(visual);
  reduced.addEventListener('change',()=>{
    trigger.scrubDuration(reduced.matches ? 0 : .44);
    drawStory();
  });

  // Native wheel and touch scrolling always win over an explicit navigation click.
  let travel;
  function cancelTravel() {
    travel?.kill();
    travel = null;
  }
  for(const name of ['wheel','touchstart','pointerdown','keydown']) {
    window.addEventListener(name,cancelTravel,{passive:true});
  }
  function jump(y, seconds=.85) {
    cancelTravel();
    const snapping = trigger.getTween(true);
    if (snapping) snapping.kill();
    const cursor = { y:window.scrollY };
    if (reduced.matches) {
      window.scrollTo(0,y);
      return;
    }
    travel = gsap.to(cursor,{
      y, duration:seconds, ease:'power2.inOut',
      onUpdate:()=>window.scrollTo(0,cursor.y), onComplete:()=>travel=null
    });
  }
  function chapter(index) {
    const offset = (index+3)%3;
    jump(trigger.start+(trigger.end-trigger.start)*offset/duration, .76+.28*Math.abs(offset-active));
  }
  // A short deliberate swipe travels one chapter. At the ends leave the
  // native scroll alone so visitors can reach the catalogue or pull to refresh.

  stage.addEventListener('touchstart',event=>{
    swipe=null;
    if(event.touches.length!==1 || viewer.open || $('#menu').open ||
        window.visualViewport?.scale>1.01 || stage.getBoundingClientRect().top < -2 ||
        scrollY>trigger.end+1 || innerHeight<stage.offsetHeight-12) return;
    const finger=event.touches[0];
    swipe={x:finger.clientX,y:finger.clientY,from:active,dx:0,dy:0};
  },{passive:true});
  stage.addEventListener('touchmove',event=>{
    if(!swipe || event.touches.length!==1) {swipe=null;return;}
    const s=swipe;
    s.dx=s.x-event.touches[0].clientX;
    s.dy=s.y-event.touches[0].clientY;
    if(!s.axis) {
      if(Math.max(Math.abs(s.dx),Math.abs(s.dy))<4) return;
      s.axis=Math.abs(s.dx)>Math.abs(s.dy)?'dx':'dy';
      const target=s.from+Math.sign(s[s.axis]);
      if(target<0 || target>2 || !event.cancelable){swipe=null;return;}
      cancelTravel();
      const snap=trigger.getTween(true);
      if(snap) snap.kill();
      gsap.killTweensOf(opening);
      opening.distance=0;
    }
    if(event.cancelable) event.preventDefault();
    // Track the finger, then complete the remainder of the camera path on release.
    const delta=gsap.utils.clamp(-.95,.95,s[s.axis]/(s.axis==='dx'?innerWidth*.87:innerHeight*.68));
    const pos=gsap.utils.clamp(0,2,s.from+delta);
    window.scrollTo(0,trigger.start+(trigger.end-trigger.start)*pos/duration);
  },{passive:false});
  function finishSwipe(event) {
    const s=swipe;
    swipe=null;
    if(!s?.axis) return;
    const distance=s[s.axis];
    const step=event.type==='touchcancel'|| Math.abs(distance)<22 ? 0 : Math.sign(distance);
    const target=gsap.utils.clamp(0,2,s.from+step);
    const remain=Math.abs(target-motion.position);
    jump(trigger.start+(trigger.end-trigger.start)*target/duration,.20+.67*remain);
  }
  stage.addEventListener('touchend',finishSwipe,{passive:true});
  stage.addEventListener('touchcancel',finishSwipe,{passive:true});
  tabs.forEach((tab,i)=>tab.addEventListener('click',()=>chapter(i)));
  $('.back').addEventListener('click',()=>chapter(active-1));
  $('.forward').addEventListener('click',()=>chapter(active+1));
  $('.scroll-hint').addEventListener('click',()=>{
    if (active<2) chapter(active+1);
    else jump(prices.offsetTop);
  });
  all('a[href^="#"]').forEach(link=>link.addEventListener('click',event=>{
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const hash = link.getAttribute('href');
    if ($('#menu').open) $('#menu').close();
    if (hash==='#prices') select(active===1?1:0);
    const target = $(hash);
    const maxY = document.documentElement.scrollHeight-innerHeight;
    const y = Math.min(maxY, target.getBoundingClientRect().top+scrollY);
    jump(y,Math.min(1.3,.55+Math.abs(y-scrollY)/3600));
    target.setAttribute('tabindex','-1');
    target.focus({preventScroll:true});
  }));
})();
