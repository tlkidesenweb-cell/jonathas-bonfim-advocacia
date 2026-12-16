/**
 * testes/e2e/portal.test.js
 * Ponta a ponta da área do cliente: cliente comum e mensalista.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
const { abrir, ate, esperar, armazenamento } = require('./abrir');
const assert = require('assert');
const clicar = (d, texto, raiz) => { const b = [...(raiz || d).querySelectorAll('button,a')].find((x) => x.textContent.trim().indexOf(texto) === 0 || x.textContent.trim() === texto); if (!b) throw new Error('botão ' + texto); b.click(); return b; };
(async () => {
  const erros = [];
  let w = await abrir('cliente.html', erros);
  let d = w.document;
  const form = await ate(() => d.querySelector('.entrar form'), 10000, 'login');
  assert(/empresa@demo/.test(form.textContent), 'acesso de demonstração mostrado');
  form.elements.email.value = 'empresa@demo.com.br'; form.elements.senha.value = 'errada';
  form.requestSubmit();
  await ate(() => d.querySelector('.toast.erro'), 5000, 'erro de senha');
  form.elements.senha.value = 'empresa12345'; form.requestSubmit();
  await ate(() => d.querySelector('.abas'), 8000, 'abas');
  const abas = [...d.querySelectorAll('.abas button')].map((b) => b.textContent);
  console.log('abas', abas.join(' | '));
  assert(abas.some((a) => /Demandas/.test(a)) && abas.some((a) => /Pagamentos/.test(a)));
  console.log('início:', d.querySelector('.numeros').textContent);
  // Demandas
  clicar(d, 'Demandas', d.querySelector('.abas'));
  await esperar(30);
  const titulos = () => [...d.querySelectorAll('.demanda .titulo')].map((x) => x.textContent);
  console.log('demandas', titulos());
  // muda a prioridade da terceira para Alta: ela sobe para o grupo Alta
  const sel = d.querySelectorAll('.demanda select')[2]; sel.value = 'Alta'; sel.dispatchEvent(new w.Event('change'));
  await ate(() => /Parecer/.test(titulos()[1]), 5000, 'prioridade');
  const antes = titulos();
  assert(d.querySelectorAll('.demanda .ordem button')[0].disabled, 'primeira não sobe');
  d.querySelectorAll('.demanda .ordem button')[1].click(); // desce a primeira dentro do grupo Alta
  await ate(() => titulos()[0] !== antes[0], 5000, 'reordenar');
  console.log('após descer', titulos());
  clicar(d, '+ Nova demanda');
  const fm = await ate(() => d.querySelector('dialog.modal form'), 2000);
  fm.elements.titulo.value = 'Revisar contrato de aluguel da sede'; fm.elements.prioridade.value = 'Alta';
  clicar(d, 'Enviar ao escritório', d.querySelector('dialog.modal'));
  await ate(() => titulos().some((t) => /aluguel/.test(t)), 5000, 'nova demanda');
  console.log('com nova', titulos());
  // ver e comentar
  clicar(d, 'Ver e comentar');
  const dm = await ate(() => [...d.querySelectorAll('dialog.modal')].filter((x) => x.open).pop(), 2000);
  dm.querySelector('textarea').value = 'Segue a informação pedida.';
  clicar(d, 'Enviar comentário', dm);
  await ate(() => d.querySelector('.toast.ok') && /Comentário/.test(d.body.textContent), 5000, 'comentário');
  // Pagamentos
  clicar(d, 'Pagamentos', d.querySelector('.abas'));
  await esperar(30);
  console.log('pagamentos:', [...d.querySelectorAll('.cobranca')].map((x) => x.textContent.replace(/\s+/g, ' ').slice(0, 120)));
  clicar(d, 'Pix');
  const pm = await ate(() => [...d.querySelectorAll('dialog.modal')].filter((x) => x.open && /Pix/.test(x.textContent)).pop(), 4000, 'pix');
  clicar(d, 'Copiar código Pix', pm);
  await ate(() => w.__copiado, 2000, 'copiado');
  assert(/^000201/.test(w.__copiado));
  clicar(d, 'Código do boleto');
  await ate(() => [...d.querySelectorAll('dialog.modal')].some((x) => x.open && /Linha digitável/.test(x.textContent)), 4000, 'linha');
  // Meus dados
  clicar(d, 'Meus dados', d.querySelector('.abas'));
  await esperar(30);
  assert(/Plano mensal/.test(d.body.textContent));
  assert(!/observa/i.test(JSON.stringify(Object.keys((await w.Api.post('client_me', { token: w.localStorage.getItem('sessaoCliente') })).cliente))), 'sem observações internas');
  // Sair e entrar como cliente comum
  const guardado = armazenamento(w);
  clicar(d, 'Sair', d.querySelector('#topo-acoes'));
  await ate(() => d.querySelector('.entrar form'), 3000);
  const f2 = d.querySelector('.entrar form');
  f2.elements.email.value = 'cliente@demo.com.br'; f2.elements.senha.value = 'cliente12345'; f2.requestSubmit();
  await ate(() => d.querySelector('.abas'), 8000);
  const abas2 = [...d.querySelectorAll('.abas button')].map((b) => b.textContent);
  console.log('abas cliente comum', abas2.join(' | '));
  assert(!abas2.some((a) => /Demandas|Pagamentos/.test(a)));
  clicar(d, 'Meus casos', d.querySelector('.abas'));
  await esperar(30);
  console.log('casos:', d.querySelectorAll('.linha-tempo .item').length, 'andamentos;', d.querySelectorAll('.aviso.alerta').length, 'pendências');
  const pend = d.querySelector('.aviso.alerta');
  if (pend) { pend.querySelector('textarea').value = 'Enviei por aqui.'; clicar(d, 'Enviar', pend); await ate(() => /Enviado ao escritório/.test(d.body.textContent), 4000, 'pendência'); }
  // mensagem
  const det = d.querySelector('details'); det.open = true;
  det.querySelector('textarea').value = 'Olá, alguma novidade?';
  clicar(d, 'Enviar mensagem', det);
  await ate(() => /Mensagem enviada/.test(d.body.textContent), 4000, 'mensagem');
  if (d.querySelector('.abas').textContent.indexOf('Propostas') !== -1) {
    clicar(d, 'Propostas', d.querySelector('.abas')); await esperar(30);
    clicar(d, 'Abrir');
    const pr = await ate(() => [...d.querySelectorAll('dialog.modal')].filter((x) => x.open && /Honorários|O que será feito/.test(x.textContent)).pop(), 4000, 'proposta');
    clicar(d, 'Tenho dúvidas', pr);
    await ate(() => /Resposta enviada/.test(d.body.textContent), 4000, 'resposta proposta');
  }
  clicar(d, 'Reuniões', d.querySelector('.abas')); await esperar(30);
  const fr = d.querySelector('.painel-conteudo form'); fr.elements.assunto.value = 'Conversar sobre o acordo'; fr.requestSubmit();
  await ate(() => /Seus pedidos/.test(d.body.textContent), 4000, 'reunião');
  const reais = erros.filter((e) => !/E-mail ou senha incorretos/.test(e));
  if (reais.length) { console.log('ERROS:', reais); process.exit(1); }
  console.log('PORTAL OK');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
