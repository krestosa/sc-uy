/* ==========================================================================
   SushiClub Uruguay · Entrada al shop en modales (estética negra)
   Modalidad → Ingresá → Dónde → Itaú → catálogo.
   Habla con shop_entrada_ajax.php, verificar_bin.php y recuperar_clave_ajax.php.
   ========================================================================== */
(function (window, document) {
  'use strict';

  // Same-document draft only. Never store credentials, card digits, or
  // address/email in browser storage. Server state is revalidated on advance.
  var borrador = null;
  var CAMPOS_BORRADOR = ['modo','turno','fecha','sucursal','tipo_domicilio','provincia','localidad','calle','altura','piso_dto','barrio_privado','lote_uf','email','recuperar_email'];
  function iniciarEntrada(raiz) {
  if (!raiz || raiz.dataset.entradaInicializada) { return; }
  raiz.dataset.entradaInicializada = '1';
  // The static capture is not a live availability calendar.
  if(window.SushiSnapshotAPI){
    var parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());
    var day=Object.fromEntries(parts.map(p=>[p.type,p.value]));
    var today=day.year+'-'+day.month+'-'+day.day;
    var end=new Date(today+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+20);
    var date=raiz.querySelector('#nFecha');
    date.min=today;date.max=end.toISOString().slice(0,10);date.value=today;
    raiz.setAttribute('data-hoy',today);
    raiz.setAttribute('data-mediodia-cerrado','0');
  }
  var demoComponent=new URL(location.href).searchParams.get('demoComponente');
  var componentPreview=['itau','login','recover','address','order-change'].includes(demoComponent);
  var activo = true;
  var ciclo = new AbortController();

  var estado = {
    logueado: raiz.getAttribute('data-logueado') === '1',
    descuentos: JSON.parse(raiz.getAttribute('data-descuentos') || '{}'),
    hoy: raiz.getAttribute('data-hoy'),
    mediodiaCerrado: raiz.getAttribute('data-mediodia-cerrado') === '1',
    modo: null,
    historial: [],
    resultados: [],
    domicilio: null,
    sucursalNombre: '',
    itauMax: 0
  };

  var $ = function (sel, ctx) { return (ctx || raiz).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || raiz).querySelectorAll(sel)); };
  var pasoActual = null, ocupado = false, descartarBorrador = false, restaurandoBorrador = true;
  var borradorActual = borrador || {};
  var claveBorrador = raiz.getAttribute('data-hoy');
  if (borradorActual.hoy !== claveBorrador) { borradorActual = {}; }
  var borradorCampos = Object.assign({}, borradorActual.campos || {});
  function guardarBorrador() {
    if (componentPreview || descartarBorrador || restaurandoBorrador) return;
    CAMPOS_BORRADOR.forEach(function (n) {
      var controles = $$('[name="' + n + '"]');
      var control = controles.find(function (c) { return c.type !== 'radio' || c.checked; });
      if (control && !control.disabled && !(n==='barrio_privado' && control.options.length<2)) borradorCampos[n] = control.value;
    });
    borrador = { hoy: claveBorrador, campos: Object.assign({}, borradorCampos) };
  }
  function restaurarCampo(n) {
    if (!Object.prototype.hasOwnProperty.call(borradorCampos,n)) return;
    $$('[name="' + n + '"]').forEach(function (c) {
      var valor = borradorCampos[n];
      if (c.disabled) return;
      if (c.type === 'radio') { if (c.value === valor) c.checked = true; }
      else if (c.type === 'date') { if (valor >= c.min && valor <= c.max) { c.value = valor; c.dispatchEvent(new Event('input')); } }
      else if (c.tagName === 'SELECT') { if (Array.from(c.options).some(function(o){return o.value === valor && !o.disabled;})) c.value = valor; }
      else if (!c.readOnly) c.value = valor;
    });
  }
  var entradaTeclado = false, transiciones = [], redimensionPaso = null;
  var cajaEntrada = $('.n-modal__caja');
  // CSS owns the intrinsic height; transitions temporarily interpolate between measured endpoints.
  var reducir = window.matchMedia('(prefers-reduced-motion: reduce)');
  raiz.addEventListener('pointerdown', function () { entradaTeclado = false; }, true);
  raiz.addEventListener('keydown', function () { entradaTeclado = true; }, true);
  function adaptarViewport() { cancelarTransicion(); }
  window.addEventListener('resize', adaptarViewport, { signal: ciclo.signal });
  if (reducir.addEventListener) { reducir.addEventListener('change', adaptarViewport, { signal: ciclo.signal }); }

  /* ---------- Utilidades ---------- */
  function esc(t) { var d = document.createElement('div'); d.textContent = t == null ? '' : String(t); return d.innerHTML; }

  var controlesOcupados = new Set(), focoOcupado = null;
  function cargando(si) {
    if(!activo) return;
    ocupado = si;
    var indicador = $('[data-cargando]');
    indicador.hidden = !si;
    indicador.setAttribute('role','status');
    indicador.setAttribute('aria-label','Cargando');
    raiz.setAttribute('aria-busy', si ? 'true' : 'false');
    if (si) {
      if (raiz.contains(document.activeElement) && !focoOcupado) focoOcupado = document.activeElement;
      $$('.n-paso--actual button').forEach(function(c){
        if (!c.disabled) { controlesOcupados.add(c); c.disabled = true; }
      });
    } else {
      controlesOcupados.forEach(function(c){ c.disabled = false; });
      controlesOcupados.clear();
      if (focoOcupado && focoOcupado.isConnected && !focoOcupado.closest('[inert],[hidden]') && document.activeElement===document.body) focoOcupado.focus({preventScroll:true});
      focoOcupado=null;
    }
  }

  function error(paso, texto, campos) {
    if (!activo) return;
    var cont = $('[data-paso="' + paso + '"]'), p = $('[data-error]', cont);
    if (!p) return;
    if (!p.id) p.id = 'nEntradaError-' + paso;
    $$('[data-ux-invalid]', cont).forEach(function(c){
      c.removeAttribute('data-ux-invalid');c.removeAttribute('aria-invalid');
      var ids = (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(function(id){return id && id !== p.id;});
      if (ids.length) c.setAttribute('aria-describedby',ids.join(' '));else c.removeAttribute('aria-describedby');
    });
    p.textContent = texto || '';
    if (texto && campos && campos.length) {
      campos.forEach(function(c){
        if (!c) return;
        c.setAttribute('data-ux-invalid','');c.setAttribute('aria-invalid','true');
        var ids=(c.getAttribute('aria-describedby')||'').split(/\s+/).filter(Boolean);
        if (ids.indexOf(p.id) === -1) ids.push(p.id);
        c.setAttribute('aria-describedby',ids.join(' '));
      });
      var primero = campos.find(function(c){return c && !c.disabled;});
      if (primero) { primero.focus({preventScroll:true}); enfocarVisible(primero); }
    }
  }
  function enfocarVisible(c) {
    var region=c.closest('.n-paso__contenido');
    if(!region || c.type==='radio') return;
    var a=c.getBoundingClientRect(), b=region.getBoundingClientRect();
    if(a.bottom>b.bottom-8)region.scrollTop+=a.bottom-b.bottom+8;
    else if(a.top<b.top+8)region.scrollTop-=b.top-a.top+8;
  }
  function encodeForm(obj) {
    return Object.keys(obj).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(obj[k] == null ? '' : obj[k]); }).join('&');
  }

  function post(url, datos) {
    if (!activo) { return Promise.resolve({ ok: false }); }
    cargando(true);
    if (window.SushiSnapshotAPI && window.SushiSnapshotAPI.handles(url)) {
      return Promise.resolve().then(function(){return window.SushiSnapshotAPI.request(url, datos);}).then(function(result){
        cargando(false);return activo ? result : {ok:false};
      },function(){cargando(false);return {ok:false,error:'No pudimos cargar los datos. Probá de nuevo.'};});
    }
    // A stalled request must release the form; never automatically retry a POST.
    var solicitud = new AbortController(), vencio = false;
    var cancelar = function(){solicitud.abort();};
    ciclo.signal.addEventListener('abort',cancelar,{once:true});
    var limite = setTimeout(function(){vencio=true;solicitud.abort();},15000);
    return fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      signal: solicitud.signal,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8', 'X-Requested-With': 'XMLHttpRequest' },
      body: encodeForm(datos)
    }).then(function (r) { return r.text(); })
      .then(function (t) {
        cargando(false);
        if (!activo) { return { ok: false }; }
        try { return JSON.parse(String(t).replace(/^﻿/, '').trim()); } catch (e) { return { ok: false, error: 'Algo falló de nuestro lado. Probá de nuevo en un momento.' }; }
      }, function () {
        cargando(false);
        return { ok: false, error: vencio ? 'La conexión tardó demasiado. Probá de nuevo.' : 'No hay conexión. Revisá tu internet y probá de nuevo.' };
      }).finally(function(){
        clearTimeout(limite);ciclo.signal.removeEventListener('abort',cancelar);
      });
  }

  function api(accion, datos) {
    datos = datos || {};
    datos.accion = accion;
    return post('shop_entrada_ajax.php', datos).then(function (r) {
      if (r && r.vencida) { ir('vencida', true); }
      return r;
    });
  }

  function alCatalogo() {
    if (!activo) return;
    if(componentPreview){var section=$('[data-paso="'+pasoActual+'"]'),note=section.querySelector('[data-demo-finish]');if(!note){note=document.createElement('p');note.className='n-aviso n-aviso--ok';note.dataset.demoFinish='';note.setAttribute('role','status');section.querySelector('.n-paso__contenido').append(note);}note.textContent='Demostración completada. No se creó un pedido.';return;}
    descartarBorrador=true;borrador=null;cargando(true);
    if(window.SushiSnapshotAPI){
      var route=window.SushiSnapshotAPI.catalogue(),turno=$('input[name=turno]:checked');
      var d=estado.domicilio;
      // One-time tab-local handoff; never put the address in the URL or localStorage.
      try{sessionStorage.setItem('sc-uy-active-order',route);sessionStorage.setItem('sc-uy-order-handoff',JSON.stringify({
        scope:route,modo:estado.modo,fecha:fechaDMY(fechaSeleccionada()),turno:turno?.value,cuentaDemo:!!estado.logueado,
        domicilio:estado.modo===2&&d?[d.calle+' '+d.altura,d.piso_dto?'Apto. '+d.piso_dto:'',d.localidad].filter(Boolean).join(', '):''
      }));}catch(_){}
      window.location.href=route+'?pedido=1';
    }else window.location.href='shop_listado.php';
  }

  /* ---------- Navegación entre pasos y puntos de avance ---------- */
  function prepararComposicion() {
    $$('.n-paso').forEach(function (paso) {
      var nombre = paso.dataset.paso;
      var pie = $('.n-modal__pie', paso);
      if (!pie) { return; }
      var contenido = document.createElement('div');
      contenido.className = 'n-paso__contenido';
      var form = $('form[data-form]', paso);
      var avance = $('.n-pasos', pie);
      if (!avance && paso.hasAttribute('data-punto')) {
        avance = document.createElement('div');
        avance.className = 'n-pasos';
        pie.append(avance);
      }
      if (avance) {
        avance.removeAttribute('aria-hidden');
        avance.setAttribute('role', 'status');
      }
      if (form && !form.id) { form.id = 'nEntradaForm-' + nombre; }
      if (nombre === 'ingresar' || nombre === 'recuperar') {
        var submit = $('button[type="submit"]', form);
        if (submit) { pie.append(submit); }
      }
      // The Itaú verification action belongs inside its form, above navigation.
      if (nombre === 'recuperar') {
        var volver = $('[data-ir="ingresar"]', pie);
        if (volver) { volver.setAttribute('aria-label', volver.textContent.trim()); volver.textContent = 'Volver'; }
      }
      if (nombre === 'ingresar') {
        var divisor = $('.n-entrada__divisor', paso);
        if (divisor) { divisor.remove(); }
        var nota = $('.n-entrada__nota', paso);
        var invitado = $('[data-accion="invitado"]', paso);
        if (nota && invitado) {
          nota.id = 'nEntradaInvitadoNota';
          invitado.setAttribute('aria-describedby', nota.id);
        }
      }
      $$('.n-btn', pie).forEach(function (boton) {
        var atras = paso.hasAttribute('data-punto') && (boton.hasAttribute('data-volver') || boton.hasAttribute('data-ir'));
        boton.classList.add(atras ? 'n-paso__atras' : 'n-paso__siguiente');
        if (boton.type === 'submit' && form) { boton.setAttribute('form', form.id); }
        boton.classList.remove('n-btn--bloque');
      });
      Array.prototype.slice.call(paso.children).forEach(function (el) { contenido.append(el); });
      paso.append(contenido, pie);
      paso.classList.add('n-paso--organizado');
      pie.classList.add('n-paso__navegacion');
      if (!paso.hasAttribute('data-punto')) { pie.classList.add('n-paso__navegacion--sesion'); }
    });
    var fecha = $('#nFecha');
    if (fecha) {
      fecha.lang = 'es-UY';
      var texto = document.createElement('span');
      texto.className = 'n-entrada__fecha';
      texto.setAttribute('aria-hidden', 'true');
      fecha.parentElement.classList.add('n-entrada__fecha-campo');
      fecha.parentElement.append(texto);
      function mostrarFecha() { texto.textContent = fecha.value ? fechaDMY(fecha.value) : ''; }
      fecha.addEventListener('input', mostrarFecha);
      fecha.addEventListener('change', mostrarFecha);
      mostrarFecha();
      fecha.addEventListener('click', function () {
        if (!entradaTeclado && fecha.showPicker) { try { fecha.showPicker(); } catch (e) {} }
      });
    }
    var escenario = document.createElement('div');
    escenario.className = 'n-paso__escenario';
    $$('.n-paso', cajaEntrada).forEach(function (paso) { escenario.append(paso); });
    cajaEntrada.append(escenario);
    cajaEntrada.classList.add('n-entrada__caja--organizada');
  }

  function puntos() {
    var total = estado.logueado ? 3 : 4;
    var paso = $('[data-paso="' + pasoActual + '"]');
    var n = paso ? parseInt(paso.getAttribute('data-punto') || '0', 10) : 0;
    if (estado.logueado && n > 1) { n -= 1; }
    $$('.n-pasos').forEach(function (cont) {
      if (!n) { cont.innerHTML = ''; cont.removeAttribute('aria-label'); return; }
      var html = '';
      for (var i = 1; i <= total; i++) { html += '<span' + (i === n ? ' class="is-actual"' : '') + '></span>'; }
      cont.innerHTML = html;
      cont.setAttribute('aria-label', 'Paso ' + n + ' de ' + total);
    });
  }

  function cancelarTransicion() {
    transiciones.forEach(function (animacion) { animacion.cancel(); });
    transiciones = [];
    if(redimensionPaso) { redimensionPaso.cancel(); redimensionPaso=null; }
    cajaEntrada.style.removeProperty('height');
    cajaEntrada.removeAttribute('data-step-resizing');
    $$('.n-paso').forEach(function (s) {
      var actual = s.dataset.paso === pasoActual;
      s.hidden = !actual;
      s.inert = !actual;
      s.classList.remove('n-paso--saliente');
      s.dataset.motion = 'none';
      s.classList.toggle('n-paso--actual', actual);
      if (actual) { s.removeAttribute('aria-hidden'); }
      else { s.setAttribute('aria-hidden', 'true'); }
    });
  }

  function tiempoPaso() {
    var estilo=getComputedStyle(raiz);
    return {duration:parseFloat(estilo.getPropertyValue('--n-paso-duration')),easing:estilo.getPropertyValue('--n-paso-ease').trim(),fill:'both'};
  }
  function alturaVisiblePaso(paso) {
    return activo && pasoActual===paso && !entradaTeclado && !reducir.matches && cajaEntrada.animate &&
      raiz.classList.contains('is-abierto') ? parseFloat(getComputedStyle(cajaEntrada).height) : NaN;
  }
  function ajustarAlturaPaso(desde, mantener) {
    if(redimensionPaso){redimensionPaso.cancel();redimensionPaso=null;}
    cajaEntrada.style.removeProperty('height');
    cajaEntrada.removeAttribute('data-step-resizing');
    if(!Number.isFinite(desde))return;
    if(mantener){
      cajaEntrada.style.height=desde+'px';
      cajaEntrada.setAttribute('data-step-resizing','');
      return;
    }
    var hasta=parseFloat(getComputedStyle(cajaEntrada).height);
    if(!Number.isFinite(hasta)||Math.abs(hasta-desde)<=.5)return;
    cajaEntrada.setAttribute('data-step-resizing','');
    var a=cajaEntrada.animate([{height:desde+'px'},{height:hasta+'px'}],tiempoPaso());
    a.currentTime=0;
    redimensionPaso=a;
    a.onfinish=function(){
      if(redimensionPaso!==a)return;
      redimensionPaso=null;
      a.cancel();
      cajaEntrada.removeAttribute('data-step-resizing');
    };
  }
  function actualizarListaPaso(paso, actualizar) {
    var desde=alturaVisiblePaso(paso);
    try { actualizar(); }
    finally { if(pasoActual===paso)ajustarAlturaPaso(desde,false); }
  }

  function ir(paso, sinHistorial, direccion) {
    var destino = $('[data-paso="' + paso + '"]');
    if (!activo || !destino || pasoActual === paso) { return; }
    var origen = pasoActual ? $('[data-paso="' + pasoActual + '"]') : null;
    var entrada = $('.n-paso__contenido', destino);
    var caja = cajaEntrada;
    var mover = !!(origen && entrada && entrada.animate && caja.animate) && !entradaTeclado && !reducir.matches;
    // Capture the currently rendered size, including an interrupted resize.
    var alturaPrevia = mover ? parseFloat(getComputedStyle(caja).height) : 0;
    cancelarTransicion();
    if (pasoActual && !sinHistorial) {
      var previo = estado.historial.lastIndexOf(paso);
      if (previo !== -1) {
        estado.historial.length = previo;
        direccion = 'back';
      } else { estado.historial.push(pasoActual); }
    }
    destino.dataset.motion = mover ? (direccion || 'forward') : 'none';
    pasoActual = paso;
    destino.hidden = false;
    destino.inert = false;
    destino.removeAttribute('aria-hidden');
    destino.classList.add('n-paso--actual');
    if (origen) {
      origen.inert = true;
      origen.setAttribute('aria-hidden', 'true');
      origen.classList.remove('n-paso--actual');
      // One visible step at all times: no translucent text over the new step.
      origen.hidden = true;
    }
    puntos();
    var titulo = destino.querySelector('.n-paso__titulo');
    raiz.scrollTop = 0;
    if (caja) { caja.scrollTop = 0; }
    var contenido = $('.n-paso__contenido', destino);
    if (contenido) { contenido.scrollTop = 0; }
    if (titulo) {
      if (!titulo.id) { titulo.id = 'nEntradaTitulo-' + paso; }
      raiz.setAttribute('aria-labelledby', titulo.id);
      titulo.focus({ preventScroll: true });
    }
    if (paso === 'local') { cargarLocales(); }
    if (paso === 'domicilio') { cargarDirecciones(); }
    if (mover) {
      animarContenidoPaso(destino,direccion);
      // Keep the visible sheet height while list data is pending, then retarget once
      // the real content arrives. Avoid shrinking to a placeholder and expanding again.
      ajustarAlturaPaso(alturaPrevia,paso==='local'||paso==='domicilio');
    }
  }

  function animarContenidoPaso(destino,direccion) {
    if(entradaTeclado||reducir.matches)return;
    var entrada=$('.n-paso__contenido',destino);
    var anim=window.SushiPaper?.slideStep(raiz,entrada,direccion,tiempoPaso());
    if(!anim)return;
    transiciones.push(anim);
    anim.onfinish=function(){
      if(transiciones.indexOf(anim)===-1)return;
      transiciones=transiciones.filter(function(a){return a!==anim;});
      anim.cancel();destino.dataset.motion='none';
    };
  }
  // Internal views (such as the bank selection/validation) use the very same
  // directional slide as the main wizard. Never overlay old and new text.
  function cambiarVistaPaso(direccion,actualizar) {
    var destino=$('[data-paso="'+pasoActual+'"]'),desde=alturaVisiblePaso(pasoActual);
    cancelarTransicion();
    actualizar();
    if(!destino||!Number.isFinite(desde))return;
    destino.dataset.motion=direccion;
    animarContenidoPaso(destino,direccion);
    ajustarAlturaPaso(desde,false);
  }

  function volver() {
    var anterior = estado.historial.pop();
    if (anterior) { ir(anterior, true, 'back'); } else { ir('modalidad', true, 'back'); }
  }

  function siguienteDonde() { ir(estado.modo === 1 ? 'local' : 'domicilio'); }

  /* ---------- 1. Modalidad ---------- */
  function fechaSeleccionada() { var f = $('#nFecha'); return f && f.value ? f.value : estado.hoy; }

  function actualizarModalidad() {
    var f = fechaSeleccionada();
    var dia = new Date(f + 'T12:00:00').getDay();
    var desc = estado.descuentos[dia] || {};
    $$('[data-desc]').forEach(function (s) {
      var pct = parseInt(desc[s.getAttribute('data-desc')] || 0, 10);
      s.textContent = pct > 0 ? 'Hasta ' + pct + '% off' : '';
    });
    var tm = $('#nTurnoTM'), tn = $('#nTurnoTN'), ayuda = $('[data-ayuda-turno]');
    var cerrado = (f === estado.hoy) && estado.mediodiaCerrado;
    tm.disabled = cerrado;
    ayuda.hidden = !cerrado;
    if (cerrado && tm.checked) { tm.checked = false; tn.checked = true; }
    if (!tm.checked && !tn.checked) { (cerrado ? tn : tm).checked = true; }
  }

  function fechaDMY(iso) { var p = iso.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; }

  /* ---------- Atajo: repetir el último pedido (lo suma negra.js al llegar a la carta) ---------- */
  function ssRep(v) {
    try {
      if (v === undefined) { return window.sessionStorage.getItem('nRepetir'); }
      if (v === null) { window.sessionStorage.removeItem('nRepetir'); } else { window.sessionStorage.setItem('nRepetir', v); }
    } catch (e) { return null; }
  }
  function mostrarUltimo(u) {
    var pendiente = ssRep();
    $$('[data-ultimo]').forEach(function (l) {
      var check = $('[data-ultimo-check]', l), tit = $('[data-ultimo-titulo]', l), det = $('[data-ultimo-detalle]', l);
      if (pendiente) {
        // viene de "Repetir pedido" en Mis pedidos
        tit.textContent = 'Sumar tu pedido N.º ' + pendiente;
        det.textContent = 'Lo agregamos al llegar a la carta, con los precios de hoy.';
        check.value = pendiente; check.checked = true; l.hidden = false;
      } else if (u && u.id) {
        tit.textContent = 'Sumar mi último pedido';
        det.textContent = u.resumen + ' · ' + u.fecha;
        check.value = String(u.id); check.checked = false; l.hidden = false;
      }
    });
  }

  function enviarModalidad(e) {
    e.preventDefault();
    error('modalidad', '');
    var modo = $('input[name="modo"]:checked');
    var turno = $('input[name="turno"]:checked');
    if (!modo) { error('modalidad', 'Elegí si querés Take Away o Delivery.', $$('input[name=modo]')); return; }
    if (!turno) { error('modalidad', 'Elegí el horario.', $$('input[name=turno]:not(:disabled)')); return; }
    var f = fechaSeleccionada();
    var date=$('#nFecha');
    if(!date.value||!date.validity.valid){error('modalidad','Elegí una fecha dentro del rango disponible.',[date]);return;}
    api('modalidad', { modo: modo.value, turno: turno.value, fecha: fechaDMY(f) }).then(function (r) {
      if (!r.ok) { error('modalidad', r.error); return; }
      estado.modo = parseInt(modo.value, 10);
      estado.logueado = !!r.logueado;
      mostrarUltimo(r.ultimo);
      if (estado.logueado) { siguienteDonde(); } else { ir('ingresar'); }
    });
  }

  /* ---------- 2. Ingresá ---------- */
  function enviarLogin(e) {
    e.preventDefault();
    error('ingresar', '');
    var form = e.target;
    var email = form.email.value.trim(), clave = form.password.value;
    if (!email || !clave) { error('ingresar', 'Completá tu e-mail y tu contraseña.', [!email && form.email, !clave && form.password].filter(Boolean)); return; }
    if (!form.email.validity.valid) { error('ingresar','Ingresá un e-mail válido.',[form.email]); return; }
    api('login', { email: email, password: clave, recordame: form.recordame.checked ? '1' : '' }).then(function (r) {
      if (!activo) return;
      if (!r.ok) { error('ingresar', r.error); return; }
      if (r.redirigir) { descartarBorrador = true; borrador = null; window.location.href = r.redirigir; return; }
      form.password.value='';
      estado.logueado = true;
      mostrarUltimo(r.ultimo);
      siguienteDonde();
    });
  }

  function invitado() {
    api('invitado').then(function (r) {
      if (!r.ok) { error('ingresar', r.error); return; }
      estado.logueado=false;
      siguienteDonde();
    });
  }

  function enviarRecuperar(e) {
    e.preventDefault();
    error('recuperar', '');
    $('[data-paso="recuperar"] [data-ok]').hidden=true;
    var email = e.target.recuperar_email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { error('recuperar', 'Ingresá un e-mail válido.', [e.target.recuperar_email]); return; }
    post('recuperar_clave_ajax.php', { item: 'Email', recuperar_email: email }).then(function (r) {
      var ok = $('[data-paso="recuperar"] [data-ok]');
      if (r && r.type === 'success') { ok.textContent = r.demo?'Solicitud de recuperación simulada. No se envió ningún correo.':'Si el e-mail está registrado, te mandamos un link. Revisá tu bandeja de entrada (y el correo no deseado).'; ok.hidden = false; }
      else { error('recuperar', (r && (r.text || r.error)) || 'No pudimos enviar el mail. Probá de nuevo.'); }
    });
  }

  /* ---------- 3a. Take Away ---------- */
  function opcion(nombre, valor, titulo, detalle, marcado) {
    return '<label class="n-opcion"><input type="radio" name="' + nombre + '" value="' + esc(valor) + '"' + (marcado ? ' checked' : '') + '>' +
      '<span class="n-opcion__cuerpo"><span class="n-opcion__titulo">' + esc(titulo) + '</span>' +
      (detalle ? '<span class="n-opcion__detalle">' + detalle + '</span>' : '') + '</span></label>';
  }

  function estadoLista(cont){
    cont.replaceChildren();
    var status=document.createElement('div');
    status.className='n-ux-list-status';
    status.setAttribute('aria-hidden','true');
    for(var i=0;i<2;i++){var placeholder=document.createElement('span');status.append(placeholder);}
    cont.append(status);
  }
  function reintentarLista(cont,accion) {
    cont.replaceChildren();
    var b=document.createElement('button');
    b.type='button';b.className='n-btn n-btn--borde n-btn--grande';
    b.dataset.accion=accion;b.textContent='Reintentar';
    cont.append(b);
  }
  function cargarLocales() {
    var cont = $('[data-lista="locales"]');
    estadoLista(cont);
    cont.classList.remove('n-opciones--tarjetas');
    error('local', '');
    api('locales').then(function (r) {
      if (!activo) return;
      actualizarListaPaso('local',function(){
      if (!r.ok) { reintentarLista(cont,'reintentar-locales');error('local', r.error); return; }
      if (!r.locales.length) {
        cont.innerHTML = '<div class="n-aviso">Ningún local atiende el día y horario que elegiste. Volvé y probá con otro turno o fecha.</div>';
        return;
      }
      renderLocales(r.locales);
      });
    });
  }

  /* Lista de locales pensada también para listas largas (Argentina ~40):
     buscador desde 7 locales, grupos por zona y "Tu último local" primero. */
  var LARGA = 7;
  function norm(t) { t = String(t || '').toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t; }
  function ultimoLocal() { try { return parseInt(window.localStorage.getItem('nUltimoLocal') || '0', 10); } catch (e) { return 0; } }

  function renderLocales(locales) {
    var cont = $('[data-lista="locales"]');
    var ultimo = ultimoLocal();
    var larga = locales.length >= LARGA;
    var tarjetas = locales.length === 2;
    cont.classList.toggle('n-opciones--tarjetas', tarjetas);
    var zonas = [];
    locales.forEach(function (l) { if (l.zona && zonas.indexOf(l.zona) === -1) { zonas.push(l.zona); } });
    var agrupar = larga && zonas.length > 1;
    var guardado = Number(borradorCampos.sucursal);
    var sel = locales.some(function(l){return l.id === guardado;}) ? guardado : locales.some(function (l) { return l.id === ultimo; }) ? ultimo : (locales.length === 1 ? locales[0].id : 0);

    function fila(l) {
      var det = esc(l.direccion) + (l.telefono ? ' · ' + esc(l.telefono) : '');
      var html = opcion('sucursal', l.id, l.nombre, det, l.id === sel);
      if (tarjetas) { html = html.replace('<span class="n-opcion__cuerpo">', '<img src="gfx/negra/sucursal.svg" alt=""><span class="n-opcion__cuerpo">'); }
      return html.replace('<label class="n-opcion"', '<label class="n-opcion" data-buscar="' + esc(norm(l.nombre + ' ' + l.direccion + ' ' + (l.zona || ''))) + '"');
    }

    var html = '';
    if (larga) {
      html += '<div class="n-buscador"><label class="sr-only" for="nBuscarLocal">Buscar local</label>' +
        '<input class="n-input" type="search" id="nBuscarLocal" placeholder="Buscá por nombre, barrio o dirección" autocomplete="off">' +
        '<img src="gfx/negra/buscar.svg" alt="" aria-hidden="true"></div>';
    }
    html += '<div class="n-opciones__scroll' + (larga ? ' is-larga' : '') + '">';
    var ultimoL = locales.filter(function (l) { return l.id === ultimo; })[0];
    if (ultimoL && locales.length > 1) {
      html += (tarjetas ? '' : '<p class="n-opciones__grupo" data-grupo>Tu último local</p>') + fila(ultimoL);
    }
    var resto = locales.filter(function (l) { return !(ultimoL && l.id === ultimoL.id && locales.length > 1); });
    if (agrupar) {
      zonas.forEach(function (z) {
        var deZona = resto.filter(function (l) { return l.zona === z; });
        if (deZona.length) { html += '<p class="n-opciones__grupo" data-grupo>' + esc(z) + '</p>' + deZona.map(fila).join(''); }
      });
      var sinZona = resto.filter(function (l) { return !l.zona; });
      if (sinZona.length) { html += '<p class="n-opciones__grupo" data-grupo>Otros</p>' + sinZona.map(fila).join(''); }
    } else {
      if (!tarjetas && ultimoL && locales.length > 1) { html += '<p class="n-opciones__grupo" data-grupo>Todos los locales</p>'; }
      html += resto.map(fila).join('');
    }
    html += '<p class="n-aviso" data-sin-resultados hidden>No encontramos locales con esa búsqueda.</p></div>';
    cont.innerHTML = html;

    var buscar = $('#nBuscarLocal');
    if (buscar) {
      buscar.addEventListener('input', function () {
        var q = norm(buscar.value.trim());
        var visibles = 0;
        $$('.n-opcion[data-buscar]', cont).forEach(function (o) {
          var ok = !q || o.getAttribute('data-buscar').indexOf(q) !== -1;
          o.hidden = !ok; if (ok) { visibles++; }
        });
        $$('[data-grupo]', cont).forEach(function (g) {
          var n = g.nextElementSibling, alguno = false;
          while (n && !n.hasAttribute('data-grupo') && n.classList.contains('n-opcion')) { if (!n.hidden) { alguno = true; } n = n.nextElementSibling; }
          g.hidden = !alguno;
        });
        $('[data-sin-resultados]', cont).hidden = visibles > 0;
      });
    }
  }

  function enviarLocal(e) {
    e.preventDefault();
    var sel = $('input[name="sucursal"]:checked');
    if (!sel) { error('local', 'Elegí un local.', $$('input[name=sucursal]')); return; }
    try { window.localStorage.setItem('nUltimoLocal', sel.value); } catch (err) {}
    api('local', { sucursal: sel.value }).then(despuesDeDonde('local'));
  }

  /* ---------- 3b. Delivery ---------- */
  function cargarDirecciones() {
    var cont = $('[data-lista="direcciones"]');
    estadoLista(cont);
    error('domicilio', '');
    api('direcciones').then(function (r) {
      if (!activo) return;
      actualizarListaPaso('domicilio',function(){
      if (!r.ok) { reintentarLista(cont,'reintentar-direcciones');error('domicilio', r.error); return; }
      var barrios = $('#nBarrio');
      barrios.innerHTML = '<option value="">Elegí el barrio</option>' + r.barrios.map(function (b) {
        return '<option value="' + b.id + '">' + esc(b.nombre) + '</option>';
      }).join('');
      $('#nTipoBarrio').disabled = !r.barrios.length;
      restaurarCampo('barrio_privado');
      restaurarCampo('tipo_domicilio'); actualizarTipo();
      if (!r.direcciones.length) { ir('nuevo', true); return; }
      cont.innerHTML = r.direcciones.map(function (d, i) {
        return opcion('direccion', d.id, d.texto, esc(d.detalle) + ' · Te lo envía ' + esc(d.sucursal), i === 0);
      }).join('') + opcion('direccion', 'nuevo', 'Domicilio nuevo', 'Cargar otra dirección', false);
      });
    });
  }

  function enviarDomicilio(e) {
    e.preventDefault();
    var sel = $('input[name="direccion"]:checked');
    if (!sel) { error('domicilio', 'Elegí un domicilio.', $$('input[name=direccion]')); return; }
    if (sel.value === 'nuevo') { ir('nuevo'); return; }
    api('direccion', { direccion: sel.value }).then(despuesDeDonde('domicilio'));
  }

  /* ---------- 3c. Domicilio nuevo ---------- */
  function tipoDomicilio() { var t = $('input[name="tipo_domicilio"]:checked'); return t ? t.value : 'casa'; }

  function actualizarTipo() {
    var t = tipoDomicilio();
    $$('[data-si-tipo]').forEach(function (el) { el.hidden = el.getAttribute('data-si-tipo').split(' ').indexOf(t) === -1; });
  }

  function actualizarDepto() {
    var loc = $('#nLocalidad');
    if ($('#nDepto').value === 'MVD') { loc.value = 'Montevideo'; loc.readOnly = true; }
    else { if (loc.readOnly) { loc.value = ''; } loc.readOnly = false; loc.placeholder = 'Ej.: Punta del Este'; }
  }

  function datosNuevo() {
    var f = $('[data-form="nuevo"]');
    return {
      tipo_domicilio: tipoDomicilio(),
      provincia: f.provincia.value,
      localidad: f.localidad.value.trim(),
      calle: f.calle.value.trim(),
      altura: f.altura.value.trim(),
      piso_dto: f.piso_dto.value.trim(),
      barrio_privado: f.barrio_privado.value,
      lote_uf: f.lote_uf.value.trim()
    };
  }

  function enviarNuevo(e) {
    e.preventDefault();
    error('nuevo', '');
    var d = datosNuevo();
    if (d.tipo_domicilio === 'barrio_cerrado') {
      if (!d.barrio_privado || !d.lote_uf) { error('nuevo', 'Elegí el barrio y completá el lote o la unidad.', [!d.barrio_privado && $('#nBarrio'), !d.lote_uf && $('#nLote')].filter(Boolean)); return; }
      api('domicilio_nuevo', d).then(despuesDeDonde('nuevo'));
      return;
    }
    if (!d.calle || !d.altura || !d.localidad) { error('nuevo', 'Completá calle, número y localidad.', [!d.calle && $('#nCalle'), !d.altura && $('#nAltura'), !d.localidad && $('#nLocalidad')].filter(Boolean)); return; }
    if (window.SushiSnapshotAPI) {
      estado.domicilio = d;
      estado.resultados = [{ formatted_address: d.calle + ' ' + d.altura + ', ' + d.localidad + ', Uruguay' }];
      mostrarResultados();
      ir('confirmar');
      return;
    }
    if (!window.google || !window.google.maps || !window.google.maps.Geocoder) { error('nuevo', 'No pudimos cargar el mapa. Recargá la página y probá de nuevo.'); return; }
    estado.domicilio = d;
    cargando(true);
    new window.google.maps.Geocoder().geocode({
      address: d.calle + ' ' + d.altura + ', ' + d.localidad + ', Uruguay',
      componentRestrictions: { country: 'UY' },
      language: 'es'
    }, function (res, st) {
      if (!activo) { return; }
      cargando(false);
      if (st !== 'OK' || !res || !res.length) { error('nuevo', 'No encontramos ese domicilio en el mapa. Revisá la calle y el número.'); return; }
      estado.resultados = res.slice(0, 3);
      mostrarResultados();
      ir('confirmar');
    });
  }

  var mapa = null, marcador = null;
  var ESTILO = [
    { elementType: 'geometry', stylers: [{ color: '#121212' }] },
    { elementType: 'labels.text.fill', stylers: [{ color: '#8a8a8a' }] },
    { elementType: 'labels.text.stroke', stylers: [{ color: '#121212' }] },
    { featureType: 'poi', stylers: [{ visibility: 'off' }] },
    { featureType: 'transit', stylers: [{ visibility: 'off' }] },
    { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#2a2a2a' }] },
    { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3d3d3d' }] },
    { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0b1a2e' }] }
  ];

  function pintarMapa(pos) {
    var el = $('[data-mapa]');
    var g = window.google.maps;
    if (!mapa) {
      mapa = new g.Map(el, { center: pos, zoom: 16, disableDefaultUI: true, clickableIcons: false, gestureHandling: 'cooperative', styles: ESTILO, backgroundColor: '#121212' });
      marcador = new g.Marker({ position: pos, map: mapa });
    } else { mapa.setCenter(pos); marcador.setPosition(pos); }
    el.classList.add('is-cargado');
  }

  function elegido() {
    var sel = $('input[name="resultado"]:checked');
    return estado.resultados[sel ? parseInt(sel.value, 10) : 0];
  }

  function mostrarResultados() {
    error('confirmar', '');
    var lista = $('[data-lista="resultados"]');
    var varios = estado.resultados.length > 1;
    lista.hidden = !varios;
    lista.innerHTML = varios ? estado.resultados.map(function (r, i) { return opcion('resultado', i, r.formatted_address, '', i === 0); }).join('') : '';
    var r = elegido();
    $('[data-direccion-texto]').textContent = r.formatted_address;
    if (!window.SushiSnapshotAPI) { pintarMapa(r.geometry.location); }
    else {
      var mapaLocal=$('[data-mapa]');
      mapaLocal.hidden=false;
      mapaLocal.classList.add('n-entrada__mapa--static');
      mapaLocal.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="360" height="180" fill="#202725"/><g fill="#2d3632" stroke="#35423b" stroke-width="1"><path d="M0 0H92V53H0ZM112 0H216V53H112ZM237 0H360V53H237ZM0 73H92V126H0ZM112 73H216V126H112ZM237 73H360V126H237ZM0 146H92V180H0ZM112 146H216V180H112ZM237 146H360V180H237Z"/></g><g stroke="#59615d" stroke-width="1" fill="none"><path d="M0 63H360M0 136H360M102 0V180M226 0V180"/></g><path d="M0 132L102 104L226 85L360 48" fill="none" stroke="#828781" stroke-width="7"/><circle cx="180" cy="89" r="21" fill="#5aa7ff" opacity=".15"/><path d="M180 55c-12 0-21 9-21 21 0 15 21 35 21 35s21-20 21-35c0-12-9-21-21-21z" fill="#438cf0" stroke="#e9f3ff" stroke-width="1.6"/><circle cx="180" cy="76" r="6" fill="#fff"/></svg><span class="n-static-map__label">Vista esquemática · Sin geolocalización</span>';
      mapaLocal.setAttribute('role','img');mapaLocal.setAttribute('aria-label','Ilustración de ubicación de demostración. No muestra calles ni coordenadas reales.');
    }
  }

  function confirmarDomicilio() {
    var r = elegido();
    var d = estado.domicilio;
    if (!r || !d) { ir('nuevo', true); return; }
    var datos = {};
    Object.keys(d).forEach(function (k) { datos[k] = d[k]; });
    if (!window.SushiSnapshotAPI) {
      datos.lat = r.geometry.location.lat();
      datos.lng = r.geometry.location.lng();
    }
    api('domicilio_nuevo', datos).then(despuesDeDonde('confirmar'));
  }

  /* ---------- Después de elegir dónde: Itaú o catálogo ---------- */
  function despuesDeDonde(paso) {
    return function (r) {
      if (!r.ok) { error(paso, r.error); return; }
      estado.sucursalNombre = r.sucursalNombre || '';
      if (r.itau) {
        estado.itauMax = r.itauMax || 0;
        estado.itauValidationAvailable = r.itauValidationAvailable !== false;
        estado.itauDemo=!!r.itauDemo;
        $('[data-sub-itau]').textContent = estado.itauDemo ? 'Probá el recorrido de Itaú con datos de demostración.' : estado.itauValidationAvailable ? 'En ' + estado.sucursalNombre + ' tenés descuento pagando con tu tarjeta Itaú.' : 'Consultá si tu tarjeta Itaú tiene beneficios para este pedido.';
        $('[data-itau-max]').textContent = estado.itauDemo?'Validación de demostración':estado.itauValidationAvailable ? (estado.itauMax ? 'Hasta ' + estado.itauMax + '% de descuento' : 'Con descuento') : 'Consultar beneficio';
        $('[data-sub-itau]').dataset.itauVerification='';
        $('[data-itau-opciones]').hidden = false;
        $('[data-form="bin"]').hidden = true;
        $('[data-btn-bin]').hidden = false;
        $('[data-ir-carta]').hidden = true;
        $('[data-paso="itau"] [data-ok]').hidden = true;
        error('itau', '');
        ir('itau');
      } else { alCatalogo(); }
    };
  }

  /* ---------- 4. Itaú ---------- */
  function itauSi() {
    cambiarVistaPaso('forward',function(){
    $('[data-itau-opciones]').hidden = true;
    // Keep the original verification UI regardless of server availability.
    var f = $('[data-form="bin"]');
    f.hidden = false;
    error('itau', '');
    $('#nBin').value = '';
    $('#nBin').readOnly=false;
    $('[data-btn-bin]').hidden=false;$('[data-ir-carta]').hidden=true;$('[data-paso="itau"] [data-ok]').hidden=true;
    $('[data-sub-itau]').textContent = estado.itauDemo?'Validación de demostración. Usá solo el código 00000000.':estado.itauValidationAvailable ? 'En ' + estado.sucursalNombre + ' tenés descuento pagando con tu tarjeta Itaú.' : 'Ingresá los primeros 8 números de tu tarjeta Itaú.';
    });
    var f=$('[data-form=bin]');
    var slide=transiciones[0];
    function enfocarBin(){if(activo&&pasoActual==='itau'&&!f.hidden)$('#nBin').focus({preventScroll:true});}
    if(slide)slide.finished.then(enfocarBin,function(){});else setTimeout(enfocarBin,30);
  }

  function itauNo() { api('sin_itau').then(function (r) { if (r.ok) { alCatalogo(); } else { error('itau', r.error); } }); }

  function enviarBin(e) {
    e.preventDefault();
    error('itau', '');
    var bin = $('#nBin').value.replace(/\D/g, '');
    if (bin.length !== 8) { error('itau', 'Ingresá los primeros 8 números de tu tarjeta.', [$('#nBin')]); return; }
    if(estado.itauValidationAvailable===false){
      $('#nBin').value='';
      error('itau','La validación de Itaú no está disponible en esta versión. Podés volver y continuar sin Itaú.');
      return;
    }
    post('verificar_bin.php', { bin: bin }).then(function (r) {
      if (!r || r.type !== 'success') {
        error('itau', window.SushiSnapshotAPI ? (r?.text || 'No pudimos validar la tarjeta. Probá de nuevo.') : 'Ese número no corresponde a una tarjeta Itaú. Revisalo o volvé y seguí sin Itaú.');
        $('#nBin').focus();
        return;
      }
      api('itau_estado').then(function (s) {
        if(!s || !s.ok){error('itau',s?.error || 'No pudimos confirmar el beneficio Itaú.');return;}
        var ok = $('[data-paso="itau"] [data-ok]');
        $('#nBin').value='';$('#nBin').readOnly=true;
        ok.textContent = s.demo?'Validación de demostración exitosa. No se aplicó un beneficio comercial.':s.descuento ? '¡Listo! Tenés ' + s.descuento + '% de descuento este mes' + (s.sucursalNombre ? ' en ' + s.sucursalNombre : '') + '.' : 'Listo, tu tarjeta Itaú quedó registrada para este pedido.';
        ok.hidden = false;
        $('[data-btn-bin]').hidden = true;
        var carta = $('[data-ir-carta]'); carta.hidden = false; carta.focus();
      });
    });
  }

  /* ---------- Eventos ---------- */
  raiz.addEventListener('submit', function (e) {
    var f = e.target.getAttribute('data-form');
    if (f && (ocupado || !activo || e.target.closest('[inert],[hidden]'))) { e.preventDefault(); return; }
    if (f === 'modalidad') { enviarModalidad(e); }
    else if (f === 'login') { enviarLogin(e); }
    else if (f === 'recuperar') { enviarRecuperar(e); }
    else if (f === 'local') { enviarLocal(e); }
    else if (f === 'domicilio') { enviarDomicilio(e); }
    else if (f === 'nuevo') { enviarNuevo(e); }
    else if (f === 'bin') { enviarBin(e); }
  });

  raiz.addEventListener('click', function (e) {
    var carta=e.target.closest('[data-ir-carta]');if(carta){e.preventDefault();if(activo&&!ocupado&&!carta.hidden)alCatalogo();return;}
    var t = e.target.closest('[data-ir],[data-volver],[data-accion]');
    if (!t) { return; }
    if (ocupado || !activo || t.closest('[inert],[hidden]')) { e.preventDefault(); return; }
    if (t.hasAttribute('data-ir')) { e.preventDefault(); ir(t.getAttribute('data-ir')); return; }
    if (t.hasAttribute('data-volver')) {
      e.preventDefault();
      if(pasoActual==='itau'&&$('[data-itau-opciones]').hidden){
        cambiarVistaPaso('back',function(){
        $('[data-form="bin"]').hidden=true;
        $('[data-sub-itau]').textContent = estado.itauDemo ? 'Probá el recorrido de Itaú con datos de demostración.' : estado.itauValidationAvailable ? 'En ' + estado.sucursalNombre + ' tenés descuento pagando con tu tarjeta Itaú.' : 'Consultá si tu tarjeta Itaú tiene beneficios para este pedido.';
        $('[data-itau-opciones]').hidden=false;$('#nBin').value='';error('itau','');
        });
        $('[data-accion="itau-si"]').focus({preventScroll:true});return;
      }
      volver();return;
    }
    var a = t.getAttribute('data-accion');
    if (a === 'reintentar-locales') { cargarLocales(); }
    else if (a === 'reintentar-direcciones') { cargarDirecciones(); }
    else if (a === 'invitado') { invitado(); }
    else if (a === 'itau-si') { itauSi(); }
    else if (a === 'itau-no') { itauNo(); }
    else if (a === 'confirmar-domicilio') { confirmarDomicilio(); }
    else if (a === 'reiniciar') { api('reiniciar').then(function (r) {
      if (!activo || !r.ok) { return; }
      descartarBorrador = true; borrador = null;
      // Restart from the order entry, not over an obsolete catalogue/checkout.
      var pagina = window.location.pathname.split('/').pop();
      if(window.SushiSnapshotAPI && /^(?:pedidos-online(?:-[\w-]+)?|carta-delivery(?:-[\w-]+)?|datos-pedido|finalizar-pedido|pedir-online)\.html$/.test(pagina)){
        window.location.replace(new URL('pedir-online.html',window.location.href).href);
        return;
      }
      if (raiz.hasAttribute('data-n-embebido') && window.NegraPedido) { window.NegraPedido.reiniciar(); }
      else { window.location.href = window.SushiSnapshotAPI ? 'pedir-online.html' : 'shop_init.php'; }
    }); }
  });

  function limpiarErrorCampo(e) {
    var c=e.target, paso=c.closest('[data-paso]');
    if (!paso) return;
    if(c.hasAttribute('data-ux-invalid') || (c.name && $$('[data-ux-invalid]',paso).some(function(x){return x.name===c.name;}))) error(paso.dataset.paso,'');
    guardarBorrador();
  }
  raiz.addEventListener('input',limpiarErrorCampo);
  raiz.addEventListener('change', function (e) {
    var n = e.target.name;
    if (e.target.id === 'nFecha') { actualizarModalidad(); }
    if (n === 'tipo_domicilio') { actualizarTipo(); }
    if (e.target.id === 'nDepto') { actualizarDepto(); }
    if (n === 'resultado') { mostrarResultados(); }
    if (n === 'modo') { error('modalidad', ''); }
    if (e.target.hasAttribute('data-ultimo-check')) {
      var v = e.target.checked ? e.target.value : null;
      ssRep(v);
      $$('[data-ultimo-check]').forEach(function (c) { c.checked = !!v; });
    }
    limpiarErrorCampo(e);
  });

  $('#nBin').addEventListener('input', function () { this.value = this.value.replace(/\D/g, '').slice(0, 8); });
  $('#nAltura').addEventListener('input', function () { this.value = this.value.replace(/[^\d]/g, '').slice(0, 6); });

  /* Para revisar la lista larga de locales desde la consola */
  window.NegraEntrada = { renderLocales: renderLocales };

  /* ---------- Inicio ---------- */
  prepararComposicion();
  var limpiarPaper = window.SushiPaper ? window.SushiPaper.attach(raiz) : function () {};
  var viewport=window.visualViewport,keyboardFrame=0;
  function keyboardFit(){
    keyboardFrame=0;
    var field=document.activeElement;
    var editing=raiz.contains(field)&&field.matches('input:not([type=radio]):not([type=checkbox]):not([type=date]):not([type=hidden]),textarea')&&!field.readOnly;
    var keyboard=viewport&&innerHeight-viewport.height>120&&viewport.scale===1&&(editing||raiz.hasAttribute('data-paper-ime'));
    raiz.toggleAttribute('data-paper-ime',!!keyboard);
    if(keyboard){
      raiz.style.setProperty('--n-ime-top',viewport.offsetTop+'px');
      raiz.style.setProperty('--n-ime-height',viewport.height+'px');
      if(editing)enfocarVisible(field);
    }else{
      raiz.style.removeProperty('--n-ime-top');raiz.style.removeProperty('--n-ime-height');
    }
  }
  function scheduleKeyboard(){if(!keyboardFrame)keyboardFrame=requestAnimationFrame(keyboardFit);}
  if(viewport){
    viewport.addEventListener('resize',scheduleKeyboard,{signal:ciclo.signal});
    viewport.addEventListener('scroll',scheduleKeyboard,{signal:ciclo.signal});
    raiz.addEventListener('focusin',scheduleKeyboard,{signal:ciclo.signal});
    raiz.addEventListener('focusout',scheduleKeyboard,{signal:ciclo.signal});
  }
  CAMPOS_BORRADOR.filter(function(n){return n!=='localidad';}).forEach(restaurarCampo);
  actualizarDepto();restaurarCampo('localidad');
  actualizarModalidad();
  actualizarTipo();
  restaurandoBorrador = false;
  var params = new URLSearchParams(window.location.search);
  var inicial = raiz.getAttribute('data-paso-inicial') || 'modalidad';
  if(componentPreview){
    estado.modo=1;estado.sucursalNombre='Carrasco';estado.itauDemo=true;estado.itauValidationAvailable=true;
    if(demoComponent==='itau'){inicial='itau';$('[data-sub-itau]').textContent='Probá el recorrido de Itaú con datos de demostración.';$('[data-itau-max]').textContent='Validación de demostración';}
    else if(demoComponent==='login')inicial='ingresar';else if(demoComponent==='recover')inicial='recuperar';
    else if(demoComponent==='address'){estado.modo=2;$('#nCalle').value='Calle de muestra';$('#nAltura').value='123';estado.domicilio=datosNuevo();estado.resultados=[{formatted_address:'Calle de muestra 123, Montevideo, Uruguay'}];mostrarResultados();inicial='confirmar';}
  }
  if(!componentPreview&&window.SushiSnapshotAPI?.activeOrder && inicial==='modalidad' && !params.get('mensajeError') && !params.get('fechaError')){
    var pedido=window.SushiSnapshotAPI.activeOrder();
    if(pedido){
      var enCurso=$('[data-paso="en-curso"]'),pie=$('.n-modal__pie',enCurso),seguir=$('a',pie),nuevo=$('[data-accion="reiniciar"]',pie);
      seguir.href=pedido.route+(pedido.context?'?pedido=1':'');
      seguir.textContent='Seguir con mi pedido';
      nuevo.textContent='Reiniciar';
      if(window.SushiStaticOrder?.orderDetails){
        $('.n-paso__contenido',enCurso).append(window.SushiStaticOrder.orderDetails(pedido.context,pedido.branch));
      }
      inicial='en-curso';
    }
  }
  ir(inicial, true);
  if (params.get('mensajeError') || params.get('fechaError')) { error('modalidad', 'Elegí de nuevo el día y el horario de tu pedido.'); }
  return function () {
    guardarBorrador();
    activo = false;
    ciclo.abort();
    if(keyboardFrame)cancelAnimationFrame(keyboardFrame);
    raiz.removeAttribute('data-paper-ime');
    limpiarPaper();
    cancelarTransicion();
    if (marcador) { marcador.setMap(null); }
    if (window.NegraEntrada && window.NegraEntrada.renderLocales === renderLocales) { delete window.NegraEntrada; }
  };
  }
  window.negraIniciarEntrada = iniciarEntrada;
  var inicial = document.getElementById('nEntrada');
  if (inicial && !inicial.hasAttribute('data-n-embebido')) { iniciarEntrada(inicial); }
})(window, document);
