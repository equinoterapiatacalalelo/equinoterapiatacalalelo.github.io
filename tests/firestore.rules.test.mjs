import { readFile } from 'node:fs/promises';
import { before,after,beforeEach,test } from 'node:test';
import assert from 'node:assert/strict';
import { initializeTestEnvironment,assertSucceeds,assertFails } from '@firebase/rules-unit-testing';
import { doc,collection,getDoc,getDocs,setDoc,updateDoc,deleteDoc,writeBatch,serverTimestamp,Timestamp,Bytes,query,limit } from 'firebase/firestore';
import { CATEGORIES, publicName, publicRecord } from '../src/lib/testimonios.js';
let env;
const projectId='demo-equinoterapia-tacala';
const picture='https://lh3.googleusercontent.com/a/test-profile';
const googleUser=()=>env.authenticatedContext('photo-user',{...claims('prueba@example.test'),picture}).firestore();
const claims=(email='equinoterapiatacalalelo@gmail.com',verified=true,provider='google.com')=>({email,name:'María Elena Pérez',email_verified:verified,firebase:{sign_in_provider:provider}});
const user=(uid='guest')=>env.authenticatedContext(uid,{firebase:{sign_in_provider:'anonymous'}}).firestore();
const admin=()=>env.authenticatedContext('moderator',claims()).firestore();
const body=(uid='guest',extra={})=>({ownerUid:uid,fullName:'María Elena Pérez',category:CATEGORIES[0],text:'Una experiencia real compartida para revisión.',identity:'iniciales',consent:true,status:'pending',createdAt:serverTimestamp(),...extra});
function submit(db,uid='guest',extra={},id='one') {
 const data=body(uid,extra),batch=writeBatch(db);
 batch.set(doc(db,'testimonialSubmissions',id),data);
 batch.set(doc(db,'testimonialLimits',uid),{lastAt:serverTimestamp(),submissionId:id,lastText:data.text});
 return batch.commit();
}
async function seed(id='one',uid='guest',extra={}) {
 const data=body(uid,{createdAt:Timestamp.fromMillis(Date.now()-172800000),...extra});
 await env.withSecurityRulesDisabled(async ctx=>{
  const db=ctx.firestore();await setDoc(doc(db,'testimonialSubmissions',id),data);
  await setDoc(doc(db,'testimonialLimits',uid),{lastAt:data.createdAt,submissionId:id,lastText:data.text});
 });return data;
}
function approve(db,data,id='one',extra={}) {
 const batch=writeBatch(db);batch.update(doc(db,'testimonialSubmissions',id),{status:'approved',reviewedAt:serverTimestamp()});
 batch.set(doc(db,'publicTestimonials',id),{...publicRecord(data,serverTimestamp()),...extra});return batch.commit();
}
function moderate(db,status,id='one') {
 const batch=writeBatch(db);batch.update(doc(db,'testimonialSubmissions',id),{status,reviewedAt:serverTimestamp()});batch.delete(doc(db,'publicTestimonials',id));return batch.commit();
}
before(async()=>{env=await initializeTestEnvironment({projectId,firestore:{rules:await readFile(new URL('../firestore.rules',import.meta.url),'utf8'),host:'127.0.0.1',port:8080}});});
beforeEach(()=>env.clearFirestore());after(()=>env?.cleanup());
test('invitado anónimo: envío válido y límite atómico',async()=>{await assertSucceeds(submit(user()));});
test('Google: envío válido sin guardar correo',async()=>{await assertSucceeds(submit(env.authenticatedContext('google',claims('otra@gmail.com')).firestore(),'google'));});
test('las cinco categorías y cuatro identificaciones públicas son válidas',async()=>{
 for(let i=0;i<CATEGORIES.length;i++)await assertSucceeds(submit(user(`c${i}`),`c${i}`,{category:CATEGORIES[i]},`c${i}`));
 for(const identity of ['completo','nombre','iniciales','anonimo']){
  const data=await seed(identity,identity,{identity});await assertSucceeds(approve(admin(),data,identity));
  const published=await getDoc(doc(env.unauthenticatedContext().firestore(),'publicTestimonials',identity));
  assert.equal(published.data().displayName,publicName(data.fullName,identity));assert.deepEqual(Object.keys(published.data()).sort(),['category','displayName','publishedAt','text']);
 }
});
test('rechaza envíos sin autenticación y proveedores ajenos',async()=>{
 await assertFails(submit(env.unauthenticatedContext().firestore()));
 await assertFails(submit(env.authenticatedContext('guest',claims('a@b.com',true,'password')).firestore()));
});
test('rechaza ausencia de consentimiento, categoría o identidad inválida y nombres incompletos',async()=>{
 for(const extra of [{consent:false},{consent:'true'},{category:'Inventada'},{identity:'correo'},{fullName:'Solo'},{fullName:' Nombre Apellido'}])await assertFails(submit(user(), 'guest',extra));
});
test('longitud y campos privados: rechaza texto >1500, vacío, tipos, campos extra y fecha falsa',async()=>{
 for(const extra of [{text:'a'.repeat(1501)},{text:' '},{text:42},{email:'no@publicar.com'},{createdAt:Timestamp.fromMillis(1)},{status:'approved'},{ownerUid:'otro'}])await assertFails(submit(user(),'guest',extra));
 await assertSucceeds(submit(user(),'guest',{text:'a'.repeat(1500)}));
});
test('no permite escribir sin limitador ni limitador sin envío',async()=>{
 await assertFails(setDoc(doc(user(),'testimonialSubmissions','one'),body()));
 await assertFails(setDoc(doc(user(),'testimonialLimits','guest'),{lastAt:serverTimestamp(),submissionId:'one',lastText:body().text}));
});
test('bloquea segundo envío y carreras simultáneas dentro de 24h',async()=>{
 const db=user();const results=await Promise.allSettled([submit(db,'guest',{},'a'),submit(db,'guest',{text:'Segundo relato para intentar duplicar envíos.'},'b')]);
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 await assertFails(submit(db,'guest',{text:'Un tercer relato dentro de las mismas 24 horas.'},'c'));
});
test('tras 24h permite otro texto y rechaza texto repetido',async()=>{
 const data=await seed();await assertFails(submit(user(),'guest',{text:data.text},'two'));
 await assertSucceeds(submit(user(),'guest',{text:'Otro testimonio diferente enviado después de 24 horas.'},'two'));
});
test('nadie salvo moderador lee documentos privados; propietario no edita ni borra',async()=>{
 await seed();await assertFails(getDoc(doc(user(),'testimonialSubmissions','one')));
 await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'testimonialSubmissions','one')));
 await assertSucceeds(getDoc(doc(admin(),'testimonialSubmissions','one')));
 await assertFails(updateDoc(doc(user(),'testimonialSubmissions','one'),{status:'approved'}));await assertFails(deleteDoc(doc(user(),'testimonialSubmissions','one')));
 await assertFails(getDoc(doc(user('otro'),'testimonialLimits','guest')));await assertSucceeds(getDoc(doc(user(),'testimonialLimits','guest')));
});
test('moderador exige correo exacto, verificado y proveedor Google',async()=>{
 const data=await seed();
 for(const token of [claims('otro@gmail.com'),claims(undefined,false),claims(undefined,true,'password'),claims('EQUINOTERAPIATACALALELO@gmail.com')]){
  const db=env.authenticatedContext('intruder',token).firestore();await assertFails(getDoc(doc(db,'testimonialSubmissions','one')));await assertFails(approve(db,data));
 }
});
test('invitado no aprueba ni publica directamente; tampoco otras cuentas Google',async()=>{
 const data=await seed();await assertFails(approve(user(),data));await assertFails(setDoc(doc(user(),'publicTestimonials','one'),publicRecord(data,serverTimestamp())));
 await assertFails(approve(env.authenticatedContext('other',claims('otro@gmail.com')).firestore(),data));
});
test('moderador no aprueba su propio testimonio',async()=>{const data=await seed('one','moderator');await assertFails(approve(admin(),data));});
test('aprobación atómica; publicación rechaza correo, UID, nombre público incorrecto o relato cambiado',async()=>{
 const data=await seed();await assertFails(updateDoc(doc(admin(),'testimonialSubmissions','one'),{status:'approved',reviewedAt:serverTimestamp()}));
 for(const extra of [{email:'privado@gmail.com'},{ownerUid:'guest'},{fullName:data.fullName},{displayName:data.fullName},{text:'Texto sustituido sin autorización.'}])await assertFails(approve(admin(),data,'one',extra));
 await assertSucceeds(approve(admin(),data));
});
test('rechazo, retiro y eliminación no dejan publicaciones huérfanas',async()=>{
 const data=await seed();await approve(admin(),data);
 await assertFails(deleteDoc(doc(admin(),'testimonialSubmissions','one')));
 await assertFails(deleteDoc(doc(admin(),'publicTestimonials','one')));
 await assertSucceeds(moderate(admin(),'withdrawn'));assert.equal((await getDoc(doc(user(),'publicTestimonials','one'))).exists(),false);
 await assertSucceeds(approve(admin(),data));await assertSucceeds(moderate(admin(),'rejected'));
 const db=admin(), batch=writeBatch(db);batch.delete(doc(db,'publicTestimonials','one'));batch.delete(doc(db,'testimonialSubmissions','one'));await assertSucceeds(batch.commit());
});
test('moderador no puede cambiar nombre, texto ni consentimiento original',async()=>{
 await seed();for(const extra of [{text:'Otro texto sin autorización.'},{consent:false},{fullName:'Otro Nombre'}])await assertFails(updateDoc(doc(admin(),'testimonialSubmissions','one'),{...extra,status:'rejected',reviewedAt:serverTimestamp()}));
});
test('lectura pública limitada a 30 y resto de la base cerrado',async()=>{
 const db=env.unauthenticatedContext().firestore();await assertSucceeds(getDocs(query(collection(db,'publicTestimonials'),limit(20))));
 await assertFails(getDocs(collection(db,'publicTestimonials')));await assertFails(getDocs(query(collection(db,'publicTestimonials'),limit(31))));
 await assertFails(setDoc(doc(admin(),'otraColeccion','dato'),{secret:true}));await assertFails(getDoc(doc(admin(),'otraColeccion','dato')));
});

