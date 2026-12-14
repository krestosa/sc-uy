/* Compatibilidad local con la API de entrada ausente en la captura.
   El HTML, sus pasos, los estilos y los controles originales permanecen intactos. */
(function (window) {
  'use strict';
  var KEY = 'sc-uy-local-entrada';
  var locals = [
    { id: 65, nombre: 'Carrasco', direccion: 'Calle Arocena 1601, Carrasco', zona: 'Montevideo' },
    { id: 3, nombre: 'Punta Carretas', direccion: '447 esq. Joaquin Nuñez, Punta Carretas', zona: 'Montevideo' }
  ];
  var state = { modo: 1, sucursal: 65 };
  var preview=['itau','login','recover','address','order-change'].includes(new URL(location.href).searchParams.get('demoComponente'));
  var demoBinApproved=false;
  try {
    var saved = JSON.parse(window.sessionStorage.getItem(KEY) || 'null');
    if (saved && (saved.sucursal === 65 || saved.sucursal === 3)) {
      state = { modo: saved.modo === 2 ? 2 : 1, sucursal: saved.sucursal };
    }
  } catch (_) {}
  function save() {
    if(preview)return;
    try { window.sessionStorage.setItem(KEY, JSON.stringify(state)); } catch (_) {}
  }
  var ACTIVE='sc-uy-active-order', LAST='sc-uy-checkout-route';
  var routes=['pedidos-online-carrasco.html','pedidos-online-punta-carretas.html'];
  function normalize(route){
    route=typeof route==='string'?route.replace('carta-delivery-','pedidos-online-'):'';
    return routes.includes(route)?route:null;
  }
  function keyFor(route){return 'sushiclub-carrito-local:'+route.replace('pedidos-online-','carta-delivery-');}
  function contextFor(route){
    try{
      var ctx=JSON.parse(sessionStorage.getItem('sc-uy-order-context:'+route)||'null');
      var pending=JSON.parse(sessionStorage.getItem('sc-uy-order-handoff')||'null');
      var checkout=JSON.parse(sessionStorage.getItem('sc-uy-checkout-handoff')||'null');
      if(normalize(pending?.scope)===route)ctx=pending;
      if(!ctx&&normalize(checkout?.route)===route)ctx=checkout.context;
      return ctx&&[1,2].includes(ctx.modo)&&['TM','TN'].includes(ctx.turno)&&typeof ctx.fecha==='string'&&ctx.fecha?ctx:null;
    }catch(_){return null;}
  }
  function orderFor(route){
    if(!normalize(route))return null;
    var quantity=0;
    try{
      var cart=JSON.parse(window.SushiCartStore.read(keyFor(route))||'{}');
      quantity=Object.entries(cart||{}).reduce(function(n,entry){
        var q=Number(entry[1]);return /^\d+$/.test(entry[0])&&Number.isInteger(q)&&q>0&&q<=99?n+q:n;
      },0);
    }catch(_){}
    var context=contextFor(route);
    return quantity||context?{route:route,quantity:quantity,context:context,branch:route===routes[0]?'Carrasco':'Punta Carretas'}:null;
  }
  function activeOrder(){
    try{
      var active=sessionStorage.getItem(ACTIVE);
      var selected=normalize(active);
      var current=normalize(location.pathname.split('/').pop());
      var last=normalize(localStorage.getItem(LAST));
      var checkout=JSON.parse(sessionStorage.getItem('sc-uy-checkout-handoff')||'null');
      var pending=JSON.parse(sessionStorage.getItem('sc-uy-order-handoff')||'null');
      var candidates=[current,selected,last,normalize(pending?.scope),normalize(checkout?.route),...routes].filter(Boolean);
      var orders=Array.from(new Set(candidates)).map(orderFor).filter(Boolean);
      // A saved delivery context is not an empty-cart verdict: look for real
      // quantities across the known scopes before showing the empty message.
      if(active===''){
        var reset=JSON.parse(sessionStorage.getItem('sc-uy-order-reset-state')||'null');
        if(!reset)return null;
        return orders.find(function(o){
          return o.quantity>0&&window.SushiCartStore.read(keyFor(o.route))!==reset[o.route];
        })||null;
      }
      return orders.find(function(o){return o.quantity>0;})
        || orders.find(function(o){return o.route===selected;})
        || orders[0] || null;
    }catch(_){return null;}
  }
  function restartOrder(){
    var order=activeOrder();
    try{
      if(order){
        // Only discard the order explicitly selected for restart.
        if(!window.SushiCartStore.write(keyFor(order.route),'{}'))return false;
        sessionStorage.removeItem('sc-uy-order-context:'+order.route);
      }
      sessionStorage.removeItem('sc-uy-order-handoff');
      sessionStorage.removeItem('sc-uy-checkout-handoff');
      sessionStorage.setItem(ACTIVE,'');
      var reset={};
      routes.forEach(function(route){reset[route]=window.SushiCartStore.read(keyFor(route));});
      sessionStorage.setItem('sc-uy-order-reset-state',JSON.stringify(reset));
      if(order)window.dispatchEvent(new CustomEvent('sushi:order-reset',{detail:{key:keyFor(order.route)}}));
    }catch(_){return false;}
    return true;
  }
  function respond(url, data) {
    var action = String(data.accion || '');
    if (url === 'recuperar_clave_ajax.php') {
      return String(data.recuperar_email||'').toLowerCase()==='demo@example.invalid'?{type:'success',demo:true}:{type:'error',text:'No se encontró la cuenta de demostración. No se envió ningún correo.'};
    }
    if (url === 'verificar_bin.php') { demoBinApproved=String(data.bin||'')==='00000000';return demoBinApproved?{type:'success',demo:true}:{type:'error',text:'Código de prueba no reconocido. Usá 00000000 o continuá sin Itaú.'}; }
    if (url !== 'shop_entrada_ajax.php') {
      return { ok: false, error: 'No se pudo completar la operación.' };
    }
    switch (action) {
      case 'modalidad':
        state.modo = data.modo === '2' ? 2 : 1;
        save();
        return { ok: true, logueado: false };
      case 'invitado': return { ok: true };
      case 'login':
        return String(data.email||'').toLowerCase()==='demo@example.invalid'&&data.password==='Demo1234'?{ok:true,demo:true}:{ok:false,error:'Los datos de la cuenta de demostración no coinciden.'};
      case 'locales': return { ok: true, locales: locals };
      case 'local': {
        var local = locals.filter(function (l) { return String(l.id) === String(data.sucursal); })[0];
        if (!local) { return { ok: false, error: 'Seleccioná un local.' }; }
        state.sucursal = local.id;
        save();
        return { ok: true, sucursalNombre: local.nombre, itau: true, itauValidationAvailable: true, itauDemo: true };
      }
      case 'direcciones': return { ok: true, direcciones: [], barrios: [] };
      case 'domicilio_nuevo':
        // La captura no incluye geocodificación ni verificación de cobertura.
        state.sucursal = 65;
        save();
        return { ok: true, sucursalNombre: 'Carrasco', itau: true, itauValidationAvailable: true, itauDemo: true };
      case 'direccion':
        return { ok: false, error: 'No hay direcciones guardadas en esta copia.' };
      case 'sin_itau': demoBinApproved=false;return { ok: true };
      case 'itau_estado': return demoBinApproved?{ok:true,demo:true,sucursalNombre:state.sucursal===3?'Punta Carretas':'Carrasco'}:{ok:false,error:'Validá primero el código de demostración.'};
      case 'reiniciar':
        if(!restartOrder())return {ok:false};
        state = { modo: 1, sucursal: 65 };
        save();
        return { ok: true };
      default:
        return { ok: false, error: 'No se pudo completar la operación.' };
    }
  }
  window.SushiSnapshotAPI = {
    activeOrder: activeOrder,
    handles: function (url) {
      return /^(shop_entrada_ajax|recuperar_clave_ajax|verificar_bin)\.php(?:\?.*)?$/.test(url);
    },
    request: function (url, data) {
      var isFixture=url==='verificar_bin.php'||url==='recuperar_clave_ajax.php'||data?.accion==='login';
      return isFixture?new Promise(resolve=>setTimeout(()=>resolve(respond(url,data||{})),350)):Promise.resolve(respond(url, data || {}));
    },
    catalogue: function () {
      return state.sucursal === 3
        ? 'pedidos-online-punta-carretas.html'
        : 'pedidos-online-carrasco.html';
    }
  };
})(window);
