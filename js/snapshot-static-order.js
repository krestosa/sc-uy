/* Local-only schedule, header count and elapsed-time states. No network requests. */
(function(w,d){
'use strict';
const limit=20*60*1000, timeKey=k=>'sc-uy-order-time:'+k;
function timestamp(k,n){
  try{if(!n){sessionStorage.removeItem(timeKey(k));return 0;}let t=Number(sessionStorage.getItem(timeKey(k)));if(!Number.isFinite(t)||t<=0){t=Date.now();sessionStorage.setItem(timeKey(k),String(t));}return t;}catch(_){return Date.now();}
}
function stale(k,n){return !!n&&Date.now()-timestamp(k,n)>=limit;}
function refresh(k){try{sessionStorage.setItem(timeKey(k),String(Date.now()));}catch(_){}}
const scopes=['carta-delivery-carrasco.html','carta-delivery-punta-carretas.html'];
const prefix='sushiclub-carrito-local:';
const controllers=new Map();
let button=null,badge=null,summary=null;
const scopeOf=x=>typeof x==='string'&&scopes.includes(x.replace(prefix,'').replace('pedidos-online-','carta-delivery-'))?x.replace(prefix,'').replace('pedidos-online-','carta-delivery-'):null;
function safeGet(storage,key){try{return w[storage].getItem(key);}catch(_){return null;}}
function active(){
  const selected=safeGet('sessionStorage','sc-uy-active-order');
  const current=scopeOf(location.pathname.split('/').pop());
  const last=scopeOf(safeGet('localStorage','sc-uy-checkout-route'));
  const orders=[];
  for(const scope of new Set([current,scopeOf(selected),last,...scopes].filter(Boolean))){
    const key=prefix+scope,raw=w.SushiCartStore?.read(key);
    let cart;try{cart=JSON.parse(raw||'{}');}catch(_){continue;}
    const catalog=w.SushiCheckoutProducts?.[scope]||{};
    const lines=Object.entries(cart||{}).filter(([id,q])=>Object.hasOwn(catalog,id)&&Number.isInteger(q)&&q>0&&q<=99).map(([id,q])=>({id,q,...catalog[id]}));
    const count=lines.reduce((n,l)=>n+l.q,0);
    if(count)orders.push({scope,key,raw,lines,count,total:lines.reduce((n,l)=>n+l.price*l.q,0)});
  }
  if(selected===''){
    let reset;try{reset=JSON.parse(safeGet('sessionStorage','sc-uy-order-reset-state')||'null');}catch(_){}
    return reset?orders.find(o=>o.raw!==reset[o.scope.replace('carta-delivery-','pedidos-online-')])||null:null;
  }
  return orders[0]||null;
}
const money=n=>'$'+n.toLocaleString('es-UY');
function make(tag,cls,text){const x=d.createElement(tag);if(cls)x.className=cls;if(text!==undefined)x.textContent=text;return x;}
function refreshSummary(order){
  if(!summary)return;
  const list=summary.querySelector('[data-global-cart-lines]');list.replaceChildren();
  const previous=summary.querySelector('.n-carrito__contexto');if(previous)previous.remove();
  if(order)list.before(cartContext(contextForScope(order.scope),order.scope.includes('punta-carretas')?'Punta Carretas':'Carrasco',e=>changeFromPaper(summary,e)));
  for(const l of order?.lines||[]){const li=make('li','n-carrito__linea'),info=make('div','n-carrito__linea-info');info.append(make('p','n-carrito__nombre',l.name),make('p','n-carrito__precio',money(l.price*l.q)+' · '+l.q+' u.'));li.append(info);list.append(li);}
  summary.querySelector('[data-global-cart-total]').textContent=money(order?.total||0);
  summary.querySelector('[data-global-cart-empty]').hidden=!!order;
  const route=order?.scope.replace('carta-delivery-','pedidos-online-');
  const back=summary.querySelector('[data-global-cart-back]'),checkout=summary.querySelector('[data-global-cart-checkout]');
  back.href=route||'pedir-online.html';checkout.href=route?'finalizar-pedido.html?origen='+encodeURIComponent(route):'pedir-online.html';checkout.hidden=!order;
}
function openSummary(order){
  if(!summary){
    summary=make('div','n-modal');summary.id='nGlobalCart';summary.inert=true;summary.setAttribute('role','dialog');summary.setAttribute('aria-modal','true');summary.setAttribute('aria-hidden','true');summary.setAttribute('aria-labelledby','nGlobalCartT');
    summary.innerHTML='<div class="n-modal__caja"><button type="button" class="n-modal__cerrar" data-n-cerrar aria-label="Cerrar mi pedido"><img src="gfx/negra/cerrar.svg" alt=""></button><h2 class="n-titulo-l" id="nGlobalCartT">Mi pedido</h2><p class="n-sub" data-global-cart-empty hidden>Tu carrito está vacío.</p><ul class="n-carrito__lista" data-global-cart-lines></ul><dl class="n-carrito__resumen"><div class="n-carrito__total"><dt>Total</dt><dd data-global-cart-total>$0</dd></div></dl><div class="n-modal__pie"><a class="n-btn n-btn--borde" data-global-cart-back>Seguir agregando</a><a class="n-btn n-btn--azul" data-global-cart-checkout>Finalizar pedido</a></div></div>';
    d.body.append(summary);
  }
  summary.dataset.orderKey=order?.key||'';
  refreshSummary(order);w.NegraModal?.abrir(summary);
}
function updateHeader(){
  if(!button)return;
  const order=active(),n=order?.count||0;
  button.hidden=!n;badge.textContent=String(n);button.setAttribute('aria-label','Ver mi pedido: '+n+(n===1?' producto':' productos'));
  if(summary?.classList.contains('is-abierto'))refreshSummary(order);
}
function cartGlyph(){const t=d.createElement("template");t.innerHTML="<svg aria-hidden=\"true\" focusable=\"false\" xmlns=\"http://www.w3.org/2000/svg\" width=\"24\" height=\"24\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"><circle cx=\"9\" cy=\"21\" r=\"1\"/><circle cx=\"20\" cy=\"21\" r=\"1\"/><path d=\"M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6\"/></svg>";return t.content.firstElementChild;}
function initHeader(){
  if(button)return;
  const parent=d.querySelector('.n-header__der');if(!parent)return;
  button=make('button','n-header__icono n-header__cart-local');button.type='button';button.hidden=true;button.setAttribute('aria-label','Ver mi pedido');button.setAttribute('aria-haspopup','dialog');
  const img=cartGlyph();
  badge=make('span','n-header__badge n-numeric-badge');badge.id='nBadgeCarrito';button.append(img,badge);parent.insertBefore(button,parent.querySelector('.n-header__hamburguesa'));
  button.addEventListener('click',()=>{const order=active();if(!order)return;const open=controllers.get(order.scope);if(open)open(button);else openSummary(order);});
  updateHeader();
}
// Resolve the local cart while the header is still being parsed, before its first paint.
function mountHeader(){
  const demo=d.body?.classList.contains("pedidos-online")&&["cart-info","order-info"].includes(new URL(location.href).searchParams.get("demoComponente"));
  if(demo)d.body.dataset.cartDemo="";
  initHeader();
  if(demo&&!d.querySelector(".n-header__cart-preview")){
    const parent=d.querySelector(".n-header__der");if(!parent)return;
    const preview=make("button","n-header__icono n-header__cart-preview");preview.type="button";preview.setAttribute("aria-label","Ver mi pedido: 2 productos");
    const img=cartGlyph();preview.append(img,make("span","n-header__badge n-numeric-badge","2"));parent.insertBefore(preview,parent.querySelector(".n-header__hamburguesa"));
  }
  if(/^(?:pedidos-online|carta-delivery)-(?:carrasco|punta-carretas)\.html$/.test(location.pathname.split("/").pop()))mountBar();
}
// Paint the real branch-specific cart before parsing the long catalogue.
function mountBar(){
  const scope=scopeOf(location.pathname.split('/').pop());if(!scope||d.querySelector('.n-barra-pedido'))return;
  const demo=d.body?.classList.contains('pedidos-online')&&['cart-info','order-info'].includes(new URL(location.href).searchParams.get('demoComponente'));
  const catalog=w.SushiCheckoutProducts?.[scope]||{};
  let stored={};try{stored=demo?{[Object.hasOwn(catalog,'1343')?'1343':Object.keys(catalog)[0]]:2}:JSON.parse(w.SushiCartStore?.read(prefix+scope)||'{}')||{};}catch(_){}
  let n=0,total=0;for(const [id,qty] of Object.entries(stored)){const q=Number(qty);if(Object.hasOwn(catalog,id)&&Number.isInteger(q)&&q>0&&q<100){n+=q;total+=q*catalog[id].price;}}
  const bar=make('button','n-barra-pedido');bar.type='button';bar.dataset.action='open';bar.dataset.cartBoot='';bar.hidden=!n;
  const count=make('span','n-barra-pedido__cant n-numeric-badge');count.append(make('span','',String(n)));
  bar.append(count,make('span','n-barra-pedido__texto','Ver mi pedido'),make('span','n-barra-pedido__total',money(total)));
  bar.addEventListener('click',()=>{if(bar.hasAttribute('data-cart-boot'))bar.dataset.bootOpen='true';},{once:true});
  d.body.append(bar);d.documentElement.classList.toggle('n-con-pedido',n>0);
}
function header(open,key){
  const scope=scopeOf(key);if(scope)controllers.set(scope,open);
  initHeader();return {get button(){return button;},update:updateHeader};
}
if(d.readyState==='loading')d.addEventListener('DOMContentLoaded',initHeader,{once:true});else initHeader();
for(const event of ['storage','pageshow','sushi:cart-change','sushi:order-reset'])w.addEventListener(event,()=>{updateHeader();queueMicrotask(updateHeader);});
d.addEventListener('visibilitychange',()=>{if(!d.hidden)updateHeader();});
const resetDialogState=event=>{
  const scope=scopeOf(event.detail?.key||event.key);
  if(!scope)return;
  let empty=false;
  try{const raw=w.SushiCartStore.read(scope);empty=!Object.values(JSON.parse(raw||'{}')).some(n=>Number.isInteger(n)&&n>0);}catch(_){}
  if(!empty&&event.type!=='sushi:order-reset')return;
  const name=scope.includes('punta-carretas')?'punta-carretas':'carrasco';
  try{for(const k of ['wpp','profile'])sessionStorage.removeItem('sc-uy-static-checkout:'+name+':'+k);}catch(_){}
};
for(const name of ['storage','sushi:cart-change','sushi:order-reset'])w.addEventListener(name,resetDialogState);
w.addEventListener('sushi:order-reset',event=>{
  if(summary?.classList.contains('is-abierto')&&summary.dataset.orderKey===event.detail?.key)w.NegraModal?.cerrar(summary);
  const info=d.getElementById('nCartDeliveryInfo');
  if(info?.classList.contains('is-abierto'))w.NegraModal?.cerrar(info);
});


// One delivery context and one detail renderer for drawer, summary and resume.
function orderDetails(ctx,branch){
  const mode=ctx?(ctx.modo===2?'Delivery':'Take Away'):'Entrega';
  const local=branch==='Punta Carretas'?{address:'447 esq. Joaquin Núñez, Punta Carretas',phone:'092 572495'}:branch==='Carrasco'?{address:'Calle Arocena 1601',phone:'2601 5177'}:{};
  const when=ctx?[ctx.fecha,ctx.turno==='TM'?'Mediodía':ctx.turno==='TN'?'Noche':''].filter(Boolean).join(' · '):'';
  const details=make('dl','n-cart-delivery-info__details');
  function datum(label,value,wide=false){
    if(!value)return;
    const row=make('div','n-cart-delivery-info__row'+(wide?' n-cart-delivery-info__row--wide':''));
    row.append(make('dt','',label),make('dd','',value));details.append(row);
  }
  if(ctx){datum('Modalidad',mode);datum('Día y turno',when);}
  datum('Sucursal',branch);datum('Teléfono',local.phone);
  datum('Dirección del local',local.address,true);
  if(ctx?.modo===2)datum('Domicilio de entrega',ctx.domicilio,true);
  return details;
}
function changeFromPaper(paper,e){
  e.preventDefault();
  const keyboard=w.NegraMotionInput?.isKeyboard(e);
  const trigger=button||d.querySelector('.n-header__cart-local');
  w.NegraModal.cerrar(paper);
  w.NegraPedido.abrir('pedir-online.html',trigger,keyboard);
}
function cartContext(ctx,branch,onChange,closeLabel){
  const mode=ctx?(ctx.modo===2?'Delivery':'Take Away'):'Entrega';
  const block=make('section','n-carrito__bloque n-carrito__contexto');
  const compact=make('div','n-cart-context__compact');
  const info=make('button','n-cart-mode-button');info.type='button';info.setAttribute('aria-label',mode+': información de entrega');info.setAttribute('aria-haspopup','dialog');
  const svg=d.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','17');svg.setAttribute('height','17');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.6');svg.setAttribute('stroke-linecap','round');svg.setAttribute('aria-hidden','true');
  for(const [tag,attrs] of [['circle',{cx:12,cy:12,r:9}],['path',{d:'M12 11v5M12 8h.01'}]]){const shape=d.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))shape.setAttribute(k,v);svg.append(shape);}
  info.append(svg,make('span','',mode));compact.append(info);block.append(compact);
  if(onChange){const change=make('button','n-btn n-btn--texto n-cart-change-button','Cambiar datos');change.type='button';change.addEventListener('click',onChange);compact.append(change);}
  info.addEventListener('click',e=>{
    let m=d.getElementById('nCartDeliveryInfo');
    if(!m){
      m=make('div','n-modal n-cart-delivery-info');m.id='nCartDeliveryInfo';m.inert=true;m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-hidden','true');m.setAttribute('aria-labelledby','nCartDeliveryInfoT');
      m.innerHTML='<div class="n-modal__caja"><button type="button" class="n-modal__cerrar" data-n-cerrar aria-label="Cerrar información"><img src="gfx/negra/cerrar.svg" alt=""></button><h2 class="n-titulo-l" id="nCartDeliveryInfoT">Información de entrega</h2><dl class="n-cart-delivery-info__details"></dl><div class="n-modal__pie"></div></div>';
      d.body.append(m);
    }
    m.querySelector('dl').replaceWith(orderDetails(ctx,branch));
    const foot=m.querySelector('.n-modal__pie');foot.replaceChildren();
    if(onChange){const change=make('button','n-btn n-btn--borde','Cambiar datos');change.type='button';change.addEventListener('click',ev=>{w.NegraModal.cerrar(m);onChange(ev);});foot.append(change);}
    const close=make('button','n-btn n-btn--azul',closeLabel||'Volver al pedido');close.type='button';close.setAttribute('data-n-cerrar','');foot.append(close);
    w.NegraModal.abrir(m,w.NegraMotionInput?.isKeyboard(e));
  });
  return block;
}
function contextForScope(scope){
  const route=scope.replace('carta-delivery-','pedidos-online-');
  try{
    const saved=JSON.parse(sessionStorage.getItem('sc-uy-order-context:'+route)||'null');
    const pending=JSON.parse(sessionStorage.getItem('sc-uy-order-handoff')||'null');
    const checkout=JSON.parse(sessionStorage.getItem('sc-uy-checkout-handoff')||'null');
    const ctx=scopeOf(pending?.scope)===scope?pending:saved||(scopeOf(checkout?.route)===scope?checkout.context:null);
    return ctx&&[1,2].includes(ctx.modo)&&['TM','TN'].includes(ctx.turno)&&ctx.fecha?ctx:null;
  }catch(_){return null;}
}
function warning(onRefresh){
  const p=d.createElement('p');p.className='n-aviso n-pedido-aviso';p.hidden=true;p.append(d.createTextNode('Tu pedido lleva más de 20 minutos abierto: puede haber cambiado el stock o la demora del local. '));
  const b=d.createElement('button');b.type='button';b.className='n-btn n-btn--texto n-pedido-aviso__btn';b.textContent='Actualizar';b.addEventListener('click',onRefresh);p.append(b);return p;
}
function hours(ctx){
  if(!ctx)return [];
  // Snapshot fixture: mediodía from captured Carrasco; night is a static UI fixture.
  const start=ctx.turno==='TN'?19*60:12*60+30,end=ctx.turno==='TN'?23*60:16*60;
  const fmt=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  const out=[];for(let m=start;m<=end;m+=30)out.push({value:fmt(m)+':00',label:fmt(m)+' a '+fmt(m+30)});return out;
}
w.SushiStaticOrder={timestamp,stale,refresh,header,mountHeader,mountBar,warning,hours,cartContext,orderDetails,changeFromPaper};
})(window,document);
