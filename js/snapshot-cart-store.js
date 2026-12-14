/* Single cart storage contract for the local mirror.
   file: storage behavior differs across browsers; mirror only product IDs
   and quantities in the tab's session, never personal or delivery data. */
(function(w){
  'use strict';
  const prefix='sushiclub-carrito-local:';
  const scopes=new Set(['carta-delivery-carrasco.html','carta-delivery-punta-carretas.html']);
  function key(value){
    const scope=String(value||'').replace(prefix,'').replace('pedidos-online-','carta-delivery-');
    return scopes.has(scope)?prefix+scope:null;
  }
  const tabKey=k=>'sc-uy-cart-mirror:'+k;
  function get(storage,k){
    try{return w[storage].getItem(k);}catch(_){return null;}
  }
  function put(storage,k,value){
    try{w[storage].setItem(k,value);return true;}catch(_){return false;}
  }
  function read(value){
    const k=key(value);if(!k)return null;
    const local=get('localStorage',k);
    if(location.protocol!=='file:')return local;
    const mirror=get('sessionStorage',tabKey(k));
    if(mirror!==null)return mirror; // includes an explicit empty cart
    if(local!==null)put('sessionStorage',tabKey(k),local);
    return local;
  }
  function write(value,raw){
    const k=key(value);if(!k)return false;
    const local=put('localStorage',k,raw);
    const mirror=location.protocol==='file:'&&put('sessionStorage',tabKey(k),raw);
    if(local||mirror)w.dispatchEvent(new CustomEvent("sushi:cart-change",{detail:{key:k}}));
    return local||mirror;
  }
  w.SushiCartStore=Object.freeze({read,write,key});
})(window);
