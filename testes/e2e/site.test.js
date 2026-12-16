/**
 * testes/e2e/site.test.js
 * Ponta a ponta do site público: textos, áreas, Primeiro atendimento e protocolo.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
const { abrir, ate, esperar } = require('./abrir');
const assert = require('assert');
(async () => {
  const erros = [];
  const w = await abrir('index.html', erros);
  const d = w.document;
  await ate(() => d.querySelectorAll('#lista-areas .card').length > 0, 10000, 'áreas');
  console.log('áreas', d.querySelectorAll('#lista-areas .card').length, '| título', d.title);
  assert(d.querySelector('#hero-titulo').textContent.length > 5);
  assert(d.querySelectorAll('#lista-contato .contato-item').length >= 3, 'contato');
  const contato = d.querySelector('#lista-contato').textContent;
  console.log('contato:', contato.replace(/\s+/g, ' ').slice(0, 200));
  assert(/Agendar consulta/.test(contato) && /E-mail/.test(contato) && /Local/.test(contato));
  const rodape = d.querySelector('footer').textContent;
  assert(/Antero Consultoria/.test(rodape), 'direitos no rodapé');
  assert(!/boleto|cartão de crédito|asaas|\bpix\b/i.test(d.body.textContent), 'site público sem forma de pagamento');
  // Área abre modal
  d.querySelector('#lista-areas .card').click();
  const dlg = await ate(() => d.querySelector('dialog.modal'), 3000, 'modal área');
  console.log('modal área:', dlg.querySelector('h2').textContent);
  // Iniciar atendimento pelo modal
  [...dlg.querySelectorAll('button')].find((b) => /Iniciar/.test(b.textContent)).click();
  await esperar(50);
  // passo perguntas ou relato
  let form = d.querySelector('#wizard form');
  if (form && !form.elements.relato) { form.requestSubmit(); await esperar(50); form = d.querySelector('#wizard form'); }
  form.elements.relato.value = 'Fui demitido sem receber as verbas rescisórias e preciso de orientação.';
  form.requestSubmit(); await esperar(50);
  form = d.querySelector('#wizard form');
  form.elements.nome.value = 'Teste da Silva'; form.elements.email.value = 'teste@exemplo.com'; form.elements.consentimento.checked = true;
  form.requestSubmit();
  const prot = await ate(() => d.querySelector('#wizard .protocolo'), 8000, 'protocolo');
  console.log('protocolo', prot.textContent);
  if (erros.length) { console.log('ERROS:', erros); process.exit(1); }
  console.log('SITE OK');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
