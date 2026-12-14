/* Shared paper interaction for all native dialogs: elastic gesture and optional error footer. */
(function(window,document){
  'use strict';
  function attach(root){
    var box=root.querySelector('.n-modal__caja');
    if(!box || root.dataset.paperReady)return function(){};
    root.dataset.paperReady='1';
    var plainTitle=box.querySelector(':scope > .n-titulo-l');
    if(plainTitle)plainTitle.classList.add('n-paper-title');
    // Keep the original live alert node and its selector; reserve the same
    // footer space on every step, even when the alert is empty.
    root.querySelectorAll('.n-paso--organizado, .proto-step').forEach(function(step){
      var footer=document.createElement('div');
      footer.className='n-paper-error';
      var alert=step.querySelector('[data-error]');
      var content=step.querySelector('.n-paso__contenido,.proto-content');
      if(!content)return;
      // The guest action belongs to the form body, not the navigation grid.
      var guest=step.querySelector('[data-accion="invitado"]');
      if(guest && !content.contains(guest)){
        guest.classList.remove('proto-next','proto-back');
        guest.classList.add('n-btn--bloque');
        content.append(guest);
      }
      if(alert){footer.append(alert);content.append(footer);}
      step.classList.add('n-paper-errors');
    });
    var life=new AbortController(),signal=life.signal;
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    // Gestures belong exclusively to the mobile bottom-sheet layout, not centered tablet/desktop dialogs.
    var mobile=window.matchMedia('(max-width: 600px)');
    // Invisible, full-width header hit area. Its height stops before form
    // content, and the native close button remains above it.
    var hit=document.createElement('div');
    hit.className='n-paper-drag-zone';
    hit.setAttribute('aria-hidden','true');
    box.append(hit);
    var extension=document.createElement('div');
    extension.className='n-paper-extension';
    extension.setAttribute('aria-hidden','true');
    root.insertBefore(extension,box);
    var hitFrame=0;
    function updateHit(){
      hitFrame=0;
      if(!mobile.matches){hit.style.height='0px';return;}
      if(root.classList.contains('n-product-paper')){
        var productScroll=box.querySelector('.n-product-paper__scroll');
        hit.style.height=productScroll&&productScroll.scrollTop<=1?'44px':'0px';
        return;
      }
      var step=root.querySelector('.n-paso:not([hidden]):not([inert])');
      var title=step?step.querySelector('.n-paso__titulo'):plainTitle;
      var content=title&&(title.closest('.n-paso__contenido,.proto-content')||box);
      if(!title||!content||content.scrollTop>1||!title.getClientRects().length){
        hit.style.height='0px';return;
      }
      var bounds=box.getBoundingClientRect(),heading=title.getBoundingClientRect();
      var bottom=Math.min(bounds.top+72,heading.bottom+12);
      // Keep the band out of every following element, including the
      // first label and any form that moves upward in a short viewport.
      for(var sibling=title.nextElementSibling;sibling;sibling=sibling.nextElementSibling){
        if(sibling!==hit&&sibling.getClientRects().length&&getComputedStyle(sibling).visibility!=='hidden'){
          bottom=Math.min(bottom,sibling.getBoundingClientRect().top);
        }
      }
      hit.style.height=Math.max(0,Math.floor(bottom-bounds.top-1))+'px';
    }
    function scheduleHit(){
      if(mobile.matches&&!hitFrame)hitFrame=requestAnimationFrame(updateHit);
    }
    var hitResize=new ResizeObserver(scheduleHit);
    hitResize.observe(box);
    box.querySelectorAll('.n-paso__titulo,.n-paso__contenido,.proto-content').forEach(function(e){hitResize.observe(e);});
    var hitMutation=new MutationObserver(scheduleHit);
    hitMutation.observe(root,{subtree:true,attributes:true,attributeFilter:['hidden','inert'],childList:true});
    root.addEventListener('scroll',scheduleHit,{capture:true,passive:true,signal:signal});
    window.addEventListener('resize',scheduleHit,{signal:signal});
    scheduleHit();
    var id=null,origin=0,start=0,y=0,velocity=0,last=0,frame=0,captured=null;
    var originX=0,axis=null,dy=0,closing=false,closeAnimation=null,rawVelocity=0,lastRaw=0,downTravel=0,dragKnee=0,dragRange=0;
    function paint(value){
      y=value;
      box.style.translate='0px '+value.toFixed(3)+'px';
      // Keep the bottom sheet opaque below the moving edge without resizing its layout.
      extension.style.transform='scaleY('+(Math.max(0,-value+1)/100).toFixed(5)+')';
    }
    function rest(){
      y=0;
      box.style.removeProperty('translate');
      extension.style.removeProperty('transform');
    }
    function stop(){
      if(frame)cancelAnimationFrame(frame);
      frame=0;
    }
    function reset(){
      stop();
      if(closeAnimation){closeAnimation.cancel();closeAnimation=null;}closing=false;
      var target=captured,pointer=id;
      id=null;captured=null;velocity=0;
      if(target && pointer!==null && target.hasPointerCapture(pointer))target.releasePointerCapture(pointer);
      box.classList.remove('n-paper-dragging');
      axis=null;
      rest();
      if(root.hasAttribute('data-paper-gesture-exit')){
        root.removeAttribute('data-paper-gesture-exit');
        if(root.classList.contains('is-abierto')&&!root.hasAttribute('data-paper-dismissed'))syncBackground();
      }
    }
    function settle(){
      stop();
      if(reduced.matches || !root.isConnected || root.inert){rest();return;}
      var prev=performance.now(),v=velocity;
      function tick(now){
        if(!root.isConnected || root.inert || !root.classList.contains('is-abierto')){reset();return;}
        var dt=Math.min(.032,Math.max(.001,(now-prev)/1000));prev=now;
        // Integrate a damped spring in small substeps; velocity in px/s.
        var value=y;
        for(var t=0;t<dt;){
          var h=Math.min(.008,dt-t);
          v+=(-380*value-28*v)*h;
          value+=v*h;t+=h;
        }
        paint(value);
        if(Math.abs(value)<.25 && Math.abs(v)<4){frame=0;velocity=0;rest();}
        else frame=requestAnimationFrame(tick);
      }
      frame=requestAnimationFrame(tick);
    }
    function dismiss(){
      var close=root.querySelector('.n-modal__cerrar');
      if(!close){settle();return;}
      closing=true;
      var finish=function(){
        root.setAttribute('data-paper-dismissed','');
        if(closeAnimation){closeAnimation.cancel();closeAnimation=null;}
        if(!root.isConnected)return;
        if(root.querySelector('.proto-viewport')){
          root.classList.remove('is-abierto');root.inert=true;root.setAttribute('aria-hidden','true');root.hidden=true;reset();
        }else{close.click();}
        closing=false;
      };
      if(reduced.matches||!box.animate){finish();return;}
      root.setAttribute('data-paper-gesture-exit','');
      syncBackground(root,true);
      var distance=Math.max(y,root.getBoundingClientRect().bottom-box.getBoundingClientRect().top+y+8);
      closeAnimation=box.animate([{translate:'0px '+y+'px'},{translate:'0px '+distance+'px'}],{duration:parseFloat(getComputedStyle(root).getPropertyValue('--n-paper-dismiss-duration')),easing:getComputedStyle(root).getPropertyValue('--n-ease-out').trim(),fill:'forwards'});
      closeAnimation.onfinish=finish;
    }
    function begin(e){
      if(!mobile.matches || closing || id!==null || !e.isPrimary || e.button!==0 || root.inert ||
         !root.classList.contains('is-abierto') || root.getAttribute('aria-busy')==='true')return;
      if(e.target.closest('button,a,input,select,textarea,label,[contenteditable], [role=button]'))return;
      if(e.target.closest('[data-error],.n-paper-error,.n-entrada__mapa,.n-opciones__scroll'))return;
      var handle=e.target.closest('.n-paso__titulo,.n-paper-title,.n-paper-drag-zone');
      if(!handle && !(e.target===box && e.clientY-box.getBoundingClientRect().top<48))return;
      stop();
      id=e.pointerId;captured=handle||box;origin=e.clientY;originX=e.clientX;start=y;last=e.timeStamp;velocity=0;rawVelocity=0;lastRaw=0;axis=null;dy=0;
      // Freeze geometry once per gesture; no layout reads during pointermove.
      // The final 20% is the magnetic zone, relative to this paper's exit distance.
      downTravel=Math.max(1,root.getBoundingClientRect().bottom-box.getBoundingClientRect().top+y);
      dragKnee=downTravel*.8;
      dragRange=downTravel-dragKnee;
      // Invert the resistance for a regrab of a returning sheet, so the first
      // move starts exactly at its current visible position.
      if(y<0)start=y/Math.max(.001,1-Math.abs(y)/68);
      else if(y>dragKnee)start=dragKnee+(y-dragKnee)/Math.max(.001,1-(y-dragKnee)/dragRange);
      // Capture only after directional intent is established. Native scrolling remains available.
    }
    function move(e){
      if(e.pointerId!==id)return;
      var raw=e.clientY-origin,horizontal=e.clientX-originX;
      if(!axis){
        if(Math.max(Math.abs(raw),Math.abs(horizontal))<8)return;
        if(Math.abs(horizontal)>Math.abs(raw)*1.25){reset();return;}
        if(Math.abs(raw)<=Math.abs(horizontal)*1.25)return;
        axis='y';
        captured.setPointerCapture(id);
        box.classList.add('n-paper-dragging');
      }
      dy=raw;
      var target=start+raw, next;
      if(target<0){
        // Keep the established upward elastic limit.
        next=target/(1+Math.abs(target)/68);
      }else if(target<=dragKnee){
        next=target;
      }else{
        // Unit slope at the knee, progressively approaching zero at the edge.
        // Asymptotic resistance keeps a small part visible until release.
        var excess=target-dragKnee;
        next=dragKnee+excess/(1+excess/dragRange);
      }
      var elapsed=Math.max(1,e.timeStamp-last);
      velocity=Math.max(-1200,Math.min(1200,(next-y)*1000/elapsed));
      rawVelocity=(raw-lastRaw)/elapsed;lastRaw=raw;
      last=e.timeStamp;paint(next);
      e.preventDefault();
    }
    function end(e){
      if(e.pointerId!==id)return;
      if(e.type!=='pointerup'||e.timeStamp-last>90)velocity=0;
      var target=captured,pointer=id;
      // Distance or a deliberate downward flick; tiny taps and upward reversals never dismiss.
      var flick=e.timeStamp-last<=90 && dy>=100 && rawVelocity>.55;
      var dismissing=axis==='y'&&e.type==='pointerup'&&(dy>=140||flick);
      id=null;captured=null;axis=null;
      box.classList.remove('n-paper-dragging');
      if(target&&target.hasPointerCapture(pointer))target.releasePointerCapture(pointer);
      if(dismissing)dismiss();else settle();
    }
    box.addEventListener('pointerdown',begin,{signal:signal});
    window.addEventListener('pointermove',move,{signal:signal,passive:false});
    ['pointerup','pointercancel','lostpointercapture'].forEach(function(name){window.addEventListener(name,end,{signal:signal});});
    window.addEventListener('resize',reset,{signal:signal});
    mobile.addEventListener('change',function(){
      reset();
      if(hitFrame){cancelAnimationFrame(hitFrame);hitFrame=0;}
      if(mobile.matches)scheduleHit();else hit.style.height='0px';
    },{signal:signal});
    reduced.addEventListener('change',reset,{signal:signal});
    root.addEventListener('negra:cerrado',reset,{signal:signal});
    root.addEventListener('negra:abierto',function(){
      reset();root.removeAttribute('data-paper-dismissed');scheduleHit();
    },{signal:signal});
    return function(){
      reset();life.abort();hitResize.disconnect();hitMutation.disconnect();
      if(hitFrame)cancelAnimationFrame(hitFrame);
      hit.remove();extension.remove();delete root.dataset.paperReady;
    };
  }
  // Select background branches only on lifecycle changes, never in a drag.
  // A nested form dialog must remain in its own form and outside every filter.
  var blurred=new Set(), images=new Set(), releaseLayer=null, releaseAnimation=null;
  var releaseDirection=null;
  function clearRelease(){
    if(releaseAnimation){releaseAnimation.cancel();releaseAnimation=null;}
    if(releaseLayer){releaseLayer.remove();releaseLayer=null;}
    releaseDirection=null;
  }
  function animateRelease(target,duration,easing,initial){
    var from=releaseLayer?parseFloat(getComputedStyle(releaseLayer).opacity):initial;
    if(releaseAnimation){releaseAnimation.cancel();releaseAnimation=null;}
    if(!releaseLayer){
      releaseLayer=document.createElement('div');
      releaseLayer.className='n-paper-release-layer';
      releaseLayer.setAttribute('aria-hidden','true');
      document.body.appendChild(releaseLayer);
    }
    releaseDirection=target;
    var layer=releaseLayer;
    var animation=layer.animate([{opacity:from},{opacity:target}],
      {duration:Math.max(0,duration),easing:easing,fill:'both'});
    releaseAnimation=animation;
    animation.onfinish=function(){
      if(releaseAnimation!==animation)return;
      // Swap to the regular blurred branches only at full opacity on reopen.
      // On close the branches remain sharp after the temporary layer is removed.
      if(target===1){
        blurred.forEach(function(n){n.classList.remove('n-paper-releasing');});
        images.forEach(function(n){n.classList.remove('n-paper-releasing');});
      }
      clearRelease();
    };
  }
  function syncBackground(exiting,gesture,timing){
    var active=Array.from(document.querySelectorAll('.n-modal.is-abierto,.n-modal[data-paper-closing]'));
    var next=new Set(), nextImages=new Set();
    var live=active.some(function(m){return m.classList.contains('is-abierto')&&!m.hasAttribute('data-paper-gesture-exit');});
    var reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var touch=window.matchMedia('(max-width:600px),(pointer:coarse)').matches;
    if(!active.length||reduced||!touch)clearRelease();
    else if(exiting&&!live){
      var style=timing?null:getComputedStyle(exiting);
      var duration=exiting.hasAttribute('data-paper-keyboard-open')||exiting.hasAttribute('data-paper-dismissed')?0:
        timing?timing.duration:parseFloat(style.getPropertyValue(gesture?'--n-paper-dismiss-duration':'--n-paper-close-duration'))*parseFloat(style.getPropertyValue('--n-paper-blur-fraction'));
      if(duration>0&&releaseDirection!==0)animateRelease(0,duration,timing?timing.easing:style.getPropertyValue('--n-paper-blur-ease').trim(),1);
      else if(!(duration>0))clearRelease();
    }else if(live&&releaseLayer&&releaseDirection!==1){
      var opened=active.find(function(m){return m.classList.contains('is-abierto')&&!m.hasAttribute('data-paper-gesture-exit');});
      if(opened.hasAttribute('data-paper-keyboard-open'))clearRelease();
      else animateRelease(1,parseFloat(getComputedStyle(opened).getPropertyValue('--n-paper-open-duration'))*0.452184,
        getComputedStyle(opened).getPropertyValue('--n-paper-blur-ease').trim(),0);
    }
    function walk(node){
      if(node.matches('.n-modal,script,style,link,template,[hidden]'))return;
      if(active.some(function(m){return node.contains(m);})){
        if(node.matches('.n-entrada__fondo'))nextImages.add(node);
        Array.from(node.children).forEach(walk);
      }else next.add(node);
    }
    if(active.length)Array.from(document.body.children).forEach(function(node){
      if(node.matches('main,.n-header,.n-main,.n-footer,.n-hero,.n-form-legacy,.n-entrada__fondo'))walk(node);
    });
    function update(previous,current,kind){
      previous.forEach(function(n){
        if(!current.has(n))n.classList.remove(kind,'n-paper-releasing');
      });
      current.forEach(function(n){
        n.classList.add(kind);
        n.classList.toggle('n-paper-releasing',!live||!!releaseLayer);
      });
    }
    update(blurred,next,'n-paper-background');
    update(images,nextImages,'n-paper-background-image');
    blurred=next;images=nextImages;
  }
  // A step slide uses one opaque content layer. Its travel follows the actual
  // content width, not the viewport/device model or a hardcoded pixel offset.
  function slideStep(root,content,direction,timing){
    if(!content||!content.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
    var distance=content.clientWidth*.12;
    if(!(distance>0))return null;
    var animation=content.animate([
      {transform:'translate3d('+((direction==='back'?-1:1)*distance)+'px,0,0)'},
      {transform:'translate3d(0,0,0)'}
    ],timing);
    animation.currentTime=0;
    return animation;
  }
  window.SushiPaper=Object.freeze({attach:attach,syncBackground:syncBackground,slideStep:slideStep});
})(window,document);
