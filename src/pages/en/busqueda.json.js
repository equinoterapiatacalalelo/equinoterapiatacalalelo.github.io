import { paginas } from '../../data/paginas.js';
import requisitos from '../../data/requisitos.json';
import equinos from '../../data/equinos.json';
import faq from '../../data/faq.json';
import { toEnglish } from '../../i18n/translate.js';

const extra = {
  inscripciones: requisitos.flatMap(requirement => [requirement.title, ...requirement.items]).map(toEnglish),
  equinos: equinos.map(horse => horse.nombre),
  'preguntas-frecuentes': faq.map(item => toEnglish(item.pregunta)),
  equinoterapia: ['autism', 'Down syndrome', 'cerebral palsy', 'ADHD', 'balance', 'horse movement', 'Oso'],
  equipo: ['psychology', 'physical therapy', 'veterinary medicine', 'nursing', 'volunteer', 'training'],
};
export function GET() {
  return Response.json(paginas.map(page => ({
    titulo: toEnglish(page.label),
    descripcion: toEnglish(page.intro),
    url: '/en/' + page.slug + '/',
    texto: [...page.title.split('\n').map(toEnglish), ...(extra[page.slug] ?? [])].join(' '),
  })));
}
