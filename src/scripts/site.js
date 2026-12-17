import osoZones from '../data/oso-zonas.json';
import {limaCalendar,equineAnniversary} from './equine-calendar.js';
const root = document.documentElement;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => root.dataset.calm === 'true' || reduce.matches;
const qs = (s, el=document) => el.querySelector(s);
const all = (s, el=document) => [...el.querySelectorAll(s)];
const persist = (key,value) => {try{localStorage.setItem(key,String(value));}catch{}};
const themeToggle=qs('[data-theme-toggle]');
const syncTheme=()=>{const dark=root.dataset.theme==='dark';if(!themeToggle)return;themeToggle.setAttribute('aria-pressed',String(dark));const label=dark?'Activar modo claro':'Activar modo oscuro';themeToggle.setAttribute('aria-label',label);themeToggle.title=label;};
syncTheme();
themeToggle?.addEventListener('click',()=>{root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';persist('tacala-theme',root.dataset.theme);syncTheme();});
root.dataset.calm=String(reduce.matches);
reduce.addEventListener('change',()=>{root.dataset.calm=String(reduce.matches);document.dispatchEvent(new Event('tacala-preferences'));});
const nav=qs('#main-nav'), menu=qs('.mobile-toggle');
if (nav && /^\/(?:en\/)?convocatorias\/?$/.test(location.pathname)) {
 const links = all('.nav-submenu a', nav).filter(link => link.pathname === location.pathname && link.hash);
 const sections = links.map(link => ({ link, target: document.getElementById(link.hash.slice(1)) }))
  .filter(section => section.target).sort((a,b) => a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
 function mark(active) {
  for (const {link} of sections) {
   if (link === active?.link) link.setAttribute('aria-current', 'location');
   else link.removeAttribute('aria-current');
  }
  for (const group of all('.nav-group', nav)) {
   if (!sections.some(({link}) => group.contains(link))) continue;
   const parent = qs('.nav-category', group);
   if (active && group.contains(active.link)) parent.setAttribute('aria-current', 'true');
   else parent.removeAttribute('aria-current');
  }
 }
 const fromHash = () => mark(sections.find(({link}) => link.hash === location.hash) ?? sections[0]);
 let pending = false;
 function fromScroll() {
  pending = false;
  if (sections.length < 2 || Math.abs(sections[0].target.getBoundingClientRect().top - sections[1].target.getBoundingClientRect().top) < 2) return;
  let active = sections[0];
  for (const section of sections) {
   const margin = parseFloat(getComputedStyle(section.target).scrollMarginTop) || 0;
   if (section.target.getBoundingClientRect().top <= margin + 2) active = section;
  }
  if (scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) active = sections.at(-1);
  mark(active);
 }
 fromHash();
 window.addEventListener('hashchange', fromHash);
 window.addEventListener('scroll', () => {
  if (!pending) { pending = true; requestAnimationFrame(fromScroll); }
 }, { passive: true });
}
const setGroup=(group,open)=>{qs('.nav-toggle',group).setAttribute('aria-expanded',String(open));qs('.nav-submenu',group).hidden=!open;};
const closeGroups=()=>all('.nav-group').forEach(g=>setGroup(g,false));
const closeMenu=()=>{closeGroups();nav?.classList.remove('is-open');menu?.setAttribute('aria-expanded','false');menu?.setAttribute('aria-label','Abrir navegación');};
menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';if(!open)closeGroups();nav.classList.toggle('is-open',open);menu.setAttribute('aria-expanded',String(open));menu.setAttribute('aria-label',open?'Cerrar navegación':'Abrir navegación');});
all('#main-nav a').forEach(a=>a.addEventListener('click',()=>{closeMenu();if(a.hash&&a.pathname===location.pathname){const target=document.getElementById(decodeURIComponent(a.hash.slice(1)));if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true});}}}));
for(const group of all('.nav-group')){
 const toggle=qs('.nav-toggle',group),links=all('.nav-submenu a',group);
 toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';closeGroups();setGroup(group,open);});
 group.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){e.preventDefault();e.stopPropagation();setGroup(group,false);toggle.focus();return;}
  if(e.target.matches('.nav-category')||!['ArrowDown','ArrowUp','Home','End'].includes(e.key))return;
  e.preventDefault();closeGroups();setGroup(group,true);const index=links.indexOf(document.activeElement);const next=e.key==='Home'?0:e.key==='End'?links.length-1:index<0?(e.key==='ArrowUp'?links.length-1:0):(index+(e.key==='ArrowUp'?-1:1)+links.length)%links.length;links[next].focus();
 });
 group.addEventListener('focusout',e=>{if(!group.contains(e.relatedTarget))setGroup(group,false);});
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(nav?.classList.contains('is-open')){closeMenu();menu.focus();}}});
document.addEventListener('click',e=>{all('.nav-group').filter(g=>!g.contains(e.target)).forEach(g=>setGroup(g,false));if(!e.target.closest('.site-header'))closeMenu();});
const header=qs('.site-header');
const toolbar=qs('.quick-toolbar');
const syncHeader=()=>root.style.setProperty('--header-offset',`${header.getBoundingClientRect().height+(toolbar?.getBoundingClientRect().height||0)+20}px`);
syncHeader();const headerObserver=new ResizeObserver(syncHeader);headerObserver.observe(header);if(toolbar)headerObserver.observe(toolbar);
for(const dialog of all('dialog')){
 qs('[data-close]',dialog)?.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
}
const search=qs('#search-dialog'),query=qs('#search-query'),results=qs('#search-results'),status=qs('#search-status');
let entries,searchSequence=0;
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
async function renderSearch(){
 const sequence=++searchSequence;
 results.replaceChildren();status.textContent='Buscando…';
 try{
  if(!entries){const response=await fetch(document.documentElement.lang === 'en' ? '/en/busqueda.json' : '/busqueda.json');if(!response.ok)throw new Error('search');entries=await response.json();}
  if(sequence!==searchSequence)return;
  const q=norm(query.value.trim());const hits=entries.filter(e=>norm(e.titulo+' '+e.descripcion+' '+e.texto).includes(q));
  for(const hit of hits){const a=document.createElement('a');a.href=hit.url;const title=document.createElement('strong');title.textContent=hit.titulo;const text=document.createElement('span');text.textContent=hit.descripcion;a.append(title,text);results.append(a);}
  status.textContent=hits.length?`${hits.length} ${hits.length===1?'resultado':'resultados'}`:'No encontramos resultados. Prueba con otra palabra.';
 }catch{if(sequence===searchSequence)status.textContent='No se pudo cargar la búsqueda. Utiliza la navegación principal.';}
}
qs('[data-search-open]')?.addEventListener('click',()=>{closeMenu();search.showModal();query.focus();renderSearch();});
query?.addEventListener('input',renderSearch);
for(const carousel of all('[data-carousel]')){
 const slides=all('[data-slide]',carousel);let index=0,timer=null,playing=!calm();
 const pause=qs('[data-pause]',carousel);
 const show=n=>{index=(n+slides.length)%slides.length;slides.forEach((s,i)=>{s.hidden=false;s.classList.toggle('is-active',i===index);s.setAttribute('aria-hidden',String(i!==index));});qs('[data-slide-count]',carousel).textContent=`${index+1} / ${slides.length}`;};
 const stop=()=>{clearInterval(timer);timer=null;};
 const schedule=()=>{stop();if(playing&&!calm()&&!document.hidden&&(!carousel.contains(document.activeElement)||document.activeElement===pause))timer=setInterval(()=>show(index+1),4000);};
 const sync=()=>{pause.textContent=calm()?'Avance manual':playing?'Pausar':'Reproducir';pause.setAttribute('aria-label',calm()?'Movimiento reducido: utiliza anterior y siguiente':playing?'Pausar carrusel':'Reproducir carrusel');pause.setAttribute('aria-pressed',String(playing));pause.setAttribute('aria-disabled',String(calm()));};
 qs('[data-prev]',carousel).addEventListener('click',()=>{show(index-1);schedule();});qs('[data-next]',carousel).addEventListener('click',()=>{show(index+1);schedule();});
 pause.addEventListener('click',()=>{if(calm()){playing=false;sync();stop();return;}playing=!playing;sync();schedule();});
 carousel.addEventListener('focusin',stop);carousel.addEventListener('focusout',()=>setTimeout(schedule,0));document.addEventListener('visibilitychange',schedule);
 document.addEventListener('tacala-preferences',()=>{if(calm())playing=false;sync();schedule();});show(0);carousel.classList.add('is-carousel-ready');sync();schedule();
}
for(const experience of all('[data-oso]')){
 const points=all('[data-zone]',experience),stage=qs('.horse-stage',experience);
 const select=id=>{const zone=osoZones.find(z=>z.id===id);if(!zone)return;points.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.zone===id)));qs('[data-oso-name]',experience).textContent=zone.nombre;qs('[data-oso-activity]',experience).textContent=zone.actividad;qs('[data-oso-skills]',experience).textContent=zone.habilidades;};
 points.forEach((b,i)=>{
  b.addEventListener('click',()=>select(b.dataset.zone));
  b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const step=['ArrowLeft','ArrowUp'].includes(e.key)?-1:1;const next=e.key==='Home'?points[0]:e.key==='End'?points.at(-1):points[(i+step+points.length)%points.length];select(next.dataset.zone);next.focus({preventScroll:true});});
 });
 let touchStart=null;
 const stroke=e=>{if(calm()||e.target.closest('button'))return;const r=stage.getBoundingClientRect(),view=qs('.horse-svg',stage).viewBox.baseVal;stage.style.setProperty('--stroke-x',`${view.x+(e.clientX-r.left)*view.width/r.width}px`);stage.style.setProperty('--stroke-y',`${view.y+(e.clientY-r.top)*view.height/r.height}px`);stage.classList.add('is-stroking');};
 const clear=()=>stage.classList.remove('is-stroking');
 stage.addEventListener('pointermove',e=>{if(e.pointerType==='touch'&&!touchStart)return;stroke(e);});
 stage.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;touchStart=e.pointerType==='touch'?{x:e.clientX,y:e.clientY}:null;stroke(e);});
 stage.addEventListener('pointerleave',clear);stage.addEventListener('pointercancel',()=>{touchStart=null;clear();});
 stage.addEventListener('pointerup',()=>{touchStart=null;clear();});
 document.addEventListener('tacala-preferences',clear);select(osoZones[0].id);
}
const contact=qs('[data-contact-widget]');
if(contact){
 const toggle=qs('.contact-toggle',contact),panel=qs('#contact-menu',contact);
 const close=()=>{panel.hidden=true;toggle.setAttribute('aria-expanded','false');};
 toggle.addEventListener('click',()=>{const open=panel.hidden;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));});
 contact.addEventListener('keydown',e=>{if(e.key==='Escape'){close();toggle.focus();}if(e.key==='ArrowDown'&&e.target===toggle){e.preventDefault();panel.hidden=false;toggle.setAttribute('aria-expanded','true');qs('a',panel)?.focus();}});
 contact.addEventListener('focusout',e=>{if(!contact.contains(e.relatedTarget))close();});
 all('a',panel).forEach(a=>a.addEventListener('click',close));
 document.addEventListener('click',e=>{if(!contact.contains(e.target))close();});
 if('IntersectionObserver' in window){const footer=qs('.site-footer');new IntersectionObserver(([entry])=>{contact.classList.toggle('is-docked',entry.isIntersecting);if(entry.isIntersecting){const restore=panel.contains(document.activeElement);close();if(restore)toggle.focus({preventScroll:true});}qs('.back-top').hidden=entry.isIntersecting||scrollY<500;}).observe(footer);}else contact.classList.add('is-docked');
}
for(const list of all('[data-checklist]')){
 const boxes=all('input[type=checkbox]',list);
 const update=()=>{const n=boxes.filter(b=>b.checked).length;qs('[data-check-count]',list).textContent=`${n} de ${boxes.length} requisitos marcados`;qs('progress',list).value=n;};
 boxes.forEach(b=>b.addEventListener('change',update));qs('[data-reset-checklist]',list).addEventListener('click',()=>{boxes.forEach(b=>b.checked=false);update();});update();
}
const birthNodes=all('[data-birth]'),birthdayNodes=all('[data-equine-birthday]');
let calendarTimer;
const syncEquineCalendar=()=>{
 clearTimeout(calendarTimer);
 const calendar=limaCalendar();
 for(const node of birthNodes)node.textContent=`${equineAnniversary(node.dataset.birth,calendar).age} años`;
 for(const node of birthdayNodes){
  const {age,birthday}=equineAnniversary(node.dataset.equineBirthday,calendar);
  node.hidden=!birthday;
  node.textContent=birthday?`¡Feliz cumpleaños, ${node.dataset.equineName}! Hoy cumple ${age} años.`:'';
 }
 all('[data-year]').forEach(n=>n.textContent=calendar.year);
 if(birthNodes.length||birthdayNodes.length)calendarTimer=setTimeout(syncEquineCalendar,calendar.untilMidnight+100);
};
syncEquineCalendar();
if(birthNodes.length||birthdayNodes.length){
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)syncEquineCalendar();});
 window.addEventListener('focus',syncEquineCalendar);
}
const photoDialog=qs('#photo-dialog');
if(photoDialog){
 const photos=all('[data-photo]');let active=0,startX=0;
 const effectLayer=qs('.equine-photo-effects',photoDialog),portrait=qs('#photo-full');let effectTimer;
 const clearPhotoEffect=()=>{clearTimeout(effectTimer);effectLayer?.replaceChildren();};
 const animatePhoto=()=>{clearPhotoEffect();if(!effectLayer||!photoDialog.open||calm())return;effectLayer.style.setProperty('--portrait-ratio',String(portrait.naturalWidth/portrait.naturalHeight));const template=all('[data-equine-effects]',photoDialog).find(t=>t.dataset.equineEffects===photos[active].dataset.equine);if(!template)return;effectLayer.replaceChildren(template.content.cloneNode(true));effectTimer=setTimeout(clearPhotoEffect,3000);};
 portrait.addEventListener('load',animatePhoto);
 photoDialog.addEventListener('close',clearPhotoEffect);
 document.addEventListener('tacala-preferences',()=>{if(calm())clearPhotoEffect();});
 const showPhoto=index=>{active=(index+photos.length)%photos.length;const p=photos[active];clearPhotoEffect();qs('#photo-full').src=p.dataset.photo;qs('#photo-full').alt=p.dataset.caption;qs('#photo-title').textContent=p.dataset.caption;};
 photos.forEach((button,i)=>button.addEventListener('click',()=>{showPhoto(i);photoDialog.showModal();if(portrait.complete&&portrait.naturalWidth)animatePhoto();}));qs('[data-photo-prev]').addEventListener('click',()=>showPhoto(active-1));qs('[data-photo-next]').addEventListener('click',()=>showPhoto(active+1));
 photoDialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();showPhoto(active-1);}if(e.key==='ArrowRight'){e.preventDefault();showPhoto(active+1);}});
 const full=qs('[data-fullscreen]');if(!document.fullscreenEnabled)full.hidden=true;
 full.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await photoDialog.requestFullscreen();}catch{full.hidden=true;}});
 photoDialog.addEventListener('close',()=>{if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});});
 qs('#photo-full').addEventListener('touchstart',e=>startX=e.changedTouches[0].clientX,{passive:true});qs('#photo-full').addEventListener('touchend',e=>{const diff=e.changedTouches[0].clientX-startX;if(Math.abs(diff)>60)showPhoto(active+(diff>0?-1:1));},{passive:true});
}
const progress=qs('.reading-progress'),topButton=qs('.back-top');let ticking=false;
const updateScroll=()=>{const max=document.documentElement.scrollHeight-innerHeight;progress.style.width=`${max>0?Math.min(100,scrollY/max*100):0}%`;topButton.hidden=scrollY<500||!!contact?.classList.contains('is-docked');ticking=false;};
addEventListener('scroll',()=>{if(!ticking){requestAnimationFrame(updateScroll);ticking=true;}},{passive:true});addEventListener('resize',updateScroll);updateScroll();
topButton?.addEventListener('click',()=>{scrollTo({top:0,behavior:calm()?'instant':'smooth'});qs('.brand').focus({preventScroll:true});});

