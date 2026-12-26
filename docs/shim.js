/* Capa web (Safari/iPhone): guardado en IndexedDB y caras desde packs .tar.
   El juego (app.js) arranca cuando el guardado está precargado en memoria,
   para que su API síncrona de guardado funcione igual que en Android. */
(function(){
'use strict';
var cache={}, db=null, cola=Promise.resolve();
function idbAbrir(){return new Promise(function(res){
  try{
    var r=indexedDB.open('batuki-web',1);
    r.onupgradeneeded=function(){r.result.createObjectStore('kv')};
    r.onsuccess=function(){db=r.result;res()};
    r.onerror=function(){res()};
  }catch(e){res()}
})}
function idbLeerTodo(){return new Promise(function(res){
  if(!db)return res();
  try{
    var tx=db.transaction('kv','readonly').objectStore('kv');
    var req=tx.getAllKeys(), vals=tx.getAll();
    req.onsuccess=function(){vals.onsuccess=function(){
      req.result.forEach(function(k,i){cache[k]=vals.result[i]});res()}};
    req.onerror=function(){res()};
  }catch(e){res()}
})}
function idbEscribir(k,v){ /* v=null borra; encolado para no perder orden */
  cola=cola.then(function(){return new Promise(function(res){
    if(!db)return res();
    try{
      var st=db.transaction('kv','readwrite').objectStore('kv');
      var r=(v===null)?st.delete(k):st.put(v,k);
      r.onsuccess=r.onerror=function(){res()};
    }catch(e){res()}
  })});
  return cola;
}
window.__store={
  getItem:function(k){return (k in cache)?cache[k]:null},
  setItem:function(k,v){cache[k]=String(v);idbEscribir(k,cache[k])},
  removeItem:function(k){delete cache[k];idbEscribir(k,null)}
};

/* --- caras: packs .tar -> blob URLs, bajo demanda por equipo --- */
var blobs={}, packsCargando={};
function parseTar(buf,prefijo){
  var u8=new Uint8Array(buf), off=0, dec=new TextDecoder();
  while(off+512<=u8.length){
    var nombre=dec.decode(u8.subarray(off,off+100)).replace(/\0.*$/,'');
    if(!nombre)break;
    var tam=parseInt(dec.decode(u8.subarray(off+124,off+136)).replace(/[^0-7]/g,''),8)||0;
    if(tam>0)blobs[prefijo+nombre]=URL.createObjectURL(
      new Blob([u8.subarray(off+512,off+512+tam)],{type:'image/webp'}));
    off+=512+Math.ceil(tam/512)*512;
  }
}
function cargarPack(pack,prefijo){
  if(!packsCargando[pack])packsCargando[pack]=
    fetch('packs/'+pack+'.tar').then(function(r){return r.arrayBuffer()})
    .then(function(b){parseTar(b,prefijo)}).catch(function(){});
  return packsCargando[pack];
}
function packDe(ruta){
  if(ruta.indexOf('caras-dinastia/')===0)return ['caras-dinastia','caras-dinastia/'];
  if(ruta.indexOf('caras/')===0)return ['caras','caras/'];
  var m=ruta.match(/^caras-regen\/([^\/]+)\//);
  if(m)return [m[1],'caras-regen/'+m[1]+'/'];
  return null;
}
window.__caraBlob=function(ruta){
  if(blobs[ruta])return Promise.resolve(blobs[ruta]);
  var p=packDe(ruta||'');
  if(!p)return Promise.resolve(ruta);
  return cargarPack(p[0],p[1]).then(function(){return blobs[ruta]||ruta});
};
var PIXEL='data:image/gif;base64,R0lGODlhAQABAAAAACw=';
function arreglarImg(img){
  var src=img.getAttribute('src')||'';
  if(!packDe(src))return;
  img.setAttribute('src',PIXEL);
  window.__caraBlob(src).then(function(u){img.setAttribute('src',u)});
}
new MutationObserver(function(muts){
  muts.forEach(function(m){
    if(m.type==='attributes'&&m.target.tagName==='IMG')arreglarImg(m.target);
    m.addedNodes&&m.addedNodes.forEach(function(n){
      if(n.tagName==='IMG')arreglarImg(n);
      else if(n.querySelectorAll)n.querySelectorAll('img').forEach(arreglarImg);
    });
  });
}).observe(document.documentElement,
  {childList:true,subtree:true,attributes:true,attributeFilter:['src']});

/* --- arranque: precargar guardado, migrar localStorage viejo, cargar app --- */
function arrancar(){
  var s=document.createElement('script');s.src='app.js';
  s.onload=function(){
    if(document.readyState!=='loading')
      document.dispatchEvent(new Event('DOMContentLoaded'));
  };
  document.body.appendChild(s);
  if('serviceWorker' in navigator)
    navigator.serviceWorker.register('sw.js').catch(function(){});
}
idbAbrir().then(idbLeerTodo).then(function(){
  try{ /* partida de una visita anterior en localStorage: entra en IndexedDB */
    for(var i=0;i<localStorage.length;i++){
      var k=localStorage.key(i);
      if(k&&k.indexOf('batuki')===0&&!(k in cache)){
        cache[k]=localStorage.getItem(k);idbEscribir(k,cache[k]);
      }
    }
  }catch(e){}
  if(document.body)arrancar();
  else document.addEventListener('DOMContentLoaded',arrancar);
});
})();
