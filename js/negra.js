/* ==========================================================================
   SushiClub Uruguay - Estética negra: comportamiento base (sin dependencias)
   - Modales .n-modal: abrir/cerrar, ESC, click afuera, scroll bloqueado,
     foco al abrir y devolución del foco al cerrar.
   - Ojo de contraseña [data-n-ojo].
   API: NegraModal.abrir('id'), NegraModal.cerrar('id'), NegraModal.cerrarTodos()
   Disparadores: [data-n-abrir="id"], [data-n-cerrar] (dentro del modal).
   ========================================================================== */
(function (window, document) {
  'use strict';

  var abiertos = [], cerrando = new Map(), closeBarrier=null;
  var focoPrevio = {}, scrollPrevio = null, externalLayer=null, isolated=new Map();
  var ENFOCABLES = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function porId(id) { return typeof id === 'string' ? document.getElementById(id) : id; }

  function bloquearScroll() {
    if (abiertos.length || closeBarrier) { document.body.classList.add('n-sin-scroll'); }
    else { document.body.classList.remove('n-sin-scroll'); }
  }

  function sincronizarCapas() {
    var top=abiertos[abiertos.length-1]||externalLayer||closeBarrier?.modal;
    // Inert only sibling branches, never an ancestor of a nested form dialog.
    var next=new Set();
    function walk(node){
      if(node===top||node.matches('script,style,link,template,.n-paper-release-layer'))return;
      if(top&&node.contains(top))Array.from(node.children).forEach(walk);
      else if(top&&!node.matches('.n-modal,.n-carrito,.n-carrito__fondo'))next.add(node);
    }
    if(top)Array.from(document.body.children).forEach(walk);
    isolated.forEach(function(previous,node){if(!next.has(node)){
      node.inert=previous.inert;
      if(previous.aria===null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',previous.aria);
      isolated.delete(node);
    }});
    next.forEach(function(node){
      if(!isolated.has(node))isolated.set(node,{inert:node.inert,aria:node.getAttribute('aria-hidden')});
      if(!node.inert)node.inert=true;
      if(node.getAttribute('aria-hidden')!=='true')node.setAttribute('aria-hidden','true');
    });
    abiertos.forEach(function(m,i){
      var superior=m===top;
      m.style.setProperty('--n-modal-stack-offset',String(i));
      m.inert=!superior;m.setAttribute('aria-hidden',superior?'false':'true');
    });
    if(externalLayer){externalLayer.inert=externalLayer!==top;externalLayer.setAttribute('aria-hidden',externalLayer===top?'false':'true');}
  }
  function setExternalLayer(layer){externalLayer=layer;sincronizarCapas();}

  function abrir(id, teclado) {
    var m = porId(id);
    if (!m) { return; }
    // An already-open dialog must not be inserted twice or steal the top layer.
    if (abiertos.indexOf(m) !== -1) { return; }
    if (cerrando.has(m)) { clearTimeout(cerrando.get(m));cerrando.delete(m); }
    m.removeAttribute('data-paper-closing');m.removeAttribute('data-paper-dismissed');
    m.toggleAttribute('data-paper-keyboard-open',!!teclado);
    if(window.SushiPaper)window.SushiPaper.attach(m);
    if(teclado)m.addEventListener('pointerdown',function(){m.removeAttribute('data-paper-keyboard-open');},{once:true,capture:true});
    m.getBoundingClientRect();
    if (!abiertos.length && !closeBarrier) scrollPrevio = [window.scrollX,window.scrollY];
    focoPrevio[m.id] = closeBarrier?.previous || document.activeElement;
    closeBarrier=null;
    abiertos.push(m);
    m.classList.add('is-abierto');
    if(window.SushiPaper)window.SushiPaper.syncBackground();
    sincronizarCapas();
    bloquearScroll();
    var primero = m.querySelector('[autofocus]') || m.querySelector('.n-modal__caja ' + 'input:not([type=hidden]):not([disabled]), select, textarea');
    if (primero) { setTimeout(function () { try { if (abiertos[abiertos.length - 1] === m) primero.focus({ preventScroll: true }); } catch (e) {} }, 30); }
    else {
      var caja = m.querySelector('.n-modal__caja');
      if (caja) { caja.setAttribute('tabindex', '-1'); setTimeout(function () { if (abiertos[abiertos.length - 1] === m) caja.focus({ preventScroll: true }); }, 30); }
    }
    dispararEvento(m, 'negra:abierto');
  }

  function cerrar(id) {
    var m = porId(id);
    if (!m || abiertos.indexOf(m)===-1) { return; }
    // Retarget a running opening transition from its actual visual position.
    // Firefox can otherwise sample a different transform during a CSS reversal.
    // Do not touch gesture dismissals, keyboard/reduced motion, or cart handoffs.
    var box=m.querySelector('.n-modal__caja'), frozen=null;
    var style=getComputedStyle(m);
    var tiempo=m.hasAttribute('data-paper-keyboard-open')||m.hasAttribute('data-paper-dismissed')||m.hasAttribute('data-paper-handoff')?0:parseFloat(style.getPropertyValue('--n-paper-exit-duration'));
    if(!Number.isFinite(tiempo))tiempo=180;
    var blurTiming={duration:parseFloat(style.getPropertyValue('--n-paper-close-duration'))*parseFloat(style.getPropertyValue('--n-paper-blur-fraction')),easing:style.getPropertyValue('--n-paper-blur-ease').trim()};
    if(box && !m.matches('[data-paper-dismissed],[data-paper-handoff],[data-paper-gesture-exit],[data-paper-keyboard-open]') &&
       box.getAnimations().some(function(a){return a.transitionProperty==='transform' && a.playState==='running';})){
      frozen={transform:box.style.transform,transition:box.style.transition};
      var visual=getComputedStyle(box).transform;
      box.style.transition='none';
      box.style.transform=visual;
      getComputedStyle(box).transform;
    }
    m.setAttribute('data-paper-closing','');
    m.classList.remove('is-abierto');
    if(frozen){
      box.style.transition=frozen.transition;
      box.style.transform=frozen.transform;
      getComputedStyle(box).transform;
    }
    if(window.SushiPaper)window.SushiPaper.syncBackground(m,false,blurTiming);
    m.setAttribute('aria-hidden', 'true');
    m.inert = true;
    var i = abiertos.indexOf(m), eraUltimo = i === abiertos.length - 1;
    if (i > -1) { abiertos.splice(i, 1); }
    var ultimo = abiertos[abiertos.length - 1];
    var previo = focoPrevio[m.id];
    delete focoPrevio[m.id];
    // Keep the underlying document inert and scroll-locked while the last
    // animated paper exits. Releasing thousands of catalogue nodes before
    // its first frame causes a long synchronous restyle in Gecko.
    var defer=eraUltimo&&!ultimo&&!externalLayer&&tiempo>0&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(defer)closeBarrier={modal:m,previous:previo};
    else {
      bloquearScroll();sincronizarCapas();
      restoreAfterClose(previo,eraUltimo,ultimo);
    }
    dispararEvento(m, 'negra:cerrado');
    var timer=setTimeout(function(){
      if(cerrando.get(m)!==timer)return;
      cerrando.delete(m);
      m.removeAttribute('data-paper-closing');
      m.removeAttribute('data-paper-keyboard-open');
      if(window.SushiPaper)window.SushiPaper.syncBackground();
      if(closeBarrier?.modal===m){
        var previous=closeBarrier.previous;
        closeBarrier=null;bloquearScroll();sincronizarCapas();
        restoreAfterClose(previous,true,abiertos[abiertos.length-1]);
      }
      dispararEvento(m,'negra:salida-completa');
    },tiempo);
    cerrando.set(m,timer);
  }

  function restoreAfterClose(previo,eraUltimo,ultimo) {
    if (eraUltimo && previo && previo.isConnected && (!ultimo || ultimo.contains(previo)) && (!externalLayer || ultimo || externalLayer.contains(previo))) { try { previo.focus({ preventScroll: true }); } catch (e) {} }
    if (eraUltimo && ultimo && !ultimo.contains(document.activeElement)) {
      var caja = ultimo.querySelector('.n-modal__caja');
      if (caja) { caja.setAttribute('tabindex', '-1'); caja.focus({ preventScroll: true }); }
    }
    if (!abiertos.length && scrollPrevio && !externalLayer && !closeBarrier) {
      var xy=scrollPrevio;scrollPrevio=null;
      if(Math.abs(window.scrollX-xy[0])>.5||Math.abs(window.scrollY-xy[1])>.5)window.scrollTo({left:xy[0],top:xy[1],behavior:'instant'});
    }
  }

  function cerrarTodos() {
    while (abiertos.length) { cerrar(abiertos[abiertos.length - 1]); }
  }

  function dispararEvento(el, nombre) {
    var ev;
    try { ev = new CustomEvent(nombre, { bubbles: true }); }
    catch (e) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent(nombre, true, false, null); }
    el.dispatchEvent(ev);
  }

  function cerrable(m) { return m && m.getAttribute('data-n-fijo') === null; }

  /* Click: abrir, cerrar y click afuera (con margen para no cerrar por error) */
  var downEnFondo = null;
  document.addEventListener('mousedown', function (e) {
    downEnFondo = (e.target.classList && e.target.classList.contains('n-modal')) ? e.target : null;
  });

  document.addEventListener('click', function (e) {
    var t = e.target;
    var abridor = t.closest ? t.closest('[data-n-abrir]') : null;
    if (abridor) {
      e.preventDefault();
      var actual = abridor.closest('.n-modal');
      if (actual && abridor.hasAttribute('data-n-reemplaza')) { cerrar(actual); }
      abrir(abridor.getAttribute('data-n-abrir'),window.NegraMotionInput.isKeyboard(e));
      return;
    }
    var cerrador = t.closest ? t.closest('[data-n-cerrar]') : null;
    if (cerrador) {
      e.preventDefault();
      cerrar(cerrador.closest('.n-modal'));
      return;
    }
    if (t.classList && t.classList.contains('n-modal') && t === downEnFondo && cerrable(t)) {
      cerrar(t);
    }
  });

  /* Teclado: ESC cierra el último; Tab queda dentro del modal */
  document.addEventListener('keydown', function (e) {
    if (!abiertos.length) { return; }
    var m = abiertos[abiertos.length - 1];
    if (e.key === 'Escape' || e.keyCode === 27) {
      if (cerrable(m)) { e.preventDefault(); cerrar(m); }
      return;
    }
    if (e.key === 'Tab' || e.keyCode === 9) {
      var lista = Array.prototype.filter.call(m.querySelectorAll(ENFOCABLES), function (el) {
        return !el.closest('[inert], [hidden]') && getComputedStyle(el).visibility === 'visible' && (el.offsetWidth > 0 || el.offsetHeight > 0);
      });
      if (!lista.length) { e.preventDefault(); return; }
      var primero = lista[0], ultimo = lista[lista.length - 1];
      var actual = lista.indexOf(document.activeElement);
      if (actual === -1 || (e.shiftKey && actual === 0) || (!e.shiftKey && document.activeElement === ultimo)) {
        e.preventDefault(); (e.shiftKey ? ultimo : primero).focus({ preventScroll: true });
      }
    }
  });

  /* Ojo de contraseña: <button data-n-ojo="idDelInput"> */
  document.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('[data-n-ojo]') : null;
    if (!b) { return; }
    e.preventDefault();
    var inp = document.getElementById(b.getAttribute('data-n-ojo'));
    if (!inp) { return; }
    var mostrar = inp.type === 'password';
    inp.type = mostrar ? 'text' : 'password';
    b.setAttribute('aria-pressed', mostrar ? 'true' : 'false');
    b.setAttribute('aria-label', mostrar ? 'Ocultar contraseña' : 'Mostrar contraseña');
    var img = b.querySelector('img');
    if (img) { img.src = img.src.replace(mostrar ? 'ojo.svg' : 'ojo-tachado.svg', mostrar ? 'ojo-tachado.svg' : 'ojo.svg'); }
  });

  /* Modales que vienen abiertos desde el servidor */
  document.addEventListener('DOMContentLoaded', function () {
    var pre = document.querySelectorAll('.n-modal');
    for (var i = 0; i < pre.length; i++) {
      pre[i].inert = !pre[i].classList.contains('is-abierto');
      if (!pre[i].inert) { abiertos.push(pre[i]);if(window.SushiPaper)window.SushiPaper.attach(pre[i]); }
    }
    sincronizarCapas();
    bloquearScroll();
    if(window.SushiPaper)window.SushiPaper.syncBackground();
  });

  /* Precio en pesos uruguayos: $1.234 (punto de miles, sin decimales) */
  function precio(monto) {
    var n = Math.round(parseFloat(monto) || 0);
    return '$' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  window.NegraModal = { abrir: abrir, cerrar: cerrar, cerrarTodos: cerrarTodos, setExternalLayer:setExternalLayer };
  window.negraPrecio = precio;
})(window, document);

