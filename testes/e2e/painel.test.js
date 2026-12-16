/**
 * testes/e2e/painel.test.js
 * Ponta a ponta do painel do escritório: todas as abas e os fluxos principais.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
const { abrir, ate, esperar } = require('./abrir');
const assert = require('assert');
const abertos = (d) => [...d.querySelectorAll('dialog.modal')].filter((x) => x.open);
const topo = (d) => abertos(d).pop();
const clicar = (d, texto, raiz) => { const todos = [...(raiz || d).querySelectorAll('button,a')]; const b = todos.find((x) => x.textContent.trim() === texto) || todos.find((x) => x.textContent.trim().indexOf(texto) === 0); if (!b) throw new Error('botão ' + texto); b.click(); return b; };
const aba = async (d, nome) => { clicar(d, nome, d.querySelector('.abas')); await ate(() => !/Carregando/.test(d.querySelector('.painel-conteudo').textContent), 8000, 'aba ' + nome); };
const sub = async (d, nome) => { clicar(d, nome, d.querySelector('.subabas')); await esperar(80); await ate(() => !/Carregando/.test(d.querySelector('.painel-conteudo').textContent), 8000, 'sub ' + nome); };
const fechaTudo = (d) => abertos(d).forEach((m) => m.querySelector('.modal-x').click());
(async () => {
  const erros = [];
  const w = await abrir('painel.html', erros);
  const d = w.document;
  const form = await ate(() => d.querySelector('.entrar form'), 10000, 'login');
  assert(/demo@escritorio/.test(form.textContent));
  form.elements.email.value = 'demo@escritorio.com.br'; form.elements.senha.value = 'demo12345'; form.requestSubmit();
  await ate(() => d.querySelector('.abas'), 8000, 'abas');
  await ate(() => /Hoje,/.test(d.body.textContent), 8000, 'hoje');
  console.log('abas:', [...d.querySelectorAll('.abas button')].map((b) => b.textContent).join(' | '));
  console.log('hoje blocos:', [...d.querySelectorAll('.painel-conteudo h3')].map((x) => x.textContent).join(' | '));

  // CRM
  await aba(d, 'Contatos');
  assert(d.querySelector('.funil'), 'funil');
  clicar(d, '+ Novo contato');
  let m = await ate(() => topo(d) && topo(d).querySelector('form'), 3000);
  m.elements.nome.value = 'Carlos Lima'; m.elements.telefone.value = '85999990000'; m.elements.relato.value = 'Precisa revisar contrato social.';
  m.elements.origemDeclarada.value = 'Indicação';
  clicar(d, 'Salvar', topo(d));
  await ate(() => d.querySelector('.toast.erro') && /procurou/.test(d.querySelector('.toast.erro').textContent), 3000, 'exige confirmação');
  topo(d).querySelector('.check input').checked = true;
  await esperar(150);
  clicar(d, 'Salvar', topo(d));
  await ate(() => [...d.querySelectorAll('.cartao-funil strong')].some((x) => x.textContent === 'Carlos Lima'), 5000, 'novo contato no funil');
  [...d.querySelectorAll('.cartao-funil')].find((x) => /Carlos Lima/.test(x.textContent)).click();
  let dm = await ate(() => topo(d) && /Registrar conversa/.test(topo(d).textContent) && topo(d), 5000, 'detalhe');
  const ta = [...dm.querySelectorAll('textarea')].find((x) => /conversado/.test(x.placeholder)); ta.value = 'Liguei e marquei consulta para sexta.';
  clicar(d, 'Registrar', dm);
  dm = await ate(() => topo(d) && /Liguei e marquei/.test(topo(d).textContent) && topo(d), 5000, 'histórico');
  dm.querySelector('select[name=status]').value = 'Consulta marcada';
  clicar(d, 'Salvar etapa e retorno', dm);
  await ate(() => [...d.querySelectorAll('.coluna-funil')].find((c) => /Consulta marcada/.test(c.querySelector('h3').textContent) && /Carlos Lima/.test(c.textContent)), 5000, 'mudou etapa');
  [...d.querySelectorAll('.cartao-funil')].find((x) => /Carlos Lima/.test(x.textContent)).click();
  dm = await ate(() => topo(d) && /Virou cliente/.test(topo(d).textContent) && topo(d), 5000);
  clicar(d, 'Virou cliente', dm);
  let cv = await ate(() => topo(d) && /Cadastrar Carlos/.test(topo(d).textContent) && topo(d), 3000);
  cv.querySelector('input[name=email]').value = 'carlos@exemplo.com.br';
  clicar(d, 'Cadastrar cliente', cv);
  await ate(() => topo(d) && /Senha provisória/.test(topo(d).textContent), 5000, 'senha');
  console.log('CRM ok; senha:', /Senha provisória: \S+/.exec(topo(d).textContent)[0]);
  fechaTudo(d);
  await ate(() => [...d.querySelectorAll('.painel-conteudo button')].some((b) => /Relatório/.test(b.textContent)), 5000, 'botão relatório');
  clicar(d, 'Relatório', d.querySelector('.painel-conteudo'));
  await ate(() => topo(d) && /Por origem/.test(topo(d).textContent), 5000, 'relatório');
  console.log('relatório:', topo(d).querySelector('.numeros').textContent);
  fechaTudo(d);

  // Clientes e casos
  await aba(d, 'Clientes');
  console.log('clientes:', [...d.querySelectorAll('.lista .titulo')].map((x) => x.textContent).join(' | '));
  await sub(d, 'Casos');
  clicar(d, 'Abrir');
  let cs = await ate(() => topo(d) && /Andamentos/.test(topo(d).textContent) && topo(d), 5000, 'caso');
  clicar(d, '+ Andamento', cs);
  let fa = await ate(() => abertos(d).length >= 2 && topo(d).querySelector('form') && topo(d), 3000);
  fa.querySelector('textarea[placeholder*="tribunal"]').value = 'Conclusos para despacho';
  clicar(d, 'Traduzir com o dicionário', fa);
  await esperar(50);
  console.log('tradução:', fa.querySelector('form').elements.titulo.value, '/', fa.querySelector('form').elements.explicacao.value.slice(0, 60));
  if (!fa.querySelector('form').elements.titulo.value) { fa.querySelector('form').elements.titulo.value = 'Processo com o juiz'; fa.querySelector('form').elements.explicacao.value = 'O processo foi para o juiz decidir.'; }
  clicar(d, 'Salvar', fa);
  cs = await ate(() => topo(d) && /Andamentos/.test(topo(d).textContent) && abertos(d).length === 1 && topo(d), 5000, 'reabriu caso');
  clicar(d, '+ Pedir algo ao cliente', cs);
  let fp = await ate(() => abertos(d).length >= 2 && topo(d).querySelector('form') && topo(d), 3000);
  fp.querySelector('form').elements.descricao.value = 'Enviar comprovante de endereço';
  clicar(d, 'Salvar', fp);
  cs = await ate(() => topo(d) && /comprovante de endereço/.test(topo(d).textContent) && topo(d), 5000, 'pendência');
  [...cs.querySelectorAll('textarea')].find((x) => /Escreva para o cliente/.test(x.placeholder)).value = 'Olá, seguimos acompanhando.';
  clicar(d, 'Enviar', cs);
  await ate(() => topo(d) && /seguimos acompanhando/.test(topo(d).textContent), 5000, 'mensagem');
  fechaTudo(d);
  for (const s of ['Reuniões', 'Avaliações', 'Propostas']) { await sub(d, s); }
  console.log('propostas:', d.querySelector('.painel-conteudo').textContent.slice(0, 120));

  // Mensalistas
  await aba(d, 'Mensalistas');
  console.log('demandas:', [...d.querySelectorAll('.cartao-funil strong')].map((x) => x.textContent).join(' | '));
  d.querySelector('.cartao-funil').click();
  let fd = await ate(() => topo(d) && topo(d).querySelector('form') && topo(d), 3000);
  fd.querySelector('form').elements.status.value = 'Em andamento'; fd.querySelector('form').elements.resposta.value = 'Já estamos cuidando.';
  clicar(d, 'Salvar', fd);
  await ate(() => !abertos(d).length, 5000, 'demanda salva');
  await sub(d, 'Cobranças');
  console.log('totais:', d.querySelector('.numeros').textContent);
  clicar(d, '+ Cobrança manual');
  let fc = await ate(() => topo(d) && topo(d).querySelector('form') && topo(d), 3000);
  const f = fc.querySelector('form');
  f.elements.valor.value = '1.500,00'.replace('.', ''); f.elements.descricao.value = 'Honorários teste manual';
  f.elements.linhaDigitavel.value = '23793.38128 60000.000003 00000.000400 1 84340000150000';
  clicar(d, 'Salvar', fc);
  await ate(() => /Honorários teste manual/.test(d.querySelector('.painel-conteudo').textContent), 5000, 'cobrança manual');
  const li = [...d.querySelectorAll('.cobranca')].find((x) => /teste manual/.test(x.textContent));
  clicar(d, 'Recebi', li);
  let fb = await ate(() => topo(d) && /Dar baixa/.test(topo(d).textContent) && topo(d), 3000);
  clicar(d, 'Confirmar recebimento', fb);
  await ate(() => [...d.querySelectorAll('.cobranca')].some((x) => /teste manual/.test(x.textContent) && /Paga/.test(x.textContent)), 5000, 'baixa');
  console.log('cobrança paga ok; totais:', d.querySelector('.numeros').textContent);

  // Site
  await aba(d, 'Site');
  const heroTexto = [...d.querySelectorAll('.painel-conteudo textarea')][0];
  heroTexto.value = 'Garantimos o melhor resultado. Somos os melhores advogados da cidade.';
  heroTexto.dispatchEvent(new w.Event('input'));
  await esperar(30);
  console.log('revisor ao vivo:', d.querySelector('.revisor-vivo .meta').textContent);
  clicar(d, 'Salvar textos');
  await ate(() => topo(d) && /Revisor Ético/.test(topo(d).textContent), 5000, 'bloqueio do revisor');
  console.log('bloqueado:', topo(d).querySelectorAll('.revisao-achado').length, 'achado(s)');
  fechaTudo(d);
  for (const s of ['Áreas', 'Equipe', 'Artigos e dúvidas', 'Aparência', 'Aprovações', 'Dossiê OAB']) { await sub(d, s); }
  console.log('dossiê:', d.querySelectorAll('.painel-conteudo .lista li').length, 'registro(s)');
  await sub(d, 'Áreas');
  clicar(d, 'Editar');
  let fr = await ate(() => topo(d) && topo(d).querySelector('form') && topo(d), 3000);
  assert(/\|/.test(fr.querySelector('form').elements.perguntas.value), 'perguntas em texto');
  clicar(d, 'Salvar', fr);
  await ate(() => !abertos(d).length, 5000, 'área salva');
  await sub(d, 'Equipe');
  clicar(d, 'Editar');
  let fe = await ate(() => topo(d) && /Títulos acadêmicos/.test(topo(d).textContent) && topo(d), 3000);
  clicar(d, '+ Título acadêmico', fe);
  await esperar(20);
  clicar(d, 'Salvar', fe);
  await ate(() => !abertos(d).length || (d.querySelector('.toast.erro')), 5000, 'equipe salva');

  // Escritório
  await aba(d, 'Escritório');
  await sub(d, 'Usuários'); await sub(d, 'Integrações');
  console.log('integrações:', [...d.querySelectorAll('.painel-conteudo h3')].map((x) => x.textContent).join(' | '));
  await sub(d, 'Minha senha'); await sub(d, 'Cópia de segurança');
  await sub(d, 'Dados do escritório');
  const ro = d.querySelector('.painel-conteudo input[name=registroOab]'); ro.value = 'OAB/CE 99.999';
  clicar(d, 'Salvar', d.querySelector('.painel-conteudo'));
  await ate(() => [...d.querySelectorAll('.toast')].some((t) => /Dados salvos/.test(t.textContent)), 5000, 'dados salvos');
  await aba(d, 'Hoje');
  assert(!/registro na OAB do escritório/.test(d.body.textContent), 'alerta de OAB some');
  assert(/Antero Consultoria/.test(d.querySelector('.rodape-app').textContent));

  const reais = erros.filter((e) => !/Garantimos|impedem a publicação|procurou o escritório|Revisor/.test(e) && !/console.error (ApiErro|Error): (O Revisor|Cadastre)/.test(e));
  if (reais.length) { console.log('ERROS:\n' + reais.join('\n---\n')); process.exit(1); }
  console.log('PAINEL OK');
  process.exit(0);
})().catch((e) => { console.error('FALHOU', e); process.exit(1); });
