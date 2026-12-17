import { translateText, toEnglish } from './translate.js';

const attributes = ['alt', 'aria-label', 'aria-roledescription', 'placeholder', 'title'];
const originalContent = [
  'script', 'style', 'textarea', '.testimony-text', '.testimony-slide footer strong',
  '[data-admin-list] article > h3', '[data-admin-list] article > p:not(.testimonial-meta)',
].join(',');

function updateAttribute(element, attribute) {
  if (element.hasAttribute(attribute)) {
    const value = element.getAttribute(attribute);
    const localized = translateText(value);
    if (localized !== value) element.setAttribute(attribute, localized);
  }
}

export function translateNode(node) {
  const element = node.nodeType === 1 ? node : node.parentElement;
  if (element?.closest(originalContent)) return;
  if (node.nodeType === 3) {
    const value = node.nodeValue;
    const translated = translateText(value);
    if (value !== translated) node.nodeValue = translated;
    return;
  }
  if (node.nodeType === 1) {
    for (const attribute of attributes) updateAttribute(node, attribute);
    if (node.tagName === 'OPTION' && !node.hasAttribute('value')) node.setAttribute('value', node.value);
    if (node.tagName === 'TEMPLATE') translateNode(node.content);
  }
  for (const child of node.childNodes) translateNode(child);
}

export function localizeLiveMessages(document) {
  const observer = new MutationObserver(records => {
    for (const record of records) {
      const { target } = record;
      if (record.type === 'attributes') {
        if (!target.closest(originalContent)) updateAttribute(target, record.attributeName);
      } else if (record.type === 'characterData') {
        translateNode(target);
      } else {
        for (const node of record.addedNodes) translateNode(node);
      }
    }
  });
  observer.observe(document.body, {
    subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: attributes,
  });
  translateNode(document.body);
}

export function translateMetadata(document) {
  document.documentElement.lang = 'en';
  document.title = toEnglish(document.title);
  for (const meta of document.querySelectorAll('meta[name="description"], meta[property="og:title"], meta[property="og:description"], meta[property="og:image:alt"], meta[name="twitter:image:alt"]')) {
    meta.content = toEnglish(meta.content);
  }
  const locale = document.querySelector('meta[property="og:locale"]');
  if (locale) locale.content = 'en_US';
}
