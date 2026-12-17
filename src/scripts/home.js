// Movimiento limitado a Inicio, fuera de móvil y preferencias de baja estimulación.
const scene=document.querySelector('[data-home-scene]');
const story=document.querySelector('[data-home-story]');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const desktop=matchMedia('(min-width:1101px) and (hover:hover) and (pointer:fine)');
const disabled=()=>reduced.matches||document.documentElement.dataset.calm==='true'||!desktop.matches;
let scheduled=false;
let visible=new Set();
const reset=()=>{scene?.style.removeProperty('--scene-y');scene?.style.removeProperty('--scene-scale');story?.style.removeProperty('--story-scale');};
const paint=()=>{
 scheduled=false;
 if(disabled()){reset();return;}
 if(scene&&visible.has(scene)){const r=scene.getBoundingClientRect();const p=Math.max(0,Math.min(1,-r.top/r.height));scene.style.setProperty('--scene-y',`${p*10}px`);scene.style.setProperty('--scene-scale',String(1.015+p*.018));}
 if(story&&visible.has(story)){const r=story.getBoundingClientRect();const p=Math.max(0,Math.min(1,(innerHeight-r.top)/(innerHeight+r.height)));story.style.setProperty('--story-scale',String(1+p*.018));}
};
const schedule=()=>{if(!scheduled&&!disabled()&&visible.size){scheduled=true;requestAnimationFrame(paint);}};
if('IntersectionObserver' in window){const observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);}schedule();});[scene,story].filter(Boolean).forEach(n=>observer.observe(n));}
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',()=>{reset();schedule();});reduced.addEventListener('change',()=>{reset();schedule();});desktop.addEventListener('change',()=>{reset();schedule();});document.addEventListener('tacala-preferences',()=>{reset();schedule();});

// Conversemos deja libres los controles visibles de Inicio.
const contact=document.querySelector('[data-contact-widget]');
if(contact&&'IntersectionObserver' in window){
 contact.dataset.homeClearance='';const toggle=contact.querySelector('.contact-toggle');const controls=new Set();let clearanceFrame=false;
 const clearPosition=()=>{contact.style.removeProperty('--contact-clear-left');contact.style.removeProperty('--contact-clear-right');contact.style.removeProperty('--contact-clear-bottom');contact.classList.remove('is-obscured');};
 const avoidControls=()=>{
  clearanceFrame=false;
  if(contact.classList.contains('is-docked')){clearPosition();return;}
  if(toggle.getAttribute('aria-expanded')==='true')return;
  const w=toggle.offsetWidth,h=toggle.offsetHeight,margin=innerWidth<=700?20:26,bottom=innerWidth<=700?16:24;
  const boxes=[...controls].map(el=>el.getBoundingClientRect());
  const candidates=[{left:innerWidth-w-margin,bottom},{left:margin,bottom},{left:innerWidth-w-margin,bottom:bottom+72}];
  const free=candidates.find(p=>{const top=innerHeight-p.bottom-h;return boxes.every(r=>r.bottom<top-10||r.top>top+h+10||r.right<p.left-10||r.left>p.left+w+10);});
  if(free){contact.style.setProperty('--contact-clear-left',`${free.left}px`);contact.style.setProperty('--contact-clear-right','auto');contact.style.setProperty('--contact-clear-bottom',`${free.bottom}px`);contact.classList.remove('is-obscured');}
  else{clearPosition();if(!contact.contains(document.activeElement))contact.classList.add('is-obscured');}
 };
 const scheduleClearance=()=>{if(!clearanceFrame){clearanceFrame=true;requestAnimationFrame(avoidControls);}};
 const observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting)controls.add(e.target);else controls.delete(e.target);}scheduleClearance();});
 document.querySelectorAll('.home-page a,.home-page button,.back-top').forEach(el=>observer.observe(el));
 addEventListener('scroll',scheduleClearance,{passive:true});addEventListener('resize',scheduleClearance);contact.addEventListener('focusout',scheduleClearance);toggle.addEventListener('click',scheduleClearance);
 let wasDocked=contact.classList.contains('is-docked');
 new MutationObserver(()=>{const docked=contact.classList.contains('is-docked');if(docked!==wasDocked){wasDocked=docked;scheduleClearance();}}).observe(contact,{attributes:true,attributeFilter:['class']});
}
