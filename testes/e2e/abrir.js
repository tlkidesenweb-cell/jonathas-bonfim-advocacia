/**
 * testes/e2e/abrir.js
 * Abre uma página do pacote num navegador simulado (jsdom), servindo os arquivos locais.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
const fs = require('fs'), path = require('path');
const { JSDOM, ResourceLoader, VirtualConsole } = require('jsdom');
const RAIZ = path.join(__dirname, '..', '..');
class Carregador extends ResourceLoader {
  fetch(url, opts) {
    const u = new URL(url);
    if (u.hostname === 'exemplo.test') {
      const f = path.join(RAIZ, decodeURIComponent(u.pathname));
      if (fs.existsSync(f)) return Promise.resolve(fs.readFileSync(f));
      return Promise.reject(new Error('404 ' + u.pathname));
    }
    return Promise.resolve(Buffer.from(''));
  }
}
async function abrir(pagina, erros, armazenado) {
  const vc = new VirtualConsole();
  vc.on('jsdomError', (e) => erros.push(String(e && (e.stack || e.message || e))));
  vc.on('error', (e) => erros.push('console.error ' + String(e && (e.stack || e))));
  const html = fs.readFileSync(path.join(RAIZ, pagina), 'utf8');
  const dom = new JSDOM(html, { url: 'https://exemplo.test/' + pagina, runScripts: 'dangerously', resources: new Carregador(), pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(w) {
      w.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
      w.HTMLDialogElement.prototype.close = function () { this.open = false; };
      w.scrollTo = () => {};
      w.navigator.clipboard = { writeText: async (t) => { w.__copiado = t; } };
      if (armazenado) Object.keys(armazenado).forEach((k) => w.localStorage.setItem(k, armazenado[k]));
    } });
  return dom.window;
}
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function ate(fn, ms, rotulo) {
  const fim = Date.now() + (ms || 8000);
  while (Date.now() < fim) { try { const v = fn(); if (v) return v; } catch (e) {} await esperar(60); }
  throw new Error('Tempo esgotado: ' + (rotulo || fn.toString()));
}
const armazenamento = (w) => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
module.exports = { abrir, esperar, ate, armazenamento };
