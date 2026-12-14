/* Static offer Papers. Shared by the website and component laboratory. */
(function(w,d){
'use strict';
const money=n=>'$'+n.toLocaleString('es-UY');
const images={'1106':'uploads_shop/productos/1106/imagenes/4_lista.jpg','1114':'uploads_shop/productos/1114/imagenes/3_lista.jpg','1117':'uploads_shop/productos/1117/imagenes/4_lista.jpg'};
const gifts=[{id:'1501',name:'Cheesecake Maracuyá',image:'uploads_shop/productos/1501/imagenes/1_lista.jpg'},{id:'1316',name:'Lujuria de chocolate',image:'uploads_shop/productos/1316/imagenes/4_lista.jpg'}];
const candidates=products=>['1106','1114','1117'].filter(id=>products[id]).map(id=>({id,name:products[id].name,price:products[id].price,image:images[id]}));
function el(tag,cls,text){const e=d.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function button(cls,text){const b=el('button',cls,text);b.type='button';return b;}
function mount(id,title,desc){
 let m=d.getElementById(id);
 if(m){if(m.classList.contains('is-abierto'))w.NegraModal.cerrar(m);m.remove();}
 m=el('div','n-modal n-static-offer');m.id=id;m.inert=true;m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-hidden','true');m.setAttribute('aria-labelledby',id+'T');
 const box=el('div','n-modal__caja'),close=button('n-modal__cerrar','');close.setAttribute('data-n-cerrar','');close.setAttribute('aria-label','Cerrar');const x=el('img');x.src='gfx/negra/cerrar.svg';x.alt='';close.append(x);
 const h=el('h2','n-titulo-l',title);h.id=id+'T';const p=el('p','n-sub',desc);const note=el('p','n-co-ayuda n-static-offer__note','Selección de demostración. No corresponde a una promoción comercial vigente.');
 const list=el('div','n-static-offer__list'),footer=el('div','n-modal__pie');box.append(close,h,p,note,list,footer);m.append(box);d.body.append(m);return {m,list,footer};
}
function card(item){
 const row=el('div','n-static-offer__item'),img=el('img','n-static-offer__photo');img.src=item.image;img.alt='';img.loading='eager';const info=el('div','n-static-offer__info');info.append(el('h3','',item.name));row.append(img,info);return {row,info};
}
function openSuggestions({products,add,remove,finish}){
 const items=candidates(products);if(!items.length){finish();return null;}
 const {m,list,footer}=mount('nStaticSuggestions','Hoy estás de suerte','Aprovechá estos productos con un descuento adicional y disfrutá.');
 const selected=new Set();
 for(const item of items){
  const {row,info}=card(item),price=el('p','n-static-offer__price',money(item.price)),b=button('n-btn n-btn--borde','Agregar');
  info.append(price);b.setAttribute('aria-label','Agregar '+item.name);b.dataset.offerId=item.id;
  b.addEventListener('click',()=>{if(selected.has(item.id)){if(remove(item.id)===false)return;selected.delete(item.id);}else{if(add(item.id)===false)return;selected.add(item.id);}
   const yes=selected.has(item.id);b.textContent=yes?'Quitar':'Agregar';b.setAttribute('aria-pressed',String(yes));b.setAttribute('aria-label',(yes?'Quitar ':'Agregar ')+item.name);row.classList.toggle('is-selected',yes);});
  b.setAttribute('aria-pressed','false');row.append(b);list.append(row);
 }
 const note=m.querySelector('.n-static-offer__note');note.textContent='Productos de muestra a precio de carta. No se aplica un descuento comercial.';
 const next=button('n-btn n-btn--azul n-btn--bloque','Finalizar pedido');next.dataset.offerContinue='';footer.append(next);
 next.addEventListener('click',()=>{w.NegraModal.cerrar(m);finish([...selected]);});
 w.NegraModal.abrir(m);return m;
}
function openGift({finish,threshold=800}){
 const {m,list,footer}=mount('nStaticGift','¡Elegí tu obsequio!','Por haber realizado tu pedido por nuestro sitio web y superar los '+threshold+' pesos con descuento incluido, tenés un obsequio. Elegí el tuyo.');
 let selected=null;
 const buttons=[];
 for(const item of gifts){
  const {row,info}=card(item);info.append(el('p','n-static-offer__price','Sin cargo · muestra'));
  const b=button('n-btn n-btn--borde','Elegir');b.dataset.giftId=item.id;b.setAttribute('aria-pressed','false');b.setAttribute('aria-label','Elegir '+item.name);row.append(b);list.append(row);buttons.push({b,row,item});
  b.addEventListener('click',()=>{selected=item;buttons.forEach(x=>{const yes=x.item.id===item.id;x.b.setAttribute('aria-pressed',String(yes));x.b.textContent=yes?'Elegido':'Elegir';x.row.classList.toggle('is-selected',yes);});next.disabled=false;});
 }
 const skip=button('n-btn n-btn--borde','Sin obsequio'),next=button('n-btn n-btn--azul','Continuar');next.disabled=true;next.dataset.giftContinue='';footer.append(skip,next);
 let completed=false;function complete(value){if(completed)return;completed=true;w.NegraModal.cerrar(m);finish(value);}
 skip.addEventListener('click',()=>complete(null));next.addEventListener('click',()=>complete(selected));w.NegraModal.abrir(m);return m;
}
w.SushiOrderOffers={openSuggestions,openGift,candidates,gifts};
})(window,document);
