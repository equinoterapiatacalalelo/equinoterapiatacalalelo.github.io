import configuracion from './convocatorias.json' with {type:'json'};

export function googleFormsValido(enlace){
 if(typeof enlace!=='string'||!enlace.trim())return null;
 try{
  const url=new URL(enlace.trim());
  if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
  const corto=url.hostname==='forms.gle'&&/^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
  const completo=url.hostname==='docs.google.com'&&/^\/forms\/(?:u\/\d+\/)?d\/(?:e\/)?[A-Za-z0-9_-]+\/viewform\/?$/.test(url.pathname);
  return corto||completo?url.href:null;
 }catch{return null;}
}

export function prepararConvocatoria(convocatoria){
 if(convocatoria.id!=='participantes')return convocatoria;
 // El Google Forms oficial se configura en participantes.enlace de convocatorias.json.
 // El valor null mantiene la inscripción cerrada hasta recibir el enlace oficial.
 const enlace=googleFormsValido(convocatoria.enlace);
 return {...convocatoria,enlace,estado:convocatoria.estado==='abierta'&&enlace?'abierta':'cerrada'};
}

export default configuracion.map(prepararConvocatoria);