/* ==========================================================================
   Header: dropdowns [data-n-drop] (click y teclado) y menú mobile
   ========================================================================== */
(function (window, document) {
  'use strict';

  function cerrarDrops(excepto) {
    var abiertos = document.querySelectorAll('[data-n-drop].is-abierto');
    for (var i = 0; i < abiertos.length; i++) {
      if (abiertos[i] !== excepto) {
        abiertos[i].classList.remove('is-abierto');
        var b = abiertos[i].querySelector('button[aria-expanded]');
        if (b) { b.setAttribute('aria-expanded', 'false'); }
      }
    }
  }

  var mobileMenuMedia = window.matchMedia('(max-width: 991px)');
  var menuReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var menuCadenceFrame = 0, menuCadenceTimer = 0, menuCadenceTimeout = 0;
  var menuCadenceMeasuredAt = -Infinity, menuCadenceWidth = window.innerWidth;
  var menuCadenceBusy = false, menuCadenceEndTimer = 0;

  // Estimate the effective browser cadence, not the advertised panel Hz.
  // Use a stable short-interval cluster, excluding missed-frame multiples.
  function menuFramePeriod(samples) {
    var sorted = samples.filter(function (v) { return v >= 3 && v <= 50; }).sort(function(a,b){return a-b;});
    if (sorted.length < 12) return null;
    var anchor = sorted[Math.floor((sorted.length - 1) * .25)];
    var tolerance = Math.max(1.1, anchor * .12);
    var stable = sorted.filter(function(v){return Math.abs(v-anchor)<=tolerance;});
    if (stable.length < Math.max(12, Math.ceil(sorted.length * .6))) return null;
    return stable.reduce(function(a,b){return a+b;},0) / stable.length;
  }
  function menuFrameDuration(base, period) {
    // Whole refresh intervals; never stretch the nominal interaction.
    // Small tolerance avoids dropping an interval due to timer rounding.
    var count = Math.max(1, Math.floor(base / period + .03));
    return {count:count, duration:count*period};
  }
  function stopMenuCadence() {
    if (menuCadenceFrame) cancelAnimationFrame(menuCadenceFrame);
    clearTimeout(menuCadenceTimer);
    clearTimeout(menuCadenceTimeout);
    menuCadenceFrame = menuCadenceTimer = menuCadenceTimeout = 0;
  }
  function measureMenuCadence() {
    stopMenuCadence();
    var nav = document.getElementById('nNav');
    if (!nav || document.hidden || !mobileMenuMedia.matches || menuReducedMotion.matches || menuCadenceBusy) return;
    var samples = [], last = null;
    function finish() {
      stopMenuCadence();
      if (document.hidden || menuCadenceBusy) return;
      var period = menuFramePeriod(samples);
      if (!period) return;
      var raw = getComputedStyle(nav).getPropertyValue('--n-menu-base-duration').trim();
      var base = parseFloat(raw) * (raw.endsWith('ms') ? 1 : 1000);
      if (!(base > 0)) return;
      var aligned = menuFrameDuration(base, period);
      nav.style.setProperty('--n-menu-duration', aligned.duration.toFixed(3)+'ms');
      nav.dataset.menuFrameMs = period.toFixed(3);
      nav.dataset.menuFrameCount = String(aligned.count);
      menuCadenceMeasuredAt = performance.now();
    }
    function sample(ts) {
      if (last !== null) samples.push(ts-last);
      last = ts;
      if (samples.length >= 24) finish();
      else menuCadenceFrame = requestAnimationFrame(sample);
    }
    menuCadenceTimeout = setTimeout(finish, 950);
    menuCadenceFrame = requestAnimationFrame(sample);
  }
  function scheduleMenuCadence(delay) {
    stopMenuCadence();
    if (!menuCadenceBusy && mobileMenuMedia.matches && !document.hidden && !menuReducedMotion.matches)
      menuCadenceTimer = setTimeout(measureMenuCadence, delay);
  }
  function syncMenuScrollLock() {
    document.body.classList.toggle('n-menu-scroll-lock', mobileMenuMedia.matches && document.body.classList.contains('n-menu-abierto'));
  }
  function menuCadenceSettled() {
    clearTimeout(menuCadenceEndTimer);
    syncMenuScrollLock();
    menuCadenceBusy = false;
    scheduleMenuCadence(150);
  }
  function initMenuCadence() {
    var nav = document.getElementById('nNav'), btn = document.getElementById('nHamburguesa');
    if (!nav || !btn) return;
    nav.addEventListener('transitionend', function(e){
      if(e.target===nav && e.propertyName==='transform') menuCadenceSettled();
    });
    btn.addEventListener('pointerenter',function(){
      if(performance.now()-menuCadenceMeasuredAt>5000 && !menuCadenceBusy) scheduleMenuCadence(0);
    },{passive:true});
    window.addEventListener('pageshow',function(){scheduleMenuCadence(0);});
    document.addEventListener('visibilitychange',function(){
      if(document.hidden){stopMenuCadence();}else scheduleMenuCadence(0);
    });
    window.addEventListener('resize',function(){
      if(window.innerWidth!==menuCadenceWidth){menuCadenceWidth=window.innerWidth;scheduleMenuCadence(150);}
    },{passive:true});
    if(menuReducedMotion.addEventListener) menuReducedMotion.addEventListener('change',function(){
      if(menuReducedMotion.matches){stopMenuCadence();clearTimeout(menuCadenceEndTimer);syncMenuScrollLock();menuCadenceBusy=false;}
      else scheduleMenuCadence(0);
    });
    scheduleMenuCadence(0);
  }

  function syncMenuAccess() {
    var nav = document.getElementById('nNav');
    if (!nav) return;
    var closed = mobileMenuMedia.matches && !document.body.classList.contains('n-menu-abierto');
    nav.inert = closed;
    if (closed) nav.setAttribute('aria-hidden','true'); else nav.removeAttribute('aria-hidden');
    nav.setAttribute('data-menu-ready','');
  }

  function menuMobile(abrir) {
    var btn = document.getElementById('nHamburguesa');
    if (!btn) { return; }
    stopMenuCadence();
    clearTimeout(menuCadenceEndTimer);
    menuCadenceBusy = mobileMenuMedia.matches && !menuReducedMotion.matches;
    // Guard interrupted/reduced transitions; sampling never runs during motion.
    if(menuCadenceBusy) menuCadenceEndTimer = setTimeout(menuCadenceSettled, 300);
    document.body.classList.toggle('n-menu-abierto', abrir);
    if (!menuCadenceBusy) syncMenuScrollLock();
    if (!abrir && document.activeElement.closest('#nNav')) { btn.focus({ preventScroll: true }); }
    btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    btn.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
    syncMenuAccess();
    var path = btn.querySelector('svg path');
    if (path) path.setAttribute('d', abrir ? 'M18 6 6 18M6 6l12 12' : 'M3 6h18M3 12h18M3 18h18');
    else {
      var img = btn.querySelector('img');
      if (img) img.src = abrir ? 'gfx/negra/cerrar.svg' : 'gfx/negra/menu.svg';
    }
    document.dispatchEvent(new CustomEvent('negra:menu', {detail:{open:abrir}}));
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t.closest) { return; }

    if (t.closest('#nHamburguesa')) {
      e.preventDefault();
      menuMobile(!document.body.classList.contains('n-menu-abierto'));
      return;
    }

    var boton = t.closest('[data-n-drop] > button');
    if (boton) {
      e.preventDefault();
      var drop = boton.parentNode;
      var abrir = !drop.classList.contains('is-abierto');
      cerrarDrops(drop);
      drop.classList.toggle('is-abierto', abrir);
      boton.setAttribute('aria-expanded', abrir ? 'true' : 'false');
      return;
    }

    if (!t.closest('[data-n-drop]')) { cerrarDrops(null); }
  });

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || document.querySelector('.n-modal.is-abierto, .n-carrito.is-abierto, .fancybox-opened')) { return; }
    if (e.key === 'Escape' || e.keyCode === 27) {
      cerrarDrops(null);
      if (document.body.classList.contains('n-menu-abierto')) { menuMobile(false); document.getElementById('nHamburguesa').focus({ preventScroll: true }); }
    }
    if (e.key === 'Tab' && document.body.classList.contains('n-menu-abierto')) {
      var btn = document.getElementById('nHamburguesa');
      var lista = [btn].concat(Array.prototype.filter.call(document.querySelectorAll('#nNav a[href], #nNav button:not([disabled])'), function (el) {
        return getComputedStyle(el).visibility === 'visible' && el.getClientRects().length > 0;
      }));
      var i = lista.indexOf(document.activeElement);
      e.preventDefault();
      lista[i < 0 ? (e.shiftKey ? lista.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + lista.length) % lista.length].focus();
    }
  });

  function menuBreakpointChanged() {
    if (!mobileMenuMedia.matches && document.body.classList.contains('n-menu-abierto')) menuMobile(false);
    else syncMenuAccess();
    if(!mobileMenuMedia.matches){stopMenuCadence();clearTimeout(menuCadenceEndTimer);syncMenuScrollLock();menuCadenceBusy=false;}
    else scheduleMenuCadence(0);
  }
  if (mobileMenuMedia.addEventListener) mobileMenuMedia.addEventListener('change', menuBreakpointChanged);
  else mobileMenuMedia.addListener(menuBreakpointChanged);
  function initMobileMenu(){syncMenuAccess();initMenuCadence();}
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initMobileMenu, {once:true});
  else initMobileMenu();
})(window, document);

