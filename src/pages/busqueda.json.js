import {paginas} from '../data/paginas.js';
import requisitos from '../data/requisitos.json';
import equinos from '../data/equinos.json';
import voluntariado from '../data/voluntariado.json';
import faq from '../data/faq.json';
const contenido={
 inscripciones:requisitos.flatMap(r=>[r.title,...r.items]).join(' '),
 equinos:equinos.map(h=>Object.values(h).join(' ')).join(' '),
 'preguntas-frecuentes':faq.map(f=>f.pregunta).join(' '),
 equinoterapia:'TEA autismo niveles de apoyo síndrome de Down parálisis cerebral infantil leve TDAH atención hiperlaxitud evaluación individual calor corporal impulsos rítmicos movimiento tridimensional áreas de desarrollo motora cognitiva emocional social sensorial autonomía bienestar seguridad Oso',
 equipo:'psicología fisioterapia terapia física veterinaria enfermería medicina formación capacitación voluntariado Código de Honor '+voluntariado.requisitos.join(' ')
};
export function GET(){return new Response(JSON.stringify(paginas.map(p=>({titulo:p.label,descripcion:p.intro,url:`/${p.slug}/`,texto:`${p.title} ${contenido[p.slug]||''}`}))),{headers:{'Content-Type':'application/json; charset=utf-8'}});}
