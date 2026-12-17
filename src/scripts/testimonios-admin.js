import { ui } from '../i18n/translate.js';
import { avatar, imageBlob } from '../lib/testimonio-images.js';
import { moderateTestimonial } from '../lib/testimonio-moderation.js';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { collection, doc, getDocFromServer, getDocs, query, where, limit, startAfter } from 'firebase/firestore';
import { firebaseServices, google, friendlyError } from '../lib/firebase-client.js';
import { isModerator, publicName, authorizedGooglePhoto } from '../lib/testimonios.js';
const root=document.querySelector('[data-testimonial-admin]');
if(root) {
 const {auth,db}=firebaseServices(), login=root.querySelector('[data-admin-login]'), logout=root.querySelector('[data-admin-logout]'), status=root.querySelector('[data-admin-status]'), content=root.querySelector('[data-admin-content]'), list=root.querySelector('[data-admin-list]'), filter=root.querySelector('[data-status-filter]'), more=root.querySelector('[data-admin-more]'), refresh=root.querySelector('[data-admin-refresh]');
 let moderator=false,cursor,busy=false,epoch=0;const mediaURLs=[];const releaseImages=()=>{mediaURLs.splice(0).forEach(url=>URL.revokeObjectURL(url));};
 async function load(append=false) {
  if(!moderator||busy) return; busy=true; const currentEpoch=epoch,selected=filter.value;
  filter.disabled=more.disabled=refresh.disabled=true; status.textContent='Cargando…';
  try {
   const results=await getDocs(query(collection(db,'testimonialSubmissions'),where('status','==',selected),...(append&&cursor?[startAfter(cursor)]:[]),limit(20)));
   if(!moderator||epoch!==currentEpoch) return;
   if(!append){releaseImages();list.replaceChildren();}
   results.forEach(record=>{
    const data=record.data(), article=document.createElement('article'), h=document.createElement('h3'), meta=document.createElement('p'), text=document.createElement('p'), actions=document.createElement('div');
    h.textContent=data.fullName; meta.className='testimonial-meta'; meta.textContent=`${ui(data.category)} · ${ui('Firma pública')}: ${data.identity==='anonimo'?ui('Anónimo'):publicName(data.fullName,data.identity)} · ${ui('Consentimiento')}: ${data.consent?ui('sí'):'no'} · ${data.createdAt?.toDate().toLocaleDateString(document.documentElement.lang==='en'?'en-US':'es-PE',{timeZone:'America/Lima'})||''}`;
    text.textContent=data.text; actions.className='testimonial-actions';
    const profile=avatar(publicName(data.fullName,data.identity),authorizedGooglePhoto(data));
    let includeImage;
    const attachment=document.createElement('div');attachment.className='testimony-moderation-photo';
    if(data.hasAttachment===true){
     const preview=document.createElement('button');preview.type='button';preview.textContent='Ver fotografía privada';
     const label=document.createElement('label');includeImage=document.createElement('input');includeImage.type='checkbox';includeImage.disabled=true;label.append(includeImage,document.createTextNode(' Publicar también la fotografía adjunta'));
     preview.addEventListener('click',async()=>{
      preview.disabled=true;
      try{const result=await getDocFromServer(doc(db,'testimonialImagesPrivate',record.id));if(!moderator||epoch!==currentEpoch)return;const blob=imageBlob(result.data());if(!blob)throw Error('image');const url=URL.createObjectURL(blob);mediaURLs.push(url);const image=document.createElement('img');image.className='testimony-admin-image';image.alt='Fotografía privada autorizada para revisión';image.src=url;image.addEventListener('error',()=>{image.remove();includeImage.disabled=true;includeImage.checked=false;preview.disabled=false;preview.textContent='Fotografía no disponible';});attachment.append(image);includeImage.disabled=false;preview.hidden=true;}
      catch(error){preview.disabled=false;status.textContent=friendlyError(error);}
     });attachment.append(preview,label);
    }
    const choices=[...(selected!=='approved'?[['Aprobar','approved']]:[['Retirar publicación','withdrawn']]),...(selected!=='rejected'?[['Rechazar','rejected']]:[]),['Eliminar definitivamente','delete']];
    for(const [label,action] of choices) {
     const button=document.createElement('button'); button.type='button'; button.textContent=label;
     if(action==='approved'&&data.ownerUid===auth.currentUser?.uid) {button.disabled=true;button.title=ui('No puedes aprobar tu propio testimonio.');}
     button.addEventListener('click',async()=>{
      if(busy) return;
      if(action==='delete'&&!confirm(ui('¿Eliminar definitivamente este testimonio y su publicación, si existe?'))) return;
      busy=true; root.querySelectorAll('[data-admin-list] button').forEach(b=>b.disabled=true);status.textContent='Guardando…';
      try {
       await moderateTestimonial(db,auth.currentUser,record.id,data,action,{includeAttachment:includeImage?.checked===true}); status.textContent=action==='approved'?'Testimonio publicado.':action==='withdrawn'?'Publicación retirada.':action==='delete'?'Testimonio eliminado.':'Testimonio rechazado.';
       article.remove();
      }catch(error){status.textContent=friendlyError(error);}
      finally {busy=false; root.querySelectorAll('[data-admin-list] button').forEach(b=>{b.disabled=b.title===ui('No puedes aprobar tu propio testimonio.');});}
     }); actions.append(button);
    }
    article.append(profile,h,meta,text,attachment,actions);list.append(article);
   });
   cursor=results.docs.at(-1);more.hidden=results.size<20;status.textContent=list.children.length?'':'No hay testimonios en este estado.';
  }catch(error){if(epoch===currentEpoch)status.textContent=friendlyError(error);}
  finally{busy=false; filter.disabled=more.disabled=refresh.disabled=false;}
 }
 login.addEventListener('click',async()=>{login.disabled=true;try{await google(true);}catch(error){status.textContent=friendlyError(error);}finally{login.disabled=false;}});
 logout.addEventListener('click',()=>signOut(auth).catch(error=>status.textContent=friendlyError(error)));
 filter.addEventListener('change',()=>load());refresh.addEventListener('click',()=>load());more.addEventListener('click',()=>load(true));
 onAuthStateChanged(auth,async user=>{
  const currentEpoch=++epoch;moderator=false;content.hidden=true;releaseImages();list.replaceChildren();cursor=null;
  const authorized=await isModerator(user).catch(()=>false);if(currentEpoch!==epoch)return;
  moderator=authorized;logout.hidden=!user;login.hidden=moderator;
  if(moderator){content.hidden=false;load();}
  else status.textContent=user?'Acceso denegado. Utiliza la cuenta Google institucional verificada.':'';
 });
}
