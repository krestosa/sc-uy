/* Checkout dialogs reproduced from the captured original. Local state only. */
(function(){
'use strict';
const $=s=>document.querySelector(s);
const checkout=$('#scCheckout');if(!checkout)return;
const params=new URL(location.href).searchParams;
const route=(history.state?.scCheckout?.route||params.get('origen'))?.includes('punta-carretas')?'punta-carretas':'carrasco';
const namespace='sc-uy-static-checkout:'+route+':';
const read=k=>{try{return sessionStorage.getItem(namespace+k);}catch(_){return null;}};
const mark=k=>{if(params.has('demoComponente'))return;try{sessionStorage.setItem(namespace+k,'1');}catch(_){}};
const wpp=$('#nCheckoutWpp'),profile=$('#nCheckoutProfile');
const wf=$('#scWpp'),pf=$('#scProfile'),area=$('#nWppArea'),number=$('#nWppNumber'),no=$('#nNoWpp'),birth=$('#nProfileBirth');
const ws=$('[data-static-wpp-status]'),ps=$('[data-static-profile-status]');
let accountDemo=false;try{accountDemo=!!JSON.parse(sessionStorage.getItem('sc-uy-order-context:pedidos-online-'+route+'.html')||'null')?.cuentaDemo;}catch(_){}
const mode=params.get('escenario')||(accountDemo?'cuenta':'invitado');
const preview=params.get('demoComponente');
function status(node,text){node.textContent=text;node.hidden=!text;}
function clearWpp(){area.value='598';number.value='';no.checked=false;area.disabled=number.disabled=false;status(ws,'');}
function clearProfile(){birth.value='';status(ps,'');}
function maybeProfile(){if(!preview&&mode==='cuenta'&&!read('profile'))window.NegraModal.abrir(profile);}
function closeWpp(){mark('wpp');window.NegraModal.cerrar(wpp);}
no.addEventListener('change',()=>{area.disabled=number.disabled=no.checked;if(no.checked){number.value='';status(ws,'');}});
for(const input of [area,number])input.addEventListener('input',()=>{input.value=input.value.replace(/\D/g,'');status(ws,'');});
wf.addEventListener('submit',e=>{e.preventDefault();if(!no.checked&&(!/^\d{1,4}$/.test(area.value)||!/^\d{7,12}$/.test(number.value))){status(ws,'Completá el código y el celular, o seleccioná No tengo WhatsApp.');return;}clearWpp();closeWpp();});
wpp.addEventListener('negra:cerrado',()=>{clearWpp();mark('wpp');maybeProfile();});
birth.max=new Date().toISOString().slice(0,10);
pf.addEventListener('submit',e=>{e.preventDefault();if(!birth.value||!birth.checkValidity()){status(ps,'Ingresá una fecha de nacimiento válida.');return;}clearProfile();mark('profile');window.NegraModal.cerrar(profile);});
profile.addEventListener('negra:cerrado',()=>{clearProfile();mark('profile');});
function init(){
 if(preview){if(preview==='whatsapp')window.NegraModal.abrir(wpp);if(preview==='profile')window.NegraModal.abrir(profile);return;}
 if(checkout.hidden){try{sessionStorage.removeItem(namespace+'wpp');sessionStorage.removeItem(namespace+'profile');}catch(_){}return;}
 if(!read('wpp'))window.NegraModal.abrir(wpp);else maybeProfile();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
window.addEventListener('sushi:order-reset',()=>{try{sessionStorage.removeItem(namespace+'wpp');sessionStorage.removeItem(namespace+'profile');}catch(_){}});
})();