// Auth y Firestore reales del emulador: sin claims inyectados ni acceso a producción.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp,deleteApp } from 'firebase/app';
import { getAuth,connectAuthEmulator,signInAnonymously,signInWithCredential,GoogleAuthProvider } from 'firebase/auth';
import { getFirestore,connectFirestoreEmulator,collection,query,where,limit,getDocs,getDocFromServer,doc,writeBatch,serverTimestamp,disableNetwork,enableNetwork } from 'firebase/firestore';
import { submitTestimonial } from '../src/lib/testimonio-submission.js';
import { moderateTestimonial } from '../src/lib/testimonio-moderation.js';
import { isModerator, CATEGORIES, testimonialGroup } from '../src/lib/testimonios.js';
const apps=[];
// Limpieza exclusiva de Firestore demo local para que la prueba sea repetible.
before(async()=>{for(const url of ['http://127.0.0.1:8080/emulator/v1/projects/demo-equinoterapia-tacala/databases/(default)/documents','http://127.0.0.1:9099/emulator/v1/projects/demo-equinoterapia-tacala/accounts']){const response=await fetch(url,{method:'DELETE'});assert.equal(response.ok,true);}});
function client(name) {
 const app=initializeApp({apiKey:'demo-api-key',projectId:'demo-equinoterapia-tacala',authDomain:'demo-equinoterapia-tacala.firebaseapp.com'},name);apps.push(app);
 const auth=getAuth(app),db=getFirestore(app);connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});connectFirestoreEmulator(db,'127.0.0.1',8080);return {auth,db};
}
async function google(c,email,verified=true) {
 return (await signInWithCredential(c.auth,GoogleAuthProvider.credential(JSON.stringify({sub:email,email,name:'Prueba Local Apellido',email_verified:verified})))).user;
}
const data=(category='Visitante')=>({fullName:'Prueba Local Apellido',category,text:'PRUEBA EXCLUSIVA DEL EMULADOR. No es un testimonio real.',identity:'iniciales',consent:true});
test('circuito completo Auth → envío → Firestore → moderación → lectura pública',async t=>{
 const guest=client('test-guest'),googleClient=client('test-google'),admin=client('test-admin'),unverified=client('test-unverified');let guestUser,googleUser,adminUser,id;
 try {
 await t.test('las siete categorías se distribuyen solo en dos apartados',()=>{assert.deepEqual(CATEGORIES.map(testimonialGroup),['familias','familias','familias','voluntariado','voluntariado','voluntariado','voluntariado']);});
 await t.test('Auth anónimo real del emulador',async()=>{guestUser=(await signInAnonymously(guest.auth)).user;assert.equal(guestUser.isAnonymous,true);assert.equal((await guestUser.getIdTokenResult()).signInProvider,'anonymous');});
 await t.test('Auth Google con token emitido por el emulador',async()=>{googleUser=await google(googleClient,'visitante@example.test');assert.equal((await googleUser.getIdTokenResult()).signInProvider,'google.com');assert.equal(googleUser.emailVerified,true);});
 await t.test('primer envío invitado aceptado por las reglas',async()=>{id=await submitTestimonial(guest.db,guestUser,data());assert.ok(id);});
 await t.test('duplicado identificado sin confundir permisos',async()=>{await assert.rejects(submitTestimonial(guest.db,guestUser,data()),{code:'testimonials/duplicate'});});
 await t.test('otro texto dentro de 24 horas identificado correctamente',async()=>{await assert.rejects(submitTestimonial(guest.db,guestUser,{...data(),text:'Otro texto de prueba exclusivamente local.'}),{code:'testimonials/cooldown'});});
 await t.test('las reglas bloquean eludir la validación de interfaz',async()=>{
  const batch=writeBatch(guest.db),ref=doc(collection(guest.db,'testimonialSubmissions'));
  batch.set(ref,{...data(),ownerUid:guestUser.uid,status:'pending',createdAt:serverTimestamp()});batch.set(doc(guest.db,'testimonialLimits',guestUser.uid),{lastAt:serverTimestamp(),lastText:'Otro texto',submissionId:ref.id});
  await assert.rejects(batch.commit(),{code:'permission-denied'});
 });
 await t.test('fallo de permisos conserva su código y no se convierte en espera',async()=>{
  const denied=client('test-no-session');await assert.rejects(submitTestimonial(denied.db,{uid:guestUser.uid},data()),{code:'permission-denied'});
 });
 await t.test('fallo de conexión conserva unavailable y no se convierte en espera',async()=>{
  await disableNetwork(guest.db);try{await assert.rejects(submitTestimonial(guest.db,guestUser,data()),{code:'unavailable'});}finally{await enableNetwork(guest.db);}
 });
 await t.test('primer envío Google aceptado',async()=>{await submitTestimonial(googleClient.db,googleUser,data('Voluntario'));});
 await t.test('solo Google institucional verificado es moderador',async()=>{
  adminUser=await google(admin,'equinoterapiatacalalelo@gmail.com');assert.equal(await isModerator(adminUser),true);assert.equal(await isModerator(googleUser),false);assert.equal(await isModerator(guestUser),false);
  const bad=await google(unverified,'no-verificado@example.test',false);assert.equal(await isModerator(bad),false);
 });
 await t.test('recepción administrativa de pendientes y bloqueo a otras cuentas',async()=>{
  const records=await getDocs(query(collection(admin.db,'testimonialSubmissions'),where('status','==','pending'),limit(20)));assert.ok(records.docs.some(d=>d.id===id));
  await assert.rejects(getDocs(query(collection(googleClient.db,'testimonialSubmissions'),limit(20))),{code:'permission-denied'});
  await assert.rejects(getDocFromServer(doc(guest.db,'testimonialSubmissions',id)),{code:'permission-denied'});
 });
 await t.test('aprobación mediante la misma función del panel',async()=>{await moderateTestimonial(admin.db,adminUser,id,data(),'approved');});
 await t.test('publicación legible sin datos privados',async()=>{
  const result=await getDocFromServer(doc(googleClient.db,'publicTestimonials',id));assert.deepEqual(Object.keys(result.data()).sort(),['category','displayName','publishedAt','text']);assert.equal(result.data().displayName,'P.A.');
  assert.ok((await getDocs(query(collection(googleClient.db,'publicTestimonials'),limit(20)))).docs.some(d=>d.id===id));
 });
 await t.test('retirada, rechazo y eliminación coherentes',async()=>{
  await moderateTestimonial(admin.db,adminUser,id,data(),'withdrawn');assert.equal((await getDocFromServer(doc(guest.db,'publicTestimonials',id))).exists(),false);
  await moderateTestimonial(admin.db,adminUser,id,data(),'approved');await moderateTestimonial(admin.db,adminUser,id,data(),'rejected');
  assert.equal((await getDocFromServer(doc(admin.db,'testimonialSubmissions',id))).data().status,'rejected');
  await moderateTestimonial(admin.db,adminUser,id,data(),'delete');assert.equal((await getDocFromServer(doc(admin.db,'testimonialSubmissions',id))).exists(),false);
 });
 await t.test('Google: perfil, consentimiento, adjunto privado y publicación opcional',async()=>{
  const clientPhoto=client('test-profile-upload'),photoURL='https://lh3.googleusercontent.com/a/test-profile';
  const {user}=await signInWithCredential(clientPhoto.auth,GoogleAuthProvider.credential(JSON.stringify({sub:'profile-upload',email:'perfil@example.test',email_verified:true,name:'Cuenta Prueba Local',picture:photoURL})));
  assert.equal(user.displayName,'Cuenta Prueba Local');assert.equal(user.providerData[0].photoURL,photoURL);
  const bytes=new Uint8Array(await(await import('sharp')).default({create:{width:8,height:8,channels:3,background:'#08234c'}}).webp().toBuffer());
  const submission={...data('Familiar'),fullName:'Cuenta Prueba Local',photoConsent:true,photoURL};const imageId=await submitTestimonial(clientPhoto.db,user,submission,{mime:'image/webp',bytes,consent:true});
  await assert.rejects(getDocFromServer(doc(guest.db,'testimonialImagesPrivate',imageId)),{code:'permission-denied'});
  await moderateTestimonial(admin.db,adminUser,imageId,{...submission,hasAttachment:true},'approved',{includeAttachment:true});
  assert.equal((await getDocFromServer(doc(guest.db,'publicTestimonials',imageId))).data().photoURL,photoURL);
  assert.equal((await getDocFromServer(doc(guest.db,'testimonialImagesPublic',imageId))).data().bytes.toUint8Array().length,bytes.length);
  await moderateTestimonial(admin.db,adminUser,imageId,{...submission,hasAttachment:true},'approved',{includeAttachment:false});
  assert.equal((await getDocFromServer(doc(guest.db,'testimonialImagesPublic',imageId))).exists(),false);
  await moderateTestimonial(admin.db,adminUser,imageId,submission,'delete');
 });
 await t.test('autoaprobación prohibida también con token Auth institucional real',async()=>{
  const own=await submitTestimonial(admin.db,adminUser,data('Voluntario'));await assert.rejects(moderateTestimonial(admin.db,adminUser,own,data('Voluntario'),'approved'),{code:'permission-denied'});
 });
 }finally{await Promise.all(apps.map(deleteApp));}
});