// Aparición progresiva: sin ocultar contenido si JS, observación o movimiento no están disponibles.
const revealNodes=all('[data-reveal]');let revealObserver;
const showReveals=()=>{revealObserver?.disconnect();revealNodes.forEach(n=>n.classList.remove('reveal-pending'));};
if('IntersectionObserver' in window&&!calm()){
 revealObserver=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.remove('reveal-pending');revealObserver.unobserve(entry.target);}});},{threshold:.06,rootMargin:'0px 0px 30px 0px'});
 revealNodes.forEach(n=>{if(n.getBoundingClientRect().top>innerHeight){n.classList.add('reveal-ready','reveal-pending');revealObserver.observe(n);}});
}
document.addEventListener('tacala-preferences',()=>{if(calm())showReveals();});
const photoParallax=qs('[data-photo-parallax]');
if(photoParallax){
 const eligible=matchMedia('(min-width:1101px) and (hover:hover) and (pointer:fine)');let photoTick=false,photoVisible=true;
 const paintPhoto=()=>{photoTick=false;if(calm()||!eligible.matches||!photoVisible){photoParallax.style.removeProperty('--photo-shift');return;}const r=photoParallax.getBoundingClientRect();photoParallax.style.setProperty('--photo-shift',`${Math.max(-6,Math.min(6,-r.top*.012))}px`);};
 const schedulePhoto=()=>{if(!photoTick&&photoVisible&&eligible.matches&&!calm()){photoTick=true;requestAnimationFrame(paintPhoto);}};
 if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>{photoVisible=entry.isIntersecting;paintPhoto();}).observe(photoParallax);
 addEventListener('scroll',schedulePhoto,{passive:true});eligible.addEventListener('change',paintPhoto);document.addEventListener('tacala-preferences',paintPhoto);
}