/* ==========================================================================
   Mapas oscuros [data-n-mapa]: solo el pin, sin controles ni negocios
   (pedido de Proyectiva). Usa la API de Google Maps que ya carga el head.
   Si la API o el geocoding fallan, queda el placeholder con el pin.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var ESTILO_OSCURO = [
    { elementType: 'geometry', stylers: [{ color: '#121212' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#8a8a8a' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#121212' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a2a2a' }] },
    { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#333333' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3d3d3d' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b1a2e' }] },
    { featureType: 'administrative', elementType: 'geometry', stylers: [{ visibility: 'off' }] }
  ];

  function pintar(el, pos) {
    var g = window.google.maps;
    var mapa = new g.Map(el, {
      center: pos,
      zoom: 16,
      disableDefaultUI: true,
      gestureHandling: 'cooperative',
      clickableIcons: false,
      keyboardShortcuts: false,
      styles: ESTILO_OSCURO,
      backgroundColor: '#121212'
    });
    new g.Marker({ position: pos, map: mapa });
    el.classList.add('is-cargado');
  }

  function iniciar() {
    if (!window.google || !window.google.maps) { return; }
    var mapas = document.querySelectorAll('[data-n-mapa]');
    if (!mapas.length) { return; }
    var geocoder = null;
    Array.prototype.forEach.call(mapas, function (el) {
      var lat = parseFloat(el.getAttribute('data-lat'));
      var lng = parseFloat(el.getAttribute('data-lng'));
      if (!isNaN(lat) && !isNaN(lng)) { pintar(el, { lat: lat, lng: lng }); return; }
      var dir = el.getAttribute('data-direccion');
      if (!dir) { return; }
      geocoder = geocoder || new window.google.maps.Geocoder();
      geocoder.geocode({ address: dir }, function (res, estado) {
        if (estado === 'OK' && res && res[0]) { pintar(el, res[0].geometry.location); }
      });
    });
  }

  if (document.readyState === 'complete') { iniciar(); }
  else { window.addEventListener('load', iniciar); }
})(window, document);

/* ==========================================================================
   Carrusel simple [data-n-carrusel]: puntos que siguen al scroll horizontal
   ========================================================================== */
(function (window, document) {
  'use strict';
  function iniciar() {
    var cs = document.querySelectorAll('[data-n-carrusel]:not([data-n-listo])');
    Array.prototype.forEach.call(cs, function (c) {
      c.setAttribute('data-n-listo', '1');
      var pista = c.querySelector('.n-carrusel__pista');
      var puntos = c.querySelectorAll('.n-carrusel__puntos span');
      if (!pista || !puntos.length) { return; }
      pista.addEventListener('scroll', function () {
        var i = Math.round(pista.scrollLeft / Math.max(1, pista.clientWidth));
        Array.prototype.forEach.call(puntos, function (p, k) { p.classList.toggle('is-actual', k === i); });
      }, { passive: true });
    });
  }
  window.negraCarrusel = iniciar;
  document.addEventListener('DOMContentLoaded', iniciar);
})(window, document);

/* ==========================================================================
   Catálogo: "Leer más" solo si el texto está cortado, y categorías que
   marcan la sección visible (scrollspy) en la barra fija de las cartas
   ========================================================================== */
(function (window, document) {
  'use strict';

  function leerMas() {
    var cambios = [];
    var descs = document.querySelectorAll('.n-prod__desc');
    Array.prototype.forEach.call(descs, function (d) {
      var leer = d.nextElementSibling;
      if (!leer || !leer.classList.contains('n-prod__leer')) { return; }
      var ocultar = d.scrollHeight <= d.clientHeight + 1;
      if (leer.classList.contains('is-oculto') !== ocultar) {
        cambios.push({ leer: leer, ocultar: ocultar });
      }
    });
    cambios.forEach(function (c) { c.leer.classList.toggle('is-oculto', c.ocultar); });
  }

  function scrollspy() {
    var barra = document.querySelector('.n-carta__cats');
    if (!barra || !('IntersectionObserver' in window)) { return; }
    var links = barra.querySelectorAll('a[href^="#"]');
    var porId = {};
    var secciones = [];
    Array.prototype.forEach.call(links, function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      var s = document.getElementById(id);
      if (s) { porId[id] = a; secciones.push(s); }
    });
    if (!secciones.length) { return; }
    var actual = null;
    function marcar(id) {
      if (id === actual || !porId[id]) { return; }
      if (actual && porId[actual]) { porId[actual].classList.remove('is-activo'); porId[actual].removeAttribute('aria-current'); }
      actual = id;
      var a = porId[id];
      a.classList.add('is-activo');
      a.setAttribute('aria-current', 'location');
      try { barra.dispatchEvent(new CustomEvent('n-cat-activa', { detail: id })); } catch (e) {}

    }
    // carta-sc scroll-spy: batch geometry refresh and binary search cached offsets.
    var metrics=[],dirty=true,measureFrame=0,pendiente=0;
    function measure(){
      var pageY=window.scrollY;
      metrics=secciones.filter(function(s){return !s.hidden&&s.offsetParent!==null;}).map(function(s){return {id:s.id,top:s.getBoundingClientRect().top+pageY};});
      metrics.sort(function(a,b){return a.top-b.top;});dirty=false;
    }
    function calcular(){
      if(window.nSpyBloqueo&&porId[window.nSpyBloqueo]&&!porId[window.nSpyBloqueo].hidden){marcar(window.nSpyBloqueo);return;}
      if(dirty)measure();
      if(!metrics.length)return;
      if(barra.closest('.is-buscando')&&actual&&porId[actual]&&!porId[actual].hidden)return;
      var mark=window.scrollY+barra.getBoundingClientRect().bottom+18;
      var lo=0,hi=metrics.length-1,best=0;
      while(lo<=hi){var mid=(lo+hi)>>1;if(metrics[mid].top<=mark){best=mid;lo=mid+1;}else hi=mid-1;}
      marcar(metrics[best].id);
    }
    function schedule(){
      if(pendiente)return;
      pendiente=requestAnimationFrame(function(){pendiente=0;calcular();});
    }
    function refresh(){
      dirty=true;
      if(!measureFrame)measureFrame=requestAnimationFrame(function(){measureFrame=0;schedule();});
    }
    window.addEventListener('scroll',schedule,{passive:true});
    var spyWidth=window.innerWidth;
    window.addEventListener('resize',function(){if(spyWidth===window.innerWidth){schedule();return;}spyWidth=window.innerWidth;refresh();},{passive:true});
    window.addEventListener('hashchange',refresh);
    if(window.ResizeObserver){var ro=new ResizeObserver(refresh);secciones.forEach(function(s){ro.observe(s);});ro.observe(barra);}
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(refresh);
    window.negraSpyCalcular=function(){dirty=true;calcular();};
    calcular();
  }

  function iniciar() { leerMas(); scrollspy(); }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', iniciar); }
  else { iniciar(); }
  var t;
  var lastReadWidth=window.innerWidth;
  window.addEventListener('resize', function () { if(lastReadWidth===window.innerWidth)return;lastReadWidth=window.innerWidth;clearTimeout(t); t = setTimeout(leerMas, 150); });
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(leerMas); }
})(window, document);

/* ==========================================================================
   Modal de producto del shop [data-n-prod-modal]: stepper de cantidad y
   botón "Agregar $X". El select oculto (.cantDrop / .cantDropPi) sigue siendo
   la fuente de la cantidad para agregarCarrito() / agregarProductoPromoInteligente().
   ========================================================================== */
(function (window, document) {
  'use strict';

  function precio(n) {
    return '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function pintar(modal, inicial) {
    var sel = modal.querySelector('[data-n-stepper-modal] select');
    if (!sel) { return; }
    var st = sel.parentNode;
    var i = sel.selectedIndex;
    st.querySelector('.n-stepper__valor').textContent = sel.options[i].text;
    st.querySelector('[data-n-menos]').disabled = i <= 0;
    st.querySelector('[data-n-mas]').disabled = i >= sel.options.length - 1;
    var cant = parseFloat(sel.value) || 1;
    var total = modal.querySelector('[data-n-modal-total]');
    var lista = modal.querySelector('[data-n-modal-lista]');
    var unit = parseFloat(modal.getAttribute('data-n-precio-unit')) || 0;
    var unitLista = parseFloat(modal.getAttribute('data-n-precio-lista')) || 0;

    if (!inicial && modal.getAttribute('data-n-media') === '1') {
      // la ½ porción tiene otro precio: lo calcula el server (misma acción que el modal viejo)
      var datos = 'accion=actualizarPrecioModal&cantidad=' + encodeURIComponent(sel.value) + '&producto_id=' + encodeURIComponent(modal.getAttribute('data-n-id')) + (modal.getAttribute('data-n-sugestivo') === '1' ? '&sugestivo=true' : '');
      var x = new XMLHttpRequest();
      x.open('POST', 'shop_actualizarCarrito.php');
      x.setRequestHeader('Content-Type', 'application/x-www-form-urlencoded');
      x.onload = function () {
        var n = parseFloat((x.responseText || '').replace(/[^\d.]/g, ''));
        if (!isNaN(n) && total) { total.textContent = precio(n); }
      };
      x.send(datos);
      if (lista) { lista.hidden = true; }
      return;
    }
    if (total) { total.textContent = precio(unit * cant); }
    if (lista && unitLista) { lista.textContent = precio(unitLista * cant); }
  }

  window.negraModalProducto = function () {
    Array.prototype.forEach.call(document.querySelectorAll('[data-n-prod-modal]:not([data-n-listo])'), function (m) {
      m.setAttribute('data-n-listo', '1');
      pintar(m, true);
    });
  };

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!(t instanceof Element)) { return; }
    var btn = t.closest('[data-n-stepper-modal] [data-n-mas], [data-n-stepper-modal] [data-n-menos]');
    if (!btn) { return; }
    e.preventDefault();
    var st = btn.closest('[data-n-stepper-modal]');
    var sel = st.querySelector('select');
    var i = sel.selectedIndex + (btn.hasAttribute('data-n-mas') ? 1 : -1);
    if (i < 0 || i >= sel.options.length) { return; }
    sel.selectedIndex = i;
    pintar(st.closest('[data-n-prod-modal]'));
  });
})(window, document);

