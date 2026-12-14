/* Resolve typography once, before the first visible render. */
(function(document,window){
  'use strict';
  var root=document.documentElement,fonts=document.fonts;
  if(!fonts||typeof fonts.load!=='function')return;
  var settled=false,started=false,timer;
  root.setAttribute('data-n-font','pending');
  function finish(state){
    if(settled)return;
    settled=true;clearTimeout(timer);
    document.removeEventListener('load',stylesheet,true);
    root.setAttribute('data-n-font',state);
  }
  function load(){
    if(started||settled)return;
    started=true;
    Promise.all([
      fonts.load('400 16px "Acumin Pro"'),
      fonts.load('600 16px "Acumin Pro"'),
      fonts.load('400 16px "Acumin UI"'),
      fonts.load('600 16px "Acumin UI"')
    ]).then(function(results){
      finish(results.every(function(faces){return faces.length>0&&faces.every(function(face){return face.status==='loaded';});})?'ready':'fallback');
    },function(){finish('fallback');});
  }
  function stylesheet(event){
    var link=event.target;
    if(link&&link.tagName==='LINK'&&/\/css\/negra\.css(?:[?#].*)?$/.test(link.href))load();
  }
  // The stylesheet is render-blocking. Resolve at its load event rather
  // than waiting for images, remote libraries or other page initialization.
  document.addEventListener('load',stylesheet,true);
  document.addEventListener('DOMContentLoaded',load,{once:true});
  timer=window.setTimeout(function(){finish('fallback');},300);
})(document,window);
