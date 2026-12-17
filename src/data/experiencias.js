import testimonios from './testimonios.json';
import enlaces from './enlaces.json';
export const experiencias = grupo => testimonios.filter(t => t.grupo === grupo && t.autorizado === true && t.revisado === true && t.titulo?.trim() && t.resumen?.trim() && t.texto?.trim());
export const formulario = grupo => {
 const url=enlaces.experiencias?.[grupo];
 try { const u=new URL(url); return u.protocol==='https:' && (u.hostname==='forms.gle' || (u.hostname==='docs.google.com' && u.pathname.startsWith('/forms/'))) ? u.href : null; } catch { return null; }
};
export const visible = grupo => experiencias(grupo).length > 0 || !!formulario(grupo);
