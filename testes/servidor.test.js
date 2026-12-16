/**
 * testes/servidor.test.js
 * Testa o servidor inteiro (apps-script/*.gs) no Node, com os serviços do Google simulados.
 * Os arquivos são carregados um a um e em ORDEM INVERSA, como scripts separados, para provar que o
 * servidor não depende da ordem dos arquivos no editor do Apps Script.
 *
 *   node testes/servidor.test.js
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
'use strict';
const fs = require('fs'); const vm = require('vm'); const assert = require('assert'); const path = require('path');
const D = path.join(__dirname, '..') + '/';
const { criarShimsDemo } = require(D + 'js/demo/shims.js');
const mem = {};
const sh = criarShimsDemo({ ler: (k) => mem[k] || null, gravar: (k, v) => { mem[k] = v; } });
const ctx = Object.assign({ console }, sh);
const enviados = []; ctx.MailApp = { sendEmail: (o) => enviados.push(o) };
let respostaHttp = null; const pedidosHttp = [];
ctx.UrlFetchApp = { fetch: (url, o) => { pedidosHttp.push({ url, o }); const r = respostaHttp(url, o); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) }; } };
vm.createContext(ctx);
fs.readdirSync(D + 'apps-script').filter((f) => f.endsWith('.gs')).sort().reverse()
  .forEach((f) => vm.runInContext(fs.readFileSync(D + 'apps-script/' + f, 'utf8'), ctx, { filename: f }));
const post = (b) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(b) } }).getContent());
const get = (p) => JSON.parse(ctx.doGet({ parameter: p }).getContent());
const ok = (r, msg) => { assert(r.ok, (msg || '') + ' ' + JSON.stringify(r).slice(0, 400)); return r; };
const PNG = 'data:image/png;base64,' + Buffer.from('fakepng').toString('base64');
const PDF = 'data:application/pdf;base64,' + Buffer.from('%PDF-1.4 teste').toString('base64');

ctx.prepararPlanilha();
vm.runInContext("criarUsuario_({ nome: 'Jonathas Bonfim', email: 'adm@x.com', oab: 'OAB/CE 1.234', papel: 'admin', senha: 'senhaforte1' })", ctx);

// site público
let pub = get({ action: 'public' }); ok(pub);
assert.equal(pub.areas.length, 6); assert(pub.conteudos.length >= 4); assert.equal(pub.escritorio.emailNotificacao, undefined);
assert.equal(pub.instagram.length, 0);

// login
assert.equal(post({ action: 'login', email: 'adm@x.com', password: 'errada' }).code, 'AUTH');
const adm = ok(post({ action: 'login', email: 'adm@x.com', password: 'senhaforte1' })).token;
const A = (action, b) => post(Object.assign({ action, token: adm }, b || {}));
ok(A('me'));
let h = ok(A('hoje')); assert(h.alertas.length >= 1, 'falta alerta de registro OAB');

// Revisor bloqueia promessa
let r = A('conteudos_save', { item: { tipo: 'artigo', titulo: 'Garantimos vitória', corpo: 'Ganhe sua causa com 100% de êxito. Ligue já!', status: 'publicado' } });
assert.equal(r.code, 'REVISOR'); assert(r.revisao.bloqueios > 0);
r = ok(A('conteudos_save', { item: { tipo: 'artigo', titulo: 'O que muda no contrato social', resumo: 'Pontos de atenção.', corpo: 'A alteração do contrato social exige registro na Junta Comercial.', status: 'publicado' } }));
pub = get({ action: 'public' }); assert(pub.conteudos.some((c) => c.titulo === 'O que muda no contrato social'));
ok(A('dossie_list'));

// configuração e registro
ok(A('config_save', { escritorio: { registroOab: 'OAB/CE 999', email: 'contato@x.com', whatsapp: '(85) 99999-0000', siteUrl: 'https://exemplo.github.io/site' } }));
h = ok(A('hoje')); assert(!h.alertas.some((a) => /registro na OAB do escritório/.test(a)));

// primeiro atendimento
const at = (extra) => post({ action: 'atendimento', data: Object.assign({ nome: 'Maria Souza Lima', email: 'maria@x.com', telefone: '85988887777', areaId: pub.areas[0].id, relato: 'Preciso alterar o contrato social.', parteContraria: 'Empresa Alfa Ltda', consentimento: true, origemDeclarada: 'Instagram', anexos: [{ nome: 'doc.pdf', dataUrl: PDF }] }, extra || {}) });
assert.equal(at({ consentimento: false }).ok, false);
r = ok(at()); assert(/^AT-/.test(r.protocolo));
assert(enviados.length >= 1 && !/Maria/.test(enviados[enviados.length - 1].body), 'aviso não pode ter dados pessoais');
let lista = ok(A('atendimentos_list')).itens; assert.equal(lista.length, 1); const atId = lista[0].id;
ok(A('atendimento_anexo', { id: atId, arquivo: lista[0].anexos[0].arquivo }));

// converter em cliente com caso
r = ok(A('atendimento_converter', { id: atId, criarCaso: true, tituloCaso: 'Alteração do contrato social' }));
const senhaCli = r.senhaTemporaria; const casoId = r.caso.id; const cliId = r.cliente.id; assert(senhaCli.length === 10);

// conflito: nova pessoa que é a parte contrária de um caso
r = ok(post({ action: 'atendimento', data: { nome: 'Empresa Alfa Ltda', email: 'alfa@x.com', relato: 'Quero processar a Maria', parteContraria: 'Maria Souza Lima', consentimento: true } }));
lista = ok(A('atendimentos_list')).itens; const alfa = lista.find((x) => x.nome === 'Empresa Alfa Ltda');
assert(alfa.conflitos.length >= 1, 'conflito não detectado ' + JSON.stringify(alfa.conflitos));
h = ok(A('hoje')); assert(h.conflitos.length >= 1);

// andamentos, pendências, mensagens
ok(A('andamento_save', { item: { casoId, termo: 'Conclusos para despacho', titulo: 'O processo está com o juiz', explicacao: 'O juiz vai analisar e decidir o próximo passo.', visivel: true }, avisar: true }));
let caso = ok(A('caso_get', { id: casoId })); assert(caso.caso.ultimaNoticia); assert(caso.caso.proximaNoticia > ctx.hojeISO_());
ok(A('pendencia_save', { item: { casoId, descricao: 'Enviar RG e comprovante de endereço', prazo: ctx.somaDias_(ctx.hojeISO_(), -1) } }));
h = ok(A('hoje')); assert.equal(h.pendenciasVencidas.length, 1);
ok(A('mensagem_enviar', { casoId, texto: 'Olá Maria, seguimos acompanhando.' }));

// área do cliente
assert.equal(post({ action: 'client_login', email: 'maria@x.com', password: 'errada' }).code, 'AUTH');
const cli = ok(post({ action: 'client_login', email: 'maria@x.com', password: senhaCli })).token;
const C = (action, b) => post(Object.assign({ action, token: cli }, b || {}));
let me = ok(C('client_me'));
assert.equal(me.casos.length, 1); assert.equal(me.casos[0].observacoesInternas, undefined); assert.equal(me.andamentos.length, 1); assert(me.casos[0].pedirTermometro);
assert.equal(post({ action: 'client_me', token: adm }).code, 'AUTH');
assert.equal(post({ action: 'hoje', token: cli }).code, 'AUTH');
const pend = me.pendencias[0];
ok(C('client_upload', { casoId, pendenciaId: pend.id, nome: 'rg.pdf', dataUrl: PDF, comentario: 'Segue' }));
ok(C('client_mensagem', { casoId, texto: 'Obrigada!' }));
ok(C('client_reuniao', { casoId, assunto: 'Tirar dúvidas', formato: 'Vídeo', preferencia: 'terça à tarde' }));
ok(C('client_termometro', { casoId, nota: 2, comentario: 'Demora para responder' }));
assert.equal(C('client_termometro', { casoId, nota: 5 }).ok, false);
me = ok(C('client_me')); assert.equal(me.casos[0].pedirTermometro, false);
const docId = me.documentos.find((d) => d.origem === 'cliente').id; ok(C('client_documento', { id: docId }));
h = ok(A('hoje'));
assert.equal(h.pendenciasRecebidas.length, 1); assert.equal(h.mensagensNaoLidas.length, 1); assert.equal(h.reunioesPedidas.length, 1); assert.equal(h.notasBaixas.length, 1);
// outro cliente não vê o caso
const c2 = ok(A('cliente_save', { item: { nome: 'João', email: 'joao@x.com' } })).senhaTemporaria;
const t2 = ok(post({ action: 'client_login', email: 'joao@x.com', password: c2 })).token;
assert.equal(post({ action: 'client_mensagem', token: t2, casoId, texto: 'oi' }).ok, false);
assert.equal(post({ action: 'client_documento', token: t2, id: docId }).ok, false);

// proposta
let p = ok(A('proposta_save', { item: { clienteId: cliId, titulo: 'Holding familiar', escopo: 'Estruturação da holding.', etapas: 'Diagnóstico\nMinutas\nRegistro', honorarios: 'Conforme tabela combinada', validade: ctx.somaDias_(ctx.hojeISO_(), 15) } })).item;
me = ok(C('client_me')); assert.equal(me.propostas.length, 0);
ok(A('proposta_enviar', { id: p.id }));
me = ok(C('client_me')); assert.equal(me.propostas.length, 1); assert.equal(me.propostas[0].etapas.length, 3);
ok(C('client_proposta_abrir', { id: p.id })); ok(C('client_proposta_responder', { id: p.id, resposta: 'Com dúvidas', comentario: 'Prazo?' }));
h = ok(A('hoje')); assert.equal(h.propostas.length, 1);
// troca de senha invalida a sessão antiga
const novo = ok(C('client_senha', { atual: senhaCli, nova: 'novasenha123' })).token;
assert.equal(C('client_me').code, 'AUTH'); ok(post({ action: 'client_me', token: novo }));
ok(post({ action: 'client_meus_dados', token: novo }));

// papéis
ok(A('usuario_save', { item: { nome: 'Ana', email: 'ana@x.com', papel: 'equipe', senha: 'senhaana123' } }));
const eq = ok(post({ action: 'login', email: 'ana@x.com', password: 'senhaana123' })).token;
assert.equal(post({ action: 'usuarios_list', token: eq }).code, 'FORBIDDEN');
assert.equal(post({ action: 'cliente_delete', token: eq, id: cliId }).code, 'FORBIDDEN');
r = ok(post({ action: 'conteudos_save', token: eq, item: { tipo: 'faq', titulo: 'Quanto tempo leva uma alteração contratual?', corpo: 'Depende da Junta Comercial.', status: 'publicado' } }));
let conts = ok(A('conteudos_list')).itens; assert.equal(conts.find((c) => /Quanto tempo/.test(c.titulo)).status, 'aguardando');

// DataJud (simulado)
ok(A('integracao_chave', { nome: 'DATAJUD_KEY', valor: 'chave-teste' }));
caso.caso.numero = '0201234-56.2025.8.06.0001';
ok(A('caso_save', { item: Object.assign({}, caso.caso) }));
respostaHttp = () => ({ code: 200, body: { hits: { hits: [{ _source: { classe: { nome: 'Procedimento Comum' }, orgaoJulgador: { nome: '1ª Vara Cível' }, movimentos: [{ nome: 'Conclusão', dataHora: ctx.hojeISO_() + 'T10:00:00.000Z' }, { nome: 'Juntada de Petição', dataHora: ctx.hojeISO_() + 'T09:00:00.000Z' }] } }] } } });
r = ok(A('datajud_importar', { casoId })); assert.equal(r.importados, 2);
assert(/api_publica_tjce\/_search/.test(pedidosHttp[pedidosHttp.length - 1].url));
r = ok(A('datajud_importar', { casoId })); assert.equal(r.importados, 0, 'não pode duplicar');
me = ok(post({ action: 'client_me', token: novo })); assert.equal(me.andamentos.length, 1, 'importados ficam ocultos até revisão');

// Astrea (simulado)
ok(A('integracao_chave', { nome: 'ASTREA_CLIENT_ID', valor: 'id' })); ok(A('integracao_chave', { nome: 'ASTREA_CLIENT_SECRET', valor: 'seg' }));
respostaHttp = (url) => url.endsWith('/auth/device') ? { code: 200, body: { device_code: 'dev', user_code: 'ABCD-1234', verification_uri_complete: 'https://astrea.net.br/x', expires_in: 600, interval: 5 } } : { code: 400, body: { code: 'authorization_pending' } };
r = ok(A('astrea_iniciar')); assert.equal(r.codigo, 'ABCD-1234');
assert.equal(ok(A('astrea_concluir')).pendente, true);
respostaHttp = (url) => {
  if (url.endsWith('/token')) return { code: 200, body: { access_token: 'acc', refresh_token: 'ref', expires_in: 600 } };
  if (url.endsWith('/lawsuits/query')) return { code: 200, body: { items: [{ id: 77, lawsuitNumber: '0201234-56.2025.8.06.0001', title: 'Maria x Alfa', court: 'TJCE', customers: [{ name: 'Maria' }], status: 'ACTIVE' }], nextCursor: null } };
  if (/historicals\/query/.test(url)) return { code: 200, body: { items: [{ id: 5, description: 'Sentença julgando procedente o pedido', date: ctx.hojeISO_(), type: 'MOVEMENT' }] } };
  return { code: 404, body: {} };
};
assert.equal(ok(A('astrea_concluir')).conectado, true);
r = ok(A('astrea_processos')); assert.equal(r.itens[0].id, '77');
ok(A('astrea_vincular', { casoId, astreaId: '77' }));
r = ok(A('astrea_importar', { casoId })); assert.equal(r.importados, 1);
const astreaPost = pedidosHttp.filter((x) => /historicals/.test(x.url)).pop(); assert.equal(astreaPost.o.headers.Authorization, 'Bearer acc');

// IA (simulada)
ok(A('config_save', { integracoes: { iaAtiva: true } }));
ok(A('integracao_chave', { nome: 'ANTHROPIC_KEY', valor: 'sk-teste' }));
respostaHttp = () => ({ code: 200, body: { stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: JSON.stringify({ titulo: 'O juiz decidiu', explicacao: 'Saiu a decisão.', proximoPasso: 'Vamos analisar.' }) }] } });
r = ok(A('ia_andamento', { termo: 'Sentença. CPF 123.456.789-09 autor. Contato maria@x.com' }));
assert.equal(r.sugestao.titulo, 'O juiz decidiu');
const corpoIa = JSON.parse(pedidosHttp[pedidosHttp.length - 1].o.payload);
assert(!/123\.456|maria@x/.test(corpoIa.messages[0].content), 'dados pessoais não podem ir para a IA');
assert.equal(corpoIa.model, 'claude-opus-5-5'); assert.equal(corpoIa.output_config.format.type, 'json_schema');
respostaHttp = () => ({ code: 200, body: { stop_reason: 'refusal', content: [] } });
assert.equal(A('ia_andamento', { termo: 'x' }).code, 'IA');

// Instagram (simulado): legenda com promessa fica escondida
ok(A('integracao_chave', { nome: 'IG_TOKEN', valor: 'igtk' }));
ok(A('config_save', { integracoes: { instagramAtivo: true } }));
respostaHttp = (url) => /refresh_access_token/.test(url) ? { code: 200, body: { access_token: 'igtk2' } } : { code: 200, body: { data: [
  { id: '1', caption: 'Reforma tributária: o que muda para empresas.', media_type: 'IMAGE', media_url: 'https://cdn/x.jpg', permalink: 'https://www.instagram.com/p/1', timestamp: '2026-12-01T10:00:00+0000' },
  { id: '2', caption: 'Garantimos 100% de vitória na sua causa!', media_type: 'IMAGE', media_url: 'https://cdn/y.jpg', permalink: 'https://www.instagram.com/p/2', timestamp: '2026-12-02T10:00:00+0000' }] } };
r = ok(A('instagram_atualizar')); assert.equal(r.mostrados, 1); assert.equal(r.ocultos, 1);
pub = get({ action: 'public' }); assert.equal(pub.instagram.length, 1);

// resumo diário e LGPD
const antes = enviados.length; ctx.resumoDiario(); assert(enviados.length > antes);
ok(A('backup_exportar'));
assert.equal(A('cliente_delete', { id: cliId, confirmacao: 'errado' }).ok, false);
ok(A('cliente_delete', { id: cliId, confirmacao: 'maria@x.com' }));
assert.equal(post({ action: 'client_me', token: novo }).code, 'AUTH');
assert.equal(ok(A('casos_list')).itens.length, 0);
// CRM
assert.equal(A('crm_novo', { item: { nome: 'Carlos Lead', telefone: '85977776666' } }).code, 'VALIDATION');
let lead = ok(A('crm_novo', { item: { nome: 'Carlos Pereira', telefone: '85977776666', canal: 'Indicação', origemDeclarada: 'Indicação', procurouEscritorio: true, proximoRetorno: ctx.somaDias_(ctx.hojeISO_(), -1), retornoNota: 'Ligar sobre holding' } })).item;
assert.equal(lead.status, 'Contato novo'); assert.equal(lead.historico.length, 1);
h = ok(A('hoje')); assert(h.retornos.some((x) => x.id === lead.id && x.atrasado));
lead = ok(A('crm_registrar', { id: lead.id, tipo: 'Ligação', texto: 'Conversamos; marcar consulta.', proximoRetorno: ctx.somaDias_(ctx.hojeISO_(), 3) })).item;
assert.equal(lead.historico.length, 2);
lead = ok(A('atendimento_update', { id: lead.id, status: 'Consulta marcada' })).item; assert.equal(lead.historico.length, 3);
lead = ok(A('crm_documento', { id: lead.id, nome: 'minuta.pdf', dataUrl: PDF })).item; assert.equal(lead.anexos.length, 1);
lead = ok(A('atendimento_update', { id: lead.id, status: 'Não contratado', motivoPerda: 'Preço' })).item; assert.equal(lead.proximoRetorno, '');
let rel = ok(A('crm_relatorio', { dias: 90 }));
assert(rel.origens.find((o) => o.origem === 'Indicação').naoContratados === 1);
assert.equal(rel.funil.length, 5); assert(!ok(A('atendimentos_list')).itens.some((x) => x.nome === 'Maria Souza Lima'), 'LGPD: contato apagado com o cliente');
assert.equal(rel.motivos[0].motivo, 'Preço');

// MENSALISTAS: demandas com prioridade
const sMen = ok(A('cliente_save', { item: { nome: 'Construtora Alfa Ltda', email: 'financeiro@alfa.com', documento: '11.222.333/0001-81', mensalista: true, valorMensal: '2500,00', diaVencimento: 10 } }));
assert.equal(sMen.item.mensalista, true); assert.equal(sMen.item.valorMensal, 2500);
const menId = sMen.item.id;
const tMen = ok(post({ action: 'client_login', email: 'financeiro@alfa.com', password: sMen.senhaTemporaria })).token;
const CM = (action, b) => post(Object.assign({ action, token: tMen }, b || {}));
const casoAlfa = ok(A('caso_save', { item: { clienteId: menId, titulo: 'Execução fiscal', numero: '' } })).item.id;
let d1 = ok(CM('client_demanda_nova', { item: { titulo: 'Revisar contrato com fornecedor', prioridade: 'Baixa' } })).item;
let d2 = ok(CM('client_demanda_nova', { item: { titulo: 'Notificação de inquilino', prioridade: 'Alta', casoId: casoAlfa } })).item;
let d3 = ok(CM('client_demanda_nova', { item: { titulo: 'Parecer sobre férias', prioridade: 'Média' } })).item;
let ini = ok(CM('client_me'));
assert.deepEqual(ini.demandas.map((d) => d.titulo), ['Notificação de inquilino', 'Parecer sobre férias', 'Revisar contrato com fornecedor'], 'ordem por prioridade');
// cliente reordena e muda prioridade
let ord = ok(CM('client_demandas_ordenar', { ids: [d1.id, d3.id, d2.id], prioridades: { [d1.id]: 'Alta' } }));
assert.equal(ord.itens[0].id, d1.id, 'mesma prioridade: vale a ordem do cliente'); assert.equal(ord.itens[1].id, d2.id); assert.equal(ord.itens[2].id, d3.id);
// cliente não mensalista não abre demanda
assert.equal(post({ action: 'client_demanda_nova', token: t2, item: { titulo: 'Teste qualquer' } }).code, 'FORBIDDEN');
// cliente não vê caso de outro
assert.equal(post({ action: 'client_demandas_ordenar', token: t2, ids: [] }).code, 'FORBIDDEN');
h = ok(A('hoje')); assert.equal(h.demandasNovas.length, 3); assert.equal(h.demandasNovas[0].prioridade, 'Alta');
d2 = ok(A('demanda_save', { item: { id: d2.id, status: 'Aguardando você', resposta: 'Precisamos do contrato de locação.', prazo: ctx.somaDias_(ctx.hojeISO_(), -1) }, avisar: true })).item;
assert.equal(d2.historico.length, 3);
h = ok(A('hoje')); assert.equal(h.demandasAtrasadas.length, 1);
d2 = ok(CM('client_demanda_comentar', { id: d2.id, texto: 'Enviei por e-mail.' })).item; assert.equal(d2.status, 'Em andamento');
ok(A('demanda_save', { item: { id: d3.id, status: 'Concluída' } }));
assert.equal(ok(A('demandas_list', { abertas: true })).itens.length, 2);
const dEsc = ok(A('demanda_save', { item: { clienteId: menId, titulo: 'Renovar procuração', prioridade: 'Média' } })).item; assert.equal(dEsc.origem, 'escritorio');

// PAGAMENTOS: desligado por padrão
let cb = ok(CM('client_cobrancas')); assert.equal(cb.ativo, false); assert.equal(cb.itens.length, 0);
assert.equal(A('cobranca_criar', { clienteId: menId, valor: 2500, vencimento: ctx.somaDias_(ctx.hojeISO_(), 5) }).code, 'CONFIG');
// nada de pagamento no site público
assert(!/asaas|boleto|cart[aã]o de cr[eé]dito|pix/i.test(JSON.stringify(get({ action: 'public' }))), 'formas de pagamento não podem aparecer no site público');

// cobrança manual (boleto ou Pix do banco do próprio escritório), sem integração
const PIX = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
let man = ok(A('cobranca_manual_salvar', { item: { clienteId: menId, valor: '2500', vencimento: ctx.somaDias_(ctx.hojeISO_(), -2), descricao: 'Honorários de novembro', pixCopiaECola: PIX, boleto: { nome: 'boleto-nov.pdf', dataUrl: PDF } } })).item;
assert.equal(A('cobranca_manual_salvar', { item: { clienteId: menId, valor: '100', vencimento: ctx.hojeISO_(), pixCopiaECola: 'abc' } }).code, 'VALIDATION');
cb = ok(CM('client_cobrancas')); assert.equal(cb.ativo, true); assert.equal(cb.itens[0].status, 'OVERDUE', 'vencida pelo prazo'); assert(cb.itens[0].temBoletoArquivo && cb.itens[0].temPix);
assert.equal(ok(CM('client_pix', { id: man.id })).copiaECola, PIX);
assert(ok(CM('client_boleto_arquivo', { id: man.id })).arquivo.base64);
assert.equal(post({ action: 'client_boleto_arquivo', token: t2, id: man.id }).ok, false, 'outro cliente não baixa');
h = ok(A('hoje')); assert.equal(h.cobrancasVencidas.length, 1);
ok(A('cobranca_manual_baixa', { id: man.id }));
cb = ok(CM('client_cobrancas')); assert.equal(cb.itens[0].paga, true); assert.equal(cb.itens[0].temPix, false);

// Asaas (simulado): ligado com chave de teste
ok(A('integracao_chave', { nome: 'ASAAS_KEY', valor: '$aact_hmlg_000Teste' }));
ok(A('config_save', { integracoes: { pagamentosAtivo: true } }));
assert.equal(ok(A('integracoes_status')).config.asaasAmbiente, 'sandbox');
const pagAsaas = { pay_1: { object: 'payment', id: 'pay_1', customer: 'cus_1', value: 2500, dueDate: ctx.somaDias_(ctx.hojeISO_(), 5), status: 'PENDING', description: 'Honorários de dezembro', invoiceUrl: 'https://sandbox.asaas.com/i/pay1', bankSlipUrl: 'https://sandbox.asaas.com/b/pdf/pay1' } };
respostaHttp = (url, o) => {
  assert(url.indexOf('https://api-sandbox.asaas.com/v3/') === 0, 'usa o sandbox'); assert.equal(o.headers.access_token, '$aact_hmlg_000Teste'); assert(o.headers['User-Agent']);
  if (/\/customers$/.test(url)) { const b = JSON.parse(o.payload); assert.equal(b.cpfCnpj, '11222333000181'); return { code: 200, body: { id: 'cus_1' } }; }
  if (/\/payments$/.test(url) && o.method === 'post') { const b = JSON.parse(o.payload); assert.equal(b.billingType, 'UNDEFINED'); return { code: 200, body: Object.assign({}, pagAsaas.pay_1, { value: b.value, description: b.description }) }; }
  if (/\/subscriptions$/.test(url)) { const b = JSON.parse(o.payload); assert.equal(b.cycle, 'MONTHLY'); return { code: 200, body: { id: 'sub_1' } }; }
  if (/\/payments\?customer=cus_1/.test(url)) return { code: 200, body: { hasMore: false, data: [pagAsaas.pay_1, { id: 'pay_2', customer: 'cus_1', subscription: 'sub_1', value: 2500, dueDate: ctx.somaDias_(ctx.hojeISO_(), 30), status: 'PENDING', invoiceUrl: 'https://evil.example.com/x', bankSlipUrl: '' }] } };
  if (/pixQrCode$/.test(url)) return { code: 200, body: { encodedImage: 'iVBORw0KGgo=', payload: PIX, expirationDate: '2027-01-01 23:59:59' } };
  if (/identificationField$/.test(url)) return { code: 200, body: { identificationField: '00190000090114971860168524522114675860000102656', nossoNumero: '1' } };
  if (o.method === 'delete') return { code: 200, body: { deleted: true } };
  return { code: 404, body: { errors: [{ description: 'não achei' }] } };
};
let nova = ok(A('cobranca_criar', { clienteId: menId, valor: '2500', vencimento: ctx.somaDias_(ctx.hojeISO_(), 5), descricao: 'Honorários de dezembro' })).item;
assert.equal(nova.asaasId, 'pay_1');
let ass = ok(A('assinatura_criar', { clienteId: menId, primeiroVencimento: ctx.somaDias_(ctx.hojeISO_(), 30) }));
assert.equal(ass.assinaturaId, 'sub_1'); assert.equal(ass.cliente.valorMensal, 2500);
cb = ok(CM('client_cobrancas'));
const pay2 = cb.itens.find((x) => x.tipo === 'mensal'); assert(pay2); assert.equal(pay2.pagarUrl, '', 'link fora do Asaas é descartado');
const pay1 = cb.itens.find((x) => x.descricao === 'Honorários de dezembro'); assert.equal(pay1.pagarUrl, 'https://sandbox.asaas.com/i/pay1');
assert.equal(ok(CM('client_pix', { id: pay1.id })).imagem, 'data:image/png;base64,iVBORw0KGgo=');
assert(/^\d/.test(ok(CM('client_boleto_linha', { id: pay1.id })).linhaDigitavel));
let lc = ok(A('cobrancas_list')); assert.equal(lc.totais.recebido, 2500); assert(lc.totais.aReceber >= 5000);
// chave de produção com modo teste é recusada
ok(A('integracao_chave', { nome: 'ASAAS_KEY', valor: '$aact_prod_000Teste' }));
assert.equal(A('cobrancas_sincronizar').code, 'CONFIG');
ok(A('integracao_chave', { nome: 'ASAAS_KEY', valor: '$aact_hmlg_000Teste' }));
ok(A('assinatura_cancelar', { clienteId: menId }));
ok(A('cobranca_cancelar', { id: pay1.id }));
assert(!ok(CM('client_cobrancas')).itens.some((x) => x.id === pay1.id));
// valor mínimo
assert.equal(A('cobranca_criar', { clienteId: menId, valor: '2', vencimento: ctx.hojeISO_() }).code, 'VALIDATION');
// LGPD: apagar mensalista leva demandas e cobranças
ok(A('cliente_delete', { id: menId, confirmacao: 'financeiro@alfa.com' }));
assert.equal(ok(A('demandas_list')).itens.length, 0); assert.equal(ok(A('cobrancas_list', { todas: true })).itens.length, 0);
// comandos inexistentes ou do protótipo do objeto são recusados
assert.equal(post({ action: 'constructor', token: adm }).ok, false);
assert.equal(post({ action: 'toString' }).ok, false);

console.log('TODOS OS TESTES DO SERVIDOR PASSARAM');
