import english from './en.json';

export function toEnglish(text) {
  return english[text.trim().replace(/\s+/g, ' ')] ?? text;
}

export function ui(text) {
  return typeof document !== 'undefined' && document.documentElement.lang === 'en'
    ? toEnglish(text) : text;
}

const patterns = [
  [/^Requisito (\d+) de (\d+)$/, 'Requirement $1 of $2'],
  [/^Testimonio (\d+) de (\d+)$/, 'Testimonial $1 of $2'],
  [/^Ir al testimonio (\d+)$/, 'Go to testimonial $1'],
  [/^(\d+) de (\d+)$/, '$1 of $2'],
  [/^(\d+) años$/, '$1 years old'],
  [/^¡Feliz cumpleaños, (.+)! Hoy cumple (\d+) años\.$/, 'Happy birthday, $1! He turns $2 today.'],
  [/^Así aparecerás: (.+)$/, 'You will appear as: $1'],
  [/^Fotografía preparada: (\d+) KB\. Permanecerá privada hasta su aprobación\.$/, 'Photograph ready: $1 KB. It will remain private until approved.'],
  [/^(\d+) requisitos marcados$/, '$1 requirements checked'],
  [/^(\d+) resultado$/, '$1 result'],
  [/^(\d+) resultados$/, '$1 results'],
];

export function translateText(text) {
  const source = text.trim().replace(/\s+/g, ' ');
  if (!source) return text;

  let translated = english[source];
  if (!translated) {
    for (const [pattern, replacement] of patterns) {
      if (pattern.test(source)) {
        translated = source.replace(pattern, replacement);
        break;
      }
    }
  }
  if (!translated && source.endsWith(' Puedes continuar sin fotografía.')) {
    const message = source.slice(0, -' Puedes continuar sin fotografía.'.length);
    translated = toEnglish(message) + ' ' + toEnglish('Puedes continuar sin fotografía.');
  }
  return translated ? text.replace(/\S[\s\S]*\S|\S/, () => translated) : text;
}
