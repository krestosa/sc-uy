/* Adaptación de funcionalidades sin cambiar el HTML ni CSS originales.
   Reusa los fragmentos .n-prod-modal y los estilos n-carrito/n-barra-pedido del sitio. */
(function (window, document) {
  'use strict';
  var cards = document.querySelectorAll('.n-carta .n-prod__link');
  if (!cards.length) { return; }
  var delivery=!!document.querySelector('.n-catalogo--delivery');
  var productPaper=null,productScroll=null,pendingProduct=false,fragmentScript=null;
  var fragmentCache=new Map();
  function fragment(href){
    if(fragmentCache.has(href))return Promise.resolve(fragmentCache.get(href));
    var source=new URL(href,location.href);
    if(!/^productos\/(resto|delivery)\/[\w.%!-]+\.html$/i.test(href)||source.origin!==location.origin)return Promise.reject(new Error('Ficha inválida'));
    var load;
    if(location.protocol==='file:'){
      if(!fragmentScript)fragmentScript=new Promise(function(resolve,reject){
        var script=document.createElement('script');script.src='js/snapshot-original-modals.js';
        script.onload=resolve;script.onerror=function(){fragmentScript=null;script.remove();reject(new Error('Ficha no disponible'));};document.head.append(script);
      });
      load=fragmentScript.then(function(){return window.SushiCapturedModals?.[href]||'';});
    }else{
      var controller=new AbortController(),timer=setTimeout(function(){controller.abort();},10000);
      load=fetch(source,{credentials:'same-origin',signal:controller.signal}).then(function(r){
        if(!r.ok||new URL(r.url||source.href).origin!==location.origin)throw new Error('Ficha no disponible');
        return r.text();
      }).finally(function(){clearTimeout(timer);});
    }
    return load.then(function(html){
      if(!html)throw new Error('Ficha no disponible');
      var parsed=new DOMParser().parseFromString(html,'text/html'),node=parsed.querySelector('.n-prod-modal');
      if(!node)throw new Error('Ficha inválida');
      node.querySelectorAll('script,iframe').forEach(function(e){e.remove();});
      var result=node.outerHTML;
      fragmentCache.set(href,result);if(fragmentCache.size>32)fragmentCache.delete(fragmentCache.keys().next().value);
      return result;
    });
  }
  var products = Object.create(null), details = new Map();
  Array.prototype.forEach.call(cards, function (a) {
    var idField = a.querySelector('.producto-id');
    var title = a.querySelector('.n-prod__nombre');
    var price = a.querySelector('.n-precio');
    if (!idField || !title) return;
    var key=a.getAttribute('href');
    details.set(key,{id:String(idField.value),name:title.textContent.trim(),href:key,trigger:a,reason:a.closest(".n-prod")?.dataset.orderIneligible||""});
    if (!delivery || !price || a.closest('.is-sin-stock,[data-order-ineligible]')) { return; }
    var id = String(idField.value || '').trim();
    var digits=(price.textContent||'').replace(/[^0-9]/g,'');
    var value=digits?Number(digits):NaN;
    // Only zero-price items explicitly observed in the original order catalogue.
    var free=/(?:pedidos-online|carta-delivery)-carrasco\.html$/.test(location.pathname)&&['636','610','614'].includes(id);
    if (!/^\d+$/.test(id) || !(value > 0 || value===0&&free) || !Number.isSafeInteger(value)) { return; }
    products[id] = {
      id: id,
      name: title.textContent.trim(),
      price: value,
      href: a.getAttribute('href'),
      trigger: a
    };
  });

  // Read-only Restó uses the identical paper lifecycle, never a cart API or drawer.
  if(!delivery){document.addEventListener('click',productClick,true);return;}
  var orderGrid=document.querySelector('.n-order-grid');
  // The original shop uses a plus affordance within the card's existing link.
  // Clicking it opens the same product Paper; no nested interactive controls.
  if(orderGrid){
    Array.from(cards).forEach(function(a){
      var id=a.querySelector('.producto-id')?.value;
      var pie=a.querySelector('.n-prod__pie');
      if(!products[id]||!pie||pie.querySelector('.n-prod__mas'))return;
      var plus=document.createElement('span');
      plus.className='n-prod__mas';plus.setAttribute('aria-hidden','true');
      var icon=document.createElement('img');icon.src='data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIyNCIgaGVpZ2h0PSIyNCIgdmlld0JveD0iMCAwIDI0IDI0IiBmaWxsPSJub25lIiBzdHJva2U9IiMwMDAwMDAiIHN0cm9rZS13aWR0aD0iMS44IiBzdHJva2UtbGluZWNhcD0icm91bmQiIHN0cm9rZS1saW5lam9pbj0icm91bmQiPjxwYXRoIGQ9Ik0xMiA1djE0TTUgMTJoMTQiLz48L3N2Zz4K';icon.alt='';
      plus.append(icon);pie.append(plus);
    });
  }
  var KEY = 'sushiclub-carrito-local:' + (orderGrid?.dataset.cartScope || window.location.pathname.split('/').pop());
  var cart = Object.create(null);
  var previewComponent=new URL(location.href).searchParams.get('demoComponente');
  var cartPreview=['cart-info','order-info'].includes(previewComponent);
  if(cartPreview)document.body.dataset.cartDemo='';
  var epoch = window.crypto.randomUUID ? window.crypto.randomUUID() : String(Date.now()) + ':' + Math.random();
  var revision = 0;
  var receipts = new Map();
  try {
    var stored = cartPreview?{[products['1343']?'1343':Object.keys(products)[0]]:2}:JSON.parse(window.SushiCartStore.read(KEY) || '{}');
    Object.keys(stored).forEach(function (id) {
      var n = Number(stored[id]);
      if (products[id] && Number.isInteger(n) && n > 0 && n < 100) { cart[id] = n; }
    });
  } catch (_) {}
  function money(n) { return '$' + n.toLocaleString('es-UY'); }
  function count() {
    return Object.keys(cart).reduce(function (n, id) { return n + cart[id]; }, 0);
  }
  function total() {
    return Object.keys(cart).reduce(function (n, id) {
      return n + cart[id] * products[id].price;
    }, 0);
  }
  function save() {
    revision++;
    if(cartPreview){refreshBar();return;}
    try {
      window.SushiCartStore.write(KEY, JSON.stringify(cart));
      window.localStorage.setItem('sc-uy-checkout-route',location.pathname.split('/').pop());
      window.sessionStorage.setItem('sc-uy-active-order',location.pathname.split('/').pop().replace('carta-delivery-','pedidos-online-'));
    } catch (_) {}
    refreshBar();
  }
  function el(tag, cls, value) {
    var e = document.createElement(tag);
    if (cls) { e.className = cls; }
    if (value !== undefined) { e.textContent = value; }
    return e;
  }
  function control(cls, label, action, id) {
    var b = el('button', cls, label);
    b.type = 'button';
    if (action) { b.dataset.action = action; }
    if (id) { b.dataset.id = id; }
    return b;
  }

  /* Se usan las clases y jerarquías que ya están definidas en negra.css. */
  var bar=document.querySelector('.n-barra-pedido[data-cart-boot]');
  var bootOpen=bar?.dataset.bootOpen==='true';
  if(bar){delete bar.dataset.cartBoot;delete bar.dataset.bootOpen;}
  else{
    bar=control('n-barra-pedido','','open');
    var bootCount=el('span','n-barra-pedido__cant n-numeric-badge');bootCount.append(el('span'));
    bar.append(bootCount,el('span','n-barra-pedido__texto','Ver mi pedido'),el('span','n-barra-pedido__total'));bar.hidden=true;document.body.appendChild(bar);
  }
  var barCount=bar.querySelector('.n-barra-pedido__cant'),barCountValue=barCount.firstElementChild;
  var barText=bar.querySelector('.n-barra-pedido__texto'),barTotal=bar.querySelector('.n-barra-pedido__total');
  var staticOrder=window.SushiStaticOrder;
  var headerCart=staticOrder&&!cartPreview?staticOrder.header(openCart,KEY):null;

  var backdrop = el('div', 'n-carrito__fondo');
  var drawer = el('aside', 'n-carrito');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  drawer.setAttribute('aria-labelledby', 'sc-carrito-title');
  drawer.setAttribute('tabindex', '-1');
  drawer.id = 'nCarrito';
  drawer.setAttribute('aria-hidden', 'true');
  drawer.inert = true;
  var inner = el('div', 'n-carrito__inner');
  var head = el('div', 'n-carrito__cab');
  var title = el('h2', 'n-carrito__titulo', 'Mi pedido');
  title.id = 'sc-carrito-title';
  var closer = control('n-carrito__quitar', '', 'close');
  closer.setAttribute('aria-label', 'Cerrar mi pedido');
  var closeImage = el('img');
  closeImage.src = 'gfx/negra/cerrar.svg';
  closeImage.alt = '';
  closer.appendChild(closeImage);
  head.appendChild(title);
  head.appendChild(closer);
  var content = el('div', 'n-carrito__cuerpo');
  var footer = el('div', 'n-carrito__pie');
  inner.appendChild(head);
  inner.appendChild(content);
  inner.appendChild(footer);
  drawer.appendChild(inner);
  document.body.appendChild(backdrop);
  document.body.appendChild(drawer);
  var lastFocus = null, lastScroll = null;
  var orderContext=cartPreview?{modo:new URL(location.href).searchParams.get('demoModo')==='delivery'?2:1,fecha:'14/12/2026',turno:'TM',domicilio:new URL(location.href).searchParams.get('demoModo')==='delivery'?'Domicilio de muestra 123, Montevideo':''}:null;
  // Keep delivery details scoped to this branch and browser tab across navigation.
  if(!cartPreview)try {
    var routeScope=location.pathname.split('/').pop().replace('carta-delivery-','pedidos-online-');
    var contextKey='sc-uy-order-context:'+routeScope;
    var validContext=function(c){return c&&[1,2].includes(c.modo)&&['TM','TN'].includes(c.turno)&&typeof c.fecha==='string'&&c.fecha.length>0;};
    var pending=JSON.parse(sessionStorage.getItem('sc-uy-order-handoff')||'null');
    if(validContext(pending)&&pending.scope?.replace('carta-delivery-','pedidos-online-')===routeScope){
      orderContext=pending;
      sessionStorage.setItem(contextKey,JSON.stringify(pending));
      sessionStorage.setItem('sc-uy-active-order',routeScope);
      sessionStorage.removeItem('sc-uy-order-handoff');
    }else{
      var saved=JSON.parse(sessionStorage.getItem(contextKey)||'null');
      var checkout=JSON.parse(sessionStorage.getItem('sc-uy-checkout-handoff')||'null');
      if(validContext(saved))orderContext=saved;
      else if(checkout?.key===KEY&&validContext(checkout.context))orderContext=checkout.context;
      if(orderContext)sessionStorage.setItem(contextKey,JSON.stringify(orderContext));
    }
  }catch(_){}
  var branch=orderGrid?.dataset.orderBranch||document.querySelector('.n-selector-local [aria-current=page]')?.textContent.trim()||'Sucursal';
  if(orderGrid){
    bar.setAttribute('data-order-cart','');
    if(cartPreview){
      var actions=document.querySelector('#nHeader .n-header__der');
      if(actions){
        var demoCart=actions.querySelector('.n-header__cart-preview');
        if(!demoCart){demoCart=el('button','n-header__icono n-header__cart-preview');demoCart.type='button';demoCart.setAttribute('aria-label','Ver mi pedido: '+count()+' productos');
        var image=el('img');image.src='gfx/negra/carrito.svg';image.alt='';var badge=el('span','n-header__badge n-numeric-badge',String(count()));demoCart.append(image,badge);
        actions.insertBefore(demoCart,actions.querySelector('#nHamburguesa'));}
        demoCart.addEventListener('click',function(){openCart(demoCart);});
      }
    }
  }
  function isolateCart(open){
    window.NegraModal.setExternalLayer(open?drawer:null);
  }
  function changeOrderData(e){
    e.preventDefault();
    if(cartPreview){location.href='pedir-online.html?demoComponente=order-change';return;}
    var keyboard=window.NegraMotionInput.isKeyboard(e);closeCart(true);window.NegraPedido.abrir('pedir-online.html',document.activeElement,keyboard);
  }
  function contextBlock(){return staticOrder.cartContext(orderContext,branch,changeOrderData);}

  var cartCloseTimer=0;
  function openCart(trigger) {
    var reversing=!!cartCloseTimer;
    clearTimeout(cartCloseTimer);cartCloseTimer=0;
    if (!drawer.classList.contains('is-abierto')&&!reversing) { lastFocus = trigger && trigger.nodeType === 1 ? trigger : document.activeElement; lastScroll = productScroll || [window.scrollX, window.scrollY]; }
    renderCart();
    drawer.classList.add('is-abierto');
    backdrop.classList.add('is-visible');
    document.documentElement.classList.add('n-carrito-abierto');
    drawer.inert = false;
    drawer.setAttribute("aria-hidden", "false");
    isolateCart(true);
    drawer.focus({ preventScroll: true });
  }
  function finishCartClose() {
    clearTimeout(cartCloseTimer);cartCloseTimer=0;
    if(drawer.classList.contains('is-abierto'))return;
    document.documentElement.classList.remove('n-carrito-abierto');
    isolateCart(false);
    var target = lastFocus && lastFocus.isConnected && lastFocus.getClientRects().length ? lastFocus : (!bar.hidden ? bar : cards[0]);
    if (target && target.focus) { target.focus({ preventScroll: true }); }
    if (lastScroll&&(Math.abs(window.scrollX-lastScroll[0])>.5||Math.abs(window.scrollY-lastScroll[1])>.5))window.scrollTo({left:lastScroll[0],top:lastScroll[1],behavior:"instant"});
    lastFocus=null;lastScroll=null;productScroll=null;
  }
  function closeCart(immediate) {
    if(!drawer.classList.contains('is-abierto')&&!cartCloseTimer)return;
    var duration=parseFloat(getComputedStyle(drawer).transitionDuration)*1000;
    drawer.classList.remove('is-abierto');
    drawer.setAttribute('aria-hidden','true');
    drawer.inert=true;
    backdrop.classList.remove('is-visible');
    clearTimeout(cartCloseTimer);
    if(immediate===true||!duration||window.matchMedia('(prefers-reduced-motion: reduce)').matches){finishCartClose();return;}
    // Keep the background isolated while the visible drawer is moving.
    cartCloseTimer=setTimeout(finishCartClose,duration+34);
  }
  drawer.addEventListener('transitionend',function(e){
    if(cartCloseTimer&&e.target===drawer&&e.propertyName==='transform'&&!drawer.classList.contains('is-abierto'))finishCartClose();
  });
  var feedbackTimer=0;
  function refreshBar() {
    var n = count(), changed = barCountValue.textContent !== String(n) && !bar.hidden;
    bar.hidden = !n;
    document.documentElement.classList.toggle('n-con-pedido', n > 0);
    barCountValue.textContent = String(n);
    barTotal.textContent = money(total());
    if(headerCart)headerCart.update(n);
    if(cartPreview){var demoCart=document.querySelector('.n-header__cart-preview');if(demoCart){demoCart.hidden=!n;demoCart.querySelector('.n-header__badge').textContent=String(n);demoCart.setAttribute('aria-label','Ver mi pedido: '+n+' productos');}}
    if(staticOrder&&!cartPreview)staticOrder.timestamp(KEY,n);
    if(changed && n){
      clearTimeout(feedbackTimer);
      barCount.classList.add('n-cart-feedback');
      feedbackTimer=setTimeout(function(){barCount.classList.remove('n-cart-feedback');},100);
    }
  }
  function quantityButton(label, direction, id) {
    var btn = control('', '', direction, id);
    var icon=el('img');icon.src='gfx/negra/'+(direction==='inc'?'mas':'menos')+'.svg';icon.alt='';btn.append(icon);
    btn.setAttribute('aria-label', (direction === 'inc' ? 'Agregar ' : 'Quitar ') + products[id].name);
    if (direction === 'inc') { updateIncrement(btn, id); }
    return btn;
  }
  function updateIncrement(btn, id) {
    if (cart[id] >= 99) {
      btn.setAttribute('aria-disabled', 'true');
      btn.setAttribute('aria-label', 'Cantidad máxima de 99: ' + products[id].name);
      btn.title = 'Cantidad máxima de 99';
    } else {
      btn.removeAttribute('aria-disabled');
      btn.removeAttribute('title');
      btn.setAttribute('aria-label', 'Agregar ' + products[id].name);
    }
  }
  function renderLine(id) {
    var product = products[id], qty = cart[id];
    var li = el('li', 'n-carrito__linea');
    li.dataset.productId = id;
    var info = el('div', 'n-carrito__linea-info');
    info.appendChild(el('p', 'n-carrito__nombre', product.name));
    var prices = el('p', 'n-carrito__precio');
    prices.appendChild(el('span', 'n-precio', money(product.price * qty)));
    info.appendChild(prices);
    li.appendChild(info);
    var actions = el('div', 'n-carrito__acciones');
    var stepper = el('div', 'n-stepper n-stepper--chico');
    stepper.appendChild(quantityButton('−', 'dec', id));
    var qtyLabel=el('span','n-stepper__valor',String(qty));qtyLabel.setAttribute('aria-live','polite');stepper.append(qtyLabel);
    stepper.appendChild(quantityButton('+', 'inc', id));
    actions.appendChild(stepper);
    li.appendChild(actions);
    return li;
  }
  function finishCheckout(){
    if(!count())return;
    var route=location.pathname.split('/').pop();
    if(!['pedidos-online-carrasco.html','pedidos-online-punta-carretas.html','carta-delivery-carrasco.html','carta-delivery-punta-carretas.html'].includes(route))return;
    try{
      sessionStorage.setItem('sc-uy-checkout-handoff',JSON.stringify({route:route,branch:branch,key:KEY,context:orderContext,lines:Object.keys(cart).map(function(id){return {id:id,name:products[id].name,price:products[id].price,quantity:cart[id]};})}));
    }catch(_){}
    try{localStorage.setItem('sc-uy-checkout-route',route);}catch(_){}
    location.href='finalizar-pedido.html?origen='+encodeURIComponent(route);
  }
  function goCheckout(){
    if(!count())return;
    var offers=window.SushiOrderOffers;
    if(!orderGrid||!offers||!offers.candidates(products).length){finishCheckout();return;}
    closeCart(true);
    offers.openSuggestions({products:products,add:function(id){if((cart[id]||0)>=99)return false;adjust(id,1);return true;},remove:function(id){if(!cart[id])return false;adjust(id,-1);return true;},finish:finishCheckout});
  }
  function renderCart() {
    title.textContent='Mi pedido';
    var active = document.activeElement;
    var action = drawer.contains(active) && active.dataset.action;
    var id = action && active.dataset.id;
    var scroll = content.scrollTop;
    content.replaceChildren();
    footer.replaceChildren();
    var keys = Object.keys(cart);
    // Reuse the exact same controls as the other cart papers.
    var modeButton=head.querySelector('.n-cart-mode-button');
    var contextSignature=JSON.stringify([orderContext,branch]);
    if(!modeButton||modeButton.dataset.contextSignature!==contextSignature){
      var restoreFocus=modeButton===document.activeElement;
      modeButton?.remove();head.querySelector('.n-cart-change-button')?.remove();
      var context=contextBlock();
      modeButton=context.querySelector('.n-cart-mode-button');
      modeButton.dataset.contextSignature=contextSignature;
      head.append(modeButton,context.querySelector('.n-cart-change-button'));
      if(restoreFocus)modeButton.focus({preventScroll:true});
    }
    if(!cartPreview&&staticOrder&&keys.length){var warning=staticOrder.warning(function(){staticOrder.refresh(KEY);renderCart();});warning.hidden=!staticOrder.stale(KEY,count());content.append(warning);}
    drawer.classList.toggle('is-vacio',!keys.length);
    if (keys.length) {
      var block = el('div', 'n-carrito__bloque');
      var list = el('ul', 'n-carrito__lista');
      list.setAttribute('aria-label','Productos');
      keys.forEach(function (id) { list.appendChild(renderLine(id)); });
      block.appendChild(list);
      content.appendChild(block);
    } else {
      var empty = el('div', 'n-carrito__vacio');
      empty.appendChild(el('h3', 'n-titulo-m', 'Tu carrito está vacío'));
      empty.appendChild(el('p','','Elegí los productos que quieras agregar.'));
      empty.appendChild(control('n-btn n-btn--azul n-btn--grande', 'Volver a la carta', 'continue'));
      content.appendChild(empty);
    }
    footer.hidden = !keys.length;
    if (!keys.length) { content.scrollTop = 0; if (action && id) content.querySelector('[data-action=continue]').focus({preventScroll:true}); return; }
    var dl = el('dl', 'n-carrito__resumen');
    var row = el('div', 'n-carrito__total');
    row.appendChild(el('dt', '', 'Total'));
    row.appendChild(el('dd', '', money(total())));
    dl.appendChild(row);
    footer.append(dl,el('p','n-carrito__pago',orderContext?.modo===2?'Pagás al recibir, con tarjeta o en efectivo.':orderContext?.modo===1?'Pagás al retirar, con tarjeta o en efectivo.':'Pagás al recibir o al retirar, con tarjeta o en efectivo.'));
    var footerActions=el('div','n-carrito__acciones-pie');
    footerActions.append(
      control('n-btn n-btn--borde n-btn--grande','Seguir agregando','continue'),
      control('n-btn n-btn--azul n-btn--grande','Finalizar pedido','checkout')
    );
    footer.append(footerActions);
    if(!cartPreview&&staticOrder&&staticOrder.stale(KEY,count()))footerActions.querySelector('[data-action=checkout]').textContent='Actualizar pedido';
    content.scrollTop = scroll;
    if (action && id) {
      var replacement = Array.prototype.find.call(content.querySelectorAll('button[data-id]'), function (btn) { return btn.dataset.action === action && btn.dataset.id === id; });
      (replacement || closer).focus({ preventScroll: true });
    }
  }
  function adjust(id, delta) {
    if (!products[id]) { return; }
    var next = Math.max(0, Math.min(99, (cart[id] || 0) + delta));
    if (next === (cart[id] || 0)) { return; }
    if (next) { cart[id] = next; } else { delete cart[id]; }
    save();
    if (!drawer.classList.contains('is-abierto')) { return; }
    var line = content.querySelector('[data-product-id="' + id + '"]');
    if (next && line) {
      line.querySelector('.n-stepper__valor').textContent = String(next);
      line.querySelector('.n-precio').textContent = money(products[id].price * next);
      updateIncrement(line.querySelector('[data-action=inc]'), id);
      footer.querySelector('dd').textContent = money(total());
    } else {
      renderCart();
    }
  }
  var toastTimer=0,toastHideTimer=0;
  function showAdded(){
    var toast=document.querySelector('.n-toast[data-local-toast]');
    if(!toast){
      toast=el('div','n-toast');toast.dataset.localToast='';
      toast.setAttribute('role','status');
      toast.setAttribute('aria-atomic','true');
      toast.append(el('span','n-toast__mensaje'));document.body.append(toast);
    }
    toast.firstElementChild.textContent='Sumado a tu pedido · '+money(total());
    clearTimeout(toastTimer);clearTimeout(toastHideTimer);
    toast.hidden=false;
    requestAnimationFrame(function(){toast.classList.add('is-visible');});
    toastTimer=setTimeout(function(){toast.classList.remove('is-visible');toastHideTimer=setTimeout(function(){toast.hidden=true;},250);},3200);
  }
  function add(id,quantity) {
    if (!products[id]) { return; }
    adjust(id,quantity||1);
    if(orderGrid){
      if(productPaper&&productPaper.classList.contains('is-abierto'))window.NegraModal.cerrar(productPaper);
      showAdded();return;
    }
    // Transfer the visible layer in one turn. No Fancybox measuring or
    // second backdrop animation during the transition.
    if(productPaper&&productPaper.classList.contains('is-abierto')){
      productPaper.setAttribute('data-paper-handoff','');
      openCart(products[id].trigger);
      window.NegraModal.cerrar(productPaper);
      drawer.focus({preventScroll:true});
    }else openCart(products[id].trigger);
  }
  function openProduct(href, keyboard) {
    var p=details.get(href);
    if(!p||productPaper||pendingProduct)return;
    pendingProduct=true;
    var initialScroll=[window.scrollX,window.scrollY];
    p.trigger.setAttribute('aria-busy','true');
    fragment(href).then(function(html){
      if(document.querySelector('.n-modal.is-abierto:not([inert]),.n-carrito.is-abierto')||!p.trigger.isConnected)return;
      productScroll=initialScroll;
      showProduct(p,html,keyboard);
    }).catch(function(){
      if(document.querySelector('.n-modal.is-abierto:not([inert]),.n-carrito.is-abierto'))return;
      productScroll=initialScroll;
      showProduct(p,'',keyboard);
    }).finally(function(){pendingProduct=false;p.trigger.removeAttribute('aria-busy');});
  }
  function showProduct(p,html,keyboard) {
    var id=p.id,template=document.createElement('template');
    template.innerHTML=html;
    var original=template.content.querySelector('.n-prod-modal');
    if(!original){
      original=el('div','n-prod-modal');
      var errorBody=el('div','n-prod-modal__cuerpo');
      errorBody.append(el('h3','n-prod-modal__nombre',p.name),el('p','n-aviso','No pudimos cargar la ficha. Cerrala y volvé a intentar.'));
      original.append(errorBody);
    }
    var paper=el('div','n-modal n-product-paper');
    paper.id='nProducto';paper.inert=true;
    paper.setAttribute('role','dialog');paper.setAttribute('aria-modal','true');
    paper.setAttribute('aria-hidden','true');paper.setAttribute('aria-labelledby','nProductoTitulo');
    var box=el('div','n-modal__caja');
    var close=control('n-modal__cerrar','','');
    close.setAttribute('data-n-cerrar','');close.setAttribute('aria-label','Cerrar producto');
    var img=el('img');img.src='gfx/negra/cerrar.svg';img.alt='';close.append(img);
    var heading=original.querySelector('.n-prod-modal__nombre');
    heading.id='nProductoTitulo';heading.classList.add('n-titulo-m');
    // Preserve the original product composition: media, details, price and action.
    var photo=original.querySelector('.n-prod-modal__foto'),body=original.querySelector('.n-prod-modal__cuerpo');
    var action=original.querySelector('.n-prod-modal__cta');
    var purchase=null;
    if(delivery&&orderGrid){
      if(action)action.remove();
      var available=!!products[id];
      if(available){
        purchase=el('div','n-prod-modal__barra n-product-paper__purchase');
        var step=el('div','n-stepper n-stepper--modal');
        var minus=control('','',''),plus=control('','',''),value=el('span','n-stepper__valor','1');
        var buy=control('n-btn n-btn--azul n-btn--grande n-prod-modal__agregar','Agregar','');
        buy.dataset.localCartProduct=id;
        value.setAttribute('aria-live','polite');
        [[minus,'menos','Restar uno'],[plus,'mas','Sumar uno']].forEach(function(pair){
          var icon=el('img');icon.src='gfx/negra/'+pair[1]+'.svg';icon.alt='';pair[0].append(icon);pair[0].setAttribute('aria-label',pair[2]);
        });
        var pricePie=body.querySelector('.n-prod-modal__pie');
        if(!pricePie){pricePie=el('div','n-prod-modal__pie');body.append(pricePie);}
        var currentPrice=pricePie.querySelector('.n-precio');
        if(!currentPrice){currentPrice=el('span','n-precio n-precio--grande');pricePie.prepend(currentPrice);}
        currentPrice.setAttribute('aria-live','polite');
        var oldPrice=pricePie.querySelector('.n-precio-viejo');
        var cardOldPrice=p.trigger.querySelector('.n-precio-viejo');
        var oldAmount=Number((cardOldPrice?.textContent||'').replace(/[^0-9]/g,''));
        if(oldAmount>products[id].price&&!oldPrice){
          oldPrice=el('span','n-precio-viejo');pricePie.append(oldPrice);
        }
        if(oldPrice&&oldAmount<=products[id].price){oldPrice.remove();oldPrice=null;}
        var quantity=1,max=Math.min(5,99-(cart[id]||0));
        function paint(){
          value.textContent=String(quantity);minus.disabled=quantity<=1;plus.disabled=quantity>=max;
          buy.disabled=max<1;buy.dataset.localCartQuantity=String(quantity);
          currentPrice.textContent=money(products[id].price*quantity);
          if(oldPrice)oldPrice.textContent=money(oldAmount*quantity);
        }
        minus.addEventListener('click',function(){quantity=Math.max(1,quantity-1);paint();});
        plus.addEventListener('click',function(){quantity=Math.min(max,quantity+1);paint();});
        step.append(minus,value,plus);purchase.append(step,buy);paint();
      }
    }else if(action&&delivery){
      var available=!!products[id];var buy=control(action.className,p.reason||(!available?'No disponible':cart[id]>=99?'Cantidad máxima':'Agregar al pedido'),'');
      if(!available&&!p.reason&&p.trigger.closest('.is-sin-stock'))buy.textContent='Sin stock';
      buy.dataset.localCartProduct=id;buy.disabled=!available||cart[id]>=99;action.replaceWith(buy);
    }else if(action){action.remove();}
    var scroll=el('div','n-product-paper__scroll');
    var hasPhoto=photo&&!photo.querySelector('.n-prod-modal__sin-foto');
    paper.classList.toggle('n-product-paper--sin-foto',!hasPhoto);
    if(hasPhoto)scroll.append(photo);
    var pie=body.querySelector('.n-prod-modal__pie');
    if(pie){
      var price=el('div','n-prod-modal__precios');
      Array.from(pie.querySelectorAll(':scope > .n-precio, :scope > .n-precio-viejo')).forEach(function(e){price.append(e);});
      if(price.childElementCount)pie.prepend(price);
    }
    scroll.append(body);box.append(scroll);if(purchase)box.append(purchase);box.append(close);
    paper.append(box);document.body.append(paper);productPaper=paper;
    var cleanup=window.SushiPaper.attach(paper);
    paper.addEventListener('negra:salida-completa',function(){
      cleanup();paper.remove();if(productPaper===paper)productPaper=null;
      if((!delivery||!drawer.classList.contains('is-abierto'))&&productScroll){if(Math.abs(window.scrollX-productScroll[0])>.5||Math.abs(window.scrollY-productScroll[1])>.5)window.scrollTo({left:productScroll[0],top:productScroll[1],behavior:'instant'});productScroll=null;}
    },{once:true});
    window.NegraModal.abrir(paper,keyboard);
    if(window.negraCarrusel)window.negraCarrusel();
    // Captured images may be decoded after insertion; don't leave them transparent.
    paper.querySelectorAll('img').forEach(function(i){if(i.complete)i.classList.add('is-cargada');else i.addEventListener('load',function(){i.classList.add('is-cargada');},{once:true});});
  }

  /* Interceptar sólo las fichas capturadas; no reemplazar la navegación de la web. */
  function productClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) { return; }
    var link = event.target.closest && event.target.closest('.n-carta .n-prod__link');
    if (link) {
      var href=link.getAttribute('href');
      if (!details.has(href) || !window.NegraModal || !window.SushiPaper) { return; }
      event.preventDefault();
      event.stopImmediatePropagation();
      openProduct(href, window.NegraMotionInput.isKeyboard(event));
      return;
    }
    var buy = event.target.closest && event.target.closest('button[data-local-cart-product]');
    if (delivery && buy && !buy.disabled && buy.closest('#nProducto.is-abierto') && products[buy.dataset.localCartProduct]) {
      event.preventDefault();
      event.stopImmediatePropagation();
      buy.disabled = true;
      add(buy.dataset.localCartProduct,Math.max(1,Math.min(5,Number(buy.dataset.localCartQuantity)||1)));
    }
  }
  document.addEventListener('click',productClick,true);
  bar.addEventListener('click',function(){openCart(bar);});
  setInterval(function(){if(drawer.classList.contains('is-abierto')&&staticOrder){var notice=content.querySelector('.n-pedido-aviso');if(notice&&notice.hidden===staticOrder.stale(KEY,count()))renderCart();}},15000);
  var reservedCartHeight=-1;
  if(window.ResizeObserver)new ResizeObserver(function(){var h=bar.hidden?0:Math.ceil(bar.getBoundingClientRect().height)+48;if(h!==reservedCartHeight){reservedCartHeight=h;document.documentElement.style.setProperty('--n-cart-reserve',h+'px');}}).observe(bar);
  closer.addEventListener('click', closeCart);
  backdrop.addEventListener('click', closeCart);
  drawer.addEventListener('click', function (event) {
    var btn = event.target.closest && event.target.closest('button[data-action]');
    if (!btn || btn.getAttribute('aria-disabled') === 'true') { return; }
    if (btn.dataset.action === 'inc') { adjust(btn.dataset.id, 1); }
    if (btn.dataset.action === 'dec') { adjust(btn.dataset.id, -1); }
    if (btn.dataset.action === 'continue') { closeCart(); }
    if (btn.dataset.action === 'checkout') { if(cartPreview)return;if(staticOrder&&staticOrder.stale(KEY,count())){staticOrder.refresh(KEY);renderCart();}else goCheckout(); }
  });
  document.addEventListener('keydown', function (event) {
    // A higher dialog owns the keyboard until it has closed.
    if (event.defaultPrevented || document.querySelector('.n-modal.is-abierto:not([inert]), .fancybox-opened') ||
        !drawer.classList.contains('is-abierto')) { return; }
    if (event.key === 'Escape') { event.preventDefault(); closeCart(true); return; }
    if (event.key === 'Tab') {
      var lista = Array.prototype.filter.call(drawer.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])'), function (el) { return el.getClientRects().length && getComputedStyle(el).visibility === 'visible'; });
      if (!lista.length) { event.preventDefault(); return; }
      var i = lista.indexOf(document.activeElement);
      if (i < 0 || (event.shiftKey && i === 0) || (!event.shiftKey && i === lista.length - 1)) {
        event.preventDefault(); (event.shiftKey ? lista[lista.length - 1] : lista[0]).focus({ preventScroll: true });
      }
    }
  });
  // Shared local cart controller; scoped to this delivery document.
  function version() { return epoch + ':' + revision; }
  function snapshot() {
    return {scope:window.location.pathname.split('/').pop(),version:version(),currency:'UYU',
      lines:Object.keys(cart).map(function(id){return {line_id:id,product_id:id,name:products[id].name,quantity:cart[id],unit_price_minor:products[id].price*100};}),
      subtotal_minor:total()*100,quantity:count(),checkout_available:false};
  }
  function fail(code,message) { return {ok:false,error:{code:code,message:message}}; }
  function modify(action,input) {
    if (!input || !['add','update','remove'].includes(action) ||
        typeof input.request_id!=='string' || !input.request_id.trim() || input.request_id.length>100 ||
        typeof input.expected_version!=='string' ||
        typeof (action==='add'?input.product_id:input.line_id)!=='string' ||
        (action!=='remove'&&(!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>99))) {
      return fail('INVALID_INPUT','Parámetros de carrito inválidos.');
    }
    var signature=JSON.stringify([action,input.product_id||input.line_id,input.quantity,input.expected_version]);
    if(receipts.has(input.request_id)){
      var previous=receipts.get(input.request_id);
      return previous.signature===signature ? structuredClone(previous.result) : fail('VERSION_CONFLICT','Identificador de solicitud ya utilizado.');
    }
    if(input.expected_version!==version())return fail('VERSION_CONFLICT','Volvé a consultar el carrito.');
    var id=action==='add'?input.product_id:input.line_id;
    if(!products[id] || (action!=='add'&&!cart[id]))return fail('NOT_FOUND','Producto o línea no disponible.');
    var next=action==='add'?(cart[id]||0)+input.quantity:action==='remove'?0:input.quantity;
    if(!Number.isSafeInteger(next)||next<0||next>99)return fail('INVALID_INPUT','Cantidad fuera de rango.');
    adjust(id,next-(cart[id]||0));
    var result={ok:true,data:snapshot()};
    receipts.set(input.request_id,{signature:signature,result:result});
    if(receipts.size>256)receipts.delete(receipts.keys().next().value);
    return structuredClone(result);
  }
  window.SushiSnapshotCart=Object.freeze({
    get:snapshot,
    modify:modify,
    review:function(expected){
      if(expected!==version())return fail('VERSION_CONFLICT','Volvé a consultar el carrito.');
      if(document.querySelector('.n-modal.is-abierto:not([inert]), .fancybox-opened'))return fail('UNAVAILABLE','Cerrá el diálogo actual antes de revisar el carrito.');
      openCart();
      return {ok:true,data:snapshot()};
    }
  });
  function reloadCart(){
    if(cartPreview)return;

    var updated=Object.create(null);
    try{
      var values=JSON.parse(window.SushiCartStore.read(KEY)||'{}');
      Object.keys(values).forEach(function(id){
        var n=values[id];if(products[id]&&Number.isInteger(n)&&n>0&&n<100)updated[id]=n;
      });
    }catch(_){}
    cart=updated;revision++;receipts.clear();refreshBar();
    if(drawer.classList.contains('is-abierto'))renderCart();
  }
  window.addEventListener('storage',function(event){if(event.key===KEY||event.key===null)reloadCart();});
  window.addEventListener('pageshow',function(event){if(event.persisted)reloadCart();});
  window.addEventListener('sushi:order-reset',function(event){
    if(event.detail?.key!==KEY)return;
    if(drawer.classList.contains('is-abierto')||cartCloseTimer)closeCart(true);
    orderContext=null;
    reloadCart();
  });
  // Local search: preserve category navigation, filter titles and descriptions.
  var catalog=document.querySelector('.n-catalogo--delivery');
  if(catalog){
    var barra=catalog.querySelector('.n-carta__cats');
    var search=barra.querySelector('.n-delivery-search'),toggle,panel,input,close,glyph,status;
    if(search){
      toggle=search.querySelector('.n-delivery-search__toggle');panel=search.querySelector('.n-delivery-search__panel');
      input=panel.querySelector('input');close=panel.querySelector('.n-delivery-search__close');glyph=search.querySelector('.n-delivery-search__glyph');
      status=document.querySelector('.n-delivery-search-status');
    }else{
    search=el('div','n-delivery-search');
    toggle=el('button','n-buscador__lupa n-delivery-search__toggle');
    toggle.type='button';toggle.setAttribute('aria-label','Buscar productos');
    toggle.setAttribute('aria-expanded','false');
    toggle.setAttribute('aria-controls','nDeliverySearchPanel');
    toggle.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
    panel=el('div','n-delivery-search__panel');
    panel.id='nDeliverySearchPanel';panel.hidden=true;
    input=el('input','n-input');
    input.type='text';input.inputMode='search';input.enterKeyHint='search';input.placeholder='Buscá un producto';input.setAttribute('aria-label','Buscar productos');input.autocomplete='off';
    close=el('button','n-delivery-search__close');
    close.type='button';close.setAttribute('aria-label','Cerrar búsqueda');
    var icon=el('img');icon.src='gfx/negra/cerrar.svg';icon.alt='';close.append(icon);
    glyph=el('span','n-delivery-search__glyph');glyph.setAttribute('aria-hidden','true');glyph.append(toggle.firstElementChild);
    panel.append(input,close);search.append(toggle,panel,glyph);
    panel.inert=true;
    status=el('p','n-delivery-search-status');status.setAttribute('role','status');status.hidden=true;
    barra.classList.add('n-carta__cats--con-busqueda');barra.prepend(search);barra.after(status);
    }
    function updateBar(){barra.dispatchEvent(new Event('n-cats-actualizar'));}
    // Animate the actual width; the rail follows without a final FLIP handoff.
    var expanded=false,motionVersion=0,finishTimer=0,searchAnimations=[];
    var compactMotion=window.matchMedia("(max-width:600px)");
    var compositeAvailable=typeof panel.animate==="function";
    var searchRadius=getComputedStyle(panel).borderTopLeftRadius;
    function syncSearchMotion(){barra.classList.toggle("is-search-composite",compactMotion.matches&&compositeAvailable);}
    syncSearchMotion();
    var reduce=window.matchMedia('(prefers-reduced-motion: reduce)');
    // Only actual Tab navigation paints the keyboard focus border. Automatic focus does not.
    var tabNavigation=false,tabReset=0;
    document.addEventListener('keydown',function(e){if(e.key==='Tab'){tabNavigation=true;clearTimeout(tabReset);tabReset=setTimeout(function(){tabNavigation=false;},0);}},true);
    input.addEventListener('focus',function(){panel.classList.toggle('is-tab-focus',tabNavigation);});
    input.addEventListener('blur',function(){panel.classList.remove('is-tab-focus');});
    input.addEventListener('pointerdown',function(){panel.classList.remove('is-tab-focus');});
    function finishSearch(version){
      if(version!==motionVersion||!barra.classList.contains('is-search-moving'))return;
      clearTimeout(finishTimer);
      barra.classList.remove('is-search-moving');
      searchAnimations.forEach(function(a){a.cancel();});searchAnimations=[];
      panel.hidden=!expanded;toggle.hidden=expanded;
      updateBar();
    }
    // Move the rail and reveal a full-size field without resizing the flex row each frame.
    function animateComposite(next,restoreFocus,version){
      var moving=barra.classList.contains('is-search-moving'),rail=barra.querySelector('.n-carta__cats-scroll');
      var target=Math.max(36,barra.clientWidth-72),delta=target-36,from=expanded?delta:0;
      if(moving&&rail){var matrix=getComputedStyle(rail).transform;if(matrix!=='none')from=new DOMMatrixReadOnly(matrix).m41;}
      var arrows=Array.from(barra.querySelectorAll('.n-cats__flecha'));
      var oldAlpha=arrows.map(function(a){return moving?parseFloat(getComputedStyle(a).opacity):expanded?0:parseFloat(getComputedStyle(a).opacity);});
      searchAnimations.forEach(function(a){a.cancel();});searchAnimations=[];
      expanded=next;search.style.setProperty('--n-search-open-width',target+'px');
      barra.classList.add('is-search-moving');
      panel.hidden=false;panel.inert=!next;panel.setAttribute('aria-hidden',String(!next));
      toggle.hidden=next||!restoreFocus;toggle.setAttribute('aria-expanded',String(next));
      search.classList.toggle('is-abierto',next);
      // On opening the existing collapsed geometry is already correct.
      if(next&&!moving)barra.dispatchEvent(new Event("n-cats-search-start"));else updateBar();
      var to=next?delta:0,easing='cubic-bezier(.2,.75,.25,1)',duration=220;
      if(!reduce.matches&&delta>0&&rail){
        var opt={duration:duration,easing:easing,fill:'both'};
        var radius=searchRadius;
        function clipPx(offset){return 'inset(0 '+Math.max(0,delta-offset)+'px 0 0 round '+radius+')';}
        searchAnimations.push(panel.animate([{clipPath:clipPx(from)},{clipPath:clipPx(to)}],opt));
        searchAnimations.push(rail.animate([{transform:'translateX('+from+'px)'},{transform:'translateX('+to+'px)'}],opt));
        arrows.forEach(function(a,i){var end=next?0:parseFloat(getComputedStyle(a).opacity);searchAnimations.push(a.animate([{opacity:oldAlpha[i]},{opacity:end}],{duration:160,easing:easing,fill:'both'}));});
      }
      if(next){tabNavigation=false;panel.classList.remove('is-tab-focus');input.focus({preventScroll:true});}
      else if(restoreFocus)toggle.focus({preventScroll:true});
      if(reduce.matches||!searchAnimations.length){finishSearch(version);return;}
      searchAnimations[0].finished.then(function(){finishSearch(version);},function(){});
      finishTimer=setTimeout(function(){finishSearch(version);},280);
    }
    function animateSearch(next,keyboard,restoreFocus){
      if(expanded===next)return;
      clearTimeout(finishTimer);
      var version=++motionVersion;
      if(compactMotion.matches&&compositeAvailable){animateComposite(next,restoreFocus,version);return;}
      expanded=next;
      barra.classList.add('is-search-moving');
      panel.hidden=false;panel.inert=!next;panel.setAttribute('aria-hidden',String(!next));
      toggle.hidden=next||!restoreFocus;toggle.setAttribute('aria-expanded',String(next));
      if(next)search.getBoundingClientRect();
      search.classList.toggle('is-abierto',next);
      if(next){tabNavigation=false;panel.classList.remove('is-tab-focus');input.focus({preventScroll:true});}
      else if(restoreFocus)toggle.focus({preventScroll:true});
      updateBar();
      if(reduce.matches){finishSearch(version);return;}
      finishTimer=setTimeout(function(){finishSearch(version);},280);
    }
    search.addEventListener('transitionend',function(e){
      if(e.target===search&&e.propertyName==='width')finishSearch(motionVersion);
    });
    function closeSearch(restoreFocus,keyboard){
      if(!expanded)return;
      var hadQuery=!!input.value;
      animateSearch(false,keyboard,restoreFocus);
      input.value='';
      if(hadQuery)input.dispatchEvent(new Event('input',{bubbles:true}));
    }
    toggle.addEventListener('click',function(e){animateSearch(true,e.detail===0,false);});
    close.addEventListener('click',function(e){closeSearch(true,e.detail===0);});
    search.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&expanded){e.preventDefault();e.stopPropagation();closeSearch(true,true);}
    });
    document.addEventListener('click',function(e){
      if(expanded&&!input.value.trim()&&!search.contains(e.target))closeSearch(false,e.detail===0);
    });
    reduce.addEventListener('change',function(){finishSearch(motionVersion);});
    compactMotion.addEventListener('change',function(){finishSearch(motionVersion);syncSearchMotion();updateBar();});
    var entries=Array.from(cards).map(function(a){return {card:a.closest('.n-prod'),text:normalize(a.querySelector('.n-prod__cuerpo').textContent)};});
    var sections=Array.from(catalog.querySelectorAll('.n-catalogo__seccion'));
    function normalize(text){return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();}
    input.addEventListener('input',function(){
      var q=normalize(input.value),words=q.split(/\s+/).filter(Boolean),found=0;
      entries.forEach(function(e){var yes=words.every(function(w){return e.text.includes(w);});e.card.hidden=!yes;if(yes)found++;});
      sections.forEach(function(s){s.hidden=!s.querySelector('.n-prod:not([hidden])');});
      catalog.classList.toggle('is-buscando',!!q);
      status.hidden=!q;status.textContent=found?found+' productos encontrados':'No encontramos productos. Probá otra búsqueda.';
      // Hide only the navigation links for absent sections.
      catalog.querySelectorAll('.n-carta__cats-scroll a[href^="#"]').forEach(function(a){var section=document.getElementById(decodeURIComponent(a.hash.slice(1)));a.hidden=!!section?.hidden;});
      updateBar();
      if(window.negraSpyCalcular)window.negraSpyCalcular();
    });
  }
  refreshBar();
  if(previewComponent==='cart-info'||(bootOpen&&count()))openCart(bar);
  // The order grid is the destination. Opening the cart is a separate action.
  // Also consume obsolete handoff links without reopening the cart.
  var entryUrl = new URL(window.location.href);
  if (entryUrl.searchParams.has('pedido') || entryUrl.searchParams.has('carrito')) {
    entryUrl.searchParams.delete('pedido');
    entryUrl.searchParams.delete('carrito');
    try { window.history.replaceState(window.history.state, '', entryUrl.href); } catch (_) {}
  }
})(window, document);
