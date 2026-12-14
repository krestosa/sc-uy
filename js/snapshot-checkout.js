(function(){
  'use strict';
  const root=document.querySelector('#nCheckout');
  if(!root)return;
  const $=(s)=>document.querySelector(s);
  const $$=(s)=>Array.from(document.querySelectorAll(s));
  const form=$('#scCheckout'),routes={
    'pedidos-online-carrasco.html':'carta-delivery-carrasco.html',
    'pedidos-online-punta-carretas.html':'carta-delivery-punta-carretas.html',
    'carta-delivery-carrasco.html':'carta-delivery-carrasco.html',
    'carta-delivery-punta-carretas.html':'carta-delivery-punta-carretas.html'
  };
  // Mobile actions stay within the form so the footer can pass them naturally.
  const actions=form.querySelector('.n-co-confirmar');
  const orderPanel=form.querySelector('.n-co-pedido');
  const mobileActions=window.matchMedia('(max-width: 767px)');
  function placeActions(){
    const parent=mobileActions.matches?form:orderPanel;
    if(actions.parentElement!==parent)parent.append(actions);
  }
  placeActions();
  mobileActions.addEventListener('change',placeActions);
  const handoff='sc-uy-checkout-handoff';
  const activeRoute='sc-uy-checkout-route';
  const keyFor=r=>'sushiclub-carrito-local:'+routes[r];
  const validRoute=r=>typeof r==='string'&&Object.hasOwn(routes,r);
  function readCart(r){
    try{
      const raw=window.SushiCartStore.read(keyFor(r));
      if(raw===null)return location.protocol==='file:'?null:{};
      const value=JSON.parse(raw);
      return value&&typeof value==='object'&&!Array.isArray(value)?value:{};
    }catch(_){return null;}
  }
  function countStored(r){return Object.values(readCart(r)||{}).some(q=>Number.isInteger(Number(q))&&Number(q)>0);}
  let data=null,lastRoute=null,referrer=null;
  try{data=JSON.parse(sessionStorage.getItem(handoff)||'null');}catch(_){}
  try{lastRoute=localStorage.getItem(activeRoute);}catch(_){}
  try{
    const u=new URL(document.referrer);
    if(u.origin===location.origin)referrer=u.pathname.split('/').pop();
  }catch(_){}
  const explicit=new URL(location.href).searchParams.get('origen');
  const fallback=['pedidos-online-carrasco.html','pedidos-online-punta-carretas.html'];
  const route=[explicit,referrer,history.state?.scCheckout?.route,data?.route,lastRoute].find(validRoute)
      ||fallback.find(countStored)||fallback[0];
  const key=keyFor(route);
  const demoComponent=new URL(location.href).searchParams.get('demoComponente');
  const componentPreview=['whatsapp','profile','coupon','suggestions','gift','checkout-info'].includes(demoComponent);
  const staticOrder=window.SushiStaticOrder;
  const branch=route.includes('punta-carretas')?'Punta Carretas':'Carrasco';
  // A handoff may supply delivery context; it is not the source of cart quantities.
  if(data?.key!==key)data=null;
  const contextKey='sc-uy-order-context:'+route.replace('carta-delivery-','pedidos-online-');
  const validContext=c=>c&&[1,2].includes(c.modo)&&['TM','TN'].includes(c.turno)&&typeof c.fecha==='string'&&c.fecha.length>0;
  let savedContext=null;
  try{savedContext=JSON.parse(sessionStorage.getItem(contextKey)||'null');}catch(_){}
  let ctx=componentPreview?{modo:new URL(location.href).searchParams.get('demoModo')==='delivery'?2:1,turno:'TM',fecha:'14/12/2026',domicilio:'Domicilio de muestra 123, Montevideo'}:validContext(data?.context)?data.context:validContext(savedContext)?savedContext:null;
  if(ctx&&!componentPreview)try{sessionStorage.setItem(contextKey,JSON.stringify(ctx));}catch(_){}
  const delivery=ctx?.modo===2;
  const catalog=window.SushiCheckoutProducts?.[routes[route]]||{};
  const lines=new Map();
  let handoffQuantities=null;
  if(data&&Array.isArray(data.lines)){
    handoffQuantities={};
    for(const l of data.lines){
      if(/^\d+$/.test(l.id)&&Number.isInteger(l.quantity)&&l.quantity>0&&l.quantity<=99)handoffQuantities[l.id]=l.quantity;
    }
  }
  function restore(){
    // An existing empty cart is authoritative: never resurrect deleted lines.
    const stored=componentPreview?{'1343':1}:readCart(route);
    const quantities=stored!==null?stored:handoffQuantities||{};
    lines.clear();
    for(const [id,raw] of Object.entries(quantities)){
      const q=Number(raw),product=catalog[id];
      if(!Object.hasOwn(catalog,id)||!product||!Number.isInteger(q)||q<1||q>99)continue;
      if(typeof product.name!=='string'||!Number.isSafeInteger(product.price)||product.price<0)continue;
      lines.set(id,{id,name:product.name,price:product.price,quantity:q});
    }
  }
  restore();
  try{history.replaceState({...history.state,scCheckout:{route}},'',location.href);}catch(_){}
  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const money=n=>'$'+n.toLocaleString('es-UY');
  const subtotal=()=>Array.from(lines.values()).reduce((a,l)=>a+l.price*l.quantity,0);
  let demoCoupon=false;
  const discount=()=>demoCoupon?Math.round(subtotal()*.10):0;
  const total=()=>subtotal()-discount();
  function save(){
    if(componentPreview)return;
    const next={};
    for(const l of lines.values())next[l.id]=l.quantity;
    const previous=readCart(route)||{};
    for(const id of Object.keys(catalog))delete previous[id];
    Object.assign(previous,next);
    try{window.SushiCartStore.write(key,JSON.stringify(previous));localStorage.setItem(activeRoute,route);}catch(_){}
    handoffQuantities={...next};
    if(data){
      data.lines=Array.from(lines.values());
      try{sessionStorage.setItem(handoff,JSON.stringify(data));}catch(_){}
    }
  }
  function back(e){
    e.preventDefault();
    if(ctx){try{sessionStorage.setItem('sc-uy-order-handoff',JSON.stringify({...ctx,scope:route}));}catch(_){}}
    location.href=route+(ctx?'?pedido=1':'');
  }
  $$('[data-co-back]').forEach(a=>{a.href=route;a.addEventListener('click',back);});
  const change=$('[data-co-change]');
  change.addEventListener('click',function(e){if(window.NegraPedido){e.preventDefault();window.NegraPedido.abrir('pedir-online.html',change,e.detail===0);}});
  function datum(icon,title,value,detail){
    const row=el('div'),dt=el('dt'),dd=el('dd','',value);
    const img=el('img');img.src='gfx/negra/'+icon+'.svg';img.alt='';
    dt.append(img,document.createTextNode(title));
    if(detail)dd.append(el('span','',detail));row.append(dt,dd);$('[data-co-context]').append(row);
  }
  $('#coEntrega').textContent=delivery?'Delivery':ctx?'Take Away':'Entrega';
  const locationDetails=branch==='Carrasco'
    ?{address:'Calle Arocena 1601',phone:'2601 5177'}
    :{address:'447 esq. Joaquin Núñez, Punta Carretas',phone:'092 572495'};
  if(delivery){
    datum('pin','Recibís en',ctx.domicilio||'');
    datum('sucursal','Local',branch,locationDetails.address);
    datum('telefono','Teléfono del local',locationDetails.phone);
  }else{
    datum('sucursal',ctx?'Retirás en':'Local',branch,locationDetails.address);
    datum('telefono','Teléfono del local',locationDetails.phone);
  }
  if(ctx){
    const today=new Intl.DateTimeFormat('es-UY',{timeZone:'America/Montevideo',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date());
    datum('calendario','Día',(ctx.fecha===today?'Hoy':ctx.fecha)+' · '+(ctx.turno==='TM'?'Mediodía':'Noche'));
    $('[data-co-hour-label]').textContent=delivery?'¿A qué hora lo recibís?':'¿A qué hora lo retirás?';
    const options=staticOrder.hours(ctx);
    $('#hora_modo').replaceChildren(...options.map(x=>{const o=el('option','',x.label);o.value=x.value;return o;}));
    $('#hora_modo').disabled=!options.length;
  }else{
    $('#hora_modo').disabled=true;
  }
  $('[data-co-card]').textContent='Se entrega solo al titular, con la tarjeta y su documento. '+(delivery?'Pagás al recibir.':'La pagás en el local al retirar.');
  $('[data-co-cash]').textContent=delivery?'Pagás al recibir.':'Pagás en el local al retirar.';
  function quantityButton(action,l){
    const b=el('button');b.type='button';b.dataset.coAction=action;b.dataset.id=l.id;
    b.setAttribute('aria-label',(action==='dec'?'Restar uno: ':'Sumar uno: ')+l.name);
    b.disabled=action==='inc'&&l.quantity===99;
    const img=el('img');img.src='gfx/negra/'+(action==='dec'?'menos':'mas')+'.svg';img.alt='';b.append(img);return b;
  }
  const confirm=form.querySelector('button[type=submit]');
  const count=()=>Array.from(lines.values()).reduce((a,l)=>a+l.quantity,0);
  const cartDialog=$('#nCheckoutCart');
  const headerCart=staticOrder.header(()=>{renderHeaderCart();window.NegraModal.abrir(cartDialog);},key);
  const warning=staticOrder.warning(()=>{if(!componentPreview)staticOrder.refresh(key);render();});
  $('.n-co-carrito').prepend(warning);
  function renderHeaderCart(){
    const target=cartDialog.querySelector('[data-checkout-cart-lines]');target.replaceChildren();
    cartDialog.querySelector('.n-carrito__contexto')?.remove();target.before(staticOrder.cartContext(ctx,branch,e=>staticOrder.changeFromPaper(cartDialog,e)));
    for(const l of lines.values()){const li=el('li','n-carrito__linea');const info=el('div','n-carrito__linea-info');info.append(el('p','n-carrito__nombre',l.name),el('p','n-carrito__precio',money(l.price*l.quantity)+' · '+l.quantity+' u.'));li.append(info);target.append(li);}
    cartDialog.querySelector('[data-checkout-cart-total]').textContent=money(total());
    cartDialog.querySelector('[data-checkout-cart-back]').href=route;
  }
  function render(focus){
    const list=$('[data-co-lines]');list.replaceChildren();
    for(const l of lines.values()){
      const li=el('li','n-carrito__linea'),info=el('div','n-carrito__linea-info'),price=el('p','n-carrito__precio'),actions=el('div','n-carrito__acciones'),step=el('div','n-stepper n-stepper--chico');
      price.append(el('span','n-precio',money(l.price*l.quantity)));info.append(el('p','n-carrito__nombre',l.name),price);
      step.append(quantityButton('dec',l),el('span','n-stepper__valor',String(l.quantity)),quantityButton('inc',l));actions.append(step);li.append(info,actions);list.append(li);
    }
    $$('[data-co-total]').forEach(x=>x.textContent=money(total()));
    $('[data-co-subtotal]').textContent=money(subtotal());
    $('[data-co-demo-discount]').textContent='−'+money(discount());
    $$('[data-co-coupon-row]').forEach(x=>x.hidden=!demoCoupon);
    $('[data-n-abrir="nModalCupon"]').textContent=demoCoupon?'Código aplicado':'Tengo un código';
    if(!$('#nMontoEfectivo').value)$('#nMontoEfectivo').placeholder=String(total());
    form.hidden=!lines.size;$('[data-co-empty]').hidden=!!lines.size;
    if(!componentPreview){staticOrder.timestamp(key,count());headerCart?.update(count());}renderHeaderCart();
    const late=!componentPreview&&staticOrder.stale(key,count());warning.hidden=!late;confirm.textContent=late?'Actualizar pedido':'Confirmar pedido';confirm.disabled=!late&&$('#hora_modo').disabled;
    if(focus){const b=$$('[data-co-action]').find(b=>b.dataset.id===focus.id&&b.dataset.coAction===focus.action);(b||$('[data-co-back]')).focus({preventScroll:true});}
  }
  form.addEventListener('click',e=>{
    const b=e.target.closest('[data-co-action]');if(!b||b.disabled)return;
    const l=lines.get(b.dataset.id);if(!l)return;
    l.quantity=Math.max(0,Math.min(99,l.quantity+(b.dataset.coAction==='inc'?1:-1)));
    if(!l.quantity)lines.delete(l.id);save();render({id:l.id,action:b.dataset.coAction});
  });
  form.addEventListener('change',e=>{
    if(e.target.name!=='medio_pago')return;
    const cash=e.target.value==='cash';$('[data-n-efectivo]').hidden=!cash;$('#nMontoEfectivo').disabled=!cash;if(cash&&!$('#nMontoEfectivo').value)$('#nMontoEfectivo').placeholder=String(total());
  });
  // Real confirmation and code validation are not available in the static prototype.
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(!componentPreview&&staticOrder.stale(key,count())){staticOrder.refresh(key);render();return;}
    if(!lines.size||!form.reportValidity())return;
    // Guest checkout continues to the original data-entry screen locally.
    // No order, payment, or personal information is submitted.
    if(componentPreview)return;
    const proceed=gift=>{
      try{sessionStorage.setItem('sc-uy-static-gift:'+key,JSON.stringify(gift?{id:gift.id,name:gift.name}:null));}catch(_){}
      location.href='datos-pedido.html?r=1&origen='+encodeURIComponent(route);
    };
    if(total()>=800&&window.SushiOrderOffers){window.SushiOrderOffers.openGift({finish:proceed});return;}
    proceed(null);
  });
  const couponForm=$('#scCoupon'),couponInput=$('#cupon'),couponStatus=$('[data-co-coupon-status]'),couponButton=couponForm.querySelector('button[type=submit]');
  let couponTimer=0,couponVersion=0;
  function couponFeedback(message,kind){couponStatus.textContent=message;couponStatus.hidden=!message;couponStatus.dataset.kind=kind||'';}
  function couponBusy(busy){couponButton.disabled=busy;couponInput.readOnly=busy;couponForm.setAttribute('aria-busy',String(busy));couponButton.textContent=busy?'Validando…':'Aplicar';}
  couponForm.addEventListener('submit',e=>{
    e.preventDefault();if(couponButton.disabled)return;
    const code=couponInput.value.trim().toUpperCase();
    if(!code){couponFeedback('Ingresá un código promocional.','error');return;}
    const version=++couponVersion;couponFeedback('','');couponBusy(true);
    couponTimer=setTimeout(()=>{
      if(version!==couponVersion)return;
      couponBusy(false);couponInput.value='';
      if(code!=='DEMO10'){couponFeedback('El código ingresado no es válido en esta demostración.','error');return;}
      demoCoupon=true;render();couponFeedback('Código de demostración aplicado.','success');couponButton.textContent='Código aplicado';couponButton.disabled=true;
    },350);
  });
  $('#nModalCupon').addEventListener('negra:cerrado',()=>{clearTimeout(couponTimer);couponVersion++;couponBusy(false);couponInput.value='';couponFeedback('','');});
  couponInput.addEventListener('input',()=>{couponFeedback('','');if(couponForm.getAttribute('aria-busy')!=='true')couponBusy(false);});
  $('[data-co-remove-coupon]').addEventListener('click',()=>{demoCoupon=false;couponBusy(false);couponFeedback('','');render();});
  confirm.addEventListener('click',e=>{if(!componentPreview&&staticOrder.stale(key,count())){e.preventDefault();staticOrder.refresh(key);render();}});
  if(!componentPreview)setInterval(()=>{if(warning.hidden===staticOrder.stale(key,count()))render();},15000);

  window.addEventListener('sushi:order-reset',e=>{
    if(componentPreview||e.detail?.key!==key)return;
    if(cartDialog.classList.contains('is-abierto'))window.NegraModal.cerrar(cartDialog);
    ctx=null;data=null;handoffQuantities=null;demoCoupon=false;
    restore();render();
  });
  window.addEventListener('storage',e=>{if(e.key===key||e.key===null){restore();render();}});
  window.addEventListener('pageshow',e=>{if(e.persisted){restore();render();}});
  render();
  if(componentPreview){
    document.querySelectorAll(".n-header,.n-footer").forEach(x=>x.inert=true);
    $$("[data-co-back], [data-co-change], [data-checkout-cart-back]").forEach(x=>{x.removeAttribute("href");x.addEventListener("click",e=>{e.preventDefault();e.stopImmediatePropagation();},true);});
    const feedback=el('p','n-aviso');feedback.hidden=true;feedback.id='nComponentFeedback';root.querySelector('.n-contenedor').prepend(feedback);
    const done=text=>{feedback.textContent=text;feedback.hidden=false;};
    window.SushiComponentPreview={open(){
      if(demoComponent==='coupon')window.NegraModal.abrir($('#nModalCupon'));
      if(demoComponent==='suggestions')window.SushiOrderOffers.openSuggestions({products:catalog,add:id=>{const old=lines.get(id);lines.set(id,{id,...catalog[id],quantity:(old?.quantity||0)+1});render();return true;},remove:id=>{const l=lines.get(id);if(!l)return false;if(--l.quantity===0)lines.delete(id);render();return true;},finish:()=>done('Demostración de productos sugeridos completada.')});
      if(demoComponent==='gift')window.SushiOrderOffers.openGift({finish:g=>done(g?'Obsequio seleccionado: '+g.name:'Continuaste sin obsequio.')});
    }};
    if(['coupon','suggestions','gift'].includes(demoComponent))window.SushiComponentPreview.open();
  }
})();
