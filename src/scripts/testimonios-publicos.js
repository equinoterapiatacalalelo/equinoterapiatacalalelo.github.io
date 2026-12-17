import { FAMILY_CATEGORIES, COMMUNITY_CATEGORIES, LEGACY_FAMILY_CATEGORY } from '../lib/testimonios.js';
import { collection, doc, getDocFromServer, query, where, orderBy, documentId, limit, startAfter, onSnapshot } from 'firebase/firestore';
import { publicDatabase } from '../lib/firebase-public.js';
import { createTestimonyCarousel } from './testimonio-carousel.js';
const root=document.querySelector('[data-public-testimonials]');
if(root){
 const db=await publicDatabase(),controllers=[],imageCache=new Map();
 const dialog=root.querySelector('[data-testimony-lightbox]');root.querySelector('[data-close-photo]').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});dialog.addEventListener('close',()=>dialog.querySelector('img').removeAttribute('src'));
 for(const element of root.querySelectorAll('[data-carousel-group]')){
  const categories=element.dataset.carouselGroup==='familias'?[...FAMILY_CATEGORIES,LEGACY_FAMILY_CATEGORY]:COMMUNITY_CATEGORIES;
  const more=element.querySelector('[data-load-more]'),status=element.querySelector('[data-carousel-status]'),pages=[];let desired=1,disposed=false;
  const carousel=createTestimonyCarousel(element,{hasMore:()=>!more.hidden&&!more.disabled,loadMore(){if(more.hidden||more.disabled)return;desired++;more.disabled=true;listen(pages.length,pages.at(-1)?.docs.at(-1));},loadImage(id){if(!imageCache.has(id))imageCache.set(id,getDocFromServer(doc(db,'testimonialImagesPublic',id)).then(result=>result.exists()?result.data():null).catch(error=>{imageCache.delete(id);throw error;}));return imageCache.get(id);}});
  function render(){
   const records=new Map();for(const page of pages)for(const record of page.docs||[])records.set(record.id,{id:record.id,...record.data()});
   carousel.setItems([...records.values()]);more.hidden=(pages.at(-1)?.docs.length||0)<6;more.disabled=false;status.textContent='';
  }
  function listen(index,cursor){
   if(disposed)return;
   for(const page of pages.slice(index))page.unsubscribe?.();pages.splice(index);
   const page={docs:[],unsubscribe:null},token={};page.token=token;pages[index]=page;
   page.unsubscribe=onSnapshot(query(collection(db,'publicTestimonials'),where('category','in',categories),orderBy(documentId()),...(cursor?[startAfter(cursor)]:[]),limit(6)),snapshot=>{
    if(disposed||pages[index]?.token!==token)return;
    const previous=page.docs.at(-1)?.id;page.docs=snapshot.docs;
    if(snapshot.size===6 && index+1<desired && (previous!==page.docs.at(-1)?.id || !pages[index+1])){listen(index+1,page.docs.at(-1));return;}
    if(snapshot.size<6){for(const later of pages.slice(index+1))later.unsubscribe?.();pages.splice(index+1);desired=pages.length;}
    render();
   },()=>{more.disabled=false;status.textContent='No se pudieron consultar los testimonios. Comprueba tu conexión e inténtalo nuevamente.';});
  }
  listen(0);controllers.push(()=>{disposed=true;pages.forEach(page=>page.unsubscribe?.());carousel.stop();});
 }
 window.addEventListener('pagehide',()=>controllers.forEach(stop=>stop()),{once:true});
}
