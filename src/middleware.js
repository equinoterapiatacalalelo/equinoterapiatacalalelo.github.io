import { defineMiddleware } from 'astro:middleware';
import { JSDOM, VirtualConsole } from 'jsdom';
import { paginas } from './data/paginas.js';
import { translateMetadata, translateNode } from './i18n/dom.js';
import { toEnglish } from './i18n/translate.js';

const pages = new Set(['/', '/testimonios/', '/admin/testimonios/', '/voluntariado/', ...paginas.map(({slug}) => '/' + slug + '/')]);

export const onRequest = defineMiddleware(async (context, next) => {
  const response = await next();
  if (!context.url.pathname.startsWith('/en/') || !response.headers.get('content-type')?.includes('text/html')) return response;

  const dom = new JSDOM(await response.text(), { virtualConsole: new VirtualConsole() });
  const { document } = dom.window;
  translateMetadata(document);
  translateNode(document.body);
  for (const link of document.querySelectorAll('a[href]:not([hreflang])')) {
    const href = link.getAttribute('href');
    if (href.startsWith('/')) {
      const [path] = href.split(/[?#]/);
      if (pages.has(path)) link.setAttribute('href', '/en' + href);
    } else if (href.startsWith('https://wa.me/')) {
      const url = new URL(href);
      if (url.searchParams.has('text')) {
        url.searchParams.set('text', toEnglish(url.searchParams.get('text')));
        link.href = url.href;
      }
    }
  }
  const html = dom.serialize();
  dom.window.close();
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(html, { status: response.status, headers });
});
