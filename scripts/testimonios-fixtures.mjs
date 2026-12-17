// Exclusivamente emulador local. Este archivo no se importa desde src ni public.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc,writeBatch,Bytes,Timestamp } from 'firebase/firestore';
import sharp from 'sharp';
import { CATEGORIES,publicRecord } from '../src/lib/testimonios.js';
const projectId='demo-equinoterapia-tacala',prefix='test_historias_local_v1_';
const action=process.argv[2];if(!['--seed','--clean'].includes(action))throw Error('Usar --seed o --clean. Destino fijo: emulador demo local.');
if(process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT!==projectId)throw Error('Proyecto ajeno al emulador demo. Operación cancelada.');
await fetch('http://127.0.0.1:8080/').catch(()=>{throw Error('Inicia primero el emulador local en 127.0.0.1:8080.');});
const env=await initializeTestEnvironment({projectId,firestore:{host:'127.0.0.1',port:8080}});
try{await env.withSecurityRulesDisabled(async ctx=>{
 const db=ctx.firestore();let batch=writeBatch(db);
 for(let i=1;i<=20;i++){
  const id=prefix+String(i).padStart(2,'0');
  for(const col of ['testimonialSubmissions','publicTestimonials','testimonialImagesPrivate','testimonialImagesPublic'])batch.delete(doc(db,col,id));
  batch.delete(doc(db,'testimonialLimits',id+'_author'));
 }
 await batch.commit();
 if(action==='--clean'){console.log('Eliminados únicamente los 20 testimonios de prueba identificados y sus documentos asociados.');return;}
 batch=writeBatch(db);let counts={approved:0,pending:0,rejected:0};
 for(let i=0;i<20;i++){
  const id=prefix+String(i+1).padStart(2,'0'),ownerUid=id+'_author',identity=['completo','nombre','iniciales','anonimo'][i%4],category=CATEGORIES[i%CATEGORIES.length],status=i<16?'approved':i<18?'pending':'rejected';counts[status]++;
  const text=('DATOS DE PRUEBA LOCAL '+(i+1)+' — Relato ficticio para comprobar la interfaz. '+(i%3===0?'Esta es una muestra breve.':('Texto de maquetación: permite revisar la lectura, los controles y la adaptación de las tarjetas, sin describir experiencias reales. ').repeat(i%3===1?9:3))).slice(0,1450);
  const hasAttachment=i%3===0&&identity!=='anonimo',googleAvatar=i%4===1;
  const data={ownerUid,fullName:`Persona Prueba ${String(i+1).padStart(2,'0')}`,category,text,identity,consent:true,createdAt:Timestamp.fromMillis(Date.now()-i*60000),status,...(hasAttachment?{hasAttachment:true}:{}),...(googleAvatar?{photoConsent:true,photoURL:'https://lh3.googleusercontent.com/a/TEST-TACALA-avatar-inexistente'}:{})};
  batch.set(doc(db,'testimonialSubmissions',id),data);
  batch.set(doc(db,'testimonialLimits',ownerUid),{lastAt:data.createdAt,submissionId:id,lastText:text});
  let image;
  if(hasAttachment){
   const svg=`<svg width="700" height="430" xmlns="http://www.w3.org/2000/svg"><rect width="700" height="430" fill="#08234c"/><circle cx="${160+i*6}" cy="170" r="110" fill="#0755a5"/><path d="M0 430 360 220 700 430" fill="#d3b04e"/><text x="350" y="60" fill="white" font-family="sans-serif" font-size="24" text-anchor="middle">IMAGEN DE PRUEBA LOCAL ${i+1}</text><text x="350" y="395" fill="white" font-family="sans-serif" font-size="18" text-anchor="middle">Sin personas ni fotografías reales</text></svg>`;
   const buffer=await sharp(Buffer.from(svg)).webp({quality:75}).toBuffer();if(buffer.length>100000)throw Error('Imagen de prueba supera 100 KB');image={mime:'image/webp',bytes:Bytes.fromUint8Array(buffer)};
   batch.set(doc(db,'testimonialImagesPrivate',id),{...image,ownerUid,consent:true,createdAt:data.createdAt});
  }
  if(status==='approved'){batch.set(doc(db,'publicTestimonials',id),publicRecord(data,Timestamp.now(),{includeAttachment:hasAttachment}));if(image)batch.set(doc(db,'testimonialImagesPublic',id),image);}
 }
 await batch.commit();console.log(JSON.stringify({projectId,host:'127.0.0.1:8080',registros:20,categorias:CATEGORIES,estados:counts,prefix}));
});}finally{await env.cleanup();}
