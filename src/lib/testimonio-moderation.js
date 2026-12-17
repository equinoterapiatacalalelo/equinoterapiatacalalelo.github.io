import { doc, writeBatch, serverTimestamp, getDocFromServer } from 'firebase/firestore';
import { isModerator, publicRecord } from './testimonios.js';
export async function moderateTestimonial(db,user,id,data,action,{includeAttachment=false}={}) {
 if(!await isModerator(user)) throw Object.assign(Error('Moderator access required'),{code:'permission-denied'});
 if(!['approved','withdrawn','rejected','delete'].includes(action)) throw Error('Invalid moderation action');
 const batch=writeBatch(db), privateRef=doc(db,'testimonialSubmissions',id), publicRef=doc(db,'publicTestimonials',id), privateImage=doc(db,'testimonialImagesPrivate',id), publicImage=doc(db,'testimonialImagesPublic',id);
 if(action==='delete') {batch.delete(publicRef);batch.delete(privateRef);batch.delete(privateImage);batch.delete(publicImage);}
 else {
  batch.update(privateRef,{status:action,reviewedAt:serverTimestamp()});
  if(action==='approved') {
   if(includeAttachment && data.hasAttachment===true){const image=await getDocFromServer(privateImage);if(!image.exists())throw Error('No se encontró la fotografía privada.');const {mime,bytes}=image.data();batch.set(publicImage,{mime,bytes});}
   else batch.delete(publicImage);
   batch.set(publicRef,publicRecord(data,serverTimestamp(),{includeAttachment}));
  }else{batch.delete(publicRef);batch.delete(publicImage);}
 }
 await batch.commit();
}
