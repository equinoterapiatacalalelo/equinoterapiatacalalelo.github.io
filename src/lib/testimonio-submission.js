import { collection, doc, getDocFromServer, serverTimestamp, writeBatch, Bytes } from 'firebase/firestore';
export async function submitTestimonial(db,user,data,attachment=null) {
 const lockRef=doc(db,'testimonialLimits',user.uid);
 // Leer del servidor: un fallo de permisos/conexión nunca se interpreta como una espera.
 const previous=await getDocFromServer(lockRef);
 if(previous.exists()) {
  const last=previous.data();
  if(last.lastText===data.text) throw Object.assign(Error('Duplicate testimony'),{code:'testimonials/duplicate'});
  if(last.lastAt.toMillis()+86400000>Date.now()) throw Object.assign(Error('Submission cooldown'),{code:'testimonials/cooldown'});
 }
 const ref=doc(collection(db,'testimonialSubmissions')), timestamp=serverTimestamp(), batch=writeBatch(db);
 if(attachment){
  if(data.identity==='anonimo' || !attachment.consent || !['image/webp','image/jpeg'].includes(attachment.mime) || attachment.bytes.length<1 || attachment.bytes.length>100000) throw Object.assign(Error('La fotografía requiere autorización y un máximo de 100 KB.'),{code:'testimonials/image'});
  batch.set(doc(db,'testimonialImagesPrivate',ref.id),{ownerUid:user.uid,mime:attachment.mime,bytes:Bytes.fromUint8Array(attachment.bytes),consent:true,createdAt:timestamp});
 }
 batch.set(ref,{...data,...(attachment?{hasAttachment:true}:{}),ownerUid:user.uid,createdAt:timestamp,status:'pending'});
 batch.set(lockRef,{lastAt:timestamp,submissionId:ref.id,lastText:data.text});
 await batch.commit();return ref.id;
}
