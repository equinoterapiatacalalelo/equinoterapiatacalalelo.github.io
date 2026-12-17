import { validGooglePhoto } from './testimonios.js';
export const MAX_IMAGE_BYTES=100000;
export function avatar(name='Anónimo',photoURL=null) {
 const wrapper=document.createElement('span');wrapper.className='testimony-avatar';wrapper.setAttribute('aria-hidden','true');
 const initials=name==='Anónimo'?'':name.trim().split(/\s+/u).filter(Boolean).map(part=>part[0]).filter(Boolean);
 const fallback=Array.isArray(initials)?[initials[0],...(initials.length>1?[initials.at(-1)]:[])].join('').toUpperCase():'';
 if(fallback) wrapper.textContent=fallback;
 else {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('fill','none');svg.setAttribute('stroke','currentColor');svg.setAttribute('stroke-width','1.5');
  const circle=document.createElementNS(svg.namespaceURI,'circle');circle.setAttribute('cx','12');circle.setAttribute('cy','8');circle.setAttribute('r','4');
  const path=document.createElementNS(svg.namespaceURI,'path');path.setAttribute('d','M4 22v-3a8 8 0 0 1 16 0v3');svg.append(circle,path);wrapper.append(svg);
 }
 const photo=name!=='Anónimo'?validGooglePhoto(photoURL):null;
 if(photo){const image=document.createElement('img');image.alt='';image.width=56;image.height=56;image.loading='lazy';image.referrerPolicy='no-referrer';image.addEventListener('error',()=>image.remove(),{once:true});image.src=photo;wrapper.append(image);}
 return wrapper;
}
export async function compressPhoto(file) {
 if(!file || !['image/jpeg','image/png','image/webp'].includes(file.type) || file.size>20000000) throw Error('Elige una imagen JPEG, PNG o WebP de hasta 20 MB.');
 const bitmap=await createImageBitmap(file);
 try {
  let width=Math.min(bitmap.width,1400),height=Math.round(bitmap.height*width/bitmap.width);
  if(height>1400){width=Math.round(width*1400/height);height=1400;}
  const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
  for(let attempt=0;attempt<10;attempt++){
   canvas.width=Math.max(1,width);canvas.height=Math.max(1,height);context.fillStyle='#fff';context.fillRect(0,0,width,height);context.drawImage(bitmap,0,0,width,height);
   let blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',Math.max(.45,.85-attempt*.05)));
   if(blob&&!['image/webp','image/jpeg'].includes(blob.type))blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',Math.max(.45,.85-attempt*.05)));
   if(blob && blob.size<=MAX_IMAGE_BYTES && ['image/webp','image/jpeg'].includes(blob.type))return blob;
   width=Math.round(width*.8);height=Math.round(height*.8);
  }
  throw Error('No se pudo comprimir la fotografía a 100 KB. Prueba otra imagen.');
 } finally {bitmap.close();}
}
export function imageBlob(data) {
 if(!['image/jpeg','image/webp'].includes(data?.mime) || !data.bytes?.toUint8Array)return null;
 const bytes=data.bytes.toUint8Array();if(!bytes.length || bytes.length>MAX_IMAGE_BYTES)return null;
 return new Blob([bytes],{type:data.mime});
}