test('categorías familiares separadas y conservación del vínculo histórico',async()=>{
 for(const category of ['Padre de familia','Madre de familia','Familiar'])await assertSucceeds(submit(user(category),category,{category},category));
 await assertFails(submit(user(),'guest',{category:'Padre, madre o familiar'}));
 const legacy=await seed('legacy','old-user',{category:'Padre, madre o familiar'});await assertSucceeds(approve(admin(),legacy,'legacy'));
 assert.equal((await getDoc(doc(user(),'publicTestimonials','legacy'))).data().category,'Padre, madre o familiar');
});
test('Google: fotografía solo con consentimiento y URL HTTPS del perfil autenticado',async()=>{
 await assertSucceeds(submit(googleUser(),'photo-user',{photoConsent:true,photoURL:picture}));
 const data=await seed('profile','owner',{photoConsent:true,photoURL:picture});await assertSucceeds(approve(admin(),data,'profile'));
 for(const photoURL of ['http://lh3.googleusercontent.com/a/test','https://lh3.googleusercontent.com.evil.test/a','https://evil.test/a','https://user@lh3.googleusercontent.com/a','https://lh3.googleusercontent.com/a/otro'])await assertFails(submit(googleUser(),'photo-user',{photoConsent:true,photoURL},'bad'));
 await assertFails(submit(googleUser(),'photo-user',{photoConsent:true,photoURL:picture,identity:'anonimo'},'anon'));
 await assertFails(submit(googleUser(),'photo-user',{photoConsent:false,photoURL:picture},'no-consent'));
 await assertFails(submit(user(),'guest',{photoConsent:true,photoURL:picture},'guest-profile'));
});
function withImage(db,uid='guest',overrides={},imageOverrides={}){
 const batch=writeBatch(db),data=body(uid,{hasAttachment:true,...overrides});
 batch.set(doc(db,'testimonialSubmissions','image'),data);
 batch.set(doc(db,'testimonialLimits',uid),{lastAt:serverTimestamp(),submissionId:'image',lastText:data.text});
 batch.set(doc(db,'testimonialImagesPrivate','image'),{ownerUid:uid,mime:'image/webp',bytes:Bytes.fromUint8Array(new Uint8Array([82,73,70,70])),consent:true,createdAt:serverTimestamp(),...imageOverrides});return batch.commit();
}
test('adjunto privado: autor invitado permitido, nadie sin moderación puede leer ni listar',async()=>{
 await assertSucceeds(withImage(user()));await assertSucceeds(getDoc(doc(admin(),'testimonialImagesPrivate','image')));
 await assertFails(getDoc(doc(user(),'testimonialImagesPrivate','image')));await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'testimonialImagesPrivate','image')));
 await assertFails(getDocs(collection(admin(),'testimonialImagesPrivate')));
});
test('adjunto: tamaño real de bytes, MIME, consentimiento, anonimato y propiedad validados',async()=>{
 for(const image of [{bytes:Bytes.fromUint8Array(new Uint8Array(100001))},{bytes:Bytes.fromUint8Array(new Uint8Array())},{bytes:'cadena'},{mime:'image/svg+xml'},{consent:false},{ownerUid:'otro'}])await assertFails(withImage(user(),'guest',{},image));
 await assertFails(withImage(user(),'guest',{identity:'anonimo'}));
 await assertSucceeds(withImage(user(),'guest',{}, {bytes:Bytes.fromUint8Array(new Uint8Array(100000))}));
});
test('adjunto no se crea sin envío ni se declara sin imagen',async()=>{
 await assertFails(submit(user(),'guest',{hasAttachment:true}));
 await assertFails(setDoc(doc(user(),'testimonialImagesPrivate','orphan'),{ownerUid:'guest',mime:'image/jpeg',bytes:Bytes.fromUint8Array(new Uint8Array([1])),consent:true,createdAt:serverTimestamp()}));
});
test('moderación de imagen: aprobar con/sin adjunto, retiro y borrado atómicos',async()=>{
 await withImage(user());const data=(await getDoc(doc(admin(),'testimonialSubmissions','image'))).data(), image=(await getDoc(doc(admin(),'testimonialImagesPrivate','image'))).data();
 await assertSucceeds(approve(admin(),data,'image'));assert.equal((await getDoc(doc(user(),'testimonialImagesPublic','image'))).exists(),false);
 const db=admin();let batch=writeBatch(db);batch.update(doc(db,'testimonialSubmissions','image'),{status:'approved',reviewedAt:serverTimestamp()});batch.set(doc(db,'publicTestimonials','image'),publicRecord(data,serverTimestamp(),{includeAttachment:true}));batch.set(doc(db,'testimonialImagesPublic','image'),{mime:image.mime,bytes:image.bytes});await assertSucceeds(batch.commit());
 await assertSucceeds(getDoc(doc(user(),'testimonialImagesPublic','image')));await assertFails(getDocs(collection(user(),'testimonialImagesPublic')));
 await assertFails(deleteDoc(doc(db,'testimonialImagesPrivate','image')));
 batch=writeBatch(db);batch.update(doc(db,'testimonialSubmissions','image'),{status:'withdrawn',reviewedAt:serverTimestamp()});batch.delete(doc(db,'publicTestimonials','image'));batch.delete(doc(db,'testimonialImagesPublic','image'));await assertSucceeds(batch.commit());
 batch=writeBatch(db);batch.delete(doc(db,'testimonialSubmissions','image'));batch.delete(doc(db,'testimonialImagesPrivate','image'));await assertSucceeds(batch.commit());
});
test('no se publica imagen no autorizada, distinta o sin texto aprobado',async()=>{
 await withImage(user());const data=(await getDoc(doc(admin(),'testimonialSubmissions','image'))).data(),db=admin();
 await assertFails(approve(db,data,'image',{hasAttachment:true}));
 let batch=writeBatch(db);batch.update(doc(db,'testimonialSubmissions','image'),{status:'approved',reviewedAt:serverTimestamp()});batch.set(doc(db,'publicTestimonials','image'),publicRecord(data,serverTimestamp(),{includeAttachment:true}));batch.set(doc(db,'testimonialImagesPublic','image'),{mime:'image/webp',bytes:Bytes.fromUint8Array(new Uint8Array([99]))});await assertFails(batch.commit());
 await assertFails(setDoc(doc(user(),'testimonialImagesPublic','image'),{mime:'image/webp',bytes:Bytes.fromUint8Array(new Uint8Array([1]))}));
});

test('la identidad Google no se puede sustituir por un nombre escrito manualmente',async()=>{await assertFails(submit(googleUser(),'photo-user',{fullName:'Nombre Inventado Manual'}));});
