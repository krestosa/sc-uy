(function(){
'use strict';
const form=document.querySelector('#scAlta');if(!form)return;
const $=s=>document.querySelector(s),first=$('#altaClave1'),second=$('#altaClave2'),birth=$('#altaNacimiento'),button=form.querySelector('button[type=submit]'),message=$('[data-alta-error]'),preview=new URL(location.href).searchParams.get('demoComponente')==='registration';
const result=$('#nAltaResultado');let busy=false,timer=0;
birth.max=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Montevideo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function verify(){second.setCustomValidity(second.value&&first.value!==second.value?'Las contraseñas no coinciden.':'');}
function feedback(text){message.textContent=text;message.hidden=!text;}
function resetError(){feedback('');form.querySelectorAll('[aria-invalid=true]').forEach(x=>x.removeAttribute('aria-invalid'));}
function busyState(value){busy=value;button.disabled=value;button.textContent=value?'Procesando…':'Confirmar pedido';form.setAttribute('aria-busy',String(value));}
form.addEventListener('input',e=>{if(e.target===first||e.target===second)verify();if(e.target.id==='altaTelefono'||e.target.id==='altaDocumento')e.target.value=e.target.value.replace(/\D/g,'');resetError();});
form.addEventListener('change',resetError);
form.addEventListener('submit',e=>{
  e.preventDefault();e.stopImmediatePropagation();if(busy)return;
  verify();resetError();
  const invalid=[...form.querySelectorAll('input,textarea')].find(x=>!x.checkValidity());
  if(invalid){invalid.setAttribute('aria-invalid','true');const label=invalid.labels?.[0]?.innerText?.trim()||'los términos y condiciones';feedback(invalid===second&&second.validity.customError?'Las contraseñas no coinciden.':invalid.type==='email'&&invalid.value?'Ingresá un e-mail válido.':'Revisá '+label+'.');invalid.focus({preventScroll:true});invalid.scrollIntoView({block:'nearest'});return;}
  busyState(true);
  timer=setTimeout(()=>{busyState(false);form.reset();verify();resetError();window.NegraModal.abrir(result);},350);
},true);
const fill=$('[data-alta-fill-demo]');if(preview){fill.hidden=false;fill.addEventListener('click',()=>{const data={altaNombre:'Demo',altaApellido:'SushiClub',altaEmail:'demo@example.invalid',altaClave1:'Demo1234',altaClave2:'Demo1234',altaTelefono:'099000000',altaDocumento:'00000000',altaNacimiento:'2000-01-01',altaObs:'Ejemplo sin envío'};for(const [id,value] of Object.entries(data))$('#'+id).value=value;form.querySelector('input[type=checkbox]').checked=true;verify();resetError();});}
window.addEventListener('pagehide',()=>clearTimeout(timer));
busyState(false);
})();