/* ==========================================================================
   Repetir pedido [data-n-repetir="idOrden"] y vouchers [data-n-usar-cupon="COD"]
   - Repetir: shop_repetir_pedido_ajax.php dice qué se puede sumar hoy; se suma
     cada producto con shop_agregarcarrito.php (igual que desde la carta).
     Si todavía no eligió cómo y cuándo, pasa por shop_init.php y se retoma
     al llegar al catálogo (sessionStorage nRepetir).
   - Voucher: se guarda el código (sessionStorage nCupon) y se aplica solo al
     llegar al checkout, con la misma validarCupon() de siempre.
   ========================================================================== */
(function (window, document) {
  'use strict';

  function ss(k, v) {
    try {
      if (v === undefined) { return window.sessionStorage.getItem(k); }
      if (v === null) { window.sessionStorage.removeItem(k); } else { window.sessionStorage.setItem(k, v); }
    } catch (e) { return null; }
  }

  function post(url, datos) {
    var cuerpo = Object.keys(datos).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(datos[k]); }).join('&');
    return fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: cuerpo })
      .then(function (r) { return r.text(); });
  }

  function cargando(si) {
    if (!window.swal) { return; }
    if (si) { window.swal({ imageUrl: 'gfx/ajax-loader.gif', imageSize: '80x80', showConfirmButton: false, allowOutsideClick: false, allowEscapeKey: false }); }
    else { window.swal.close(); }
  }

  function aviso(texto, tipo) {
    if (window.swal) { window.swal({ text: texto, type: tipo || 'info', confirmButtonText: 'Ok' }); }
  }

  function repetir(id) {
    cargando(true);
    post('shop_repetir_pedido_ajax.php', { orden: id }).then(function (t) {
      var r;
      try { r = JSON.parse(t.replace(/^﻿/, '')); } catch (e) { r = { ok: false }; }
      if (!r.ok) {
        cargando(false);
        if (r.login) { window.NegraPedido.abrir('shop_init.php'); return; }
        aviso(r.error || 'No pudimos repetir el pedido. Probá de nuevo.', 'error');
        return;
      }
      if (!r.contexto) {
        // primero elige modalidad, local y turno; se retoma en el catálogo
        ss('nRepetir', String(r.orden));
        cargando(false);
        window.NegraPedido.abrir('shop_init.php');
        return;
      }
      var items = r.items || [];
      var i = 0;
      (function siguiente() {
        if (i >= items.length) {
          ss('nRepetirResultado', JSON.stringify({ orden: r.orden, agregados: items.reduce(function (t, it) { return t + (parseFloat(it.cantidad) || 0); }, 0), omitidos: r.omitidos || [] }));
          window.location.href = 'shop_listado.php';
          return;
        }
        var it = items[i++];
        post('shop_agregarcarrito.php', { producto_id: it.producto_id, cantidad: it.cantidad }).then(siguiente, siguiente);
      })();
    }, function () { cargando(false); aviso('No pudimos repetir el pedido. Revisá tu conexión.', 'error'); });
  }
  window.NegraRepetir = repetir;

  function resultadoRepetir() {
    var t = ss('nRepetirResultado');
    if (!t) { return; }
    ss('nRepetirResultado', null);
    var r; try { r = JSON.parse(t); } catch (e) { return; }
    var partes = [];
    if (r.agregados > 0) { partes.push('Sumamos ' + r.agregados + (r.agregados === 1 ? ' producto' : ' productos') + ' de tu pedido N.º ' + r.orden + '.'); }
    else { partes.push('Ninguno de los productos de tu pedido N.º ' + r.orden + ' está disponible hoy en este local.'); }
    if (r.omitidos && r.omitidos.length) { partes.push('No están disponibles hoy: ' + r.omitidos.join(', ') + '.'); }
    if (window.swal) {
      var p = window.swal({ text: partes.join(' '), type: r.agregados > 0 ? 'success' : 'info', confirmButtonText: r.agregados > 0 ? 'Ver mi pedido' : 'Ok' });
      var abrirCarrito = function () { var b = document.querySelector('[data-n-carrito-abrir]'); if (b && r.agregados > 0) { b.click(); } };
      if (p && typeof p.then === 'function') { p.then(abrirCarrito, function () {}); }
    }
  }

  function usarCupon(codigo, hayPedido) {
    ss('nCupon', codigo);
    if (hayPedido) { window.location.href = 'shop_checkout.php'; }
    else { window.NegraPedido.abrir('shop_init.php'); }
  }

  function cuponPendiente() {
    var c = ss('nCupon');
    if (!c || typeof window.validarCupon !== 'function' || !document.querySelector('.formCheckout')) { return; }
    ss('nCupon', null);
    window.validarCupon(c);
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!(t instanceof Element)) { return; }
    var b = t.closest('[data-n-repetir]');
    if (b) { e.preventDefault(); repetir(b.getAttribute('data-n-repetir')); return; }
    var c = t.closest('[data-n-usar-cupon]');
    if (c) { e.preventDefault(); usarCupon(c.getAttribute('data-n-usar-cupon'), c.getAttribute('data-n-hay-pedido') === '1'); }
  });

  function iniciar() {
    var enCatalogo = !!document.querySelector('[data-n-catalogo]') && !!document.getElementById('nCarrito');
    if (enCatalogo) {
      var pendiente = ss('nRepetir');
      if (pendiente) { ss('nRepetir', null); repetir(pendiente); return; }
      resultadoRepetir();
    }
    cuponPendiente();
  }
  if (document.readyState === 'complete') { iniciar(); } else { window.addEventListener('load', iniciar); }
})(window, document);

/* ==========================================================================
   Movimiento: fotos que entran al cargar (también las que llegan por AJAX)
   ========================================================================== */
(function (window, document) {
  'use strict';
  var SEL = '.n-prod__foto img, .n-prod-modal__foto img';
  function marcar(img) { img.classList.add('is-cargada'); }
  function fotoAusente(img) {
    var placeholder = 'gfx/negra/logo_sushiclub_blanco.png';
    var clase = img.closest('.n-prod-modal__foto') ? 'n-prod-modal__sin-foto' : 'n-prod__sin-foto';
    img.classList.add(clase);
    if (img.dataset.nFotoFallback === '1') {
      img.style.visibility = 'hidden';
      marcar(img);
      return;
    }
    img.dataset.nFotoFallback = '1';
    img.removeAttribute('srcset');
    img.removeAttribute('sizes');
    img.src = placeholder;
    marcar(img);
  }
  function revisar(ctx) {
    Array.prototype.forEach.call((ctx || document).querySelectorAll(SEL), function (img) {
      if (img.complete && img.naturalWidth !== 0) { marcar(img); }
      else if (img.complete && (img.getAttribute('src') || img.getAttribute('srcset'))) { fotoAusente(img); }
    });
  }
  // load/error no burbujean: se escuchan en captura, sirve para lo que se agregue después
  document.addEventListener('load', function (e) { var t = e.target; if (t.tagName === 'IMG' && t.matches(SEL)) { marcar(t); } }, true);
  document.addEventListener('error', function (e) { var t = e.target; if (t.tagName === 'IMG' && t.matches(SEL)) { fotoAusente(t); } }, true);
  window.negraFotos = revisar;
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', function () { revisar(); }); } else { revisar(); }
  // red de seguridad: nada queda oculto más de 3 s
  window.setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll(SEL), marcar); }, 3000);
})(window, document);

/* ==========================================================================
   Barra de categorías [.n-carta__cats]
   - Desktop: flechas en los extremos cuando hay más chips, la rueda del mouse
     desplaza en horizontal y se puede arrastrar con el mouse.
   - Los rubros con subrubros (h3.n-carta__subtitulo[id]) abren un menú
     desplegable debajo del chip: "Ver todo" + subrubros.
   - Tocar un rubro desplaza la página con scroll suave (no salta) y mientras
     se mueve queda marcado el rubro elegido.
   ========================================================================== */
