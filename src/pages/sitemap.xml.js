import { paginas } from '../data/paginas.js';

export function GET({ site }) {
  const paths = ['/', ...paginas.map(({slug}) => '/' + slug + '/')];
  const urls = paths.flatMap(path => {
    const es = new URL(path, site);
    const en = new URL('/en' + path, site);
    const alternates = '<xhtml:link rel="alternate" hreflang="es" href="' + es + '"/>' +
      '<xhtml:link rel="alternate" hreflang="en" href="' + en + '"/>' +
      '<xhtml:link rel="alternate" hreflang="x-default" href="' + es + '"/>';
    return [es, en].map(url => '<url><loc>' + url + '</loc>' + alternates + '</url>');
  });
  const xml = '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
    urls.join('') + '</urlset>';
  return new Response(xml, { headers: { 'Content-Type': 'application/xml' } });
}
