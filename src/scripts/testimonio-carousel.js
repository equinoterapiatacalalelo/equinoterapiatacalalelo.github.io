import { avatar, imageBlob } from '../lib/testimonio-images.js';
export function createTestimonyCarousel(root,{loadMore,loadImage,hasMore=()=>false}) {
 const track=root.querySelector('[data-track]'),viewport=root.querySelector('[data-viewport]'),controls=root.querySelector('[data-carousel-controls]'),dots=root.querySelector('[data-indicators]'),rotation=root.querySelector('[data-rotation]'),position=root.querySelector('[data-position]'),announce=root.querySelector('[data-announcement]');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),cards=new Map();let items=[],active=0,paused=reduced.matches||document.documentElement.dataset.calm==='true',timer=null,inView=false,pointer=null,objectURLs=[];
 const dialog=document.querySelector('[data-testimony-lightbox]'),dialogImage=dialog.querySelector('img');
 function schedule(){
  clearTimeout(timer);timer=null;
  const reading=!!root.querySelector('.testimony-slide.is-active [data-read-more][aria-expanded=true]');
  if(items.length>1&&!paused&&!document.hidden&&!reading&&!dialog.open&&!reduced.matches&&document.documentElement.dataset.calm!=='true')timer=setTimeout(()=>show(active+1,false),5000);
  rotation.textContent=paused?'Reanudar reproducción':'Pausar reproducción';rotation.setAttribute('aria-pressed',String(paused));rotation.disabled=reduced.matches||document.documentElement.dataset.calm==='true';
  root.dataset.autoplay=String(timer!==null);
 }
 function pause(){paused=true;schedule();}
 function show(index,manual=true){
  if(!items.length){schedule();return;}if(manual)paused=true;
  active=(index+items.length)%items.length;
  items.forEach((item,i)=>{
   const card=cards.get(item.id),selected=i===active;
   if(!selected){const more=card.querySelector('[data-read-more]');if(more){more.setAttribute('aria-expanded','false');more.textContent='Leer más';card.querySelector('.testimony-text').classList.add('is-collapsed');}}
   card.classList.toggle('is-active',selected);card.classList.toggle('is-previous',i===(active-1+items.length)%items.length);card.classList.toggle('is-next',i===(active+1)%items.length&&!selected);
   card.inert=!selected;card.setAttribute('aria-hidden',String(!selected));card.setAttribute('aria-label',`${i+1} de ${items.length}`);
   let offset=i-active;if(items.length>2){if(offset>items.length/2)offset-=items.length;if(offset< -items.length/2)offset+=items.length;}
   card.style.setProperty('--slide-offset',offset);card.style.setProperty('--slide-distance',Math.min(2,Math.abs(offset)));
   const indicator=dots.children[i];indicator?.setAttribute('aria-current',selected?'true':'false');
  });
  if(inView)cards.get(items[active].id)?.loadPhoto?.();
  if(active>=items.length-2&&hasMore())loadMore();
  position.textContent=`${active+1} / ${items.length}`;
  if(manual)announce.textContent=`Testimonio ${active+1} de ${items.length}`;
  schedule();
 }
 function makeCard(item){
  const card=document.createElement('article');card.className='testimony-slide';card.setAttribute('role','group');card.setAttribute('aria-roledescription','diapositiva');
  const quote=document.createElement('blockquote'),text=document.createElement('p');text.className='testimony-text';text.id=`testimony-text-${item.id}`;text.textContent=item.text;quote.append(text);
  if(item.text.length>360){const more=document.createElement('button');more.type='button';more.className='testimony-read-more';more.dataset.readMore='';more.setAttribute('aria-expanded','false');more.setAttribute('aria-controls',text.id);more.textContent='Leer más';text.classList.add('is-collapsed');more.addEventListener('click',()=>{pause();const expanded=more.getAttribute('aria-expanded')!=='true';more.setAttribute('aria-expanded',String(expanded));more.textContent=expanded?'Leer menos':'Leer más';text.classList.toggle('is-collapsed',!expanded);text.tabIndex=expanded?0:-1;});quote.append(more);}
  const footer=document.createElement('footer'),byline=document.createElement('div'),name=document.createElement('strong'),category=document.createElement('span');name.textContent=item.displayName;category.textContent=item.category;byline.append(name,category);footer.append(avatar(item.displayName,item.photoURL),byline);quote.append(footer);card.append(quote);
  if(item.hasAttachment===true){
   const button=document.createElement('button');button.type='button';button.className='testimony-photo-load has-photo';button.hidden=true;button.setAttribute('aria-label','Ampliar fotografía del testimonio');
   let blobURL,requested=false;
   card.loadPhoto=async()=>{
    if(requested)return;requested=true;
    try{
     const blob=imageBlob(await loadImage(item.id));if(!blob)throw Error('image');
     if(!card.isConnected)return;
     blobURL=URL.createObjectURL(blob);objectURLs.push(blobURL);
     const image=document.createElement('img');image.alt='Fotografía autorizada del testimonio';image.loading='eager';image.decoding='async';
     image.addEventListener('load',()=>{button.hidden=false;},{once:true});
     image.addEventListener('error',()=>{button.hidden=true;URL.revokeObjectURL(blobURL);blobURL=null;},{once:true});
     button.append(image);image.src=blobURL;
    }catch{button.hidden=true;}
   };
   button.addEventListener('click',()=>{if(blobURL){pause();dialogImage.src=blobURL;dialog.showModal();}});card.append(button);
  }
  return card;
 }
 root.querySelector('[data-next]').addEventListener('click',()=>show(active+1));root.querySelector('[data-previous]').addEventListener('click',()=>show(active-1));
 let rotationIntent=null;rotation.addEventListener('pointerdown',()=>{rotationIntent=!paused;});
 rotation.addEventListener('click',()=>{paused=rotationIntent===null?!paused:rotationIntent;rotationIntent=null;schedule();});
 root.addEventListener('focusin',pause);
 viewport.addEventListener('keydown',event=>{if(event.target.closest('button,.testimony-text[tabindex="0"]'))return;if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();show(event.key==='Home'?0:event.key==='End'?items.length-1:active+(event.key==='ArrowRight'?1:-1));}});
 viewport.addEventListener('pointerdown',event=>{if(event.target.closest('button'))return;pause();pointer={x:event.clientX,y:event.clientY,id:event.pointerId};if(typeof event.pointerId==='number'){try{viewport.setPointerCapture(event.pointerId);}catch{}}});
 viewport.addEventListener('pointerup',event=>{if(!pointer)return;const dx=event.clientX-pointer.x,dy=event.clientY-pointer.y;pointer=null;if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)*1.2)show(active+(dx<0?1:-1));});viewport.addEventListener('pointercancel',()=>pointer=null);
 root.querySelector('[data-load-more]').addEventListener('click',()=>{pause();loadMore();});
 const observer=new IntersectionObserver(entries=>{inView=entries[0].isIntersecting;if(inView&&items.length)cards.get(items[active].id)?.loadPhoto?.();schedule();},{threshold:.3});observer.observe(root);
 document.addEventListener('visibilitychange',schedule);reduced.addEventListener('change',()=>{if(reduced.matches)paused=true;schedule();});
 new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['data-calm']});dialog.addEventListener('close',schedule);
 return {
  setItems(next){
   const current=items[active]?.id,previousIds=items.map(item=>item.id).join('|');items=next;
   if(root.dataset.count!==undefined&&previousIds===items.map(item=>item.id).join('|')&&items.every(item=>cards.get(item.id)?.dataset.signature===JSON.stringify(item)))return;
   for(const [id,card]of cards)if(!items.some(item=>item.id===id)){card.remove();cards.delete(id);}
   for(const item of items){const signature=JSON.stringify(item);if(!cards.has(item.id)||cards.get(item.id).dataset.signature!==signature){const card=makeCard(item);card.dataset.signature=signature;cards.get(item.id)?.replaceWith(card);cards.set(item.id,card);}track.append(cards.get(item.id));}
   active=Math.max(0,items.findIndex(item=>item.id===current));dots.replaceChildren();
   items.forEach((item,index)=>{const dot=document.createElement('button');dot.type='button';dot.setAttribute('aria-label',`Ir al testimonio ${index+1}`);dot.addEventListener('click',()=>show(index));dots.append(dot);});
   controls.hidden=items.length<2;dots.hidden=items.length<2;root.querySelector('[data-empty]').hidden=items.length>0;viewport.hidden=items.length===0;root.dataset.count=String(items.length);show(active,false);
  },
  stop(){pause();observer.disconnect();objectURLs.forEach(url=>URL.revokeObjectURL(url));}
 };
}