(function (window, document) {
  'use strict';

  var reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function suave() { return !reducedMotion.matches; }

  function nombreSub(h) {
    var c = h.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('.n-chip'), function (x) { x.parentNode.removeChild(x); });
    return c.textContent.replace(/\s+/g, ' ').trim();
  }
  function esc(t) { var d = document.createElement('div'); d.textContent = t; return d.innerHTML; }
  function idDe(a) { return decodeURIComponent(a.getAttribute('href').slice(1)); }

  /* Ir a una sección o subrubro: scroll suave y el rubro queda marcado hasta que termina */
  var finScroll = null, scrollListener = null, keyboardNav = false;
  function liberarScroll() {
    if (scrollListener) { window.removeEventListener('scroll', scrollListener); }
    window.clearTimeout(finScroll);
    scrollListener = null;
    window.nSpyBloqueo = null;
    if (window.negraSpyCalcular) { window.negraSpyCalcular(); }
  }
  function interrumpirScroll(e) {
    if (!scrollListener || e.defaultPrevented || e.ctrlKey || e.metaKey) { return; }
    if (e.type === 'wheel' && Math.abs(e.deltaY) <= Math.abs(e.deltaX)) { return; }
    if (e.type === 'keydown') {
      if (e.altKey || !/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(e.key)) { return; }
      var target = e.target;
      if (target && target.closest && (target.closest('input, textarea, select, [contenteditable]:not([contenteditable=false])') ||
          (e.key === ' ' && target.closest('button, [role=button]')))) { return; }
    }
    if (e.type === 'touchstart' && (e.touches.length !== 1 ||
        (e.target.closest && e.target.closest('.n-carta__cats')))) { return; }
    var y = window.scrollY;
    window.scrollTo({ top: y >= 1 ? y - 1 : y + 1, left: window.scrollX, behavior: 'instant' });
    liberarScroll();
  }
  function irA(id, rubro, teclado) {
    var el = document.getElementById(id);
    if (!el) { return; }
    if (scrollListener) { window.removeEventListener("scroll", scrollListener); }
    window.clearTimeout(finScroll);
    window.nSpyBloqueo = rubro || id;
    keyboardNav=!!teclado;
    if (window.negraSpyCalcular) { window.negraSpyCalcular(); }
    keyboardNav=false;
    el.scrollIntoView({ behavior: suave()&&!teclado ? 'smooth' : 'instant', block: 'start' });
    try { window.history.replaceState(null, '', '#' + id); } catch (e) {}
    var soltar = function () {
      window.clearTimeout(finScroll);
      finScroll = window.setTimeout(liberarScroll, 140);
    };
    scrollListener = soltar;
    window.addEventListener('scroll', soltar, { passive: true });
    soltar(); // por si no hay nada que desplazar
  }

  function iniciar() {
    var barra = document.querySelector('.n-carta__cats');
    if (!barra) { return; }
    var scroller = barra.querySelector('.n-carta__cats-scroll');
    if (!scroller) { return; }

    /* ---------- Desplazamiento ---------- */
    var marco=barra.querySelector('.n-cats__marco'),izq,der,line;
    if(marco){
      izq=marco.querySelector('.n-cats__flecha--izq');der=marco.querySelector('.n-cats__flecha--der');line=scroller.querySelector('.n-cats__indicador');
    }else{
    marco = document.createElement('div');
    marco.className = 'n-cats__marco';
    scroller.parentNode.insertBefore(marco, scroller);
    marco.appendChild(scroller);
    izq = document.createElement('button'); der = document.createElement('button');
    izq.type = 'button'; der.type = 'button';
    izq.className = 'n-cats__flecha n-cats__flecha--izq';
    der.className = 'n-cats__flecha n-cats__flecha--der';
    izq.setAttribute('aria-label', 'Ver categorías anteriores');
    der.setAttribute('aria-label', 'Ver más categorías');
    izq.tabIndex = 0; der.tabIndex = 0;
    izq.innerHTML = '<img src="gfx/negra/flecha-izq.svg" alt="">';
    der.innerHTML = '<img src="gfx/negra/flecha-der.svg" alt="">';
    marco.appendChild(izq); marco.appendChild(der);

    // One critically damped motion system for both rail and active underline.
    // Position and width are independent, so distant categories do not stretch the underline.
    line=document.createElement('span');
    line.className='n-cats__indicador';line.setAttribute('aria-hidden','true');
    scroller.appendChild(line);
    }
    var motionFrame=0,lastMotionTime=0, springOmega=Math.sqrt(1000);
    var indicator={center:0,width:1,vc:0,vw:0,targetCenter:0,targetWidth:1,active:false,initialized:false,until:0};
    var railState={x:0,v:0,target:0,max:0,active:false,until:0,lastWritten:0};
    function railMax(){return Math.max(0,scroller.scrollWidth-scroller.clientWidth);}
    function clamp(value,min,max){return Math.min(max,Math.max(min,value));}
    var indicatorAnimation=null,indicatorTrajectory=null,lastTransform='',pixelRatio=Math.max(1,window.devicePixelRatio||1);
    function indicatorTransform(center,width){
      var start=Math.round((center-width/2)*pixelRatio)/pixelRatio;
      var end=Math.round((center+width/2)*pixelRatio)/pixelRatio;
      return 'translate3d('+start+'px,0,0) scaleX('+Math.max(1/pixelRatio,end-start)+')';
    }
    function renderIndicator(){
      var transform=indicatorTransform(indicator.center,indicator.width);
      if(lastTransform!==transform){line.style.transform=transform;lastTransform=transform;}
      if(line.style.opacity!=='1')line.style.opacity='1';
    }
    function sampleSpring(position,velocity,target,t){
      var displacement=position-target,coefficient=velocity+springOmega*displacement,decay=Math.exp(-springOmega*t);
      return [target+(displacement+coefficient*t)*decay,(velocity-springOmega*coefficient*t)*decay];
    }
    function cancelIndicatorAnimation(){
      if(!indicatorAnimation)return;
      var animation=indicatorAnimation,trajectory=indicatorTrajectory;
      var t=Math.max(0,Math.min(.3,Number(animation.currentTime||0)/1000));
      [indicator.center,indicator.vc]=sampleSpring(trajectory.center,trajectory.vc,trajectory.targetCenter,t);
      [indicator.width,indicator.vw]=sampleSpring(trajectory.width,trajectory.vw,trajectory.targetWidth,t);
      indicatorAnimation=null;indicatorTrajectory=null;
      animation.onfinish=null;renderIndicator();animation.cancel();
    }
    function snapIndicator(){
      cancelIndicatorAnimation();
      indicator.center=indicator.targetCenter;indicator.width=indicator.targetWidth;indicator.vc=indicator.vw=0;indicator.active=false;renderIndicator();
    }
    function animateIndicator(center,width){
      cancelIndicatorAnimation();
      indicator.targetCenter=center;indicator.targetWidth=width;
      if(typeof line.animate!=='function')return false;
      var trajectory={center:indicator.center,width:indicator.width,vc:indicator.vc,vw:indicator.vw,targetCenter:center,targetWidth:width};
      // Sample the spring once; the browser interpolates transform on its animation timeline.
      var duration=300,count=36,frames=[];
      for(var i=0;i<=count;i++){
        var t=i/count*duration/1000;
        var c=i===count?center:sampleSpring(trajectory.center,trajectory.vc,center,t)[0];
        var w=i===count?width:sampleSpring(trajectory.width,trajectory.vw,width,t)[0];
        frames.push({transform:indicatorTransform(c,w),offset:i/count});
      }
      var animation;
      try{animation=line.animate(frames,{duration:duration,easing:'linear',fill:'both'});}
      catch(e){return false;}
      indicator.active=false;indicatorAnimation=animation;indicatorTrajectory=trajectory;
      animation.onfinish=function(){
        if(indicatorAnimation!==animation)return;
        indicatorAnimation=null;indicatorTrajectory=null;
        indicator.center=center;indicator.width=width;indicator.vc=indicator.vw=0;
        renderIndicator();animation.cancel();
      };
      return true;
    }
    function stopRail(){
      railState.active=false;railState.x=railState.target=railState.lastWritten=scroller.scrollLeft;railState.v=0;
      if(!indicator.active&&motionFrame){cancelAnimationFrame(motionFrame);motionFrame=0;lastMotionTime=0;}
    }
    function advanceMotion(now){
      now=Math.max(now,lastMotionTime);
      var dt=lastMotionTime?(now-lastMotionTime)/1000:0;
      lastMotionTime=now;
      var decay=Math.exp(-springOmega*dt),velocityFactor=springOmega*dt;
      if(indicator.active){
        if(now>=indicator.until){snapIndicator();}
        else if(dt){
          var dc=indicator.center-indicator.targetCenter,dw=indicator.width-indicator.targetWidth;
          var cc=indicator.vc+springOmega*dc,cw=indicator.vw+springOmega*dw;
          indicator.center=indicator.targetCenter+(dc+cc*dt)*decay;
          indicator.width=indicator.targetWidth+(dw+cw*dt)*decay;
          indicator.vc=(indicator.vc-cc*velocityFactor)*decay;
          indicator.vw=(indicator.vw-cw*velocityFactor)*decay;
          if(Math.abs(indicator.center-indicator.targetCenter)<.35&&Math.abs(indicator.width-indicator.targetWidth)<.35&&Math.abs(indicator.vc)<12&&Math.abs(indicator.vw)<12){snapIndicator();}
          else renderIndicator();
        }
      }
      if(railState.active){
        var max=railState.max;
        if(now>=railState.until){railState.x=railState.target;railState.v=0;railState.active=false;}
        else if(dt){
          var dx=railState.x-railState.target,cx=railState.v+springOmega*dx;
          railState.x=railState.target+(dx+cx*dt)*decay;
          railState.v=(railState.v-cx*velocityFactor)*decay;
          var bounded=clamp(railState.x,0,max);if(bounded!==railState.x){railState.x=bounded;railState.v=0;}
          if(Math.abs(railState.x-railState.target)<.5&&Math.abs(railState.v)<12){railState.x=railState.target;railState.v=0;railState.active=false;}
        }
        // Native scrolling remains real; do not write identical device-pixel positions.
        var next=Math.round(railState.x*pixelRatio)/pixelRatio;
        if(next!==railState.lastWritten){scroller.scrollLeft=next;railState.lastWritten=next;}
      }
    }
    function motionStep(now){
      motionFrame=0;advanceMotion(now);
      if(indicator.active||railState.active)motionFrame=requestAnimationFrame(motionStep);
      else lastMotionTime=0;
    }
    function requestMotion(){
      if(!motionFrame&&(indicator.active||railState.active)){lastMotionTime=performance.now();motionFrame=requestAnimationFrame(motionStep);}
    }
    function activeLink(){return scroller.querySelector('a.is-activo:not([hidden])');}
    function moveIndicator(animate){
      var link=activeLink();
      if(!link){cancelIndicatorAnimation();indicator.active=false;indicator.initialized=false;line.style.opacity='0';return;}
      var root=scroller.getBoundingClientRect(),range=document.createRange();
      range.selectNodeContents(link);var bounds=range.getBoundingClientRect();
      if(!bounds.width)bounds=link.getBoundingClientRect();
      var inset=Math.min(1.25,Math.max(0,bounds.width*.025)),start=scroller.scrollLeft+bounds.left-root.left+inset,width=Math.max(6,bounds.width-2*inset);
      var center=start+width/2;
      if(!animate||!suave()||!indicator.initialized){
        pixelRatio=Math.max(1,window.devicePixelRatio||1);indicator.targetCenter=center;indicator.targetWidth=width;indicator.initialized=true;snapIndicator();return;
      }
      if(Math.abs(center-indicator.targetCenter)<.25&&Math.abs(width-indicator.targetWidth)<.25)return;
      if(motionFrame)advanceMotion(performance.now());
      if(animateIndicator(center,width))return;
      indicator.active=true;indicator.until=performance.now()+300;requestMotion();
    }
    function moveRailTo(value,instant){
      var max=railMax(),target=clamp(value,0,max);
      if(instant||!suave()){stopRail();scroller.scrollLeft=target;railState.x=railState.target=scroller.scrollLeft;return;}
      if(railState.active&&Math.abs(target-railState.target)<.5)return;
      if(motionFrame)advanceMotion(performance.now());
      if(!railState.active){railState.x=railState.lastWritten=scroller.scrollLeft;railState.v=0;}
      if(Math.abs(target-railState.x)<.5&&Math.abs(railState.v)<12){stopRail();scroller.scrollLeft=target;return;}
      railState.max=max;railState.target=target;railState.active=true;railState.until=performance.now()+300;requestMotion();
    }
    function centerActive(instant){
      var link=activeLink();if(!link||barra.closest('.is-buscando'))return;
      var r=link.getBoundingClientRect(),s=scroller.getBoundingClientRect();
      moveRailTo(scroller.scrollLeft+r.left-s.left-(scroller.clientWidth-r.width)/2,instant);
    }
    barra.addEventListener('n-cat-activa',function(){moveIndicator(!keyboardNav);centerActive(keyboardNav);});
    scroller.addEventListener('pointerdown',stopRail,{passive:true});
    scroller.addEventListener('touchstart',stopRail,{passive:true});
    scroller.addEventListener('keydown',function(e){if(/^(ArrowLeft|ArrowRight|Home|End|Tab)$/.test(e.key))stopRail();});

    var railGeometry={max:0,width:0,empty:false,compact:false},edgeState={left:null,right:null,hidden:null};
    function applyEdges(){
      var x=scroller.scrollLeft,max=railGeometry.max,hidden=railGeometry.empty||railGeometry.compact||railGeometry.noControls;
      var deliveryRail=barra.classList.contains('n-carta__cats--con-busqueda');
      var left=(deliveryRail||!hidden)&&max>1&&x>1,right=(deliveryRail||!hidden)&&max>1&&x<max-1;
      if(edgeState.hidden!==hidden){
        if(deliveryRail){izq.hidden=false;der.hidden=false;izq.inert=hidden;der.inert=hidden;marco.classList.toggle('is-controls-hidden',hidden);}
        else{izq.hidden=hidden;der.hidden=hidden;}
        edgeState.hidden=hidden;
      }
      if(edgeState.left!==left){
        izq.disabled=!left;izq.setAttribute('aria-disabled',String(!left));
        marco.classList.toggle('has-overflow-left',left);edgeState.left=left;
      }
      if(edgeState.right!==right){
        der.disabled=!right;der.setAttribute('aria-disabled',String(!right));
        marco.classList.toggle('has-overflow-right',right);edgeState.right=right;
      }
    }
    function actualizarFlechas(){
      var deliveryRail=barra.classList.contains('n-carta__cats--con-busqueda');
      railGeometry.empty=!scroller.querySelector('a:not([hidden])');
      var available=marco.getBoundingClientRect().width;
      railGeometry.noControls=deliveryRail&&scroller.scrollWidth<=available+1;
      if(deliveryRail){
        var style=getComputedStyle(marco);
        var full=2*(parseFloat(style.getPropertyValue('--n-rail-lane'))||30)+(parseFloat(style.getPropertyValue('--n-rail-edge-gap'))||2);
        var fraction=railGeometry.empty?0:clamp((available-68)/140,0,1)*clamp((scroller.scrollWidth-available)/100,0,1);
        var reserve=(full*fraction).toFixed(2)+'px',alpha=fraction.toFixed(3);
        if(marco.style.getPropertyValue('--n-rail-reserve')!==reserve)marco.style.setProperty('--n-rail-reserve',reserve);
        if(marco.style.getPropertyValue('--n-rail-controls-opacity')!==alpha)marco.style.setProperty('--n-rail-controls-opacity',alpha);
        railGeometry.compact=fraction<=.005;
      }else{railGeometry.compact=false;}
      marco.classList.toggle('has-overflow',!railGeometry.compact&&!railGeometry.empty&&!railGeometry.noControls);
      railGeometry.width=scroller.clientWidth;
      railGeometry.max=Math.max(0,scroller.scrollWidth-railGeometry.width);
      applyEdges();
    }
    function mover(dir,teclado) {var base=railState.active?railState.target:scroller.scrollLeft;moveRailTo(base+dir*Math.max(140,Math.round(scroller.clientWidth*.65)),teclado);}
    izq.addEventListener('click', function (e) { mover(-1,e.detail===0); });
    der.addEventListener('click', function (e) { mover(1,e.detail===0); });
    scroller.addEventListener('scroll', function () { applyEdges(); programarPosicion(); }, { passive: true });
    var lastRailWidth=window.innerWidth;
    window.addEventListener('resize', function () { if(lastRailWidth===window.innerWidth)return;lastRailWidth=window.innerWidth;stopRail(); actualizarFlechas(); cerrarMenu(); });

    // rueda vertical -> horizontal, solo si la barra todavía puede moverse para ese lado
    scroller.addEventListener('wheel', function (e) {
      if (e.ctrlKey || e.metaKey || !e.cancelable) { return; }
      var mode = e.deltaMode, dy = e.deltaY;
      if (Math.abs(dy) <= Math.abs(e.deltaX)) { stopRail(); return; }
      var width = scroller.clientWidth, left = scroller.scrollLeft;
      var max = scroller.scrollWidth - width;
      if ((dy < 0 && left <= 0) || (dy > 0 && left >= max)) { stopRail(); return; }
      if (mode === 1) { dy *= parseFloat(window.getComputedStyle(scroller).lineHeight) || 16; }
      else if (mode === 2) { dy *= width; }
      e.preventDefault();
      stopRail();scroller.scrollLeft = left + dy;
    }, { passive: false });

    // arrastre con mouse (en touch ya se desplaza solo)
    var arrastre = null, recienArrastro = false;
    scroller.addEventListener('dragstart', function (e) { e.preventDefault(); });
    scroller.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) { return; }
      arrastre = { x: e.clientX, left: scroller.scrollLeft, movio: false };
    });
    window.addEventListener('pointermove', function (e) {
      if (!arrastre) { return; }
      var dx = e.clientX - arrastre.x;
      if (Math.abs(dx) > 5) { arrastre.movio = true; scroller.classList.add('is-arrastrando'); }
      if (arrastre.movio) { scroller.scrollLeft = arrastre.left - dx; }
    });
    var finArrastre = null;
    function terminarArrastre(cancelado) {
      if (!arrastre) { return; }
      recienArrastro = !cancelado && arrastre.movio;
      arrastre = null;
      scroller.classList.remove('is-arrastrando');
      window.clearTimeout(finArrastre);
      if (recienArrastro) {
        finArrastre = window.setTimeout(function () { recienArrastro = false; }, 60);
      }
    }
    window.addEventListener('pointerup', function () { terminarArrastre(false); });
    window.addEventListener('pointercancel', function () { terminarArrastre(true); });
    window.addEventListener('blur', function () { terminarArrastre(true); });

    /* ---------- Subrubros: menú desplegable ---------- */
    var porSeccion = {};
    Array.prototype.forEach.call(scroller.querySelectorAll('a[href^="#"]'), function (a) {
      var id = idDe(a);
      var s = document.getElementById(id);
      if (!s) { return; }
      var subs = Array.prototype.filter.call(s.querySelectorAll('.n-carta__subtitulo[id]'), function (h) { return h.id !== id; });
      if (subs.length) {
        porSeccion[id] = subs;
        a.classList.add('n-chip--con-sub');
        a.setAttribute('aria-haspopup', 'true');
        a.setAttribute('aria-expanded', 'false');
      }
    });

    var menu = document.createElement('div');
    menu.className = 'n-cats__menu';
    menu.hidden = true;
    menu.inert = true;
    menu.setAttribute('aria-hidden','true');
    barra.appendChild(menu);
    var menuTimer=0;
    var chipAbierto = null, menuPinned=false, hoverTimer=0;

    function subVisible(id) {
      // solo si se está viendo ese rubro: si ya se pasó o todavía no se llegó, no se marca ninguno
      var limite = barra.getBoundingClientRect().bottom + 24, activo = null;
      var sec = document.getElementById(id);
      if (!sec) { return null; }
      var r = sec.getBoundingClientRect();
      if (r.top > limite || r.bottom <= limite) { return null; }
      (porSeccion[id] || []).forEach(function (h) { if (h.getBoundingClientRect().top <= limite) { activo = h.id; } });
      return activo;
    }

    function abrirMenu(chip, teclado) {
      var id = idDe(chip);
      var actual = subVisible(id);
      var html = '<a class="n-cats__item" href="#' + encodeURIComponent(id) + '" data-rubro="' + esc(id) + '">Ver todo ' + esc(chip.textContent.trim()) + '</a>';
      html += porSeccion[id].map(function (h) {
        return '<a class="n-cats__item' + (h.id === actual ? ' is-activo' : '') + '" href="#' + encodeURIComponent(h.id) + '" data-rubro="' + esc(id) + '">' + esc(nombreSub(h)) + '</a>';
      }).join('');
      clearTimeout(menuTimer);
      var visible=!menu.hidden;
      menu.innerHTML = html;
      menu.dataset.motion = teclado ? 'none' : 'pointer';
      menu.hidden = false;
      menu.inert=false;menu.setAttribute('aria-hidden','false');
      chipAbierto = chip;
      chip.setAttribute('aria-expanded', 'true');
      chip.classList.add('is-abierto');
      menu.style.maxHeight = '';
      menu.scrollTop = 0;
      posicionarMenu();
      if(!visible)menu.getBoundingClientRect();
      menu.classList.add('is-visible');
    }
    var posicionPendiente = null;
    function programarPosicion() {
      if (!chipAbierto || posicionPendiente !== null) { return; }
      posicionPendiente = window.requestAnimationFrame(function () {
        posicionPendiente = null;
        posicionarMenu();
      });
    }
    function posicionarMenu() {
      if (!chipAbierto) { return; }
      var rb = barra.getBoundingClientRect(), rc = chipAbierto.getBoundingClientRect();
      var rs = scroller.getBoundingClientRect();
      if (rc.right <= rs.left || rc.left >= rs.right) { cerrarMenu(); return; }
      var viewport = window.visualViewport;
      var viewTop = viewport ? viewport.offsetTop : 0;
      var viewBottom = viewTop + (viewport ? viewport.height : window.innerHeight);
      var viewLeft = viewport ? viewport.offsetLeft : 0;
      var viewRight = viewLeft + (viewport ? viewport.width : document.documentElement.clientWidth);
      var gap = 6, edge = 8;
      var below = Math.max(0, viewBottom - edge - rc.bottom - gap);
      var above = Math.max(0, rc.top - gap - viewTop - edge);
      var up = menu.scrollHeight > below && above > below;
      menu.style.maxHeight = Math.max(0, up ? above : below) + 'px';
      var desiredLeft = Math.max(viewLeft + edge, Math.min(rc.left, viewRight - edge - menu.offsetWidth));
      menu.style.left = (desiredLeft - rb.left) + 'px';
      menu.style.top = ((up ? rc.top - gap - menu.offsetHeight : rc.bottom + gap) - rb.top) + 'px';
      menu.style.setProperty('--n-menu-origin-x', Math.max(0, Math.min(menu.offsetWidth, (rc.left + rc.right) / 2 - desiredLeft)) + 'px');
      menu.style.setProperty('--n-menu-origin-y', up ? 'bottom' : 'top');
      menu.style.setProperty('--n-menu-enter-y', up ? '6px' : '-6px');
    }

    function cerrarMenu(inmediato) {
      clearTimeout(hoverTimer);menuPinned=false;
      if (!chipAbierto) { return; }
      if (posicionPendiente !== null) {
        window.cancelAnimationFrame(posicionPendiente);
        posicionPendiente = null;
      }
      menu.classList.remove('is-visible');
      menu.inert=true;menu.setAttribute('aria-hidden','true');
      clearTimeout(menuTimer);
      if(inmediato||menu.dataset.motion==='none'||window.matchMedia('(prefers-reduced-motion: reduce)').matches)menu.hidden=true;
      else menuTimer=setTimeout(function(){if(!chipAbierto)menu.hidden=true;},160);
      chipAbierto.setAttribute('aria-expanded', 'false');
      chipAbierto.classList.remove('is-abierto');
      chipAbierto = null;
    }

    function activarChip(a, teclado) {
      var id = idDe(a);
      if (porSeccion[id]) {
        if (chipAbierto===a&&menuPinned&&window.innerWidth<=992&&!teclado){cerrarMenu();return;}
        if(chipAbierto!==a){cerrarMenu(teclado);abrirMenu(a,teclado);}
        menuPinned=true;
        if(teclado){var p=menu.querySelector('.n-cats__item');if(p)p.focus({preventScroll:true});}
        else if(window.innerWidth>992)irA(id,id);
        return;
      }
      cerrarMenu();
      irA(id, id, teclado);
    }
    function scheduleHoverClose(){clearTimeout(hoverTimer);if(!menuPinned)hoverTimer=setTimeout(function(){if(!menuPinned)cerrarMenu();},110);}
    scroller.addEventListener('pointerover',function(e){
      if(e.pointerType==='touch'||window.innerWidth<=992||arrastre?.movio||menuPinned)return;
      var a=e.target.closest('a[href^="#"]');
      if(!a||!porSeccion[idDe(a)])return;
      clearTimeout(hoverTimer);
      if(chipAbierto!==a){cerrarMenu();abrirMenu(a,false);}
    });
    scroller.addEventListener('pointerout',function(e){
      if(e.pointerType==='touch'||!chipAbierto||menuPinned)return;
      if(chipAbierto.contains(e.relatedTarget)||menu.contains(e.relatedTarget))return;
      scheduleHoverClose();
    });
    menu.addEventListener('pointerenter',function(){clearTimeout(hoverTimer);});
    menu.addEventListener('pointerleave',scheduleHoverClose);
    scroller.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) { return; }
      e.preventDefault();
      if (recienArrastro) { return; }
      activarChip(a, e.detail === 0);
    });
    scroller.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) { return; }
      var a = e.target.closest && e.target.closest('a[href^="#"]');
      if (!a) { return; }
      e.preventDefault();
      activarChip(a, true);
    });

    menu.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('.n-cats__item');
      if (!a) { return; }
      e.preventDefault();
      var chip = chipAbierto;
      cerrarMenu();
      irA(idDe(a), a.getAttribute('data-rubro'), e.detail===0);
      if (chip) { chip.focus({ preventScroll: true }); }
    });

    document.addEventListener('click', function (e) {
      if (!chipAbierto) { return; }
      if (menu.contains(e.target) || chipAbierto.contains(e.target)) { return; }
      cerrarMenu();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && chipAbierto) { var c = chipAbierto; cerrarMenu(true); c.focus(); }
    });
    window.addEventListener('scroll', function () { if (chipAbierto && !window.nSpyBloqueo) { cerrarMenu(); } }, { passive: true });

    /* ---------- Altura ocupada arriba (header fijo + barra), para los saltos ---------- */
    var lastCatsHeight=-1,lastHeaderHeight=-1;
    function medir() {
      var top=parseFloat(window.getComputedStyle(barra).top)||0;
      var catsHeight=Math.round(top+barra.offsetHeight);
      var h=document.querySelector('.n-header'),headerHeight=h?h.offsetHeight:0;
      if(lastCatsHeight!==catsHeight){document.documentElement.style.setProperty('--n-cats-alto',catsHeight+'px');lastCatsHeight=catsHeight;}
      if(h&&lastHeaderHeight!==headerHeight){document.documentElement.style.setProperty('--n-header-alto',headerHeight+'px');lastHeaderHeight=headerHeight;}
    }
    medir();
    actualizarFlechas();moveIndicator(false);marco.dataset.ready="true";
    window.addEventListener('resize', medir);
    barra.addEventListener('n-cats-search-start',function(){stopRail();cerrarMenu(true);});
    barra.addEventListener('n-cats-actualizar',function(){stopRail();cerrarMenu(true);medir();actualizarFlechas();moveIndicator(false);});
    if(window.ResizeObserver)new ResizeObserver(function(entries){if(barra.classList.contains('is-search-moving')){if(!barra.classList.contains('is-search-composite'))actualizarFlechas();return;}if(Math.abs(entries[0].contentRect.width-railGeometry.width)<1)return;stopRail();medir();actualizarFlechas();moveIndicator(false);}).observe(scroller);
    if (document.fonts && document.fonts.ready) { document.fonts.ready.then(function () { medir(); actualizarFlechas();moveIndicator(false); }); }
    reducedMotion.addEventListener('change',function(){stopRail();moveIndicator(false);});

    window.addEventListener('wheel', interrumpirScroll, { passive: true });
    window.addEventListener('keydown', interrumpirScroll);
    window.addEventListener('touchstart', interrumpirScroll, { passive: true });
    // un #ancla al llegar a la página también se respeta
    if (window.location.hash && document.getElementById(decodeURIComponent(window.location.hash.slice(1)))) {
      window.setTimeout(function () { irA(decodeURIComponent(window.location.hash.slice(1))); }, 50);
    }
  }

  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', iniciar); } else { iniciar(); }
})(window, document);

