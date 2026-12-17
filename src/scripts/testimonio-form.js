import { avatar, compressPhoto } from '../lib/testimonio-images.js';
import { signOut } from 'firebase/auth';
import { submitTestimonial } from '../lib/testimonio-submission.js';
import { firebaseServices, guest, google, friendlyError } from '../lib/firebase-client.js';
import { cleanName, publicName, googlePhoto } from '../lib/testimonios.js';
const root = document.querySelector('[data-testimonial-form]');
if (root) {
 const form = root.querySelector('form'), authStatus=root.querySelector('[data-auth-status]'), status=root.querySelector('[data-submit-status]');
 const guestButton=root.querySelector('[data-guest]'), googleButton=root.querySelector('[data-google]'), logout=root.querySelector('[data-signout]');
 let user, startedAt=0, busy=false, attachment=null, attachmentURL=null, imageVersion=0, profileKey='';
 const file=form.elements.attachment, attachedPreview=root.querySelector('[data-attachment-preview]'), attachedConsent=root.querySelector('[data-attachment-consent]'), attachedStatus=root.querySelector('[data-attachment-status]');
 function removeAttachment(){
  imageVersion++;form.querySelector('[type=submit]').disabled=busy;attachment=null;if(attachmentURL)URL.revokeObjectURL(attachmentURL);attachmentURL=null;file.value='';attachedPreview.hidden=attachedConsent.hidden=true;attachedPreview.querySelector('img').removeAttribute('src');form.elements.attachmentConsent.checked=false;form.elements.attachmentConsent.required=false;attachedStatus.textContent='';
 }
 root.querySelector('[data-remove-attachment]').addEventListener('click',removeAttachment);
 file.addEventListener('change',async()=>{
  const selected=file.files[0];removeAttachment();if(!selected)return;
  const version=++imageVersion,button=form.querySelector('[type=submit]');button.disabled=true;attachedStatus.textContent='Preparando la fotografía…';
  try{
   const blob=await compressPhoto(selected);if(version!==imageVersion)return;
   attachment={mime:blob.type,bytes:new Uint8Array(await blob.arrayBuffer())};if(version!==imageVersion){attachment=null;return;}
   attachmentURL=URL.createObjectURL(blob);attachedPreview.querySelector('img').src=attachmentURL;attachedPreview.hidden=attachedConsent.hidden=false;form.elements.attachmentConsent.required=true;
   attachedStatus.textContent=`Fotografía preparada: ${Math.ceil(blob.size/1000)} KB. Permanecerá privada hasta su aprobación.`;
  }catch(error){if(version===imageVersion)attachedStatus.textContent=error.message+' Puedes continuar sin fotografía.';}
  finally{if(version===imageVersion)button.disabled=false;}
 });
 function preview() {
  const name=cleanName(form.elements.fullName.value);
  root.querySelector('[data-name-preview]').textContent = `Así aparecerás: ${name ? publicName(name,form.elements.identity.value) : '—'}`;
  const anonymous=form.elements.identity.value==='anonimo',photo=googlePhoto(user);
  root.querySelector('[data-google-photo]').hidden=!photo;form.elements.photoConsent.disabled=anonymous;
  if(anonymous){form.elements.photoConsent.checked=false;if(attachment || file.files.length)removeAttachment();}
  file.disabled=anonymous;
  const key=`${name}|${anonymous}|${photo}|${form.elements.photoConsent.checked}`;
  if(key!==profileKey){profileKey=key;root.querySelector('[data-google-preview]').replaceChildren(avatar(anonymous?'Anónimo':name||'Perfil',!anonymous?photo:null));}
  root.querySelector('[data-count]').textContent=`${form.elements.text.value.length} / 1500`;
 }
 form.addEventListener('input',preview);
 async function login(provider) {
  guestButton.disabled=googleButton.disabled=true; authStatus.textContent='Preparando tu acceso…';
  try {
   user=await provider(); form.hidden=false; logout.hidden=false; guestButton.hidden=true; googleButton.hidden=!user.isAnonymous;
   authStatus.textContent=user.isAnonymous?'Has continuado como invitado. También puedes identificarte con Google.':'Te identificaste con Google. Tu correo no se publicará.';
   if (!startedAt) startedAt=Date.now();
   form.elements.fullName.readOnly=!user.isAnonymous;
   if (!user.isAnonymous)form.elements.fullName.value=cleanName(user.displayName||'');
   if (!user.isAnonymous&&!user.displayName)authStatus.textContent='Tu cuenta Google no proporciona un nombre. Completa tu perfil de Google o continúa como invitado.';
   preview();
  } catch(error) { authStatus.textContent=friendlyError(error); }
  finally { guestButton.disabled=googleButton.disabled=false; }
 }
 guestButton.addEventListener('click',()=>login(guest)); googleButton.addEventListener('click',()=>login(google));
 logout.addEventListener('click',async()=>{
  try { await signOut(firebaseServices().auth); user=null; removeAttachment(); form.reset(); form.elements.fullName.readOnly=false; form.hidden=true; startedAt=0; status.textContent=''; root.querySelector('[data-success]').hidden=true; logout.hidden=true; guestButton.hidden=googleButton.hidden=false; authStatus.textContent='Sesión cerrada. Elige cómo continuar.'; }
  catch(error) { authStatus.textContent=friendlyError(error); }
 });
 form.addEventListener('submit',async event=>{
  event.preventDefault(); if (busy || !form.reportValidity()) return;
  if (form.elements.website.value || Date.now()-startedAt<5000) { status.textContent='Revisa tu testimonio y vuelve a intentarlo en unos segundos.'; return; }
  const fullName=cleanName(form.elements.fullName.value), text=form.elements.text.value.trim();
  if (!/^[^\s]+( [^\s]+)+$/u.test(fullName)) { status.textContent='Escribe tus nombres y apellidos.'; form.elements.fullName.focus(); return; }
  if (text.length<10 || text.length>1500) { status.textContent='El testimonio debe contener entre 10 y 1500 caracteres.'; return; }
  busy=true; const button=form.querySelector('[type=submit]'); button.disabled=true; status.textContent='Enviando para revisión…';
  try {
   const {auth,db}=firebaseServices(); if (!user || auth.currentUser?.uid!==user.uid) throw Object.assign(Error('Invalid session'),{code:'testimonials/session'});
   const photoURL=form.elements.photoConsent.checked && form.elements.identity.value!=='anonimo'?googlePhoto(user):null;
   if(photoURL)await user.getIdToken(true);
   await submitTestimonial(db,user,{fullName,category:form.elements.category.value,text,identity:form.elements.identity.value,consent:form.elements.consent.checked,...(photoURL?{photoConsent:true,photoURL}:{})},attachment?{...attachment,consent:form.elements.attachmentConsent.checked}:null); removeAttachment();form.reset(); form.hidden=true; root.querySelector('[data-success]').hidden=false; status.textContent='';
   guestButton.hidden=googleButton.hidden=true;
  } catch(error) { status.textContent=friendlyError(error); }
  finally { busy=false; button.disabled=false; }
 });
}
