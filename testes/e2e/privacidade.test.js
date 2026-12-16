/**
 * testes/e2e/privacidade.test.js
 * Página de privacidade carrega os dados do escritório e mostra os direitos da Antero.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
const { abrir, ate } = require('./abrir');
(async () => { const erros = []; const w = await abrir('privacidade.html', erros); const d = w.document;
  await ate(() => /contato@exemplo/.test(d.body.textContent), 10000, 'email');
  console.log(d.title, '|', d.querySelector('[data-campo=nome]').textContent, '| erros:', erros.length, /Antero/.test(d.querySelector('footer').textContent) ? 'PRIV OK' : 'sem Antero'); process.exit(0); })().catch((e) => { console.log('FALHOU', e); process.exit(1); });