/* ==========================================================================
   Pedido abierto hace más de 20 minutos [data-n-min]
   - Aviso en el carrito y en el checkout, y un aviso flotante en el catálogo
     (una vez por pedido).
   - El botón principal ("Finalizar pedido" en el carrito, "Confirmar pedido"
     en el checkout) pasa a "Actualizar pedido": en vez de avanzar, recarga para
     revisar stock y demora. Al actualizar, los 20 minutos vuelven a contar.
   ========================================================================== */
(function (window, document) {
  'use strict';
  var LIMITE = 20;
  var revisionPendiente = null;
  var SEL_BOTON = '.n-carrito__pie a.n-btn--azul, .n-co-confirmar .btnPuy';

  function ss(k, v) {
    try {
      if (v === undefined) { return window.sessionStorage.getItem(k); }
      window.sessionStorage.setItem(k, v);
    } catch (e) { return null; }
  }

  function datos() {
    var el = document.querySelector('[data-n-min]');
    if (!el) { return null; }
    if (!el.hasAttribute('data-n-t0')) { el.setAttribute('data-n-t0', String(Date.now())); }
    var orden = el.getAttribute('data-n-orden') || '';
    var desdeInicio = (parseFloat(el.getAttribute('data-n-min')) || 0) + (Date.now() - parseFloat(el.getAttribute('data-n-t0'))) / 60000;
    var revisado = parseFloat(ss('nRevisado_' + orden) || '0');
    var desdeRevision = revisado ? (Date.now() - revisado) / 60000 : Infinity;
    return { orden: orden, minutos: Math.min(desdeInicio, desdeRevision) };
  }

  function boton(b, actualizar) {
    var texto = b.querySelector('span') || b; // en el checkout el texto va en el primer <span>
    if (!b.hasAttribute('data-n-texto')) { b.setAttribute('data-n-texto', texto.textContent); }
    texto.textContent = actualizar ? 'Actualizar pedido' : b.getAttribute('data-n-texto');
    b.toggleAttribute('data-n-modo-actualizar', actualizar);
    var total = b.querySelector('.n-co-confirmar__total');
    if (total) { total.hidden = actualizar; }
  }

  function cancelarRevision() {
    window.clearTimeout(revisionPendiente);
    revisionPendiente = null;
  }

  function revisar() {
    cancelarRevision();
    var d = datos();
    if (!d || document.hidden) { return; }
    revisionPendiente = window.setTimeout(revisar, 30000);
    var pasado = d.minutos >= LIMITE;
    Array.prototype.forEach.call(document.querySelectorAll('[data-n-demorado]'), function (p) { p.hidden = !pasado; });
    Array.prototype.forEach.call(document.querySelectorAll(SEL_BOTON), function (b) { boton(b, pasado); });
    if (pasado && typeof window.negraToast === 'function' && !ss('nAviso20_' + d.orden)) {
      ss('nAviso20_' + d.orden, '1');
      window.negraToast('Tu pedido lleva más de 20 minutos abierto. Actualizalo antes de confirmar.');
    }
  }

  function actualizar() {
    var d = datos();
    if (d) { ss('nRevisado_' + d.orden, String(Date.now())); ss('nAviso20_' + d.orden, ''); }
    window.location.reload();
  }

  // En captura: corta también los handlers de fancybox (sugestivos) y el submit del checkout
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!(t instanceof Element)) { return; }
    var b = t.closest('[data-n-actualizar], [data-n-modo-actualizar]');
    if (!b) { return; }
    e.preventDefault();
    e.stopPropagation();
    actualizar();
  }, true);

  window.negraRevisarDemora = revisar;
  document.addEventListener('visibilitychange', revisar);
  window.addEventListener('pagehide', cancelarRevision);
  window.addEventListener('pageshow', revisar);
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', revisar); } else { revisar(); }
})(window, document);


