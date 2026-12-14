// WebMCP: public queries over the local HTML snapshot. No commercial backend.
const base = new URL('../', import.meta.url);
const locations = [
  {id:'carrasco',name:'Carrasco',channels:['resto','delivery'],institutional:false},
  {id:'punta-carretas',name:'Punta Carretas',channels:['resto','delivery'],institutional:true},
  {id:'punta-del-este',name:'Punta del Este',channels:[],institutional:true}
];
const snapshot={snapshot:true,captured_on:'2026-11-19',live:false};
const clean = s => (s||'').replace(/\s+/g,' ').trim();
const norm = s => clean(s).normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
const read = (el,sel) => clean(el.querySelector(sel)?.textContent);
const error = (code,message) => ({ok:false,...snapshot,error:{code,message}});
const ok = (data,source,extra={}) => ({ok:true,...snapshot,source,...extra,data});
const byId = id => locations.find(l=>l.id===id);
const money = text => {
  const m=clean(text).match(/^\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?$/);
  return m ? Number(m[1].replace(/\./g,''))*100+Number(m[2]||0) : null;
};
async function load(file,signal){
  signal?.throwIfAborted();
  const response=await fetch(new URL(file,base),{signal,credentials:'omit',redirect:'error'});
  if(!response.ok) throw Error('Snapshot inaccessible');
  const template=document.createElement('template');
  template.innerHTML=await response.text();
  signal?.throwIfAborted();
  return template.content;
}
// Immutable captured data, cached only for the lifetime of the document.
// Each caller can cancel independently; no cancelled caller poisons the shared fetch.
const cache=new Map();
function memo(key,work,signal){
  signal?.throwIfAborted();
  let pending=cache.get(key);
  if(!pending){
    pending=Promise.resolve().then(work);
    cache.set(key,pending);
    pending.catch(()=>{if(cache.get(key)===pending)cache.delete(key);});
  }
  if(!signal)return pending;
  return new Promise((resolve,reject)=>{
    const abort=()=>reject(signal.reason);
    signal.addEventListener('abort',abort,{once:true});
    pending.then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
  });
}
function menu(location,channel,signal){
  return memo('menu:'+location.id+':'+channel,()=>parseMenu(location,channel),signal);
}
async function parseMenu(location,channel){
  const source='carta-'+channel+'-'+location.id+'.html';
  const doc=await load(source,AbortSignal.timeout(15000));
  const categories=[], products=[];
  for(const section of doc.querySelectorAll('section.n-catalogo__seccion,section.n-carta__seccion')){
    const id=section.id, name=read(section,'.n-carta__titulo');
    if(!id||!name) throw Error('Invalid category');
    categories.push({id,name});
    for(const item of section.querySelectorAll('article.n-prod')){
      const id=item.querySelector('.producto-id')?.getAttribute('value'), name=read(item,'.n-prod__nombre');
      if(!id||!name) throw Error('Invalid product');
      const price_minor=money(read(item,'.n-precio'));
      const previous_price_minor=money(read(item,'.n-precio-viejo'));
      const href=item.querySelector('a.n-prod__link')?.getAttribute('href');
      products.push({id,name,category_id:section.id,description:read(item,'.n-prod__desc'),
        price_minor,previous_price_minor,currency:'UYU',listed_out_of_stock:item.classList.contains('is-sin-stock'),
         order_eligible:channel==='delivery'&&!item.hasAttribute('data-order-ineligible')&&!item.classList.contains('is-sin-stock')&&price_minor>0,
         ...(item.hasAttribute('data-order-ineligible')?{order_ineligible_reason:item.getAttribute('data-order-ineligible')}:{}),
        ...(href&&/^productos\/(?:resto|delivery)\/[a-z0-9-]+\.html$/i.test(href)?{detail_path:href}:{})});
    }
  }
  if(!categories.length||!products.length) throw Error('Missing catalogue');
  const productsById=new Map(products.map(p=>[p.id,p]));
  const searchIndex=products.map(p=>({product:p,text:norm(p.name+' '+p.description)}));
  return {source,categories,products,productsById,searchIndex};
}
const str=(maxLength=80)=>({type:'string',minLength:1,maxLength});
const channel={type:'string',enum:['resto','delivery','takeaway']};
const scope={location_id:str(),channel};
const integer=(minimum,maximum)=>({type:'integer',minimum,maximum});
function valid(input,properties,required){
  if(!input||typeof input!=='object'||Array.isArray(input)) return false;
  if(required.some(k=>!Object.hasOwn(input,k))) return false;
  return Object.entries(input).every(([k,v])=>{
    if(!Object.hasOwn(properties,k))return false;
    const r=properties[k];
    if(r.type==='string')return typeof v==='string'&&(r.enum?r.enum.includes(v):v.trim().length>=r.minLength&&v.length<=r.maxLength);
    return Number.isSafeInteger(v)&&v>=r.minimum&&v<=r.maximum;
  });
}
export function createTools(){
  const tool=(name,description,properties,required,execute,readOnly=true)=>({
    name,description:description+' Datos comerciales de captura local, no vigentes.',
    inputSchema:{type:'object',properties,required,additionalProperties:false},
    annotations:{readOnlyHint:readOnly,untrustedContentHint:true},
    async execute(input={}, {signal}={}){
      signal?.throwIfAborted();
      if(!valid(input,properties,required))return error('INVALID_INPUT','Parámetros inválidos.');
      try{
        const location=input.location_id?byId(input.location_id):null;
        if(input.location_id&&!location)return error('NOT_FOUND','Sucursal no encontrada.');
        const result=await execute(input,location,signal);
        signal?.throwIfAborted();
        return structuredClone(result);
      }catch(e){if(signal?.aborted)throw e;return error('BACKEND_UNAVAILABLE','No se pudo leer la captura local.');}
    }
  });
  const catalog=async(l,c,s)=>l.channels.includes(c)?menu(l,c,s):null;
  const unavailable=()=>error('UNAVAILABLE','No hay carta capturada para esa combinación de sucursal y canal.');
  const tools=[
    tool('list_locations','Lista sucursales y canales con carta capturada.',{channel},[],async(i)=>ok(locations.filter(l=>!i.channel||l.channels.includes(i.channel)).map(l=>({...l})),['carta-resto.html','carta-delivery.html','nuestros-espacios-uruguay.html'])),
    tool('get_location','Consulta los datos públicos publicados de una sucursal.',{location_id:str()},['location_id'],async(i,l,s)=>{
      if(!l.institutional)return ok({...l,address:null,phone:null,hours:null},'carta-delivery-carrasco.html',{institutional_details_available:false});
      const source='nuestros-espacios-uruguay.html',doc=await memo('locations:'+source,()=>load(source,AbortSignal.timeout(15000)),s);
      const node=[...doc.querySelectorAll('article.n-local')].find(n=>norm(read(n,'.n-local__nombre'))===norm(l.name));
      if(!node)throw Error('Missing location');
      const hours=node.querySelector('.n-local__horario');
      return ok({...l,address:read(node,'.n-local__datos li:first-child span'),phone:read(node,'a[href^="tel:"]'),hours:hours?[...hours.childNodes].filter(n=>n.nodeType===3).map(n=>clean(n.textContent)).filter(Boolean):[]},source);
    }),
    tool('list_categories','Lista categorías de una carta.',scope,['location_id','channel'],async(i,l,s)=>{
      const m=await catalog(l,i.channel,s);return m?ok(m.categories,m.source):unavailable();
    }),
    tool('search_products','Busca productos por texto, categoría y precio máximo en centésimos UYU.',{...scope,query:str(120),category_id:str(),max_price_minor:integer(0,100000000),cursor:integer(0,100000),limit:integer(1,50)},['location_id','channel'],async(i,l,s)=>{
      const m=await catalog(l,i.channel,s);if(!m)return unavailable();
      if(i.category_id&&!m.categories.some(c=>c.id===i.category_id))return error('NOT_FOUND','Categoría no encontrada.');
      const words=norm(i.query||'').split(' ').filter(Boolean);
      const matches=m.searchIndex.filter(({product:p,text})=>words.every(word=>text.includes(word))&&(!i.category_id||p.category_id===i.category_id)&&(i.max_price_minor===undefined||p.price_minor!==null&&p.price_minor<=i.max_price_minor)).map(({product})=>product);
      const offset=i.cursor??0,limit=i.limit??20;
      return ok(matches.slice(offset,offset+limit),m.source,{location_id:l.id,channel:i.channel,currency:'UYU',total:matches.length,next_cursor:offset+limit<matches.length?offset+limit:null});
    }),
    tool('get_product','Consulta un producto por su ID publicado.',{...scope,product_id:str()},['location_id','channel','product_id'],async(i,l,s)=>{
      const m=await catalog(l,i.channel,s);if(!m)return unavailable();
      const p=m.productsById.get(i.product_id);
      return p?ok(p,m.source,{location_id:l.id,channel:i.channel}):error('NOT_FOUND','Producto no encontrado.');
    }),
    tool('list_promotions','Consulta descuentos de precio capturados y estado de la página de beneficios.',scope,['location_id','channel'],async(i,l,s)=>{
      const m=await catalog(l,i.channel,s);
      const source=l.institutional?'beneficios-'+l.id+'.html':null;
      const doc=source?await memo('benefits:'+source,()=>load(source,AbortSignal.timeout(15000)),s):null;
      const benefit_status=doc?read(doc,'.n-vacio h2'):null;
      if(!m&&!doc)return unavailable();
      const data=m?m.products.filter(p=>p.price_minor!==null&&p.previous_price_minor>p.price_minor).map(p=>({product_id:p.id,name:p.name,price_minor:p.price_minor,previous_price_minor:p.previous_price_minor,currency:'UYU'})):[];
      return ok(data,[m?.source,source].filter(Boolean),{location_id:l.id,channel:i.channel,benefit_status,catalogue_available:!!m,validity_verified:false});
    }),
    tool('open_order','Abre el asistente visual de pedidos local sin confirmar compra.',{},[],async()=>{
      if(typeof window.NegraPedido?.abrir!=='function')return error('UNAVAILABLE','Asistente no disponible en esta página.');
      const opened=await window.NegraPedido.abrir();
      return opened===true?ok({opened:true,checkout:false},'js/negra.js'):error('UNAVAILABLE','No se pudo abrir el asistente.');
    },false)
  ];
  const localCart=typeof window!=='undefined'?window.SushiSnapshotCart:null;
  if(localCart){
    const version=str(100),request=str(100);
    const mutation={expected_version:version,request_id:request};
    const wrap=result=>result.ok?ok(result.data,'js/snapshot-native-cart.js',{scope:'local_document'}):error(result.error.code,result.error.message);
    tools.push(
      tool('get_cart','Consulta el carrito local de esta carta; no es una sesión comercial.',{},[],async()=>ok(localCart.get(),'js/snapshot-native-cart.js',{scope:'local_document'})),
      tool('add_to_cart','Agrega un producto de esta carta al carrito local, sin enviar pedido.',{...mutation,product_id:str(),quantity:integer(1,99)},['expected_version','request_id','product_id','quantity'],async(i)=>wrap(localCart.modify('add',i)),false),
      tool('update_cart','Establece la cantidad absoluta de una línea del carrito local.',{...mutation,line_id:str(),quantity:integer(1,99)},['expected_version','request_id','line_id','quantity'],async(i)=>wrap(localCart.modify('update',i)),false),
      tool('remove_from_cart','Elimina una línea del carrito local.',{...mutation,line_id:str()},['expected_version','request_id','line_id'],async(i)=>wrap(localCart.modify('remove',i)),false),
      tool('review_order','Abre el carrito local para revisión visual; el checkout no está disponible.',{expected_version:version},['expected_version'],async(i)=>wrap(localCart.review(i.expected_version)),false)
    );
  }
  return tools;
}
let registration;
export function register(doc=document){
  if(typeof doc.modelContext?.registerTool!=='function')return Promise.resolve({supported:false,registered:[]});
  if(registration)return registration;
  const controller=new AbortController();
  registration=(async()=>{
    const tools=createTools();
    try{
      for(const tool of tools)await doc.modelContext.registerTool(tool,{signal:controller.signal});
      return {supported:true,registered:tools.map(t=>t.name)};
    }catch(e){controller.abort();registration=undefined;throw e;}
  })();
  try { doc.modelContext.waitForToolsUntil?.(registration); } catch { /* optional API */ }
  return registration;
}
if(typeof document!=='undefined'&&location.protocol!=='file:'){
  register().catch(()=>console.warn('SushiClub WebMCP: registro no disponible.'));
}
