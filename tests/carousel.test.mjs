import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { JSDOM,VirtualConsole } from 'jsdom';
import { createTestimonyCarousel } from '../src/scripts/testimonio-carousel.js';
test('carrusel: estados, reloj, lectura, foco, tacto, movimiento reducido y paginación',async t=>{
 const dom=new JSDOM(await readFile('dist/historias/index.html','utf8'),{url:'http://localhost:4321',pretendToBeVisual:true,virtualConsole:new VirtualConsole()});
 globalThis.document=dom.window.document;globalThis.MutationObserver=dom.window.MutationObserver;
 const motion=new EventTarget();motion.matches=false;globalThis.matchMedia=()=>motion;
 globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;}observe(){this.callback([{isIntersecting:true}]);}disconnect(){}};
 t.mock.timers.enable({apis:['setTimeout']});let loads=0,canLoadMore=false;const imageReads=[];
 const root=document.querySelector('[data-carousel-group=familias]'),carousel=createTestimonyCarousel(root,{hasMore:()=>canLoadMore,loadMore:()=>{loads++;canLoadMore=false;},loadImage:async id=>{imageReads.push(id);return{mime:'image/webp',bytes:{toUint8Array:()=>new Uint8Array([82,73,70,70])}};}});
 const item=(id,text='Texto de prueba local.')=>({id,text,displayName:'Prueba Local',category:'Familiar'});
 const active=()=>root.querySelector('.is-active')?.getAttribute('aria-label');
 try{
 await t.test('cero: sin carrusel vacío, flechas o temporizador',()=>{carousel.setItems([]);assert.equal(root.querySelector('[data-viewport]').hidden,true);assert.equal(root.dataset.autoplay,'false');});
 await t.test('uno: lectura estática y controles ocultos',()=>{carousel.setItems([item('one')]);assert.equal(root.querySelector('[data-carousel-controls]').hidden,true);assert.equal(root.dataset.autoplay,'false');});
 await t.test('múltiples: avance exactamente a los 5 segundos',()=>{carousel.setItems([item('one'),item('two','Texto largo de prueba. '.repeat(40)),item('three')]);assert.equal(root.dataset.autoplay,'true');t.mock.timers.tick(4999);assert.equal(active(),'1 de 3');t.mock.timers.tick(1);assert.equal(active(),'2 de 3');});
 await t.test('Leer más pausa y expone texto completo',()=>{const more=root.querySelector('.is-active [data-read-more]');more.click();assert.equal(more.getAttribute('aria-expanded'),'true');assert.equal(root.dataset.autoplay,'false');});
 await t.test('transición circular conserva los vecinos a ambos extremos',()=>{root.querySelector('[data-indicators] button').click();assert.equal(root.querySelectorAll('.testimony-slide')[2].style.getPropertyValue('--slide-offset'),'-1');root.querySelector('[data-previous]').click();assert.equal(root.querySelectorAll('.testimony-slide')[0].style.getPropertyValue('--slide-offset'),'1');root.querySelectorAll('[data-indicators] button')[1].click();});
 await t.test('flechas, indicadores y teclado operan sin cambiar el foco',()=>{root.querySelector('[data-next]').click();assert.equal(active(),'3 de 3');root.querySelector('[data-indicators] button').click();assert.equal(active(),'1 de 3');root.querySelector('[data-viewport]').dispatchEvent(new dom.window.KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));assert.equal(active(),'2 de 3');});
 await t.test('gesto horizontal táctil y gesto vertical sin avance',()=>{
  const view=root.querySelector('[data-viewport]');view.dispatchEvent(new dom.window.MouseEvent('pointerdown',{clientX:250,clientY:100,bubbles:true}));view.dispatchEvent(new dom.window.MouseEvent('pointerup',{clientX:80,clientY:105,bubbles:true}));assert.equal(active(),'3 de 3');
  view.dispatchEvent(new dom.window.MouseEvent('pointerdown',{clientX:250,clientY:100,bubbles:true}));view.dispatchEvent(new dom.window.MouseEvent('pointerup',{clientX:240,clientY:280,bubbles:true}));assert.equal(active(),'3 de 3');
 });
 await t.test('pausa explícita y enfoque detienen el reloj',()=>{const button=root.querySelector('[data-rotation]');button.click();assert.equal(root.dataset.autoplay,'true');root.querySelector('[data-viewport]').focus();assert.equal(root.dataset.autoplay,'false');t.mock.timers.tick(5000);assert.equal(active(),'3 de 3');});
 await t.test('prefers-reduced-motion impide autoplay',()=>{motion.matches=true;motion.dispatchEvent(new Event('change'));assert.equal(root.dataset.autoplay,'false');assert.equal(root.querySelector('[data-rotation]').disabled,true);});
 await t.test('nuevas publicaciones conservan la lectura activa y no duplican tarjetas',()=>{carousel.setItems([item('one'),item('two','Texto largo de prueba. '.repeat(40)),item('three'),item('four')]);assert.equal(active(),'3 de 4');assert.equal(root.querySelectorAll('.testimony-slide').length,4);});
 await t.test('carga de otra página es explícita y vuelve a cero limpiamente',()=>{root.querySelector('[data-load-more]').click();assert.equal(loads,1);carousel.setItems([]);assert.equal(root.dataset.autoplay,'false');assert.equal(root.querySelectorAll('.testimony-slide').length,0);});
 await t.test('carga progresiva supera seis y vuelve al principio sin afectar al otro carrusel',()=>{
  carousel.setItems(Array.from({length:6},(_,i)=>item(`page-${i}`)));canLoadMore=true;
  const before=loads;for(let i=0;i<4;i++)root.querySelector('[data-next]').click();assert.equal(loads,before+1);
  root.querySelector('[data-next]').click();assert.equal(loads,before+1);
  carousel.setItems(Array.from({length:14},(_,i)=>item(`page-${i}`)));assert.equal(active(),'6 de 14');
  for(let i=0;i<9;i++)root.querySelector('[data-next]').click();assert.equal(active(),'1 de 14');
  motion.matches=false;motion.dispatchEvent(new Event('change'));root.querySelector('[data-rotation]').click();
  for(let i=1;i<=14;i++){t.mock.timers.tick(5000);assert.equal(active(),`${i%14+1} de 14`);}
  const otherRoot=document.querySelector('[data-carousel-group=voluntariado]'),other=createTestimonyCarousel(otherRoot,{loadMore(){},loadImage(){}});
  other.setItems([item('community-one'),item('community-two')]);root.querySelector('[data-next]').click();assert.equal(otherRoot.querySelector('.is-active').getAttribute('aria-label'),'1 de 2');other.stop();carousel.setItems([]);
 });
 await t.test('foto directa: carga solo al mostrarla, ampliación y texto sin huecos',async()=>{
  carousel.setItems([item('text-only'),{...item('with-image'),hasAttachment:true}]);assert.equal(imageReads.length,0);assert.equal(root.querySelector('.is-active .testimony-photo-load'),null);
  root.querySelector('[data-next]').click();await new Promise(resolve=>setImmediate(resolve));assert.deepEqual(imageReads,['with-image']);
  const button=root.querySelector('.is-active .testimony-photo-load'),image=button.querySelector('img');assert.ok(image);assert.equal(image.loading,'eager');assert.equal(button.textContent,'');image.dispatchEvent(new dom.window.Event('load'));assert.equal(button.hidden,false);
  const dialog=document.querySelector('[data-testimony-lightbox]');dialog.showModal=()=>{dialog.open=true;};button.click();assert.equal(dialog.open,true);assert.equal(dialog.querySelector('img').src,image.src);
  root.querySelector('[data-previous]').click();assert.equal(root.querySelector('.is-active .testimony-photo-load'),null);root.querySelector('[data-next]').click();assert.equal(imageReads.length,1);
 });
 }finally{carousel.stop();dom.window.close();t.mock.timers.reset();}
});