(function (window, document) {
  'use strict';
  var selector = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]';
  function controls(wrap) {
    return Array.prototype.filter.call(wrap.querySelectorAll(selector), function (el) {
      return el.tabIndex >= 0 && el.getClientRects().length && getComputedStyle(el).visibility === 'visible';
    });
  }
  window.negraFichaFoco = {
    abrir: function (wrap) {
      if (!wrap) return;
      wrap.setAttribute('role', 'dialog');
      wrap.setAttribute('aria-modal', 'true');
      wrap.setAttribute('tabindex', '-1');
      var title = wrap.querySelector('.n-prod-modal__nombre');
      wrap.setAttribute('aria-label', title ? title.textContent.trim() : 'Producto');
      var close = wrap.querySelector('.fancybox-close');
      if (close) { close.setAttribute('aria-label', 'Cerrar ficha'); close.setAttribute('role', 'button'); }
      wrap.focus({ preventScroll: true });
    },
    cerrar: function (trigger) {
      if (document.querySelector('.n-carrito.is-abierto, .n-modal.is-abierto, .fancybox-opened')) return;
      if (trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
    }
  };
  document.addEventListener('keydown', function (e) {
    var wrap = document.querySelector('.shopModalProd.fancybox-opened[aria-modal="true"]');
    if (!wrap || document.querySelector('.n-carrito.is-abierto')) return;
    if (e.key === ' ' && document.activeElement.matches('.fancybox-close')) {
      e.preventDefault(); document.activeElement.click(); return;
    }
    if (e.key !== 'Tab') return;
    var list = controls(wrap);
    var i = list.indexOf(document.activeElement);
    if (!list.length || i < 0 || (e.shiftKey && i === 0) || (!e.shiftKey && i === list.length - 1)) {
      e.preventDefault();
      if (list.length) (e.shiftKey ? list[list.length - 1] : list[0]).focus();
    }
    e.stopPropagation();
  }, true);
})(window, document);

