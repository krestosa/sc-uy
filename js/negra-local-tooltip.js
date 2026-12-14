/* Informacion de locales: tooltip anclado, transiciones reversibles. */
(function () {
  'use strict';
  var current=null, pinned=false, pending=0, frame=0, corridor=null;
  var hover=window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  function clearPending(){clearTimeout(pending);pending=0;}
  function panelFor(button){return document.getElementById(button.getAttribute('aria-controls'));}
  function close(instant){
    clearPending();
    if(!current)return;
    var button=current,tip=panelFor(button);
    current=null;pinned=false;corridor=null;
    tip.toggleAttribute('data-instant',!!instant);
    tip.removeAttribute('data-open');
    tip.setAttribute('aria-hidden','true');
    button.setAttribute('aria-expanded','false');
  }
  function position(){
    if(!current)return false;
    var t=current.getBoundingClientRect(),tip=panelFor(current),margin=12,gap=9;
    if(t.bottom<0||t.top>innerHeight){close(true);return false;}
    var width=tip.offsetWidth,height=tip.offsetHeight;
    var center=t.left+t.width/2;
    var left=Math.max(margin,Math.min(innerWidth-width-margin,center-width/2));
    var above=t.top-margin-gap,below=innerHeight-t.bottom-margin-gap;
    var side=above>=height||above>=below?'above':'below';
    var top=side==='above'?t.top-height-gap:t.bottom+gap;
    tip.dataset.side=side;
    tip.style.left=left+'px';
    tip.style.top=Math.max(margin,Math.min(innerHeight-height-margin,top))+'px';
    tip.style.setProperty('--n-tooltip-arrow',Math.max(12,Math.min(width-12,center-left))+'px');
    // The empty space between the trigger and its tooltip belongs to the interaction.
    var y=parseFloat(tip.style.top);
    corridor={left:Math.min(t.left,left),right:Math.max(t.right,left+width),top:Math.min(t.top,y),bottom:Math.max(t.bottom,y+height)};
    return true;
  }
  function open(button,keep,instant){
    clearPending();
    if(current===button){pinned=keep||pinned;return;}
    close(instant);current=button;pinned=keep;
    var tip=panelFor(button);
    tip.toggleAttribute('data-instant',!!instant);
    // Mount once, measure the untransformed box, then transition from its current state.
    // Do not hide/unmount during exit: CSS can reverse from its interpolated value.
    tip.hidden=false;
    if(!position())return;
    if(!instant&&!reduced.matches)void getComputedStyle(tip).opacity;
    tip.setAttribute('data-open','');
    tip.setAttribute('aria-hidden','false');
    button.setAttribute('aria-expanded','true');
  }
  function scheduleClose(){
    clearPending();
    if(!pinned)pending=setTimeout(function(){close(false);},180);
  }
  function reposition(){
    if(!current||frame)return;
    frame=requestAnimationFrame(function(){frame=0;position();});
  }
  document.querySelectorAll('[data-n-local-tooltip]').forEach(function(button){
    var tip=panelFor(button);
    tip.setAttribute('aria-hidden','true');
    button.addEventListener('click',function(e){
      var instant=e.detail===0;
      if(current===button&&pinned){close(instant);return;}
      open(button,true,instant);
    });
    button.addEventListener('pointerenter',function(e){
      if(!hover.matches||e.pointerType!=='mouse')return;
      clearPending();
      if(pinned)return;
      if(current){open(button,false,false);return;}
      pending=setTimeout(function(){open(button,false,false);},160);
    });
    button.addEventListener('pointerleave',function(e){
      var row=button.closest('.n-local__accesos');
      if(!current){clearPending();return;}
      if(row&&row.contains(e.relatedTarget)){clearPending();return;}
      scheduleClose();
    });
    tip.addEventListener('pointerenter',clearPending);
    tip.addEventListener('pointerleave',scheduleClose);
  });
  document.querySelectorAll('.n-local__accesos').forEach(function(row){
    // Gaps belong to the hover group, but actions without a tooltip do not.
    row.querySelectorAll('a[href],button').forEach(function(action){
      if(action.hasAttribute('data-n-local-tooltip'))return;
      action.addEventListener('pointerenter',function(e){
        if(hover.matches&&e.pointerType==='mouse')close(false);
      });
    });
    row.addEventListener('pointerenter',function(){if(current&&row.contains(current))clearPending();});
    row.addEventListener('pointerleave',function(){if(current&&row.contains(current))scheduleClose();});
  });
  document.addEventListener('pointermove',function(e){
    if(!current||pinned||!hover.matches||e.pointerType!=='mouse')return;
    var row=current.closest('.n-local__accesos'),tip=panelFor(current);
    var inside=(row&&row.contains(e.target))||tip.contains(e.target)||(corridor&&e.clientX>=corridor.left&&e.clientX<=corridor.right&&e.clientY>=corridor.top&&e.clientY<=corridor.bottom);
    if(inside)clearPending();else if(!pending)scheduleClose();
  },{passive:true});
  document.addEventListener('pointerdown',function(e){
    clearPending();
    if(current&&!current.contains(e.target)&&!panelFor(current).contains(e.target))close(false);
  },true);
  document.addEventListener('focusin',function(e){
    if(current&&!current.contains(e.target)&&!panelFor(current).contains(e.target))close(true);
  });
  document.addEventListener('keydown',function(e){
    if(e.key==='Escape'){clearPending();if(current){e.preventDefault();close(true);}}
  });
  window.addEventListener('scroll',reposition,{passive:true});
  window.addEventListener('resize',reposition,{passive:true});
})();
