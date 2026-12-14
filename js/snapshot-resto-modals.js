/* Carta Restó estática: abre el mismo Fancybox y el mismo HTML del snapshot sin AJAX. */
(function (window, document) {
  'use strict';
  var htmlByUrl = window.SushiCapturedModals || {};
  document.addEventListener('click', function (event) {
    var link = event.target.closest && event.target.closest('a.n-prod__link[href^="productos/resto/"]');
    if (!link) { return; }
    var url = link.getAttribute('href');
    var original = htmlByUrl[url];
    var $ = window.jQuery;
    if (!original || !$ || !$.fancybox || !$.fancybox.open) { return; }
    var scrollPrevio=[window.scrollX,window.scrollY];
    event.preventDefault();
    event.stopImmediatePropagation();
    $.fancybox.open({
      type: 'html',
      content: original,
      maxWidth: 480,
      maxHeight: 550,
      width: '100%',
      height: '100%',
      autoSize: false,
      closeClick: false,
      closeBtn: true,
      ...window.NegraProductMotion(window.NegraMotionInput.isKeyboard(event)),
      wrapCSS: 'fancyShopModal closeAlt shopModalProd',
      padding: 0,
      margin: 10,
      helpers: { overlay: { locked: true, speedOut: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200 } },
      afterShow: function () {
        if (window.negraCarrusel) { window.negraCarrusel(); }
        if (window.negraFichaFoco) { window.negraFichaFoco.abrir(this.wrap && this.wrap[0]); }
      },
      afterClose: function () {
        if (window.negraFichaFoco) { window.negraFichaFoco.cerrar(link); }
        if(!document.querySelector('.n-carrito.is-abierto,.n-modal.is-abierto,.fancybox-opened'))window.scrollTo({left:scrollPrevio[0],top:scrollPrevio[1],behavior:'instant'});
      }
    });
  }, true);
})(window, document);