(function (window, document) {
  'use strict';

  var pendiente = null;
  var cierre = Promise.resolve();
  var actual = null;
  var scripts = {};
  var base = new URL('.', document.baseURI);

  function ruta(valor) {
    var url;
    try { url = new URL(valor, document.baseURI); } catch (e) { return null; }
    return url.origin === location.origin && /\/(?:pedir-online\.html|shop_init\.php)$/.test(url.pathname) ? url : null;
  }

  function cargarScript(nombre) {
    if (!scripts[nombre]) {
      scripts[nombre] = new Promise(function (resolve, reject) {
        var s = document.createElement('script');
        s.src = new URL(nombre, base).href;
        s.onload = resolve;
        s.onerror = function () { s.remove(); reject(new Error(nombre)); };
        document.head.append(s);
      }).catch(function (e) { delete scripts[nombre]; throw e; });
    }
    return scripts[nombre];
  }

  function abrir(valor, disparador, teclado) {
    var url = ruta(valor || (/\.html$/.test(location.pathname) ? 'pedir-online.html' : 'shop_init.php'));
    if (!url) { return Promise.resolve(false); }
    if (actual && actual.raiz.classList.contains('is-abierto')) { return Promise.resolve(true); }
    var existente = document.getElementById('nEntrada');
    if (existente && !existente.hasAttribute('data-n-embebido')) { return Promise.resolve(true); }
    if (pendiente) { return pendiente; }
    var foco = disparador || document.activeElement;
    var inicial = foco;
    var local = /\/pedir-online\.html$/.test(url.pathname);
    if (foco && foco.isConnected) { foco.setAttribute('aria-busy', 'true'); }

    pendiente = cierre.then(function () {
      if (local && url.protocol === 'file:') {
        return cargarScript('js/snapshot-order-template.js?v=entry-demo31').then(function () {
          if (typeof window.SushiSnapshotOrderTemplate !== 'string') { throw new Error('Componente local no disponible'); }
          return window.SushiSnapshotOrderTemplate;
        });
      }
      return fetch(url.href, { credentials: 'same-origin', cache: 'no-store', headers: { 'X-Requested-With': 'XMLHttpRequest' } }).then(function (r) {
        if (!r.ok || new URL(r.url || url.href).origin !== location.origin) { throw new Error('Respuesta de pedido no disponible'); }
        return r.text();
      });
    }).then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var original = doc.querySelector('#nEntrada.n-modal');
      if (!original || !original.querySelector('.n-entrada__caja [data-form="modalidad"]')) { throw new Error('Componente de pedido no disponible'); }
      var modal = document.importNode(original, true);
      // Standalone steps use H1; embedded dialogs retain H2.
      modal.querySelectorAll('h1.n-paso__titulo').forEach(function(h){
        var heading=document.createElement('h2');
        Array.from(h.attributes).forEach(function(a){heading.setAttribute(a.name,a.value);});
        while(h.firstChild)heading.appendChild(h.firstChild);
        h.replaceWith(heading);
      });
      modal.querySelectorAll('script').forEach(function (s) { s.remove(); });
      modal.classList.remove('is-abierto');
      modal.removeAttribute('data-n-fijo');
      modal.setAttribute('data-n-embebido', '');
      modal.setAttribute('aria-hidden', 'true');
      modal.inert = true;
      var salir = modal.querySelector('.n-modal__cerrar');
      if (salir) {
        var boton = document.createElement('button');
        boton.type = 'button';
        boton.className = salir.className;
        boton.setAttribute('data-n-cerrar', '');
        boton.setAttribute('aria-label', 'Cerrar pedido');
        while (salir.firstChild) { boton.append(salir.firstChild); }
        salir.replaceWith(boton);
      }
      var recursos = [];
      if (local && !window.SushiSnapshotAPI) { recursos.push(cargarScript('js/snapshot-local-api.js?v=order-info35')); }
      if (!window.SushiPaper) { recursos.push(cargarScript('js/paper-interaction.js')); }
      if (!window.negraIniciarEntrada) { recursos.push(cargarScript('js/negra-entrada.js?v=order-info35')); }
      return Promise.all(recursos).then(function () { return modal; });
    }).then(function (modal) {
      if (!window.negraIniciarEntrada || !window.NegraModal) { throw new Error('Controlador de pedido no disponible'); }
      if (foco && foco.closest('.fancybox-wrap') && window.jQuery && window.jQuery.fancybox) {
        window.jQuery.fancybox.close(true);
        foco = document.activeElement;
      }
      if (document.body.classList.contains('n-menu-abierto')) {
        var menu = document.getElementById('nHamburguesa');
        if (menu) { menu.click(); foco = menu; }
      }
      if (foco && foco.isConnected) { foco.focus({ preventScroll: true }); }
      document.body.append(modal);
      var instancia = { raiz: modal, url: url.href, foco: foco, limpiar: null };
      actual = instancia;
      modal.addEventListener('negra:cerrado', function () {
        if (instancia.limpiar) { instancia.limpiar(); }
        actual = null;
        cierre = new Promise(function (resolve) {
          modal.addEventListener('negra:salida-completa',function(){
            // Let the shared completion event reach the slider before detaching.
            queueMicrotask(function(){modal.remove();resolve();});
          },{once:true});
        });
      }, { once: true });
      try {
        instancia.limpiar = window.negraIniciarEntrada(modal);
        if (!instancia.limpiar) { throw new Error('No se pudo iniciar el pedido'); }
        modal.getBoundingClientRect();
        window.NegraModal.abrir(modal,teclado);
        var titulo = modal.querySelector('.n-paso:not([hidden]) .n-paso__titulo');
        if (titulo) { titulo.focus({ preventScroll: true }); }
        return true;
      } catch (e) {
        if (instancia.limpiar) { instancia.limpiar(); }
        modal.remove();
        actual = null;
        throw e;
      }
    }).catch(function (e) {
      console.error('NegraPedido:', e);
      if (window.swal) { window.swal({ text: 'No pudimos abrir el pedido. Probá de nuevo.', type: 'error', confirmButtonText: 'Aceptar' }); }
      else { window.alert('No pudimos abrir el pedido. Probá de nuevo.'); }
      return false;
    }).finally(function () {
      if (inicial) { inicial.removeAttribute('aria-busy'); }
      pendiente = null;
    });
    return pendiente;
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) { return; }
    var link = e.target.closest && e.target.closest('a[href]');
    if (!link || link.hasAttribute('download')) { return; }
    var url = ruta(link.href);
    if (!url) { return; }
    var carrusel = link.closest('.slick-initialized');
    if (carrusel && carrusel.slick && carrusel.slick.shouldClick === false) { return; }
    e.preventDefault();
    e.stopImmediatePropagation();
    abrir(url.href, link, window.NegraMotionInput.isKeyboard(e));
  }, true);

  window.NegraPedido = {
    abrir: abrir,
    // Explicit external handoff. Do not send the local cart, account fields,
    // card information or address to any external service.
    enlaceOficial: function(texto,clase){
      var link=document.createElement('a');
      link.href='https://www.sushiclub.com.uy/shop_init.php';
      link.target='_blank';
      link.rel='noopener noreferrer';
      link.referrerPolicy='no-referrer';
      link.className=clase||'n-link-oficial';
      link.setAttribute('data-pedido-oficial','');
      link.textContent=texto||'Ir a pedidos oficiales';
      return link;
    },
    reiniciar: function () {
      if (!actual) { return; }
      var url = actual.url, foco = actual.foco;
      window.NegraModal.cerrar(actual.raiz);
      return abrir(url, foco);
    }
  };
})(window, document);

/* Shared newsletter error contract; existing submit/captcha stays with its form. */
(function(window,document){
  'use strict';
  function clear() {
    document.querySelectorAll('.newsMail, .espaciosNewsletter').forEach(function(c){
      c.classList.remove('is-error');c.removeAttribute('aria-invalid');
      var ids=(c.getAttribute('aria-describedby')||'').split(/\s+/).filter(function(id){return id && id!=='nNewsletterError';});
      if(ids.length)c.setAttribute('aria-describedby',ids.join(' '));else c.removeAttribute('aria-describedby');
    });
    var aviso=document.querySelector('.validationEmailMsj');
    if(aviso){aviso.style.display='none';aviso.textContent='';}
  }
  function error(selector,mensaje){
    var campo=document.querySelector(selector),aviso=document.querySelector('.validationEmailMsj');
    if(!campo||!aviso)return;
    aviso.id='nNewsletterError';aviso.setAttribute('role','alert');aviso.textContent=mensaje;aviso.style.display='block';
    campo.classList.add('is-error');campo.setAttribute('aria-invalid','true');
    var ids=(campo.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
    if(ids.indexOf(aviso.id)===-1)ids.push(aviso.id);
    campo.setAttribute('aria-describedby',ids.join(' '));campo.focus({preventScroll:true});
  }
  function changed(e){if(e.target.matches('.newsMail, .espaciosNewsletter'))clear();}
  document.addEventListener('input',changed);
  document.addEventListener('change',changed);
  window.NegraUX=Object.freeze({clearNewsletter:clear,errorNewsletter:error});
})(window,document);


/* Motion bridge for the two captured product-dialog controllers.
   Keep Fancybox sizing, overlay, callbacks and focus lifecycle intact. */
(function(window,document){
  'use strict';
  function curve(){return getComputedStyle(document.documentElement).getPropertyValue('--n-ease-out').trim();}
  function productMotion(keyboard){
    var F=window.jQuery.fancybox;
    if(!F.transitions.nProductIn){
      F.transitions.nProductIn=function(){
        var item=F.current, wrap=F.wrap, node=wrap[0];
        wrap.css(item.pos).css('opacity',1);
        // Fancybox must finalize immediately so close/focus are available
        // throughout the visual entrance. The WAAPI effect is visual only.
        var animate=item.openEffect!=='none'&&node.animate;
        if(animate){
          var a=node.animate([{transform:'scale(.98)',opacity:.1},{transform:'none',opacity:1}],
            {duration:item.openSpeed,easing:curve(),fill:'both'});
          item.nProductAnimation=a;
          a.onfinish=function(){a.cancel();if(item.nProductAnimation===a)item.nProductAnimation=null;};
        }
        F._afterZoomIn();
      };
      F.transitions.nProductOut=function(){
        var item=F.current,node=F.wrap[0],s=getComputedStyle(node);
        var start={transform:s.transform,opacity:s.opacity};
        if(item.nProductAnimation){item.nProductAnimation.cancel();item.nProductAnimation=null;}
        function done(){
          if(F.current===item&&F.isClosing&&F.wrap&&F.wrap[0]===node)F._afterZoomOut();
        }
        if(item.closeEffect==='none'||!node.animate){Promise.resolve().then(done);return;}
        var a=node.animate([start,{transform:'scale(.98)',opacity:.1}],{duration:item.closeSpeed,easing:curve(),fill:'both'});
        item.nProductAnimation=a;
        a.onfinish=done;
      };
    }
    var reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return {openMethod:'nProductIn',closeMethod:'nProductOut',
      openEffect:reduce||keyboard?'none':'fade',closeEffect:reduce?'none':'fade',
      openSpeed:200,closeSpeed:150};
  }
  window.NegraProductMotion=productMotion;
})(window,document);

/* Keyboard-generated clicks have detail=1 in some Firefox builds. */
(function(window,document){
  'use strict';
  var keyTarget=null,keyTime=0;
  document.addEventListener('keydown',function(e){
    if(e.key==='Enter'||e.key===' '){keyTarget=e.target;keyTime=performance.now();}
  },true);
  document.addEventListener('pointerdown',function(){keyTarget=null;},true);
  window.NegraMotionInput=Object.freeze({
    isKeyboard:function(e){
      return e.detail===0 || !!(keyTarget&&performance.now()-keyTime<1000&&
        (keyTarget===e.target||keyTarget.contains(e.target)||e.target.contains(keyTarget)));
    }
  });
})(window,document);
