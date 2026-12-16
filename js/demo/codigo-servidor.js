/*
 * Gerado por ferramentas/montar.js a partir de apps-script/*.gs. Não edite à mão.
 * É o MESMO servidor, rodando no navegador para a demonstração.
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
window.criarServidorDemo = function (G) {
  var SpreadsheetApp = G.SpreadsheetApp;
  var CacheService = G.CacheService;
  var PropertiesService = G.PropertiesService;
  var LockService = G.LockService;
  var Utilities = G.Utilities;
  var DriveApp = G.DriveApp;
  var Drive = G.Drive;
  var MailApp = G.MailApp;
  var UrlFetchApp = G.UrlFetchApp;
  var ScriptApp = G.ScriptApp;
  var ContentService = G.ContentService;

// ===== 01_Configuracao.gs
/**
 * 01_Configuracao.gs
 * Constantes, limites, listas de status e o formato das abas da planilha.
 *
 * Visão geral do servidor (Google Planilhas + Google Drive):
 *  - entrega ao site os textos, áreas, equipe e conteúdos publicados (com cache de 5 minutos);
 *  - recebe o Primeiro atendimento, confere conflito de interesses e marca urgência;
 *  - mantém o painel do escritório (usuários com senha, papéis e permissões) e o CRM;
 *  - passa todo texto público pelo Revisor Ético e guarda o Dossiê de veracidade (Prov. 205/2021);
 *  - mantém a área do cliente: casos, andamentos em linguagem simples, pendências, documentos
 *    (pasta PRIVADA do Drive), mensagens, reuniões, termômetro, propostas, demandas e cobranças;
 *  - integrações opcionais e desligadas por padrão: Asaas, Astrea, DataJud, Claude e Instagram.
 *
 * Organização: um arquivo por assunto, numerados na ordem de leitura. As tabelas de comandos ficam em
 * 99_Rotas.gs. 90_Revisor.gs e 91_Tradutor.gs são cópias de js/core e não devem ser editados aqui.
 * Instalação: veja o LEIA-ME.md.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

const APP_NOME = 'Plataforma Escritório';
const SESSION_TTL_SECONDS = 6 * 60 * 60;
const CLIENT_SESSION_TTL_SECONDS = 2 * 60 * 60;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCK_SECONDS = 15 * 60;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_HASH_ROUNDS = 200;
const MAX_PUBLIC_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_PRIVATE_BYTES = 6 * 1024 * 1024;
const MAX_ATENDIMENTO_ANEXOS = 3;
const MAX_ATENDIMENTOS_POR_HORA = 40;
const MAX_CLIENT_UPLOADS_PER_DAY = 25;
const MAX_CLIENT_MESSAGES_PER_DAY = 40;
const PUBLIC_CACHE_SECONDS = 300;
const LOCK_TIMEOUT_MS = 20000;
const PUBLIC_FOLDER_NAME = 'Escritorio_Site_Imagens_PUBLICAS';
const PRIVATE_FOLDER_NAME = 'Escritorio_Clientes_PRIVADO';
const FUSO_HORAS = -3; // America/Fortaleza, sem horário de verão

const PAPEIS = ['admin', 'advogado', 'equipe'];
// Funil do CRM (só a fase antes do contrato; depois, o caso segue no Meu Processo e no Astrea).
const STATUS_ATENDIMENTO = ['Contato novo', 'Consulta marcada', 'Proposta enviada', 'Contratado', 'Não contratado'];
const FUNIL_ABERTO = ['Contato novo', 'Consulta marcada', 'Proposta enviada'];
const TIPOS_HISTORICO = ['Conversa', 'Ligação', 'Reunião', 'E-mail', 'WhatsApp', 'Anotação'];
const SITUACOES_CASO = ['Em andamento', 'Aguardando o cliente', 'Suspenso', 'Encerrado'];
const STATUS_PENDENCIA = ['Aberta', 'Enviada pelo cliente', 'Concluída'];
const STATUS_REUNIAO = ['Pedida', 'Confirmada', 'Concluída', 'Cancelada'];
const STATUS_PROPOSTA = ['Rascunho', 'Enviada', 'Aceita', 'Com dúvidas', 'Recusada'];
const STATUS_CONTEUDO = ['publicado', 'aguardando', 'oculto'];
const ORIGENS = ['Google', 'Google Maps', 'Instagram', 'Indicação', 'Inteligência artificial (ChatGPT, Gemini etc.)', 'LinkedIn', 'Outro'];

const SCHEMAS = {
  config: { sheet: 'Config', headers: ['chave', 'valor', 'atualizadoEm'] },
  usuarios: { sheet: 'Usuarios', headers: ['id', 'nome', 'email', 'oab', 'papel', 'senhaHash', 'ativo', 'criadoEm', 'ultimoAcesso'] },
  equipe: { sheet: 'Equipe', headers: ['id', 'nome', 'oab', 'funcao', 'bio', 'foto', 'titulos', 'ordem', 'status', 'revisao', 'atualizadoEm', 'destaque'] },
  areas: { sheet: 'Areas', headers: ['id', 'titulo', 'resumo', 'texto', 'icone', 'perguntas', 'documentos', 'ordem', 'status', 'revisao', 'atualizadoEm'] },
  conteudos: { sheet: 'Conteudos', headers: ['id', 'tipo', 'titulo', 'resumo', 'corpo', 'areaId', 'autorId', 'ordem', 'status', 'revisao', 'publicadoEm', 'atualizadoEm'] },
  dossie: { sheet: 'Dossie', headers: ['id', 'tipo', 'refId', 'versao', 'titulo', 'campos', 'hash', 'situacao', 'achados', 'justificativa', 'responsavelId', 'responsavelNome', 'responsavelOab', 'provas', 'registradoEm'] },
  atendimentos: { sheet: 'Atendimentos', headers: ['id', 'protocolo', 'criadoEm', 'nome', 'email', 'telefone', 'documento', 'areaId', 'areaTitulo', 'respostas', 'relato', 'parteContraria', 'documentoParteContraria', 'urgente', 'origemFonte', 'origemMeio', 'origemCampanha', 'origemReferencia', 'origemDeclarada', 'consentimentoEm', 'anexos', 'status', 'conflitos', 'notas', 'historico', 'proximoRetorno', 'retornoNota', 'responsavelId', 'motivoPerda', 'contratadoEm', 'canal', 'clienteId', 'respondidoEm', 'atualizadoEm'] },
  clientes: { sheet: 'Clientes', headers: ['id', 'nome', 'email', 'telefone', 'documento', 'senhaHash', 'ativo', 'criadoEm', 'ultimoAcesso', 'atendimentoId', 'observacoes', 'mensalista', 'valorMensal', 'diaVencimento', 'asaasId', 'assinaturaId'] },
  casos: { sheet: 'Casos', headers: ['id', 'clienteId', 'titulo', 'numero', 'area', 'orgao', 'parteContraria', 'documentoParteContraria', 'responsavelId', 'situacao', 'cadenciaDias', 'ultimaNoticia', 'proximaNoticia', 'observacoesInternas', 'astreaId', 'ultimaImportacao', 'criadoEm', 'atualizadoEm'] },
  andamentos: { sheet: 'Andamentos', headers: ['id', 'casoId', 'data', 'termo', 'titulo', 'explicacao', 'proximoPasso', 'visivel', 'autorNome', 'origem', 'externoId', 'criadoEm'] },
  pendencias: { sheet: 'Pendencias', headers: ['id', 'casoId', 'descricao', 'prazo', 'status', 'comentarioCliente', 'respostaEm', 'criadoEm'] },
  documentos: { sheet: 'Documentos', headers: ['id', 'casoId', 'clienteId', 'origem', 'nome', 'arquivo', 'mime', 'pendenciaId', 'criadoEm'] },
  mensagens: { sheet: 'Mensagens', headers: ['id', 'casoId', 'clienteId', 'autor', 'autorNome', 'texto', 'criadoEm', 'lida'] },
  reunioes: { sheet: 'Reunioes', headers: ['id', 'clienteId', 'casoId', 'assunto', 'formato', 'preferencia', 'status', 'resposta', 'criadoEm'] },
  termometro: { sheet: 'Termometro', headers: ['id', 'clienteId', 'casoId', 'nota', 'comentario', 'tratado', 'criadoEm'] },
  propostas: { sheet: 'Propostas', headers: ['id', 'clienteId', 'titulo', 'escopo', 'etapas', 'inclui', 'naoInclui', 'honorarios', 'condicoes', 'validade', 'status', 'enviadaEm', 'abertaEm', 'respostaEm', 'comentario', 'criadoEm'] },
  demandas: { sheet: 'Demandas', headers: ['id', 'clienteId', 'casoId', 'titulo', 'descricao', 'prioridade', 'ordem', 'status', 'prazo', 'origem', 'responsavelId', 'resposta', 'historico', 'criadoEm', 'atualizadoEm', 'concluidaEm'] },
  cobrancas: { sheet: 'Cobrancas', headers: ['id', 'clienteId', 'asaasId', 'tipo', 'assinaturaId', 'descricao', 'valor', 'vencimento', 'status', 'invoiceUrl', 'bankSlipUrl', 'pagoEm', 'origem', 'boletoArquivo', 'boletoNome', 'pixCopiaECola', 'linhaDigitavel', 'criadoEm', 'atualizadoEm'] }
};

const BOOL_FIELDS = ['ativo', 'visivel', 'urgente', 'lida', 'tratado', 'mensalista'];
const NUM_FIELDS = ['ordem', 'versao', 'cadenciaDias', 'nota', 'valorMensal', 'diaVencimento'];
const JSON_FIELDS = ['titulos', 'revisao', 'perguntas', 'documentos', 'campos', 'achados', 'provas', 'respostas', 'anexos', 'conflitos', 'etapas', 'inclui', 'naoInclui', 'historico'];


// ===== 02_Menu.gs
/**
 * 02_Menu.gs
 * Menu "Escritório" da planilha: preparar abas, criar o primeiro administrador e testar o Drive.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Escritório')
    .addItem('1. Preparar planilha (abas e textos iniciais)', 'prepararPlanilha')
    .addItem('2. Criar primeiro administrador', 'criarPrimeiroAdministrador')
    .addItem('Ativar resumo diário por e-mail', 'ativarResumoDiario')
    .addItem('Enviar resumo agora', 'resumoDiario')
    .addItem('Testar Drive', 'testarDrive')
    .addToUi();
}

function prepararPlanilha() {
  Object.keys(SCHEMAS).forEach((k) => ensureHeaders_(getSheet_(k, true), SCHEMAS[k].headers));
  semearConteudoInicial_();
  clearPublicCache_();
  try { SpreadsheetApp.getUi().alert('Planilha pronta. Agora use "2. Criar primeiro administrador".'); } catch (e) { /* sem interface */ }
}

function criarPrimeiroAdministrador() {
  const ui = SpreadsheetApp.getUi();
  const ask = (titulo, texto) => {
    const r = ui.prompt(titulo, texto, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) throw new Error('cancelado');
    return r.getResponseText();
  };
  try {
    const nome = ask('Administrador', 'Nome completo:');
    const email = ask('Administrador', 'E-mail (será o login no painel):');
    const oab = ask('Administrador', 'Inscrição na OAB (ex.: OAB/CE 12.345). Deixe em branco se não for advogado:');
    const senha = ask('Administrador', 'Senha (mínimo ' + PASSWORD_MIN_LENGTH + ' caracteres):');
    const u = criarUsuario_({ nome: nome, email: email, oab: oab, papel: 'admin', senha: senha });
    ui.alert('Administrador criado: ' + u.email + '. Use esse e-mail e a senha para entrar no painel.');
  } catch (err) {
    if (err.message !== 'cancelado') ui.alert('Não foi possível criar: ' + (err.message || err));
  }
}

function testarDrive() {
  const f = getPublicFolder_().createFile(Utilities.newBlob('teste', 'text/plain', 'teste'));
  try {
    shareByLink_(f.getId());
    SpreadsheetApp.getUi().alert('Tudo certo: o Drive aceitou guardar e compartilhar imagens do site.');
  } finally {
    f.setTrashed(true);
  }
}


// ===== 03_Http.gs
/**
 * 03_Http.gs
 * Entrada do App da Web (doGet e doPost), resposta em JSON, erros públicos e trava de concorrência.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function doGet(e) {
  const p = (e && e.parameter) || {};
  return respond_(() => {
    const action = p.action || 'public';
    if (action === 'public') return loadPublic_();
    if (action === 'noticias') return noticiasPublicas_();
    if (action === 'health') return { time: new Date().toISOString() };
    throw publicError_('Ação inválida.');
  }, p.callback);
}

function doPost(e) {
  return respond_(() => {
    const body = parseBody_(e);
    const action = String(body.action || '');
    if (action === 'atendimento') return withLock_(() => criarAtendimento_(body.data || {}));
    if (action === 'login') return withLock_(() => login_(body.email, body.password));
    if (action === 'logout') return logout_(body.token);
    if (action === 'client_login') return withLock_(() => clientLogin_(body.email, body.password));
    if (action === 'client_logout') return clientLogout_(body.token);

    const ch = comando_(acoesCliente_(), action);
    if (ch) {
      const c = requireClientSession_(body.token);
      return withLock_(() => ch(body, c));
    }
    const h = comando_(acoesEscritorio_(), action);
    if (!h) throw publicError_('Comando não reconhecido.');
    const u = requireSession_(body.token);
    if (h.papeis && h.papeis.indexOf(u.papel) === -1) throw publicError_('Seu usuário não tem permissão para isso.', 'FORBIDDEN');
    return withLock_(() => h.fn(body, u));
  });
}

/** Busca o comando só entre as chaves da própria tabela (nunca no protótipo do objeto). */
function comando_(tabela, action) {
  return Object.prototype.hasOwnProperty.call(tabela, action) ? tabela[action] : null;
}

function respond_(task, callback) {
  let payload;
  try {
    payload = Object.assign({ ok: true }, task());
  } catch (err) {
    if (!err.isPublic) console.error(err && err.stack ? err.stack : err);
    payload = Object.assign({
      ok: false,
      code: err.code || 'INTERNAL_ERROR',
      error: err.isPublic ? err.message : 'Erro interno no servidor. Tente novamente em instantes.'
    }, err.isPublic && err.extra ? err.extra : {});
  }
  const raw = JSON.stringify(payload);
  if (callback && /^[a-zA-Z0-9_$.]+$/.test(String(callback))) {
    return ContentService.createTextOutput(callback + '(' + raw + ');').setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(raw).setMimeType(ContentService.MimeType.JSON);
}

function parseBody_(e) {
  const contents = e && e.postData && e.postData.contents;
  if (!contents) throw publicError_('Requisição vazia.');
  try {
    return JSON.parse(contents);
  } catch (err) {
    throw publicError_('Requisição em formato inválido.');
  }
}

function publicError_(message, code, extra) {
  const err = new Error(message);
  err.isPublic = true;
  err.code = code || 'BAD_REQUEST';
  if (extra) err.extra = extra;
  return err;
}

function withLock_(task) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) throw publicError_('Servidor ocupado. Tente novamente em alguns segundos.', 'BUSY');
  try {
    return task();
  } finally {
    lock.releaseLock();
  }
}


// ===== 04_Utilitarios.gs
/**
 * 04_Utilitarios.gs
 * Datas no fuso do escritório e limpeza de textos, e-mails, telefones e números.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function agoraISO_() { return new Date().toISOString(); }
function hojeISO_() { return new Date(Date.now() + FUSO_HORAS * 3600000).toISOString().slice(0, 10); }
function somaDias_(iso, dias) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
  if (!m) return '';
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]) + dias * 86400000);
  return d.toISOString().slice(0, 10);
}
function diaDe_(isoDateTime) {
  if (!isoDateTime) return '';
  const t = Date.parse(isoDateTime);
  if (isNaN(t)) return String(isoDateTime).slice(0, 10);
  return new Date(t + FUSO_HORAS * 3600000).toISOString().slice(0, 10);
}
function isDate_(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')); }
function toBR_(iso) {
  const p = String(iso || '').slice(0, 10).split('-');
  return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(iso || '');
}
function clean_(value, max) {
  return String(value === undefined || value === null ? '' : value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, max || 500);
}
function cleanEmail_(v) {
  const e = clean_(v, 160).toLowerCase();
  if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) throw publicError_('E-mail inválido.', 'VALIDATION');
  return e;
}
function cleanPhone_(v) {
  const d = String(v || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.length < 10 || d.length > 13) throw publicError_('Telefone inválido. Use DDD e número.', 'VALIDATION');
  return d;
}
function novoId_(prefixo) { return (prefixo || '') + Utilities.getUuid().replace(/-/g, '').slice(0, 16); }
function bool_(v) { return v === true || v === 'true' || v === 'TRUE' || v === 'Sim' || v === 1; }
function oneOf_(v, list, fallback) { return list.indexOf(v) !== -1 ? v : fallback; }

function sha256_(texto) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(texto), Utilities.Charset.UTF_8);
  return bytes.map((b) => ('0' + (b & 0xff).toString(16)).slice(-2)).join('');
}


// ===== 05_Planilha.gs
/**
 * 05_Planilha.gs
 * Leitura e gravação das abas da planilha, com cache por execução, e a configuração do escritório.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function getSheet_(entity, createIfMissing) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const name = SCHEMAS[entity].sheet;
  let sheet = ss.getSheetByName(name);
  if (!sheet && createIfMissing) {
    sheet = ss.insertSheet(name);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function ensureHeaders_(sheet, headers) {
  const lastCol = sheet.getLastColumn();
  const current = lastCol ? sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  const missing = headers.filter((h) => current.indexOf(h) === -1);
  if (missing.length) sheet.getRange(1, current.length + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
  return current.concat(missing);
}

const ROWS_CACHE_ = {};
function readRows_(entity) {
  if (ROWS_CACHE_[entity]) return ROWS_CACHE_[entity].map((r) => Object.assign({}, r));
  const sheet = getSheet_(entity, false);
  let out = [];
  if (sheet && sheet.getLastRow() >= 2) {
    const values = sheet.getDataRange().getValues();
    const headers = values[0].map(String);
    out = values.slice(1).filter((row) => row.some((c) => c !== '')).map((row) => {
      const o = {};
      headers.forEach((h, i) => { if (h) o[h] = row[i] === null || row[i] === undefined ? '' : String(row[i]); });
      BOOL_FIELDS.forEach((k) => { if (k in o) o[k] = bool_(o[k]); });
      NUM_FIELDS.forEach((k) => { if (k in o) o[k] = Number(o[k]) || 0; });
      JSON_FIELDS.forEach((k) => {
        if (k in o) {
          try { o[k] = o[k] ? JSON.parse(o[k]) : null; } catch (e) { o[k] = null; }
        }
      });
      return o;
    });
  }
  ROWS_CACHE_[entity] = out;
  return out.map((r) => Object.assign({}, r));
}

function findById_(entity, id) {
  if (!id) return null;
  return readRows_(entity).filter((r) => String(r.id) === String(id))[0] || null;
}

function writeRow_(entity, item) {
  delete ROWS_CACHE_[entity];
  const sheet = getSheet_(entity, true);
  const headers = ensureHeaders_(sheet, SCHEMAS[entity].headers);
  const values = headers.map((h) => {
    const v = item[h];
    if (v === undefined || v === null) return '';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  });
  const row = findRowIndex_(sheet, headers, item.id) || sheet.getLastRow() + 1;
  // Formato texto: telefones e datas não viram número e um "=" não vira fórmula.
  sheet.getRange(row, 1, 1, headers.length).setNumberFormat('@').setValues([values]);
  return item;
}

function deleteRow_(entity, id) {
  delete ROWS_CACHE_[entity];
  const sheet = getSheet_(entity, false);
  if (!sheet || sheet.getLastRow() < 2) return;
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
  const row = findRowIndex_(sheet, headers, id);
  if (row) sheet.deleteRow(row);
}

function findRowIndex_(sheet, headers, id) {
  const col = headers.indexOf('id') + 1;
  const last = sheet.getLastRow();
  if (!col || last < 2 || !id) return 0;
  const ids = sheet.getRange(2, col, last - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2;
  return 0;
}

function byOrder_(a, b) { return (a.ordem || 0) - (b.ordem || 0) || String(a.titulo || a.nome).localeCompare(String(b.titulo || b.nome)); }
function nextOrder_(entity) { return readRows_(entity).reduce((m, r) => Math.max(m, r.ordem || 0), 0) + 1; }

// ------------------------------------------------------------------ CONFIGURAÇÃO

function getConfig_() {
  const out = JSON.parse(JSON.stringify(CONFIG_PADRAO));
  readRows_('config').forEach((r) => {
    let v;
    try { v = JSON.parse(r.valor); } catch (e) { v = r.valor; }
    if (out[r.chave] && typeof out[r.chave] === 'object' && v && typeof v === 'object') Object.assign(out[r.chave], v);
    else out[r.chave] = v;
  });
  return out;
}

function setConfig_(chave, valor) {
  const rows = readRows_('config');
  const atual = rows.filter((r) => r.chave === chave)[0];
  const item = { id: chave, chave: chave, valor: JSON.stringify(valor), atualizadoEm: agoraISO_() };
  // A aba Config usa a própria chave como id.
  if (atual) deleteRow_('config', chave);
  writeRow_('config', item);
}


// ===== 06_ConteudoPadrao.gs
/**
 * 06_ConteudoPadrao.gs
 * Textos, áreas, equipe e artigos iniciais do site, usados ao preparar a planilha.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

// Textos iniciais para o escritório revisar. Todos passam no Revisor Ético.

const CONFIG_PADRAO = {
  escritorio: {
    nome: 'Jonathas Bonfim Advocacia e Assessoria Jurídica',
    nomeCurto: 'Jonathas Bonfim',
    subtitulo: 'Advocacia e Assessoria Jurídica',
    tipo: 'advogado',              // 'advogado' (individual) ou 'sociedade'
    registroOab: '',               // ex.: OAB/CE 12.345 (advogado) ou registro da sociedade na OAB/CE
    cnpj: '',
    email: '',
    emailNotificacao: '',          // para onde vão os avisos internos (novos atendimentos, resumo diário)
    telefone: '',
    whatsapp: '',
    whatsappMensagem: 'Olá! Vim pelo site e gostaria de falar com o escritório.',
    endereco: '',
    cidade: 'Fortaleza/CE',
    horario: 'Segunda a sexta, das 8h às 18h',
    mapaUrl: '',
    agendamentoUrl: '',
    instagram: 'bonfimadvocaciaoficial',
    linkedin: '',
    siteUrl: ''                    // endereço do site publicado (usado nos e-mails aos clientes)
  },
  site: {
    heroTitulo: 'Advocacia e assessoria jurídica para',
    heroDestaque: 'empresas e patrimônio',
    heroTexto: 'Atuação em direito empresarial, tributário, planejamento patrimonial e telecomunicações, com atendimento próximo e acompanhamento transparente de cada caso.',
    sobreTitulo: 'Sobre o escritório',
    sobreTexto: 'O escritório presta serviços de advocacia consultiva e contenciosa, com foco em empresas, empresários e famílias que precisam organizar o próprio patrimônio. Cada cliente acompanha o andamento do seu caso por uma área exclusiva, com explicações em linguagem simples.',
    atendimentoTitulo: 'Primeiro atendimento',
    atendimentoTexto: 'Conte, em poucas perguntas, qual é a sua situação. O escritório analisa as informações e entra em contato para combinar uma conversa. O envio não cria contrato e não substitui a consulta com o advogado.',
    portalTitulo: 'Área do cliente',
    portalTexto: 'Clientes do escritório acompanham o próprio caso, enviam documentos e conversam com a equipe pela área do cliente, que pode ser instalada no celular como um aplicativo.',
    avisoInformativo: 'Conteúdo de caráter exclusivamente informativo, nos termos do Provimento 205/2021 do Conselho Federal da OAB.'
  },
  aparencia: {
    corPrimaria: '#0D0C2E',
    corSecundaria: '#011548',
    corDestaque: '#005A65',
    corClara: '#F3F4F7',
    fonteTitulos: 'Libre Baskerville',
    fonteTexto: 'Source Sans 3',
    logo: 'assets/img/logo-navy.png',
    logoClara: 'assets/img/logo-branca.png',
    brasao: 'assets/img/brasao-navy.png',
    brasaoClaro: 'assets/img/brasao-branca.png',
    fotoCapa: ''
  },
  integracoes: {
    instagramAtivo: false,
    instagramQuantidade: 6,
    datajudAtivo: false,
    astreaAtivo: false,
    iaAtiva: false,
    pagamentosAtivo: false,
    asaasAmbiente: 'sandbox',
    // Notícias e informativos de fontes oficiais no site (27_Noticias.gs). Gratuito e sem chave.
    noticiasAtivo: true,
    noticiasFontes: ['stj_noticias', 'stj_informativo'],
    noticiasExtras: [],
    noticiasQuantidade: 12
  }
};

const AREAS_PADRAO = [
  {
    titulo: 'Empresarial e Societário', icone: 'predio',
    resumo: 'Constituição e reorganização de empresas, acordos de sócios e contratos.',
    texto: 'Assessoria na abertura, alteração e reorganização de sociedades, elaboração de contratos sociais e acordos de sócios, operações entre empresas e apoio jurídico à rotina do negócio.',
    perguntas: [
      { pergunta: 'O atendimento é para uma empresa ou para você como pessoa física?', tipo: 'opcoes', opcoes: ['Empresa', 'Pessoa física', 'Ainda não sei'] },
      { pergunta: 'Qual é o assunto principal?', tipo: 'opcoes', opcoes: ['Abertura ou alteração de empresa', 'Conflito entre sócios', 'Contratos', 'Outro'] },
      { pergunta: 'Existe prazo ou data importante envolvida?', tipo: 'texto' }
    ],
    documentos: ['Contrato social e últimas alterações', 'Contratos relacionados ao assunto', 'Comunicações trocadas (e-mails, notificações)']
  },
  {
    titulo: 'Tributário', icone: 'balanca',
    resumo: 'Planejamento tributário, defesas administrativas e reforma tributária.',
    texto: 'Orientação sobre tributos federais, estaduais e municipais, análise dos efeitos da reforma tributária, defesas em autos de infração e acompanhamento de processos administrativos e judiciais.',
    perguntas: [
      { pergunta: 'Qual é o regime tributário da empresa?', tipo: 'opcoes', opcoes: ['Simples Nacional', 'Lucro Presumido', 'Lucro Real', 'Não sei', 'Não se aplica'] },
      { pergunta: 'Você recebeu alguma autuação, notificação ou cobrança?', tipo: 'opcoes', opcoes: ['Sim', 'Não'] },
      { pergunta: 'Se recebeu, qual é a data da ciência?', tipo: 'data' }
    ],
    documentos: ['Auto de infração ou notificação recebida', 'Últimas guias e declarações', 'Cartão CNPJ']
  },
  {
    titulo: 'Planejamento Patrimonial e Holding', icone: 'escudo',
    resumo: 'Organização do patrimônio familiar e empresarial e planejamento sucessório.',
    texto: 'Estudo da situação patrimonial da família ou do empresário, constituição de holding, doações com reserva de usufruto, acordos familiares e planejamento da sucessão.',
    perguntas: [
      { pergunta: 'O patrimônio é principalmente de que tipo?', tipo: 'opcoes', opcoes: ['Imóveis', 'Participação em empresas', 'Investimentos', 'Misto'] },
      { pergunta: 'Quantas pessoas da família estão envolvidas?', tipo: 'texto' },
      { pergunta: 'O que motivou a busca pelo planejamento agora?', tipo: 'texto' }
    ],
    documentos: ['Relação de bens', 'Certidões de matrícula dos imóveis', 'Documentos das empresas da família']
  },
  {
    titulo: 'Direito das Telecomunicações', icone: 'antena',
    resumo: 'Regularização e defesa de provedores e empresas do setor.',
    texto: 'Apoio a provedores de internet e empresas de telecomunicações em outorgas, obrigações regulatórias perante a Anatel, contratos de compartilhamento de infraestrutura e processos administrativos.',
    perguntas: [
      { pergunta: 'Qual é a atividade da empresa no setor?', tipo: 'opcoes', opcoes: ['Provedor de internet', 'Infraestrutura', 'Outra'] },
      { pergunta: 'O assunto envolve a Anatel?', tipo: 'opcoes', opcoes: ['Sim', 'Não', 'Não sei'] },
      { pergunta: 'Descreva o ponto principal em poucas linhas', tipo: 'texto' }
    ],
    documentos: ['Ato de outorga ou autorização', 'Ofícios ou notificações da Anatel', 'Contratos de compartilhamento']
  },
  {
    titulo: 'Contratos e Compliance', icone: 'documento',
    resumo: 'Elaboração, revisão e negociação de contratos e programas de integridade.',
    texto: 'Redação e revisão de contratos civis e empresariais, políticas internas, adequação à LGPD e programas de integridade para empresas de diferentes portes.',
    perguntas: [
      { pergunta: 'O contrato já foi assinado?', tipo: 'opcoes', opcoes: ['Sim', 'Não', 'Em negociação'] },
      { pergunta: 'Qual é o tipo de contrato ou política?', tipo: 'texto' }
    ],
    documentos: ['Minuta ou contrato assinado', 'Propostas e trocas de e-mail']
  },
  {
    titulo: 'Trabalhista Empresarial', icone: 'pessoas',
    resumo: 'Prevenção e defesa da empresa nas relações de trabalho.',
    texto: 'Orientação preventiva sobre contratações, rotinas e desligamentos, elaboração de políticas internas e defesa da empresa em reclamações trabalhistas.',
    perguntas: [
      { pergunta: 'Já existe reclamação trabalhista ajuizada?', tipo: 'opcoes', opcoes: ['Sim', 'Não'] },
      { pergunta: 'Se existe, qual é a data da audiência marcada?', tipo: 'data' },
      { pergunta: 'Quantos empregados a empresa tem?', tipo: 'texto' }
    ],
    documentos: ['Notificação ou citação recebida', 'Contrato de trabalho e recibos', 'Cartões de ponto do período']
  }
];

const EQUIPE_PADRAO = [
  {
    nome: 'Jonathas Bonfim', oab: '', funcao: 'Advogado', destaque: 'true', foto: 'assets/img/foto-titular.jpg',
    bio: 'Advogado com atuação em direito empresarial, tributário, telecomunicações e planejamento patrimonial.',
    titulos: []
  }
];

const CONTEUDOS_PADRAO = [
  {
    tipo: 'artigo', titulo: 'O que muda para as empresas com a reforma tributária',
    resumo: 'Um panorama da transição dos tributos sobre o consumo e dos pontos de atenção para o planejamento.',
    corpo: 'A reforma tributária substitui gradualmente PIS, Cofins, IPI, ICMS e ISS por dois novos tributos sobre o consumo, a CBS e o IBS, além do Imposto Seletivo.\n\nA transição acontece ao longo de vários anos. Nesse período, as empresas convivem com os dois sistemas, o que exige atenção à emissão de documentos fiscais, ao aproveitamento de créditos e à formação de preços.\n\nPontos que costumam merecer revisão: contratos de longo prazo com cláusula de preço, regimes especiais, benefícios fiscais de ICMS e o impacto no fluxo de caixa.\n\nCada empresa tem uma realidade própria. A análise individual considera a atividade, o regime tributário e a cadeia de clientes e fornecedores.'
  },
  {
    tipo: 'artigo', titulo: 'Holding familiar: para que serve e quando avaliar',
    resumo: 'Entenda o conceito de holding patrimonial e as perguntas que ajudam a decidir se ela faz sentido.',
    corpo: 'Holding patrimonial é uma sociedade criada para concentrar bens e participações de uma pessoa ou família.\n\nEla pode facilitar a administração do patrimônio e a organização da sucessão, mas envolve custos de constituição, obrigações contábeis e tributação própria.\n\nAntes de decidir, vale reunir a relação de bens, entender os objetivos da família e comparar alternativas como testamento, doação com reserva de usufruto e acordos entre herdeiros.\n\nA decisão depende de uma análise individual da situação patrimonial e familiar.'
  },
  {
    tipo: 'faq', titulo: 'Como funciona o primeiro atendimento?',
    resumo: '',
    corpo: 'Você responde algumas perguntas sobre o assunto pelo site. O escritório analisa as informações, verifica se pode atuar no caso e entra em contato para combinar uma conversa. O envio das informações não cria contrato.'
  },
  {
    tipo: 'faq', titulo: 'Como acompanho o meu processo?',
    resumo: '',
    corpo: 'Clientes recebem acesso à área do cliente, onde aparecem os andamentos explicados em linguagem simples, os documentos e as pendências. A área pode ser instalada no celular como um aplicativo.'
  },
  {
    tipo: 'faq', titulo: 'Meus dados ficam protegidos?',
    resumo: '',
    corpo: 'Os dados enviados ficam em ambiente restrito do escritório e são usados só para o atendimento, conforme a política de privacidade e a Lei Geral de Proteção de Dados.'
  }
];

function semearConteudoInicial_() {
  const agora = agoraISO_();
  const sistema = { id: 'sistema', nome: 'Texto inicial da plataforma', oab: '', papel: 'admin' };
  if (!readRows_('areas').length) {
    AREAS_PADRAO.forEach((a, i) => {
      const item = Object.assign({ id: novoId_('ar'), ordem: i + 1, status: 'publicado', atualizadoEm: agora }, a);
      item.revisao = registrarDossie_('area', item, camposPublicos_('area', item), '', sistema);
      writeRow_('areas', item);
    });
  }
  if (!readRows_('equipe').length) {
    EQUIPE_PADRAO.forEach((e, i) => {
      const item = Object.assign({ id: novoId_('eq'), ordem: i + 1, status: 'publicado', foto: '', atualizadoEm: agora }, e);
      item.revisao = registrarDossie_('equipe', item, camposPublicos_('equipe', item), '', sistema);
      writeRow_('equipe', item);
    });
  }
  if (!readRows_('conteudos').length) {
    CONTEUDOS_PADRAO.forEach((c, i) => {
      const item = Object.assign({ id: novoId_('ct'), ordem: i + 1, areaId: '', autorId: '', status: 'publicado', publicadoEm: agora, atualizadoEm: agora }, c);
      item.revisao = registrarDossie_(c.tipo, item, camposPublicos_(c.tipo, item), '', sistema);
      writeRow_('conteudos', item);
    });
  }
}


// ===== 07_Seguranca.gs
/**
 * 07_Seguranca.gs
 * Senhas, sessões e bloqueio por tentativas, para o escritório e para a área do cliente.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function hashPassword_(senha, salt) {
  salt = salt || Utilities.getUuid().replace(/-/g, '');
  let digest = salt + '|' + String(senha);
  for (let i = 0; i < PASSWORD_HASH_ROUNDS; i++) digest = sha256_(digest + '|' + salt);
  return 'sha256$' + salt + '$' + digest;
}

function verifyPassword_(senha, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 3 || parts[0] !== 'sha256') return false;
  const again = hashPassword_(senha, parts[1]);
  // comparação em tempo constante
  let diff = again.length ^ String(stored).length;
  for (let i = 0; i < again.length; i++) diff |= again.charCodeAt(i) ^ String(stored).charCodeAt(i % String(stored).length);
  return diff === 0;
}

function validarSenha_(senha) {
  const s = String(senha || '');
  if (s.length < PASSWORD_MIN_LENGTH) throw publicError_('A senha precisa ter pelo menos ' + PASSWORD_MIN_LENGTH + ' caracteres.', 'VALIDATION');
  if (s.length > 200) throw publicError_('Senha longa demais.', 'VALIDATION');
  return s;
}

function senhaTemporaria_() {
  const letras = 'abcdefghjkmnpqrstuvwxyz';
  const numeros = '23456789';
  const u = Utilities.getUuid().replace(/-/g, '');
  let s = '';
  for (let i = 0; i < 6; i++) s += letras[parseInt(u.substr(i * 2, 2), 16) % letras.length];
  for (let i = 0; i < 4; i++) s += numeros[parseInt(u.substr(12 + i * 2, 2), 16) % numeros.length];
  return s;
}

function cache_() { return CacheService.getScriptCache(); }
function props_() { return PropertiesService.getScriptProperties(); }

function checarTentativas_(chave) {
  const n = Number(cache_().get('lock_' + chave) || 0);
  if (n >= LOGIN_MAX_ATTEMPTS) throw publicError_('Muitas tentativas. Aguarde 15 minutos e tente de novo.', 'LOCKED');
}
function falhaLogin_(chave) {
  const n = Number(cache_().get('lock_' + chave) || 0) + 1;
  cache_().put('lock_' + chave, String(n), LOGIN_LOCK_SECONDS);
}

function epoch_(id) { return props_().getProperty('epoch_' + id) || '0'; }
function novaEpoch_(id) { props_().setProperty('epoch_' + id, String(Date.now())); }

function criarSessao_(prefixo, id, ttl) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  cache_().put(prefixo + token, JSON.stringify({ id: id, epoch: epoch_(id) }), ttl);
  return token;
}

function lerSessao_(prefixo, token) {
  if (!token || !/^[a-f0-9]{64}$/.test(String(token))) return null;
  const raw = cache_().get(prefixo + token);
  if (!raw) return null;
  try {
    const s = JSON.parse(raw);
    if (String(s.epoch) !== String(epoch_(s.id))) return null;
    return s;
  } catch (e) { return null; }
}

// ------------------------------------------------------------------ USUÁRIOS DO ESCRITÓRIO

function publicUser_(u) {
  return { id: u.id, nome: u.nome, email: u.email, oab: u.oab, papel: u.papel, ativo: u.ativo, ultimoAcesso: u.ultimoAcesso };
}

function criarUsuario_(d) {
  const email = cleanEmail_(d.email);
  if (!email) throw publicError_('Informe o e-mail.', 'VALIDATION');
  if (readRows_('usuarios').some((u) => u.email === email)) throw publicError_('Já existe um usuário com esse e-mail.', 'VALIDATION');
  const papel = oneOf_(d.papel, PAPEIS, 'equipe');
  const oab = clean_(d.oab, 60);
  if (papel === 'advogado' && !oab) throw publicError_('Advogado precisa da inscrição na OAB.', 'VALIDATION');
  const u = {
    id: novoId_('us'), nome: clean_(d.nome, 120) || email, email: email, oab: oab, papel: papel,
    senhaHash: hashPassword_(validarSenha_(d.senha)), ativo: true, criadoEm: agoraISO_(), ultimoAcesso: ''
  };
  writeRow_('usuarios', u);
  return u;
}

function login_(email, senha) {
  const e = clean_(email, 160).toLowerCase();
  checarTentativas_('u_' + e);
  const u = readRows_('usuarios').filter((x) => x.email === e)[0];
  if (!u || !u.ativo || !verifyPassword_(senha, u.senhaHash)) {
    falhaLogin_('u_' + e);
    throw publicError_('E-mail ou senha incorretos.', 'AUTH');
  }
  cache_().remove('lock_u_' + e);
  u.ultimoAcesso = agoraISO_();
  writeRow_('usuarios', u);
  return { token: criarSessao_('sess_', u.id, SESSION_TTL_SECONDS), usuario: publicUser_(u) };
}

function logout_(token) {
  if (token && /^[a-f0-9]{64}$/.test(String(token))) cache_().remove('sess_' + token);
  return {};
}

function requireSession_(token) {
  const s = lerSessao_('sess_', token);
  const u = s && findById_('usuarios', s.id);
  if (!u || !u.ativo) throw publicError_('Sua sessão terminou. Entre de novo.', 'AUTH');
  return u;
}

// ------------------------------------------------------------------ CLIENTES (ÁREA DO CLIENTE)

function publicCliente_(c) {
  return { id: c.id, nome: c.nome, email: c.email, telefone: c.telefone, documento: c.documento, ativo: c.ativo, criadoEm: c.criadoEm, ultimoAcesso: c.ultimoAcesso, atendimentoId: c.atendimentoId, observacoes: c.observacoes, mensalista: c.mensalista === true, valorMensal: c.valorMensal || 0, diaVencimento: c.diaVencimento || 0, asaasId: c.asaasId || '', assinaturaId: c.assinaturaId || '' };
}

function clientLogin_(email, senha) {
  const e = clean_(email, 160).toLowerCase();
  checarTentativas_('c_' + e);
  const c = readRows_('clientes').filter((x) => x.email === e)[0];
  if (!c || !c.ativo || !c.senhaHash || !verifyPassword_(senha, c.senhaHash)) {
    falhaLogin_('c_' + e);
    throw publicError_('E-mail ou senha incorretos.', 'AUTH');
  }
  cache_().remove('lock_c_' + e);
  c.ultimoAcesso = agoraISO_();
  writeRow_('clientes', c);
  return { token: criarSessao_('csess_', c.id, CLIENT_SESSION_TTL_SECONDS), cliente: { id: c.id, nome: c.nome, email: c.email } };
}

function clientLogout_(token) {
  if (token && /^[a-f0-9]{64}$/.test(String(token))) cache_().remove('csess_' + token);
  return {};
}

function requireClientSession_(token) {
  const s = lerSessao_('csess_', token);
  const c = s && findById_('clientes', s.id);
  if (!c || !c.ativo) throw publicError_('Sua sessão terminou. Entre de novo.', 'AUTH');
  return c;
}

function limiteDiario_(chave, max, mensagem) {
  const k = 'dia_' + hojeISO_() + '_' + chave;
  const n = Number(cache_().get(k) || 0);
  if (n >= max) throw publicError_(mensagem || 'Limite diário atingido. Tente amanhã.', 'LIMIT');
  cache_().put(k, String(n + 1), 26 * 3600);
}


// ===== 08_Drive.gs
/**
 * 08_Drive.gs
 * Pastas pública (imagens do site) e privada (documentos de clientes) no Google Drive.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function getFolder_(nome) {
  const it = DriveApp.getFoldersByName(nome);
  return it.hasNext() ? it.next() : DriveApp.createFolder(nome);
}
function getPublicFolder_() { return getFolder_(PUBLIC_FOLDER_NAME); }
function getPrivateFolder_() { return getFolder_(PRIVATE_FOLDER_NAME); }

function subpasta_(pai, nome) {
  const it = pai.getFoldersByName(nome);
  return it.hasNext() ? it.next() : pai.createFolder(nome);
}

function shareByLink_(fileId) {
  try {
    DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    return;
  } catch (e) { /* algumas contas bloqueiam pelo DriveApp; tenta pela API avançada */ }
  Drive.Permissions.create({ role: 'reader', type: 'anyone' }, fileId);
}

function parseDataUrl_(dataUrl, permitidos, max) {
  const m = /^data:([a-zA-Z0-9.+\/-]+);base64,([A-Za-z0-9+\/=\s]+)$/.exec(String(dataUrl || ''));
  if (!m) throw publicError_('Arquivo em formato inválido.', 'VALIDATION');
  const mime = m[1].toLowerCase();
  if (permitidos.indexOf(mime) === -1) throw publicError_('Tipo de arquivo não aceito. Use PDF, JPG, PNG ou WEBP.', 'VALIDATION');
  const bytes = Utilities.base64Decode(m[2].replace(/\s/g, ''));
  if (bytes.length > max) throw publicError_('Arquivo grande demais (máximo ' + Math.round(max / 1048576) + ' MB).', 'VALIDATION');
  return { mime: mime, bytes: bytes };
}

const MIME_PRIVADO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
const MIME_IMAGEM = ['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'];

function nomeArquivo_(nome, mime) {
  const ext = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/svg+xml': 'svg' }[mime] || 'bin';
  const base = clean_(nome, 80).replace(/[\\\/:*?"<>|]+/g, '-').replace(/\.[a-z0-9]{2,4}$/i, '') || 'arquivo';
  return base + '.' + ext;
}

function salvarPrivado_(pasta, nome, dataUrl) {
  const f = parseDataUrl_(dataUrl, MIME_PRIVADO, MAX_PRIVATE_BYTES);
  const file = pasta.createFile(Utilities.newBlob(f.bytes, f.mime, nomeArquivo_(nome, f.mime)));
  return { arquivo: file.getId(), mime: f.mime, nome: file.getName() };
}

function arquivoPrivado_(fileId) {
  const file = DriveApp.getFileById(fileId);
  const blob = file.getBlob();
  return { nome: file.getName(), mime: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) };
}

function lixeira_(fileId) {
  if (!fileId) return;
  try { DriveApp.getFileById(fileId).setTrashed(true); } catch (e) { /* já removido */ }
}

function salvarImagemPublica_(nome, dataUrl) {
  const f = parseDataUrl_(dataUrl, MIME_IMAGEM, MAX_PUBLIC_IMAGE_BYTES);
  const file = getPublicFolder_().createFile(Utilities.newBlob(f.bytes, f.mime, nomeArquivo_(nome, f.mime)));
  shareByLink_(file.getId());
  return 'https://lh3.googleusercontent.com/d/' + file.getId();
}


// ===== 09_SitePublico.gs
/**
 * 09_SitePublico.gs
 * Conteúdo entregue ao site público, com cache de 5 minutos. Nunca inclui valores nem dados internos.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function clearPublicCache_() { try { cache_().remove('public_v1'); } catch (e) { /* ok */ } }

function loadPublic_() {
  const cached = cache_().get('public_v1');
  if (cached) { try { return JSON.parse(cached); } catch (e) { /* refaz */ } }
  const cfg = getConfig_();
  const esc = Object.assign({}, cfg.escritorio);
  delete esc.emailNotificacao;
  const areas = readRows_('areas').filter((a) => a.status === 'publicado').sort(byOrder_).map((a) => ({
    id: a.id, titulo: a.titulo, resumo: a.resumo, texto: a.texto, icone: a.icone,
    perguntas: Array.isArray(a.perguntas) ? a.perguntas : [], documentos: Array.isArray(a.documentos) ? a.documentos : []
  }));
  const equipe = readRows_('equipe').filter((e) => e.status === 'publicado').sort(byOrder_).map((e) => ({
    id: e.id, nome: e.nome, oab: e.oab, funcao: e.funcao, bio: e.bio, foto: e.foto, destaque: e.destaque === 'true',
    titulos: (Array.isArray(e.titulos) ? e.titulos : []).filter((t) => t && t.arquivo).map((t) => ({ titulo: t.titulo, instituicao: t.instituicao }))
  }));
  const conteudos = readRows_('conteudos').filter((c) => c.status === 'publicado').sort((a, b) => String(b.publicadoEm).localeCompare(String(a.publicadoEm)) || byOrder_(a, b)).map((c) => ({
    id: c.id, tipo: c.tipo, titulo: c.titulo, resumo: c.resumo, corpo: c.corpo, areaId: c.areaId, publicadoEm: diaDe_(c.publicadoEm), ordem: c.ordem
  }));
  const out = {
    escritorio: esc, site: cfg.site, aparencia: cfg.aparencia,
    areas: areas, equipe: equipe, conteudos: conteudos, origens: ORIGENS,
    instagram: cfg.integracoes.instagramAtivo ? postsInstagramPublicos_(cfg) : [],
    geradoEm: agoraISO_()
  };
  try { cache_().put('public_v1', JSON.stringify(out), PUBLIC_CACHE_SECONDS); } catch (e) { /* conteúdo grande: segue sem cache */ }
  return out;
}


// ===== 10_PrimeiroAtendimento.gs
/**
 * 10_PrimeiroAtendimento.gs
 * Conferência de conflito de interesses e recebimento do Primeiro atendimento do site.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

const STOP_NOMES = ['de', 'da', 'do', 'das', 'dos', 'e', 'ltda', 'me', 'epp', 'eireli', 's', 'a', 'sa', 'cia', 'companhia', 'empresa', 'grupo'];

function tokensNome_(nome) {
  return String(nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((t) => t && t.length > 1 && STOP_NOMES.indexOf(t) === -1);
}
function digitos_(v) { return String(v || '').replace(/\D/g, ''); }

function mesmaPessoa_(nomeA, docA, nomeB, docB) {
  const da = digitos_(docA), db = digitos_(docB);
  if (da.length >= 11 && db.length >= 11) return da === db;
  const ta = tokensNome_(nomeA), tb = tokensNome_(nomeB);
  if (ta.length < 2 || tb.length < 2) return ta.length > 0 && ta.join(' ') === tb.join(' ');
  const menor = ta.length <= tb.length ? ta : tb;
  const maior = menor === ta ? tb : ta;
  return menor.every((t) => maior.indexOf(t) !== -1);
}

function verificarConflitos_(at) {
  const avisos = [];
  const pc = at.parteContraria, pcDoc = at.documentoParteContraria;
  if (pc || pcDoc) {
    readRows_('clientes').forEach((c) => {
      if (mesmaPessoa_(pc, pcDoc, c.nome, c.documento)) avisos.push({ tipo: 'parte_contraria_e_cliente', texto: 'A parte contrária informada parece ser cliente do escritório: ' + c.nome + '.', refId: c.id });
    });
    readRows_('atendimentos').forEach((a) => {
      if (a.id !== at.id && mesmaPessoa_(pc, pcDoc, a.nome, '')) avisos.push({ tipo: 'parte_contraria_ja_procurou', texto: 'A parte contrária também pediu atendimento ao escritório (protocolo ' + a.protocolo + ').', refId: a.id });
    });
  }
  readRows_('casos').forEach((k) => {
    if (k.parteContraria && mesmaPessoa_(at.nome, at.documento || '', k.parteContraria, k.documentoParteContraria)) {
      avisos.push({ tipo: 'solicitante_e_parte_contraria', texto: 'Quem pediu atendimento aparece como parte contrária no caso "' + k.titulo + '".', refId: k.id });
    }
  });
  readRows_('atendimentos').forEach((a) => {
    if (a.id !== at.id && a.parteContraria && mesmaPessoa_(at.nome, '', a.parteContraria, a.documentoParteContraria)) {
      avisos.push({ tipo: 'solicitante_citado_por_outro', texto: 'Quem pediu atendimento foi citado como parte contrária no protocolo ' + a.protocolo + '.', refId: a.id });
    }
  });
  return avisos;
}

// ------------------------------------------------------------------ PRIMEIRO ATENDIMENTO

function criarAtendimento_(d) {
  if (clean_(d.website, 200)) return { protocolo: 'AT-' + hojeISO_().replace(/-/g, '') + '-0000', mensagem: 'Recebido.' }; // robô
  const hora = 'hora_' + new Date().toISOString().slice(0, 13);
  const n = Number(cache_().get(hora) || 0);
  if (n >= MAX_ATENDIMENTOS_POR_HORA) throw publicError_('Muitos envios agora. Tente de novo em alguns minutos.', 'LIMIT');
  if (d.consentimento !== true) throw publicError_('Para enviar, é preciso concordar com o uso dos dados para este atendimento.', 'VALIDATION');
  const nome = clean_(d.nome, 120);
  if (nome.length < 3) throw publicError_('Informe seu nome.', 'VALIDATION');
  const email = cleanEmail_(d.email);
  const telefone = cleanPhone_(d.telefone);
  if (!email && !telefone) throw publicError_('Informe um e-mail ou telefone para contato.', 'VALIDATION');
  const porEmail = 'hora_' + (email || telefone);
  if (Number(cache_().get(porEmail) || 0) >= 3) throw publicError_('Recebemos seus envios. Aguarde o contato do escritório.', 'LIMIT');
  const area = findById_('areas', d.areaId);
  const respostas = (Array.isArray(d.respostas) ? d.respostas : []).slice(0, 15).map((r) => ({ pergunta: clean_(r && r.pergunta, 300), resposta: clean_(r && r.resposta, 1000) })).filter((r) => r.pergunta);
  const origem = d.origem || {};
  const protocolo = 'AT-' + hojeISO_().replace(/-/g, '') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 5).toUpperCase();
  const at = {
    id: novoId_('at'), protocolo: protocolo, criadoEm: agoraISO_(), nome: nome, email: email, telefone: telefone,
    documento: '', areaId: area ? area.id : '', areaTitulo: area ? area.titulo : 'Outro assunto',
    respostas: respostas, relato: clean_(d.relato, 4000),
    parteContraria: clean_(d.parteContraria, 160), documentoParteContraria: digitos_(d.documentoParteContraria).slice(0, 14),
    urgente: d.urgente === true,
    origemFonte: clean_(origem.fonte, 80), origemMeio: clean_(origem.meio, 80), origemCampanha: clean_(origem.campanha, 120), origemReferencia: clean_(origem.referencia, 200),
    origemDeclarada: oneOf_(d.origemDeclarada, ORIGENS, ''),
    consentimentoEm: agoraISO_(), anexos: [], status: 'Contato novo', conflitos: [], notas: '', historico: [], proximoRetorno: '', retornoNota: '', responsavelId: '', motivoPerda: '', contratadoEm: '', canal: 'Site', clienteId: '', respondidoEm: '', atualizadoEm: agoraISO_()
  };
  const anexos = Array.isArray(d.anexos) ? d.anexos.slice(0, MAX_ATENDIMENTO_ANEXOS) : [];
  if (anexos.length) {
    const pasta = subpasta_(subpasta_(getPrivateFolder_(), 'Atendimentos'), protocolo);
    at.anexos = anexos.map((a) => salvarPrivado_(pasta, a.nome, a.dataUrl));
  }
  at.conflitos = verificarConflitos_(at);
  writeRow_('atendimentos', at);
  cache_().put(hora, String(n + 1), 3600);
  cache_().put(porEmail, String(Number(cache_().get(porEmail) || 0) + 1), 3600);
  avisarEscritorio_('Novo pedido de atendimento ' + protocolo + (at.urgente ? ' (marcado como urgente)' : ''),
    'Chegou um novo pedido de primeiro atendimento pelo site.\n\nProtocolo: ' + protocolo + '\nAssunto: ' + at.areaTitulo +
    (at.conflitos.length ? '\n\nATENÇÃO: o sistema encontrou ' + at.conflitos.length + ' possível(is) conflito(s) de interesses. Confira antes de responder.' : '') +
    '\n\nOs detalhes estão no painel do escritório.');
  return {
    protocolo: protocolo,
    mensagem: 'Recebemos suas informações. O escritório vai analisar e entrar em contato pelo meio informado. Este envio não cria contrato e não substitui a consulta com o advogado.'
  };
}

function avisarEscritorio_(assunto, texto) {
  const cfg = getConfig_();
  const para = cfg.escritorio.emailNotificacao || cfg.escritorio.email;
  if (!para) return;
  try { MailApp.sendEmail({ to: para, subject: assunto, body: texto + '\n\n— Plataforma do escritório (Antero Consultoria e Registro de Marcas)' }); } catch (e) { console.error(e); }
}


// ===== 11_RevisorDossie.gs
/**
 * 11_RevisorDossie.gs
 * Aplicação do Revisor Ético da OAB e registro do Dossiê de veracidade.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

const TITULO_EXIGE_PROVA = /\b(especialista|especializad[oa]|especializacao|pos[- ]?graduad[oa]|pos[- ]?graduacao|mestre|mestrado|doutor(a)?\b|doutorado|phd|mba)\b/;

function camposPublicos_(tipo, item) {
  if (tipo === 'area') return { titulo: item.titulo, resumo: item.resumo, texto: item.texto, documentos: (item.documentos || []).join('\n'), perguntas: (item.perguntas || []).map((p) => p.pergunta + ' ' + (p.opcoes || []).join(' ')).join('\n') };
  if (tipo === 'equipe') return { nome: item.nome, funcao: item.funcao, bio: item.bio, titulos: (item.titulos || []).map((t) => t.titulo + ' ' + (t.instituicao || '')).join('\n') };
  if (tipo === 'site') return Object.assign({}, item);
  if (tipo === 'instagram') return { legenda: item.legenda };
  return { titulo: item.titulo, resumo: item.resumo, corpo: item.corpo };
}

function revisarConteudo_(tipo, item) {
  const campos = camposPublicos_(tipo, item);
  const r = Revisor.analisarCampos(campos, { tipo: tipo });
  if (tipo === 'equipe') {
    const texto = Revisor.normalizar([item.funcao, item.bio, (item.titulos || []).map((t) => t.titulo).join(' ')].join(' '));
    const comProva = (item.titulos || []).filter((t) => t && t.arquivo).length;
    if (TITULO_EXIGE_PROVA.test(texto) && !comProva) {
      r.achados.push({
        regra: 'titulo_sem_prova', nivel: Revisor.BLOQUEIO, campo: 'bio', titulo: 'Título sem comprovante',
        base: 'Prov. 205/2021, art. 3º, III, e art. 1º, §2º',
        explicacao: 'Especialidade e títulos acadêmicos só podem ser anunciados com certificado ou diploma registrado, que deve ser apresentado se a OAB pedir.',
        sugestao: 'Anexe o certificado em "Títulos" ou descreva só as áreas de atuação.', trecho: '', inicio: -1, fim: -1
      });
      r.bloqueios += 1;
      r.situacao = 'bloqueado';
    }
  }
  return r;
}

function hashConteudo_(campos) {
  const chaves = Object.keys(campos).sort();
  return sha256_(JSON.stringify(chaves.map((k) => [k, String(campos[k] || '')])));
}

function registrarDossie_(tipo, item, campos, justificativa, usuario) {
  const r = revisarConteudo_(tipo, item);
  const anteriores = readRows_('dossie').filter((d) => d.tipo === tipo && d.refId === item.id);
  const versao = anteriores.reduce((m, d) => Math.max(m, d.versao || 0), 0) + 1;
  const reg = {
    id: novoId_('ds'), tipo: tipo, refId: item.id, versao: versao,
    titulo: clean_(item.titulo || item.nome || tipo, 200), campos: campos, hash: hashConteudo_(campos),
    situacao: r.situacao,
    achados: r.achados.map((a) => ({ regra: a.regra, nivel: a.nivel, titulo: a.titulo, base: a.base, campo: a.campo, trecho: a.trecho })),
    justificativa: clean_(justificativa, 2000),
    responsavelId: usuario.id, responsavelNome: usuario.nome, responsavelOab: usuario.oab || '',
    provas: (item.titulos || []).filter((t) => t && t.arquivo).map((t) => ({ titulo: t.titulo, instituicao: t.instituicao, arquivo: t.arquivo })),
    registradoEm: agoraISO_()
  };
  writeRow_('dossie', reg);
  return { situacao: r.situacao, bloqueios: r.bloqueios, atencoes: r.atencoes, versao: versao, hash: reg.hash, em: reg.registradoEm };
}

/**
 * Decide se um texto pode ir ao ar.
 * - bloqueio sem justificativa: recusa e devolve os achados para a tela mostrar;
 * - bloqueio com justificativa: só advogado ou administrador com inscrição na OAB pode assumir;
 * - usuário "equipe": nunca publica direto, fica aguardando um advogado aprovar.
 */
function decidirPublicacao_(tipo, item, statusPedido, justificativa, u) {
  const r = revisarConteudo_(tipo, item);
  if (statusPedido !== 'publicado') return { status: oneOf_(statusPedido, STATUS_CONTEUDO, 'oculto'), revisao: { situacao: r.situacao, bloqueios: r.bloqueios, atencoes: r.atencoes } };
  if (r.bloqueios && !clean_(justificativa, 2000)) {
    throw publicError_('O Revisor Ético encontrou ' + r.bloqueios + ' ponto(s) que impedem a publicação. Ajuste o texto ou registre uma justificativa assinada por advogado.', 'REVISOR', { revisao: r });
  }
  if (r.bloqueios && (u.papel === 'equipe' || !u.oab)) {
    throw publicError_('Só um advogado com inscrição na OAB cadastrada pode assumir a publicação com justificativa.', 'REVISOR', { revisao: r });
  }
  if (u.papel === 'equipe') return { status: 'aguardando', revisao: { situacao: r.situacao, bloqueios: r.bloqueios, atencoes: r.atencoes } };
  return { status: 'publicado', revisao: registrarDossie_(tipo, item, camposPublicos_(tipo, item), justificativa, u) };
}


// ===== 12_PainelSite.gs
/**
 * 12_PainelSite.gs
 * Painel: textos, áreas, equipe, artigos, aparência e aprovações do site.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function limparPerguntas_(lista) {
  return (Array.isArray(lista) ? lista : []).slice(0, 12).map((p) => ({
    pergunta: clean_(p && p.pergunta, 300),
    tipo: oneOf_(p && p.tipo, ['texto', 'opcoes', 'data'], 'texto'),
    opcoes: (Array.isArray(p && p.opcoes) ? p.opcoes : []).slice(0, 10).map((o) => clean_(o, 120)).filter(Boolean)
  })).filter((p) => p.pergunta);
}

function salvarArea_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('areas', d.id) : null;
  const item = {
    id: atual ? atual.id : novoId_('ar'),
    titulo: clean_(d.titulo, 120), resumo: clean_(d.resumo, 300), texto: clean_(d.texto, 4000), icone: clean_(d.icone, 30),
    perguntas: limparPerguntas_(d.perguntas),
    documentos: (Array.isArray(d.documentos) ? d.documentos : []).slice(0, 15).map((x) => clean_(x, 200)).filter(Boolean),
    ordem: Number(d.ordem) || (atual ? atual.ordem : nextOrder_('areas')), atualizadoEm: agoraISO_()
  };
  if (!item.titulo) throw publicError_('Informe o título da área.', 'VALIDATION');
  const dec = decidirPublicacao_('area', item, d.status || 'publicado', b.justificativa, u);
  item.status = dec.status; item.revisao = dec.revisao;
  writeRow_('areas', item);
  clearPublicCache_();
  return { item: item };
}

function limparTitulos_(lista, atual) {
  const antigos = (atual && Array.isArray(atual.titulos)) ? atual.titulos : [];
  return (Array.isArray(lista) ? lista : []).slice(0, 10).map((t, i) => {
    const out = { titulo: clean_(t && t.titulo, 200), instituicao: clean_(t && t.instituicao, 200), ano: clean_(t && t.ano, 10), arquivo: '' };
    if (t && t.dataUrl) {
      out.arquivo = salvarPrivado_(subpasta_(getPrivateFolder_(), 'Comprovantes de titulos'), out.titulo || 'titulo', t.dataUrl).arquivo;
    } else if (t && t.arquivo && antigos.some((a) => a.arquivo === t.arquivo)) {
      out.arquivo = t.arquivo;
    }
    return out;
  }).filter((t) => t.titulo);
}

/** Só uma pessoa fica em destaque no site: ao marcar uma, as outras deixam de estar. */
function desmarcarOutrosDestaques_(id) {
  readRows_('equipe').filter((e) => e.id !== id && e.destaque === 'true').forEach((e) => { e.destaque = ''; writeRow_('equipe', e); });
}

function salvarEquipe_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('equipe', d.id) : null;
  const item = {
    id: atual ? atual.id : novoId_('eq'),
    nome: clean_(d.nome, 120), oab: clean_(d.oab, 60), funcao: clean_(d.funcao, 120), bio: clean_(d.bio, 1500),
    foto: atual ? atual.foto : '', titulos: limparTitulos_(d.titulos, atual),
    ordem: Number(d.ordem) || (atual ? atual.ordem : nextOrder_('equipe')), atualizadoEm: agoraISO_(),
    destaque: d.destaque === true || d.destaque === 'true' ? 'true' : ''
  };
  if (!item.nome) throw publicError_('Informe o nome.', 'VALIDATION');
  if (item.destaque && /advogad/i.test(item.funcao) && !item.oab) throw publicError_('Para ficar em destaque no site, o advogado precisa da inscrição na OAB.', 'VALIDATION');
  if (/advogad/i.test(item.funcao) && !item.oab && d.status === 'publicado') {
    throw publicError_('Advogado só aparece no site com a inscrição na OAB (Código de Ética, art. 44).', 'VALIDATION');
  }
  if (d.fotoDataUrl) item.foto = salvarImagemPublica_(item.nome, d.fotoDataUrl);
  else if (d.removerFoto) item.foto = '';
  const dec = decidirPublicacao_('equipe', item, d.status || 'publicado', b.justificativa, u);
  item.status = dec.status; item.revisao = dec.revisao;
  writeRow_('equipe', item);
  if (item.destaque) desmarcarOutrosDestaques_(item.id);
  clearPublicCache_();
  return { item: item };
}

function salvarConteudo_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('conteudos', d.id) : null;
  const tipo = oneOf_(d.tipo, ['artigo', 'faq'], 'artigo');
  const item = {
    id: atual ? atual.id : novoId_('ct'), tipo: tipo,
    titulo: clean_(d.titulo, 200), resumo: clean_(d.resumo, 400), corpo: clean_(d.corpo, 20000),
    areaId: clean_(d.areaId, 40), autorId: atual ? atual.autorId : u.id,
    ordem: Number(d.ordem) || (atual ? atual.ordem : nextOrder_('conteudos')),
    publicadoEm: atual && atual.publicadoEm ? atual.publicadoEm : '', atualizadoEm: agoraISO_()
  };
  if (!item.titulo || !item.corpo) throw publicError_('Informe título e texto.', 'VALIDATION');
  const dec = decidirPublicacao_(tipo, item, d.status || 'publicado', b.justificativa, u);
  item.status = dec.status; item.revisao = dec.revisao;
  if (item.status === 'publicado' && !item.publicadoEm) item.publicadoEm = agoraISO_();
  writeRow_('conteudos', item);
  clearPublicCache_();
  return { item: item };
}

const ENTIDADES_SITE = { areas: 'area', equipe: 'equipe', conteudos: 'conteudo' };

function aprovar_(b, u) {
  const ent = b.entidade;
  if (!ENTIDADES_SITE[ent]) throw publicError_('Item inválido.');
  const item = findById_(ent, b.id);
  if (!item) throw publicError_('Item não encontrado.');
  const tipo = ent === 'conteudos' ? item.tipo : ENTIDADES_SITE[ent];
  const dec = decidirPublicacao_(tipo, item, 'publicado', b.justificativa, u);
  item.status = dec.status; item.revisao = dec.revisao;
  if (ent === 'conteudos' && !item.publicadoEm) item.publicadoEm = agoraISO_();
  writeRow_(ent, item);
  clearPublicCache_();
  return { item: item };
}

function excluirItemSite_(b) {
  const ent = b.entidade;
  if (!ENTIDADES_SITE[ent]) throw publicError_('Item inválido.');
  deleteRow_(ent, b.id);
  clearPublicCache_();
  return {};
}

function ordenarSite_(b) {
  const ent = b.entidade;
  if (!ENTIDADES_SITE[ent]) throw publicError_('Item inválido.');
  (Array.isArray(b.ids) ? b.ids : []).forEach((id, i) => {
    const it = findById_(ent, id);
    if (it) { it.ordem = i + 1; writeRow_(ent, it); }
  });
  clearPublicCache_();
  return {};
}

function salvarConfig_(b, u) {
  const atual = getConfig_();
  const out = {};
  if (b.escritorio) {
    const e = b.escritorio, x = {};
    Object.keys(CONFIG_PADRAO.escritorio).forEach((k) => { if (k in e) x[k] = clean_(e[k], k === 'whatsappMensagem' ? 300 : 300); });
    if ('email' in x && x.email) x.email = cleanEmail_(x.email);
    if ('emailNotificacao' in x && x.emailNotificacao) x.emailNotificacao = cleanEmail_(x.emailNotificacao);
    if ('whatsapp' in x) x.whatsapp = digitos_(x.whatsapp);
    ['mapaUrl', 'agendamentoUrl', 'siteUrl'].forEach((k) => { if (x[k] && !/^https:\/\//i.test(x[k])) throw publicError_('Os links precisam começar com https://', 'VALIDATION'); });
    x.tipo = oneOf_(x.tipo || atual.escritorio.tipo, ['advogado', 'sociedade'], 'advogado');
    setConfig_('escritorio', Object.assign({}, atual.escritorio, x));
    out.escritorio = true;
  }
  if (b.site) {
    const s = {};
    Object.keys(CONFIG_PADRAO.site).forEach((k) => { if (k in b.site) s[k] = clean_(b.site[k], 2000); });
    const novo = Object.assign({}, atual.site, s);
    const dec = decidirPublicacao_('site', Object.assign({ id: 'site', titulo: 'Textos do site' }, novo), 'publicado', b.justificativa, u);
    if (dec.status !== 'publicado') {
      setConfig_('siteRascunho', novo);
      out.site = 'aguardando';
    } else {
      setConfig_('site', novo);
      out.site = dec.revisao;
    }
  }
  if (b.aparencia) {
    const a = {}, p = b.aparencia;
    ['corPrimaria', 'corSecundaria', 'corDestaque', 'corClara'].forEach((k) => { if (p[k] && /^#[0-9a-fA-F]{6}$/.test(p[k])) a[k] = p[k]; });
    ['fonteTitulos', 'fonteTexto'].forEach((k) => { if (p[k]) a[k] = clean_(p[k], 60).replace(/[^A-Za-z0-9 ]/g, ''); });
    ['logo', 'logoClara', 'brasao', 'brasaoClaro', 'fotoCapa'].forEach((k) => {
      if (p[k + 'DataUrl']) a[k] = salvarImagemPublica_(k, p[k + 'DataUrl']);
      else if (p[k] === '' && k === 'fotoCapa') a[k] = '';
      else if (p[k] === 'padrao') a[k] = CONFIG_PADRAO.aparencia[k];
    });
    setConfig_('aparencia', Object.assign({}, atual.aparencia, a));
    out.aparencia = true;
  }
  if (b.integracoes) {
    const i = {}, p = b.integracoes;
    ['instagramAtivo', 'datajudAtivo', 'astreaAtivo', 'iaAtiva'].forEach((k) => { if (k in p) i[k] = p[k] === true; });
    if ('pagamentosAtivo' in p) i.pagamentosAtivo = p.pagamentosAtivo === true;
    if ('asaasAmbiente' in p) i.asaasAmbiente = p.asaasAmbiente === 'producao' ? 'producao' : 'sandbox';
    if ('instagramQuantidade' in p) i.instagramQuantidade = Math.min(12, Math.max(3, Number(p.instagramQuantidade) || 6));
    limparConfigNoticias_(p, i); // 27_Noticias.gs
    setConfig_('integracoes', Object.assign({}, atual.integracoes, i));
    out.integracoes = true;
  }
  clearPublicCache_();
  return { salvo: out, config: configAdmin_() };
}

function aprovarSite_(b, u) {
  const cfg = getConfig_();
  if (!cfg.siteRascunho) throw publicError_('Não há textos aguardando aprovação.');
  const dec = decidirPublicacao_('site', Object.assign({ id: 'site', titulo: 'Textos do site' }, cfg.siteRascunho), 'publicado', b.justificativa, u);
  setConfig_('site', cfg.siteRascunho);
  setConfig_('siteRascunho', '');
  clearPublicCache_();
  return { revisao: dec.revisao };
}

function configAdmin_() {
  const c = getConfig_();
  return { escritorio: c.escritorio, site: c.site, siteRascunho: c.siteRascunho || null, aparencia: c.aparencia, integracoes: c.integracoes };
}

function listarDossie_(b) {
  let rows = readRows_('dossie');
  if (b.tipo) rows = rows.filter((d) => d.tipo === b.tipo);
  if (b.refId) rows = rows.filter((d) => d.refId === b.refId);
  rows.sort((a, c) => String(c.registradoEm).localeCompare(String(a.registradoEm)));
  return { itens: rows.slice(0, Math.min(500, Number(b.limite) || 200)) };
}

function baixarProva_(b) {
  const d = findById_('dossie', b.id);
  const p = d && (d.provas || []).filter((x) => x.arquivo === b.arquivo)[0];
  if (!p) throw publicError_('Comprovante não encontrado.');
  return { arquivo: arquivoPrivado_(p.arquivo) };
}


// ===== 13_PainelContatos.gs
/**
 * 13_PainelContatos.gs
 * Painel: contatos que procuraram o escritório (CRM da fase antes do contrato).
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function listarAtendimentos_(b) {
  let rows = readRows_('atendimentos');
  if (b.status) rows = rows.filter((a) => a.status === b.status);
  if (b.abertos) rows = rows.filter((a) => FUNIL_ABERTO.indexOf(a.status) !== -1);
  rows.sort((a, c) => (c.urgente - a.urgente) || String(c.criadoEm).localeCompare(String(a.criadoEm)));
  return { itens: rows.slice(0, 500) };
}

function atualizarAtendimento_(b, u) {
  const a = findById_('atendimentos', b.id);
  if (!a) throw publicError_('Atendimento não encontrado.');
  const statusAntes = a.status;
  if (b.status) {
    a.status = oneOf_(b.status, STATUS_ATENDIMENTO, a.status);
    if (a.status !== 'Contato novo' && !a.respondidoEm) a.respondidoEm = agoraISO_();
  }
  if ('notas' in b) a.notas = clean_(b.notas, 4000);
  if ('proximoRetorno' in b) a.proximoRetorno = isDate_(b.proximoRetorno) ? b.proximoRetorno : '';
  if ('retornoNota' in b) a.retornoNota = clean_(b.retornoNota, 300);
  if ('responsavelId' in b) a.responsavelId = clean_(b.responsavelId, 40);
  if ('motivoPerda' in b) a.motivoPerda = clean_(b.motivoPerda, 300);
  if (b.status && b.status !== statusAntes) {
    a.historico = (a.historico || []).concat([itemHistorico_('Anotação', 'Etapa: ' + statusAntes + ' → ' + a.status + (a.status === 'Não contratado' && a.motivoPerda ? ' (' + a.motivoPerda + ')' : '') + '.', u)]);
    if (a.status === 'Contratado' && !a.contratadoEm) a.contratadoEm = agoraISO_();
    if (FUNIL_ABERTO.indexOf(a.status) === -1) a.proximoRetorno = '';
  }
  a.atualizadoEm = agoraISO_();
  writeRow_('atendimentos', a);
  return { item: a };
}

function baixarAnexoAtendimento_(b) {
  const a = findById_('atendimentos', b.id);
  const ax = a && (a.anexos || []).filter((x) => x.arquivo === b.arquivo)[0];
  if (!ax) throw publicError_('Arquivo não encontrado.');
  return { arquivo: arquivoPrivado_(ax.arquivo) };
}

function excluirAtendimento_(b) {
  const a = findById_('atendimentos', b.id);
  if (!a) return {};
  (a.anexos || []).forEach((x) => lixeira_(x.arquivo));
  deleteRow_('atendimentos', a.id);
  return {};
}

function converterAtendimento_(b, u) {
  const a = findById_('atendimentos', b.id);
  if (!a) throw publicError_('Atendimento não encontrado.');
  if (a.clienteId && findById_('clientes', a.clienteId)) throw publicError_('Este atendimento já virou cliente.');
  const email = cleanEmail_(b.email) || a.email;
  if (!email) throw publicError_('Informe o e-mail do cliente. Ele é o login da área do cliente.', 'VALIDATION');
  if (email !== a.email) a.email = email;
  const r = salvarCliente_({ item: { nome: a.nome, email: email, telefone: a.telefone, atendimentoId: a.id }, criarAcesso: true }, u);
  let caso = null;
  if (b.criarCaso) {
    caso = salvarCaso_({ item: { clienteId: r.item.id, titulo: clean_(b.tituloCaso, 200) || a.areaTitulo, area: a.areaTitulo, parteContraria: a.parteContraria, documentoParteContraria: a.documentoParteContraria } }, u).item;
  }
  a.clienteId = r.item.id; a.atualizadoEm = agoraISO_();
  if (b.marcarContratado !== false) { a.status = 'Contratado'; a.contratadoEm = agoraISO_(); a.proximoRetorno = ''; }
  a.historico = (a.historico || []).concat([itemHistorico_('Anotação', 'Acesso à área do cliente criado' + (caso ? ' e caso aberto' : '') + '.', u)]);
  if (!a.respondidoEm) a.respondidoEm = agoraISO_();
  writeRow_('atendimentos', a);
  return { cliente: r.item, senhaTemporaria: r.senhaTemporaria, caso: caso };
}

// ------------------------------------------------------------------ CRM (fase antes do contrato)
// Organiza só quem procurou o escritório. Não há envio em massa nem abordagem de quem não pediu
// (CED, arts. 39 a 47; Prov. 205/2021, art. 3º e anexo): cada contato é feito pelo advogado, um a um.

function itemHistorico_(tipo, texto, u) {
  return { id: novoId_('hi'), em: agoraISO_(), tipo: oneOf_(tipo, TIPOS_HISTORICO, 'Anotação'), texto: clean_(texto, 2000), autorNome: u ? u.nome : '' };
}

function crmNovoContato_(b, u) {
  const d = b.item || {};
  if (d.procurouEscritorio !== true) throw publicError_('Cadastre aqui só quem procurou o escritório (ligação, indicação, visita). Abordar quem não pediu é captação, vedada pela OAB.', 'VALIDATION');
  const nome = clean_(d.nome, 120);
  if (nome.length < 3) throw publicError_('Informe o nome.', 'VALIDATION');
  const email = cleanEmail_(d.email), telefone = cleanPhone_(d.telefone);
  if (!email && !telefone) throw publicError_('Informe e-mail ou telefone.', 'VALIDATION');
  const area = findById_('areas', d.areaId);
  const at = {
    id: novoId_('at'), protocolo: 'AT-' + hojeISO_().replace(/-/g, '') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 5).toUpperCase(),
    criadoEm: agoraISO_(), nome: nome, email: email, telefone: telefone, documento: '', areaId: area ? area.id : '', areaTitulo: area ? area.titulo : 'Outro assunto',
    respostas: [], relato: clean_(d.relato, 4000), parteContraria: clean_(d.parteContraria, 160), documentoParteContraria: digitos_(d.documentoParteContraria).slice(0, 14),
    urgente: d.urgente === true, origemFonte: '', origemMeio: '', origemCampanha: '', origemReferencia: '', origemDeclarada: oneOf_(d.origemDeclarada, ORIGENS, ''),
    consentimentoEm: '', anexos: [], status: 'Contato novo', conflitos: [], notas: '', historico: [itemHistorico_('Anotação', 'Contato cadastrado no painel (' + (clean_(d.canal, 40) || 'outro canal') + ').', u)],
    proximoRetorno: isDate_(d.proximoRetorno) ? d.proximoRetorno : '', retornoNota: clean_(d.retornoNota, 300), responsavelId: u.id, motivoPerda: '', contratadoEm: '',
    canal: oneOf_(d.canal, ['Telefone', 'WhatsApp', 'E-mail', 'Presencial', 'Indicação', 'Outro'], 'Outro'), clienteId: '', respondidoEm: agoraISO_(), atualizadoEm: agoraISO_()
  };
  at.conflitos = verificarConflitos_(at);
  writeRow_('atendimentos', at);
  return { item: at };
}

function crmRegistrar_(b, u) {
  const a = findById_('atendimentos', b.id);
  if (!a) throw publicError_('Contato não encontrado.');
  const texto = clean_(b.texto, 2000);
  if (!texto) throw publicError_('Escreva o que foi conversado.', 'VALIDATION');
  a.historico = (a.historico || []).concat([itemHistorico_(b.tipo, texto, u)]).slice(-200);
  if ('proximoRetorno' in b) a.proximoRetorno = isDate_(b.proximoRetorno) ? b.proximoRetorno : '';
  if ('retornoNota' in b) a.retornoNota = clean_(b.retornoNota, 300);
  if (!a.respondidoEm) a.respondidoEm = agoraISO_();
  a.atualizadoEm = agoraISO_();
  writeRow_('atendimentos', a);
  return { item: a };
}

function crmDocumento_(b, u) {
  const a = findById_('atendimentos', b.id);
  if (!a) throw publicError_('Contato não encontrado.');
  if ((a.anexos || []).length >= 20) throw publicError_('Limite de 20 arquivos por contato.', 'VALIDATION');
  const f = salvarPrivado_(subpasta_(subpasta_(getPrivateFolder_(), 'Atendimentos'), a.protocolo), b.nome, b.dataUrl);
  f.origem = 'escritorio'; f.em = agoraISO_();
  a.anexos = (a.anexos || []).concat([f]);
  a.historico = (a.historico || []).concat([itemHistorico_('Anotação', 'Documento anexado: ' + f.nome, u)]);
  a.atualizadoEm = agoraISO_();
  writeRow_('atendimentos', a);
  return { item: a };
}

function crmRelatorio_(b) {
  const dias = Math.min(730, Math.max(7, Number(b.dias) || 90));
  const desde = somaDias_(hojeISO_(), -dias);
  const ats = readRows_('atendimentos').filter((a) => diaDe_(a.criadoEm) >= desde);
  const etapa = (a) => Math.max(0, STATUS_ATENDIMENTO.indexOf(a.status));
  const linhas = {};
  ats.forEach((a) => {
    const o = a.origemDeclarada || a.origemFonte || (a.canal && a.canal !== 'Site' ? a.canal : '') || 'Não informado';
    const l = linhas[o] = linhas[o] || { origem: o, contatos: 0, consultas: 0, propostas: 0, contratados: 0, naoContratados: 0 };
    l.contatos += 1;
    if (a.status === 'Contratado') { l.contratados += 1; l.consultas += 1; l.propostas += 1; }
    else if (a.status === 'Não contratado') l.naoContratados += 1;
    else { if (etapa(a) >= 1) l.consultas += 1; if (etapa(a) >= 2) l.propostas += 1; }
  });
  const lista = Object.keys(linhas).map((k) => Object.assign(linhas[k], { conversao: linhas[k].contatos ? Math.round(100 * linhas[k].contratados / linhas[k].contatos) : 0 })).sort((x, y) => y.contatos - x.contatos);
  const funil = STATUS_ATENDIMENTO.map((s) => ({ etapa: s, total: ats.filter((a) => a.status === s).length }));
  const motivos = {};
  ats.filter((a) => a.status === 'Não contratado').forEach((a) => { const m = a.motivoPerda || 'Sem motivo informado'; motivos[m] = (motivos[m] || 0) + 1; });
  const tempos = ats.filter((a) => a.respondidoEm && a.canal === 'Site').map((a) => (Date.parse(a.respondidoEm) - Date.parse(a.criadoEm)) / 3600000).filter((x) => x >= 0).sort((x, y) => x - y);
  return {
    dias: dias, total: ats.length, funil: funil, origens: lista,
    motivos: Object.keys(motivos).map((m) => ({ motivo: m, total: motivos[m] })).sort((x, y) => y.total - x.total),
    respostaMedianaHoras: tempos.length ? Math.round(tempos[Math.floor(tempos.length / 2)] * 10) / 10 : null
  };
}


// ===== 14_PainelClientes.gs
/**
 * 14_PainelClientes.gs
 * Painel: cadastro de clientes, acesso à área do cliente e dados para a LGPD.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function salvarCliente_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('clientes', d.id) : null;
  const email = cleanEmail_(d.email);
  if (!email) throw publicError_('Informe o e-mail do cliente (é o login da área do cliente).', 'VALIDATION');
  if (readRows_('clientes').some((c) => c.email === email && (!atual || c.id !== atual.id))) throw publicError_('Já existe cliente com esse e-mail.', 'VALIDATION');
  const c = Object.assign({}, atual || { id: novoId_('cl'), criadoEm: agoraISO_(), ultimoAcesso: '', senhaHash: '', ativo: true }, {
    nome: clean_(d.nome, 160), email: email, telefone: cleanPhone_(d.telefone), documento: digitos_(d.documento).slice(0, 14),
    atendimentoId: clean_(d.atendimentoId || (atual && atual.atendimentoId), 40), observacoes: clean_(d.observacoes, 2000)
  });
  if ('mensalista' in d) c.mensalista = d.mensalista === true;
  if ('valorMensal' in d) c.valorMensal = Math.max(0, Math.round((Number(String(d.valorMensal).replace(',', '.')) || 0) * 100) / 100);
  if ('diaVencimento' in d) c.diaVencimento = Math.min(28, Math.max(1, Number(d.diaVencimento) || 10));
  if ('ativo' in d) c.ativo = d.ativo !== false;
  if (!c.nome) throw publicError_('Informe o nome do cliente.', 'VALIDATION');
  let senhaTemporaria = '';
  if (b.criarAcesso || (!atual && !c.senhaHash)) {
    senhaTemporaria = senhaTemporaria_();
    c.senhaHash = hashPassword_(senhaTemporaria);
  }
  writeRow_('clientes', c);
  if (atual && atual.email !== c.email) novaEpoch_(c.id);
  return { item: publicCliente_(c), senhaTemporaria: senhaTemporaria };
}

function novaSenhaCliente_(b) {
  const c = findById_('clientes', b.id);
  if (!c) throw publicError_('Cliente não encontrado.');
  const s = senhaTemporaria_();
  c.senhaHash = hashPassword_(s);
  writeRow_('clientes', c);
  novaEpoch_(c.id);
  return { senhaTemporaria: s };
}

function listarClientes_() {
  const casos = readRows_('casos');
  return {
    itens: readRows_('clientes').sort((a, b) => String(a.nome).localeCompare(String(b.nome))).map((c) => Object.assign(publicCliente_(c), {
      casos: casos.filter((k) => k.clienteId === c.id).length
    }))
  };
}

function dadosDoCliente_(clienteId) {
  const casos = readRows_('casos').filter((k) => k.clienteId === clienteId);
  const ids = casos.map((k) => k.id);
  const c = findById_('clientes', clienteId);
  return {
    cliente: c ? publicCliente_(c) : null,
    casos: casos.map((k) => { const x = Object.assign({}, k); delete x.observacoesInternas; return x; }),
    andamentos: readRows_('andamentos').filter((a) => ids.indexOf(a.casoId) !== -1 && a.visivel),
    pendencias: readRows_('pendencias').filter((p) => ids.indexOf(p.casoId) !== -1),
    documentos: readRows_('documentos').filter((d) => d.clienteId === clienteId).map((d) => ({ id: d.id, casoId: d.casoId, nome: d.nome, origem: d.origem, criadoEm: d.criadoEm })),
    mensagens: readRows_('mensagens').filter((m) => m.clienteId === clienteId),
    reunioes: readRows_('reunioes').filter((r) => r.clienteId === clienteId),
    termometro: readRows_('termometro').filter((t) => t.clienteId === clienteId),
    propostas: readRows_('propostas').filter((p) => p.clienteId === clienteId && p.status !== 'Rascunho'),
    demandas: readRows_('demandas').filter((d) => d.clienteId === clienteId).sort(ordenarDemandas_).map(demandaParaCliente_),
    cobrancas: readRows_('cobrancas').filter((x) => x.clienteId === clienteId && x.status !== 'DELETED').sort((a, b) => String(b.vencimento).localeCompare(String(a.vencimento))).map(cobrancaParaCliente_)
  };
}

function exportarCliente_(b) {
  const c = findById_('clientes', b.id);
  if (!c) throw publicError_('Cliente não encontrado.');
  return { dados: dadosDoCliente_(c.id), geradoEm: agoraISO_() };
}

function excluirCliente_(b) {
  const c = findById_('clientes', b.id);
  if (!c) return {};
  if (b.confirmacao !== c.email) throw publicError_('Para excluir, digite o e-mail do cliente como confirmação.', 'VALIDATION');
  const casos = readRows_('casos').filter((k) => k.clienteId === c.id);
  const ids = casos.map((k) => k.id);
  readRows_('documentos').filter((d) => d.clienteId === c.id).forEach((d) => { lixeira_(d.arquivo); deleteRow_('documentos', d.id); });
  ['andamentos', 'pendencias'].forEach((ent) => readRows_(ent).filter((x) => ids.indexOf(x.casoId) !== -1).forEach((x) => deleteRow_(ent, x.id)));
  readRows_('cobrancas').filter((x) => x.clienteId === c.id && x.boletoArquivo).forEach((x) => lixeira_(x.boletoArquivo));
  ['mensagens', 'reunioes', 'termometro', 'propostas', 'demandas', 'cobrancas'].forEach((ent) => readRows_(ent).filter((x) => x.clienteId === c.id).forEach((x) => deleteRow_(ent, x.id)));
  casos.forEach((k) => deleteRow_('casos', k.id));
  readRows_('atendimentos').filter((x) => x.clienteId === c.id || x.id === c.atendimentoId).forEach((x) => { (x.anexos || []).forEach((f) => lixeira_(f.arquivo)); deleteRow_('atendimentos', x.id); });
  deleteRow_('clientes', c.id);
  novaEpoch_(c.id);
  return { excluidos: { casos: casos.length } };
}


// ===== 15_PainelCasos.gs
/**
 * 15_PainelCasos.gs
 * Painel: casos, andamentos, pendências, documentos, mensagens, reuniões e propostas.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function salvarCaso_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('casos', d.id) : null;
  const cliente = findById_('clientes', d.clienteId || (atual && atual.clienteId));
  if (!cliente) throw publicError_('Escolha o cliente do caso.', 'VALIDATION');
  const cad = Math.min(90, Math.max(3, Number(d.cadenciaDias) || (atual ? atual.cadenciaDias : 15)));
  const k = Object.assign({}, atual || { id: novoId_('cs'), criadoEm: agoraISO_(), ultimaNoticia: '' }, {
    clienteId: cliente.id, titulo: clean_(d.titulo, 200), numero: clean_(d.numero, 40), area: clean_(d.area, 120), orgao: clean_(d.orgao, 200),
    parteContraria: clean_(d.parteContraria, 200), documentoParteContraria: digitos_(d.documentoParteContraria).slice(0, 14),
    responsavelId: clean_(d.responsavelId, 40) || (atual ? atual.responsavelId : u.id),
    situacao: oneOf_(d.situacao, SITUACOES_CASO, atual ? atual.situacao : 'Em andamento'),
    cadenciaDias: cad, observacoesInternas: clean_(d.observacoesInternas, 4000), atualizadoEm: agoraISO_()
  });
  if (!k.titulo) throw publicError_('Dê um nome ao caso, como "Revisão do contrato social".', 'VALIDATION');
  if (!k.proximaNoticia || (atual && atual.cadenciaDias !== cad)) k.proximaNoticia = somaDias_(k.ultimaNoticia ? diaDe_(k.ultimaNoticia) : hojeISO_(), cad);
  if (d.proximaNoticia && isDate_(d.proximaNoticia)) k.proximaNoticia = d.proximaNoticia;
  writeRow_('casos', k);
  return { item: k };
}

function registrarNoticia_(caso) {
  caso.ultimaNoticia = agoraISO_();
  caso.proximaNoticia = somaDias_(hojeISO_(), caso.cadenciaDias || 15);
  caso.atualizadoEm = agoraISO_();
  writeRow_('casos', caso);
}

function listarCasos_(b) {
  const clientes = readRows_('clientes');
  const nome = (id) => (clientes.filter((c) => c.id === id)[0] || {}).nome || '';
  let rows = readRows_('casos');
  if (b.clienteId) rows = rows.filter((k) => k.clienteId === b.clienteId);
  rows.sort((a, c) => String(a.proximaNoticia).localeCompare(String(c.proximaNoticia)));
  return { itens: rows.map((k) => Object.assign({ clienteNome: nome(k.clienteId), atrasado: k.situacao !== 'Encerrado' && k.proximaNoticia && k.proximaNoticia < hojeISO_() }, k)) };
}

function verCaso_(b) {
  const k = findById_('casos', b.id);
  if (!k) throw publicError_('Caso não encontrado.');
  const cliente = findById_('clientes', k.clienteId);
  const doCaso = (ent) => readRows_(ent).filter((x) => x.casoId === k.id).sort((a, c) => String(c.data || c.criadoEm).localeCompare(String(a.data || a.criadoEm)));
  return {
    caso: k, cliente: cliente ? publicCliente_(cliente) : null,
    andamentos: doCaso('andamentos'), pendencias: doCaso('pendencias'),
    documentos: doCaso('documentos').map((d) => ({ id: d.id, nome: d.nome, origem: d.origem, mime: d.mime, pendenciaId: d.pendenciaId, criadoEm: d.criadoEm })),
    mensagens: doCaso('mensagens').reverse(), termometro: doCaso('termometro')
  };
}

function excluirCaso_(b) {
  const k = findById_('casos', b.id);
  if (!k) return {};
  readRows_('documentos').filter((d) => d.casoId === k.id).forEach((d) => { lixeira_(d.arquivo); deleteRow_('documentos', d.id); });
  ['andamentos', 'pendencias', 'mensagens', 'termometro'].forEach((ent) => readRows_(ent).filter((x) => x.casoId === k.id).forEach((x) => deleteRow_(ent, x.id)));
  deleteRow_('casos', k.id);
  return {};
}

function avisarCliente_(clienteId, assunto, texto) {
  const c = findById_('clientes', clienteId);
  if (!c || !c.email || !c.ativo) return false;
  const cfg = getConfig_();
  const link = cfg.escritorio.siteUrl ? '\n\nAcesse a área do cliente: ' + cfg.escritorio.siteUrl.replace(/\/+$/, '') + '/cliente.html' : '';
  try {
    MailApp.sendEmail({ to: c.email, subject: assunto, body: 'Olá, ' + String(c.nome).split(' ')[0] + '.\n\n' + texto + link + '\n\n' + cfg.escritorio.nome, name: cfg.escritorio.nomeCurto || cfg.escritorio.nome });
    return true;
  } catch (e) { console.error(e); return false; }
}

function salvarAndamento_(b, u) {
  const d = b.item || {};
  const k = findById_('casos', d.casoId);
  if (!k) throw publicError_('Caso não encontrado.');
  const atual = d.id ? findById_('andamentos', d.id) : null;
  const a = Object.assign({}, atual || { id: novoId_('an'), criadoEm: agoraISO_() }, {
    casoId: k.id, data: isDate_(d.data) ? d.data : hojeISO_(), termo: clean_(d.termo, 1000), titulo: clean_(d.titulo, 160),
    explicacao: clean_(d.explicacao, 3000), proximoPasso: clean_(d.proximoPasso, 1000), visivel: d.visivel !== false, autorNome: u.nome
  });
  if (!a.titulo || !a.explicacao) throw publicError_('Escreva o título e a explicação em linguagem simples.', 'VALIDATION');
  writeRow_('andamentos', a);
  let avisado = false;
  if (a.visivel) {
    registrarNoticia_(k);
    if (b.avisar) avisado = avisarCliente_(k.clienteId, 'Novidade no seu caso', 'Há uma atualização no caso "' + k.titulo + '". Por segurança, os detalhes ficam só na área do cliente.');
  }
  return { item: a, avisado: avisado };
}

function excluirSimples_(ent) {
  return (b) => {
    const x = findById_(ent, b.id);
    if (x && x.arquivo) lixeira_(x.arquivo);
    deleteRow_(ent, b.id);
    return {};
  };
}

function salvarPendencia_(b, u) {
  const d = b.item || {};
  const k = findById_('casos', d.casoId);
  if (!k) throw publicError_('Caso não encontrado.');
  const atual = d.id ? findById_('pendencias', d.id) : null;
  const p = Object.assign({}, atual || { id: novoId_('pe'), criadoEm: agoraISO_(), comentarioCliente: '', respostaEm: '' }, {
    casoId: k.id, descricao: clean_(d.descricao, 1000), prazo: isDate_(d.prazo) ? d.prazo : '', status: oneOf_(d.status, STATUS_PENDENCIA, atual ? atual.status : 'Aberta')
  });
  if (!p.descricao) throw publicError_('Descreva o que o cliente precisa fazer.', 'VALIDATION');
  writeRow_('pendencias', p);
  if (!atual && b.avisar) avisarCliente_(k.clienteId, 'O escritório precisa de algo seu', 'Há um pedido novo do escritório no caso "' + k.titulo + '"' + (p.prazo ? ', com prazo até ' + toBR_(p.prazo) : '') + '. Veja na área do cliente.');
  return { item: p };
}

function enviarDocumentoEscritorio_(b, u) {
  const k = findById_('casos', b.casoId);
  if (!k) throw publicError_('Caso não encontrado.');
  const pasta = subpasta_(subpasta_(getPrivateFolder_(), 'Clientes'), k.clienteId);
  const f = salvarPrivado_(pasta, b.nome, b.dataUrl);
  const doc = { id: novoId_('dc'), casoId: k.id, clienteId: k.clienteId, origem: 'escritorio', nome: f.nome, arquivo: f.arquivo, mime: f.mime, pendenciaId: '', criadoEm: agoraISO_() };
  writeRow_('documentos', doc);
  if (b.avisar) avisarCliente_(k.clienteId, 'Documento novo do escritório', 'O escritório disponibilizou um documento no caso "' + k.titulo + '".');
  return { item: { id: doc.id, nome: doc.nome, origem: doc.origem, criadoEm: doc.criadoEm } };
}

function baixarDocumento_(id, clienteId) {
  const d = findById_('documentos', id);
  if (!d || (clienteId && d.clienteId !== clienteId)) throw publicError_('Documento não encontrado.');
  return { arquivo: arquivoPrivado_(d.arquivo) };
}

function mensagemEscritorio_(b, u) {
  const k = findById_('casos', b.casoId);
  if (!k) throw publicError_('Caso não encontrado.');
  const texto = clean_(b.texto, 4000);
  if (!texto) throw publicError_('Escreva a mensagem.', 'VALIDATION');
  const m = { id: novoId_('ms'), casoId: k.id, clienteId: k.clienteId, autor: 'escritorio', autorNome: u.nome, texto: texto, criadoEm: agoraISO_(), lida: false };
  writeRow_('mensagens', m);
  readRows_('mensagens').filter((x) => x.casoId === k.id && x.autor === 'cliente' && !x.lida).forEach((x) => { x.lida = true; writeRow_('mensagens', x); });
  registrarNoticia_(k);
  if (b.avisar) avisarCliente_(k.clienteId, 'Mensagem do escritório', 'Você recebeu uma mensagem do escritório sobre o caso "' + k.titulo + '".');
  return { item: m };
}

function listarSimples_(ent, filtro) {
  return (b) => {
    let rows = readRows_(ent);
    if (filtro) rows = rows.filter((x) => filtro(x, b));
    const clientes = readRows_('clientes');
    rows.sort((a, c) => String(c.criadoEm).localeCompare(String(a.criadoEm)));
    return { itens: rows.slice(0, 500).map((x) => Object.assign({ clienteNome: (clientes.filter((c) => c.id === x.clienteId)[0] || {}).nome || '' }, x)) };
  };
}

function atualizarReuniao_(b) {
  const r = findById_('reunioes', b.id);
  if (!r) throw publicError_('Pedido não encontrado.');
  r.status = oneOf_(b.status, STATUS_REUNIAO, r.status);
  r.resposta = clean_(b.resposta, 1000);
  writeRow_('reunioes', r);
  if (b.avisar && r.resposta) avisarCliente_(r.clienteId, 'Resposta sobre a reunião', 'O escritório respondeu ao seu pedido de reunião. Veja na área do cliente.');
  return { item: r };
}

function tratarTermometro_(b) {
  const t = findById_('termometro', b.id);
  if (!t) throw publicError_('Registro não encontrado.');
  t.tratado = true;
  writeRow_('termometro', t);
  return { item: t };
}

function salvarProposta_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('propostas', d.id) : null;
  if (atual && atual.status !== 'Rascunho' && !b.forcar) throw publicError_('A proposta já foi enviada. Crie uma nova versão para mudar o conteúdo.', 'VALIDATION');
  const cliente = findById_('clientes', d.clienteId);
  if (!cliente) throw publicError_('Escolha o cliente.', 'VALIDATION');
  const lista = (v) => (Array.isArray(v) ? v : String(v || '').split('\n')).map((x) => clean_(x, 300)).filter(Boolean).slice(0, 20);
  const p = Object.assign({}, atual || { id: novoId_('pr'), criadoEm: agoraISO_(), status: 'Rascunho', enviadaEm: '', abertaEm: '', respostaEm: '', comentario: '' }, {
    clienteId: cliente.id, titulo: clean_(d.titulo, 200), escopo: clean_(d.escopo, 4000), etapas: lista(d.etapas), inclui: lista(d.inclui), naoInclui: lista(d.naoInclui),
    honorarios: clean_(d.honorarios, 2000), condicoes: clean_(d.condicoes, 3000), validade: isDate_(d.validade) ? d.validade : ''
  });
  if (!p.titulo || !p.escopo) throw publicError_('Informe título e escopo.', 'VALIDATION');
  writeRow_('propostas', p);
  return { item: p };
}

function enviarProposta_(b) {
  const p = findById_('propostas', b.id);
  if (!p) throw publicError_('Proposta não encontrada.');
  p.status = 'Enviada'; p.enviadaEm = agoraISO_();
  writeRow_('propostas', p);
  const avisado = b.avisar ? avisarCliente_(p.clienteId, 'Proposta do escritório', 'O escritório enviou a proposta "' + p.titulo + '". Ela está na sua área do cliente.') : false;
  return { item: p, avisado: avisado };
}


// ===== 16_PainelUsuarios.gs
/**
 * 16_PainelUsuarios.gs
 * Painel: usuários do escritório e seus papéis.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function salvarUsuario_(b, u) {
  const d = b.item || {};
  if (!d.id) return { item: publicUser_(criarUsuario_(d)) };
  const x = findById_('usuarios', d.id);
  if (!x) throw publicError_('Usuário não encontrado.');
  x.nome = clean_(d.nome, 120) || x.nome;
  x.oab = clean_(d.oab, 60);
  const papel = oneOf_(d.papel, PAPEIS, x.papel);
  if (x.papel === 'admin' && papel !== 'admin' && readRows_('usuarios').filter((y) => y.papel === 'admin' && y.ativo).length <= 1) throw publicError_('O escritório precisa de pelo menos um administrador ativo.', 'VALIDATION');
  if (papel === 'advogado' && !x.oab) throw publicError_('Advogado precisa da inscrição na OAB.', 'VALIDATION');
  x.papel = papel;
  if ('ativo' in d) {
    if (x.id === u.id && d.ativo === false) throw publicError_('Você não pode desativar o próprio usuário.', 'VALIDATION');
    x.ativo = d.ativo !== false;
  }
  if (d.senha) x.senhaHash = hashPassword_(validarSenha_(d.senha));
  writeRow_('usuarios', x);
  if (d.senha || x.ativo === false) novaEpoch_(x.id);
  return { item: publicUser_(x) };
}

function trocarMinhaSenha_(b, u) {
  if (!verifyPassword_(b.atual, u.senhaHash)) throw publicError_('A senha atual não confere.', 'VALIDATION');
  u.senhaHash = hashPassword_(validarSenha_(b.nova));
  writeRow_('usuarios', u);
  novaEpoch_(u.id);
  return { token: criarSessao_('sess_', u.id, SESSION_TTL_SECONDS) };
}


// ===== 17_PainelHoje.gs
/**
 * 17_PainelHoje.gs
 * Painel: tela Hoje, com os gargalos do escritório.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function painelHoje_(b, u) {
  const hoje = hojeISO_();
  const em3 = somaDias_(hoje, 3);
  const ats = readRows_('atendimentos');
  const casos = readRows_('casos').filter((k) => k.situacao !== 'Encerrado');
  const clientes = readRows_('clientes');
  const nomeCli = (id) => (clientes.filter((c) => c.id === id)[0] || {}).nome || '';
  const pend = readRows_('pendencias');
  const msgs = readRows_('mensagens').filter((m) => m.autor === 'cliente' && !m.lida);
  const limite24 = new Date(Date.now() - 24 * 3600000).toISOString();
  const cfg = getConfig_();
  const aguardando = ['areas', 'equipe', 'conteudos'].reduce((n, ent) => n + readRows_(ent).filter((x) => x.status === 'aguardando').length, 0) + (cfg.siteRascunho ? 1 : 0);
  const desde = somaDias_(hoje, -90);
  const origens = {};
  ats.filter((a) => diaDe_(a.criadoEm) >= desde).forEach((a) => {
    const o = a.origemDeclarada || a.origemFonte || 'Não informado';
    origens[o] = origens[o] || { origem: o, atendimentos: 0, clientes: 0 };
    origens[o].atendimentos += 1;
    if (a.status === 'Contratado') origens[o].clientes += 1;
  });
  const alertas = [];
  if (!cfg.escritorio.registroOab) alertas.push('Preencha o registro na OAB do escritório em Escritório > Dados. Ele é obrigatório no rodapé (Código de Ética, art. 44).');
  if (!cfg.escritorio.email) alertas.push('Preencha o e-mail do escritório para receber os avisos.');
  if (readRows_('equipe').some((e) => e.status === 'publicado' && /advogad/i.test(e.funcao) && !e.oab)) alertas.push('Há advogado na equipe sem a inscrição na OAB. Complete em Site > Equipe.');
  if (u.papel !== 'equipe' && !u.oab && u.papel === 'advogado') alertas.push('Seu usuário está sem inscrição na OAB.');
  return {
    hoje: hoje,
    alertas: alertas,
    atendimentosNovos: ats.filter((a) => a.status === 'Contato novo').map((a) => ({ id: a.id, protocolo: a.protocolo, nome: a.nome, areaTitulo: a.areaTitulo, urgente: a.urgente, criadoEm: a.criadoEm, conflitos: (a.conflitos || []).length, semResposta24h: a.criadoEm < limite24 })),
    conflitos: ats.filter((a) => (a.conflitos || []).length && FUNIL_ABERTO.indexOf(a.status) !== -1).map((a) => ({ id: a.id, protocolo: a.protocolo, nome: a.nome, conflitos: a.conflitos })),
    casosAtrasados: casos.filter((k) => k.proximaNoticia && k.proximaNoticia < hoje).map((k) => ({ id: k.id, titulo: k.titulo, clienteNome: nomeCli(k.clienteId), proximaNoticia: k.proximaNoticia })),
    casosEmBreve: casos.filter((k) => k.proximaNoticia && k.proximaNoticia >= hoje && k.proximaNoticia <= em3).map((k) => ({ id: k.id, titulo: k.titulo, clienteNome: nomeCli(k.clienteId), proximaNoticia: k.proximaNoticia })),
    retornos: ats.filter((a) => a.proximoRetorno && a.proximoRetorno <= hoje && FUNIL_ABERTO.indexOf(a.status) !== -1).map((a) => ({ id: a.id, nome: a.nome, status: a.status, proximoRetorno: a.proximoRetorno, retornoNota: a.retornoNota, atrasado: a.proximoRetorno < hoje })),
    pendenciasVencidas: pend.filter((p) => p.status === 'Aberta' && p.prazo && p.prazo < hoje).map((p) => ({ id: p.id, casoId: p.casoId, descricao: p.descricao, prazo: p.prazo })),
    pendenciasRecebidas: pend.filter((p) => p.status === 'Enviada pelo cliente').map((p) => ({ id: p.id, casoId: p.casoId, descricao: p.descricao, respostaEm: p.respostaEm })),
    mensagensNaoLidas: msgs.map((m) => ({ id: m.id, casoId: m.casoId, clienteNome: nomeCli(m.clienteId), texto: String(m.texto).slice(0, 140), criadoEm: m.criadoEm })),
    reunioesPedidas: readRows_('reunioes').filter((r) => r.status === 'Pedida').map((r) => ({ id: r.id, clienteNome: nomeCli(r.clienteId), assunto: r.assunto, criadoEm: r.criadoEm })),
    notasBaixas: readRows_('termometro').filter((t) => t.nota <= 2 && !t.tratado).map((t) => ({ id: t.id, casoId: t.casoId, clienteNome: nomeCli(t.clienteId), nota: t.nota, comentario: t.comentario })),
    propostas: readRows_('propostas').filter((p) => (p.status === 'Enviada' && !p.abertaEm && p.enviadaEm < new Date(Date.now() - 3 * 86400000).toISOString()) || p.status === 'Com dúvidas').map((p) => ({ id: p.id, titulo: p.titulo, clienteNome: nomeCli(p.clienteId), status: p.status, abertaEm: p.abertaEm })),
    demandasNovas: readRows_('demandas').filter((d) => d.status === 'Nova').sort(ordenarDemandas_).map((d) => ({ id: d.id, titulo: d.titulo, prioridade: d.prioridade, clienteNome: nomeCli(d.clienteId), criadoEm: d.criadoEm })),
    demandasAtrasadas: readRows_('demandas').filter((d) => d.prazo && d.prazo < hoje && STATUS_DEMANDA_ABERTA.indexOf(d.status) !== -1).map((d) => ({ id: d.id, titulo: d.titulo, prioridade: d.prioridade, clienteNome: nomeCli(d.clienteId), prazo: d.prazo })),
    cobrancasVencidas: readRows_('cobrancas').filter((x) => statusCobranca_(x) === 'OVERDUE').map((x) => ({ id: x.id, descricao: x.descricao, valor: Number(x.valor) || 0, vencimento: x.vencimento, clienteNome: nomeCli(x.clienteId) })),
    aguardandoAprovacao: aguardando,
    origens: Object.keys(origens).map((k) => origens[k]).sort((a, c) => c.atendimentos - a.atendimentos),
    totais: { clientes: clientes.length, casosAtivos: casos.length, atendimentos90d: ats.filter((a) => diaDe_(a.criadoEm) >= desde).length }
  };
}


// ===== 18_AreaDoCliente.gs
/**
 * 18_AreaDoCliente.gs
 * Área do cliente (Meu Processo): o que o cliente vê e pode fazer.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function casoDoCliente_(casoId, c) {
  const k = findById_('casos', casoId);
  if (!k || k.clienteId !== c.id) throw publicError_('Caso não encontrado.');
  return k;
}

function clienteInicio_(b, c) {
  const d = dadosDoCliente_(c.id);
  // Anotações internas e códigos do Asaas não aparecem para o cliente.
  if (d.cliente) { delete d.cliente.observacoes; delete d.cliente.asaasId; delete d.cliente.assinaturaId; delete d.cliente.atendimentoId; }
  const limite = somaDias_(hojeISO_(), -30);
  d.casos.forEach((k) => {
    const ultimo = d.termometro.filter((t) => t.casoId === k.id).map((t) => diaDe_(t.criadoEm)).sort().pop();
    k.pedirTermometro = k.situacao !== 'Encerrado' && d.andamentos.some((a) => a.casoId === k.id) && (!ultimo || ultimo < limite);
  });
  const cfg = getConfig_();
  d.escritorio = { nome: cfg.escritorio.nome, telefone: cfg.escritorio.telefone, whatsapp: cfg.escritorio.whatsapp, email: cfg.escritorio.email, horario: cfg.escritorio.horario };
  d.termometro = d.termometro.map((t) => ({ casoId: t.casoId, nota: t.nota, criadoEm: t.criadoEm }));
  return d;
}

function clienteMensagem_(b, c) {
  const k = casoDoCliente_(b.casoId, c);
  const texto = clean_(b.texto, 3000);
  if (!texto) throw publicError_('Escreva a mensagem.', 'VALIDATION');
  limiteDiario_('msg_' + c.id, MAX_CLIENT_MESSAGES_PER_DAY, 'Você atingiu o limite de mensagens de hoje. Se for urgente, ligue para o escritório.');
  const m = { id: novoId_('ms'), casoId: k.id, clienteId: c.id, autor: 'cliente', autorNome: c.nome, texto: texto, criadoEm: agoraISO_(), lida: false };
  writeRow_('mensagens', m);
  avisarEscritorio_('Mensagem nova de cliente', 'Um cliente enviou mensagem pela área do cliente. Abra o painel para ler.');
  return { item: m };
}

function clienteUpload_(b, c) {
  const k = casoDoCliente_(b.casoId, c);
  limiteDiario_('up_' + c.id, MAX_CLIENT_UPLOADS_PER_DAY, 'Você atingiu o limite de envios de hoje.');
  let p = null;
  if (b.pendenciaId) {
    p = findById_('pendencias', b.pendenciaId);
    if (!p || p.casoId !== k.id) throw publicError_('Pedido não encontrado.');
  }
  const f = salvarPrivado_(subpasta_(subpasta_(getPrivateFolder_(), 'Clientes'), c.id), b.nome, b.dataUrl);
  const doc = { id: novoId_('dc'), casoId: k.id, clienteId: c.id, origem: 'cliente', nome: f.nome, arquivo: f.arquivo, mime: f.mime, pendenciaId: p ? p.id : '', criadoEm: agoraISO_() };
  writeRow_('documentos', doc);
  if (p) {
    p.status = 'Enviada pelo cliente'; p.respostaEm = agoraISO_();
    if (b.comentario) p.comentarioCliente = clean_(b.comentario, 1000);
    writeRow_('pendencias', p);
  }
  avisarEscritorio_('Documento enviado por cliente', 'Um cliente enviou um documento pela área do cliente. Abra o painel para ver.');
  return { item: { id: doc.id, nome: doc.nome, origem: doc.origem, casoId: doc.casoId, criadoEm: doc.criadoEm } };
}

function clienteResponderPendencia_(b, c) {
  const p = findById_('pendencias', b.id);
  if (!p) throw publicError_('Pedido não encontrado.');
  casoDoCliente_(p.casoId, c);
  p.comentarioCliente = clean_(b.comentario, 1000);
  if (!p.comentarioCliente) throw publicError_('Escreva sua resposta.', 'VALIDATION');
  p.status = 'Enviada pelo cliente'; p.respostaEm = agoraISO_();
  writeRow_('pendencias', p);
  avisarEscritorio_('Cliente respondeu um pedido', 'Um cliente respondeu a um pedido do escritório. Abra o painel para ver.');
  return { item: p };
}

function clienteReuniao_(b, c) {
  if (b.casoId) casoDoCliente_(b.casoId, c);
  const assunto = clean_(b.assunto, 500);
  if (!assunto) throw publicError_('Conte o assunto da reunião.', 'VALIDATION');
  limiteDiario_('reu_' + c.id, 3, 'Você já pediu reuniões hoje. O escritório vai responder.');
  const r = { id: novoId_('re'), clienteId: c.id, casoId: clean_(b.casoId, 40), assunto: assunto, formato: oneOf_(b.formato, ['Presencial', 'Vídeo', 'Telefone'], 'Vídeo'), preferencia: clean_(b.preferencia, 300), status: 'Pedida', resposta: '', criadoEm: agoraISO_() };
  writeRow_('reunioes', r);
  avisarEscritorio_('Pedido de reunião', 'Um cliente pediu uma reunião pela área do cliente. Abra o painel para responder.');
  return { item: r };
}

function clienteTermometro_(b, c) {
  const k = casoDoCliente_(b.casoId, c);
  const nota = Math.round(Number(b.nota));
  if (!(nota >= 1 && nota <= 5)) throw publicError_('Escolha uma nota de 1 a 5.', 'VALIDATION');
  const limite = somaDias_(hojeISO_(), -30);
  if (readRows_('termometro').some((t) => t.casoId === k.id && diaDe_(t.criadoEm) >= limite)) throw publicError_('Obrigado. Você já respondeu este mês.', 'VALIDATION');
  const t = { id: novoId_('tm'), clienteId: c.id, casoId: k.id, nota: nota, comentario: clean_(b.comentario, 1000), tratado: nota > 2, criadoEm: agoraISO_() };
  writeRow_('termometro', t);
  if (nota <= 2) avisarEscritorio_('Cliente pouco satisfeito', 'Um cliente deu nota ' + nota + ' de 5 no termômetro. Vale um contato. Abra o painel.');
  return { ok: true };
}

function propostaDoCliente_(id, c) {
  const p = findById_('propostas', id);
  if (!p || p.clienteId !== c.id || p.status === 'Rascunho') throw publicError_('Proposta não encontrada.');
  return p;
}

function clientePropostaAbrir_(b, c) {
  const p = propostaDoCliente_(b.id, c);
  if (!p.abertaEm) { p.abertaEm = agoraISO_(); writeRow_('propostas', p); }
  return { item: p };
}

function clientePropostaResponder_(b, c) {
  const p = propostaDoCliente_(b.id, c);
  if (['Aceita', 'Recusada'].indexOf(p.status) !== -1) throw publicError_('Esta proposta já foi respondida.');
  p.status = oneOf_(b.resposta, ['Aceita', 'Com dúvidas', 'Recusada'], '');
  if (!p.status) throw publicError_('Escolha uma resposta.', 'VALIDATION');
  p.comentario = clean_(b.comentario, 2000);
  p.respostaEm = agoraISO_();
  writeRow_('propostas', p);
  avisarEscritorio_('Resposta a proposta', 'Um cliente respondeu a uma proposta (' + p.status + '). Abra o painel para ver.');
  return { item: p };
}

function clienteSenha_(b, c) {
  if (!verifyPassword_(b.atual, c.senhaHash)) throw publicError_('A senha atual não confere.', 'VALIDATION');
  c.senhaHash = hashPassword_(validarSenha_(b.nova));
  writeRow_('clientes', c);
  novaEpoch_(c.id);
  return { token: criarSessao_('csess_', c.id, CLIENT_SESSION_TTL_SECONDS) };
}


// ===== 19_Integracoes.gs
/**
 * 19_Integracoes.gs
 * Base comum das integrações opcionais: chaves guardadas no servidor e chamadas HTTP.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

const CHAVES_SECRETAS = ['ASTREA_CLIENT_ID', 'ASTREA_CLIENT_SECRET', 'DATAJUD_KEY', 'ANTHROPIC_KEY', 'IG_TOKEN', 'ASAAS_KEY'];

function statusIntegracoes_() {
  const p = props_();
  const tem = {};
  CHAVES_SECRETAS.concat(['ASTREA_REFRESH']).forEach((k) => { tem[k] = !!p.getProperty(k); });
  return { chaves: tem, config: getConfig_().integracoes, instagramAtualizadoEm: p.getProperty('IG_ATUALIZADO') || '', fontesNoticias: catalogoNoticias_() };
}

function salvarChave_(b) {
  const nome = String(b.nome || '');
  if (CHAVES_SECRETAS.indexOf(nome) === -1) throw publicError_('Chave desconhecida.');
  const valor = String(b.valor || '').trim();
  if (valor.length > 2000) throw publicError_('Valor grande demais.');
  if (valor) props_().setProperty(nome, valor); else props_().deleteProperty(nome);
  if (nome.indexOf('ASTREA') === 0) { props_().deleteProperty('ASTREA_REFRESH'); cache_().remove('astrea_access'); }
  if (nome === 'IG_TOKEN') props_().setProperty('IG_TOKEN_EM', agoraISO_());
  return statusIntegracoes_();
}

function http_(url, opcoes) {
  const r = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true }, opcoes || {}));
  const texto = r.getContentText();
  let json = null;
  try { json = JSON.parse(texto); } catch (e) { /* resposta não JSON */ }
  return { code: r.getResponseCode(), json: json, texto: texto };
}

function formulario_(obj) {
  return Object.keys(obj).map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(obj[k])).join('&');
}


// ===== 20_Astrea.gs
/**
 * 20_Astrea.gs
 * Integração com o Astrea (Aurum), só leitura, com autorização por código de dispositivo.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

// ---- Astrea (Aurum): API oficial de leitura, autorização "device code" (OAuth 2.0)

const ASTREA_BASE = 'https://api.astrea.net.br';
const ASTREA_ESCOPOS = 'lawsuit:read calendar:read historical:read';

function astreaCredenciais_() {
  const id = props_().getProperty('ASTREA_CLIENT_ID'), segredo = props_().getProperty('ASTREA_CLIENT_SECRET');
  if (!id || !segredo) throw publicError_('Cole antes o Client ID e o Client Secret gerados no Astrea (Integrações > Astrea).', 'CONFIG');
  return { client_id: id, client_secret: segredo };
}

function astreaErro_(r) {
  const cod = r.json && (r.json.code || r.json.error);
  if (cod === 'API_NOT_SUBSCRIBED') return publicError_('O Astrea ainda não liberou a API para este escritório. O administrador do Astrea pede a liberação no chat de suporte.', 'ASTREA');
  return publicError_('O Astrea recusou o pedido' + (cod ? ' (' + cod + ')' : '') + '.', 'ASTREA');
}

function astreaIniciar_() {
  const cred = astreaCredenciais_();
  const r = http_(ASTREA_BASE + '/auth/device', { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: formulario_(Object.assign({ scope: ASTREA_ESCOPOS }, cred)) });
  if (r.code !== 200 || !r.json || !r.json.device_code) throw astreaErro_(r);
  cache_().put('astrea_device', r.json.device_code, Math.min(600, Number(r.json.expires_in) || 600));
  return { codigo: r.json.user_code, link: r.json.verification_uri_complete || r.json.verification_uri, expiraEm: r.json.expires_in, intervalo: r.json.interval || 5 };
}

function astreaGuardarTokens_(j) {
  if (j.refresh_token) props_().setProperty('ASTREA_REFRESH', j.refresh_token);
  if (j.access_token) cache_().put('astrea_access', j.access_token, Math.max(60, Math.min(540, (Number(j.expires_in) || 600) - 60)));
}

function astreaConcluir_() {
  const cred = astreaCredenciais_();
  const device = cache_().get('astrea_device');
  if (!device) throw publicError_('O código expirou. Clique em "Conectar Astrea" de novo.', 'ASTREA');
  const r = http_(ASTREA_BASE + '/token', { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: formulario_(Object.assign({ grant_type: 'urn:ietf:params:oauth:grant-type:device_code', device_code: device }, cred)) });
  const cod = r.json && (r.json.code || r.json.error);
  if (cod === 'authorization_pending' || cod === 'slow_down') return { pendente: true };
  if (r.code !== 200 || !r.json || !r.json.access_token) throw astreaErro_(r);
  astreaGuardarTokens_(r.json);
  cache_().remove('astrea_device');
  return { conectado: true };
}

function astreaToken_() {
  const em = cache_().get('astrea_access');
  if (em) return em;
  const refresh = props_().getProperty('ASTREA_REFRESH');
  if (!refresh) throw publicError_('Conecte o Astrea primeiro (Integrações).', 'CONFIG');
  const r = http_(ASTREA_BASE + '/token', { method: 'post', contentType: 'application/x-www-form-urlencoded', payload: formulario_(Object.assign({ grant_type: 'refresh_token', refresh_token: refresh }, astreaCredenciais_())) });
  if (r.code !== 200 || !r.json || !r.json.access_token) {
    props_().deleteProperty('ASTREA_REFRESH');
    throw publicError_('A conexão com o Astrea expirou. Conecte de novo em Integrações.', 'ASTREA');
  }
  astreaGuardarTokens_(r.json);
  return r.json.access_token;
}

function astreaPost_(caminho, corpo) {
  const r = http_(ASTREA_BASE + caminho, { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + astreaToken_() }, payload: JSON.stringify(corpo || {}) });
  if (r.code !== 200 || !r.json) throw astreaErro_(r);
  return r.json;
}

function astreaProcessos_(b) {
  const corpo = { limit: 100 };
  if (b.cursor) corpo.cursor = String(b.cursor);
  const j = astreaPost_('/v1/api/lawsuits/query', corpo);
  const vinculados = {};
  readRows_('casos').forEach((k) => { if (k.astreaId) vinculados[k.astreaId] = k.id; });
  return {
    itens: (j.items || []).map((p) => ({ id: String(p.id), numero: p.lawsuitNumber || '', titulo: p.title || '', orgao: p.court || '', clientes: (p.customers || []).map((x) => x.name).join(', '), ultimoAndamento: p.lastMovementDate || '', situacao: p.status || '', casoId: vinculados[String(p.id)] || '' })),
    proximo: j.nextCursor || ''
  };
}

function astreaVincular_(b) {
  const k = findById_('casos', b.casoId);
  if (!k) throw publicError_('Caso não encontrado.');
  k.astreaId = clean_(b.astreaId, 60);
  if (b.numero && !k.numero) k.numero = clean_(b.numero, 40);
  k.atualizadoEm = agoraISO_();
  writeRow_('casos', k);
  return { item: k };
}

function rascunhoImportado_(k, origem, externoId, data, termo, existentes) {
  if (existentes[externoId]) return null;
  const sug = Tradutor.sugerir(termo) || {};
  const a = {
    id: novoId_('an'), casoId: k.id, data: isDate_(data) ? data : hojeISO_(), termo: clean_(termo, 1000),
    titulo: sug.titulo || 'Andamento importado', explicacao: sug.texto || '', proximoPasso: sug.proximo || '',
    visivel: false, autorNome: origem, origem: origem, externoId: externoId, criadoEm: agoraISO_()
  };
  writeRow_('andamentos', a);
  existentes[externoId] = true;
  return a;
}

function idsExternos_(casoId) {
  const m = {};
  readRows_('andamentos').forEach((a) => { if (a.casoId === casoId && a.externoId) m[a.externoId] = true; });
  return m;
}

function astreaImportar_(b) {
  const k = findById_('casos', b.casoId);
  if (!k || !k.astreaId) throw publicError_('Vincule o caso a um processo do Astrea antes.', 'VALIDATION');
  const inicio = k.ultimaImportacao ? somaDias_(diaDe_(k.ultimaImportacao), -2) : somaDias_(hojeISO_(), -90);
  const existentes = idsExternos_(k.id);
  const novos = [];
  let cursor = '';
  for (let pagina = 0; pagina < 5; pagina++) {
    const corpo = { beginDate: inicio, endDate: hojeISO_(), order: 'date', limit: 100 };
    if (cursor) corpo.cursor = cursor;
    const j = astreaPost_('/v1/api/lawsuits/' + encodeURIComponent(k.astreaId) + '/historicals/query', corpo);
    (j.items || []).forEach((h) => {
      const a = rascunhoImportado_(k, 'Astrea', 'astrea:' + h.id, String(h.date || '').slice(0, 10), h.description || h.type || '', existentes);
      if (a) novos.push(a);
    });
    cursor = j.nextCursor || '';
    if (!cursor) break;
  }
  k.ultimaImportacao = agoraISO_();
  writeRow_('casos', k);
  return { importados: novos.length, itens: novos };
}


// ===== 21_DataJud.gs
/**
 * 21_DataJud.gs
 * Integração com o DataJud do CNJ (API pública) para importar andamentos.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

// ---- DataJud (CNJ): API pública dos tribunais, chave gratuita divulgada pelo CNJ

const UF_TR = ['', 'ac', 'al', 'ap', 'am', 'ba', 'ce', 'dft', 'es', 'go', 'ma', 'mt', 'ms', 'mg', 'pa', 'pb', 'pr', 'pe', 'pi', 'rj', 'rn', 'rs', 'ro', 'rr', 'sc', 'se', 'sp', 'to'];

function aliasDataJud_(numero) {
  const n = digitos_(numero);
  if (n.length !== 20) throw publicError_('O número do processo precisa ter 20 dígitos (padrão CNJ).', 'VALIDATION');
  const j = n.charAt(13), tr = Number(n.substr(14, 2));
  if (j === '8' && UF_TR[tr]) return { numero: n, alias: 'tj' + UF_TR[tr] };
  if (j === '5') return { numero: n, alias: tr === 0 ? 'tst' : 'trt' + tr };
  if (j === '4' && tr >= 1 && tr <= 6) return { numero: n, alias: 'trf' + tr };
  if (j === '3') return { numero: n, alias: 'stj' };
  if (j === '6' && UF_TR[tr]) return { numero: n, alias: 'tre-' + (tr === 7 ? 'df' : UF_TR[tr]) };
  throw publicError_('Este tribunal ainda não está na busca automática. Lance o andamento à mão.', 'VALIDATION');
}

function datajudConsultar_(numero) {
  const chave = props_().getProperty('DATAJUD_KEY');
  if (!chave) throw publicError_('Cole antes a chave pública do DataJud (Integrações).', 'CONFIG');
  const a = aliasDataJud_(numero);
  const r = http_('https://api-publica.datajud.cnj.jus.br/api_publica_' + a.alias + '/_search', {
    method: 'post', contentType: 'application/json', headers: { Authorization: 'APIKey ' + chave },
    payload: JSON.stringify({ query: { match: { numeroProcesso: a.numero } } })
  });
  if (r.code === 401 || r.code === 403) throw publicError_('O CNJ recusou a chave. Confira se é a chave pública atual do DataJud.', 'DATAJUD');
  if (r.code !== 200 || !r.json) throw publicError_('O DataJud não respondeu agora. Tente mais tarde.', 'DATAJUD');
  const hits = (r.json.hits && r.json.hits.hits) || [];
  if (!hits.length) return { encontrado: false, tribunal: a.alias.toUpperCase(), movimentos: [] };
  const src = hits[0]._source || {};
  const movs = [];
  hits.forEach((h) => ((h._source || {}).movimentos || []).forEach((m) => movs.push({ nome: m.nome || '', data: String(m.dataHora || ''), complemento: (m.complementosTabelados || []).map((c) => c.nome || c.descricao || '').filter(Boolean).join(', ') })));
  movs.sort((x, y) => y.data.localeCompare(x.data));
  return { encontrado: true, tribunal: a.alias.toUpperCase(), classe: (src.classe || {}).nome || '', orgao: (src.orgaoJulgador || {}).nome || '', movimentos: movs };
}

function datajudBuscar_(b) {
  const r = datajudConsultar_(b.numero);
  r.movimentos = r.movimentos.slice(0, 40);
  return r;
}

function datajudImportar_(b) {
  const k = findById_('casos', b.casoId);
  if (!k || !k.numero) throw publicError_('Preencha o número do processo no caso antes.', 'VALIDATION');
  const r = datajudConsultar_(k.numero);
  const existentes = idsExternos_(k.id);
  const desde = k.ultimaImportacao ? somaDias_(diaDe_(k.ultimaImportacao), -2) : somaDias_(hojeISO_(), -90);
  const novos = [];
  r.movimentos.filter((m) => m.data.slice(0, 10) >= desde).slice(0, 60).forEach((m) => {
    const termo = m.nome + (m.complemento ? ' (' + m.complemento + ')' : '');
    const a = rascunhoImportado_(k, 'CNJ', 'cnj:' + sha256_(m.data + '|' + termo).slice(0, 24), m.data.slice(0, 10), termo, existentes);
    if (a) novos.push(a);
  });
  if (!k.orgao && r.orgao) k.orgao = r.orgao;
  k.ultimaImportacao = agoraISO_();
  writeRow_('casos', k);
  return { importados: novos.length, encontrado: r.encontrado, itens: novos };
}


// ===== 22_Claude.gs
/**
 * 22_Claude.gs
 * Integração com o Claude (Anthropic) para sugerir explicações de andamentos, sempre revisadas por advogado.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

// ---- Claude (Anthropic): rascunhos em linguagem simples, sempre revisados por advogado

const IA_MODELO = 'claude-opus-5-5';

function anonimizar_(t) {
  return String(t || '')
    .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, '[CPF]')
    .replace(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g, '[CNPJ]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-mail]')
    .replace(/\(?\d{2}\)?\s?9?\d{4}-?\d{4}\b/g, '[telefone]');
}

function chamarClaude_(sistema, texto, schema) {
  if (!getConfig_().integracoes.iaAtiva) throw publicError_('A ajuda da IA está desligada. Ligue em Integrações.', 'CONFIG');
  const chave = props_().getProperty('ANTHROPIC_KEY');
  if (!chave) throw publicError_('Cole antes a chave da API da Anthropic (Integrações).', 'CONFIG');
  limiteDiario_('ia', 200, 'Limite diário de uso da IA atingido.');
  const corpo = {
    model: IA_MODELO, max_tokens: 4000, system: sistema, fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: schema } },
    messages: [{ role: 'user', content: anonimizar_(texto) }]
  };
  const r = http_('https://api.anthropic.com/v1/messages', {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(corpo),
    headers: { 'x-api-key': chave, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' }
  });
  if (r.code === 401) throw publicError_('A Anthropic recusou a chave. Confira em Integrações.', 'IA');
  if (r.code !== 200 || !r.json) throw publicError_('A IA não respondeu agora. Escreva à mão ou tente mais tarde.', 'IA');
  if (r.json.stop_reason === 'refusal') throw publicError_('A IA não quis responder a este texto. Escreva à mão.', 'IA');
  const bloco = (r.json.content || []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  try { return JSON.parse(bloco); } catch (e) { throw publicError_('A IA respondeu fora do formato. Tente de novo.', 'IA'); }
}

function iaAndamento_(b) {
  const termo = clean_(b.termo, 2000);
  if (!termo) throw publicError_('Cole o andamento técnico.', 'VALIDATION');
  const sistema = 'Você ajuda um escritório de advocacia brasileiro a explicar andamentos processuais a clientes leigos. ' +
    'Escreva em português do Brasil, frases curtas, sem juridiquês. Não prometa resultado, não estime chances, não dê prazos que o texto não traga. ' +
    'Se o andamento não for claro, diga que o advogado vai explicar. O texto será revisado por um advogado antes de ir ao cliente.';
  const schema = { type: 'object', additionalProperties: false, required: ['titulo', 'explicacao', 'proximoPasso'], properties: {
    titulo: { type: 'string', description: 'Até 8 palavras' }, explicacao: { type: 'string', description: 'Até 3 frases simples' }, proximoPasso: { type: 'string', description: 'O que acontece agora, 1 frase' } } };
  const j = chamarClaude_(sistema, 'Andamento técnico: ' + termo, schema);
  return { sugestao: { titulo: clean_(j.titulo, 160), explicacao: clean_(j.explicacao, 3000), proximoPasso: clean_(j.proximoPasso, 1000) } };
}

function iaTestar_() {
  const j = chamarClaude_('Responda apenas com o JSON pedido.', 'Responda ok.', { type: 'object', additionalProperties: false, required: ['ok'], properties: { ok: { type: 'string' } } });
  return { funcionando: !!j };
}


// ===== 23_Instagram.gs
/**
 * 23_Instagram.gs
 * Integração com o Instagram: só o feed do próprio perfil, filtrado pelo Revisor Ético.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

// ---- Instagram (API oficial com login do Instagram): só o feed do próprio perfil profissional

function instagramAtualizar_() {
  const token = props_().getProperty('IG_TOKEN');
  if (!token) throw publicError_('Cole antes o token do Instagram (Integrações).', 'CONFIG');
  const desde = props_().getProperty('IG_TOKEN_EM') || '';
  let tk = token;
  if (!desde || desde < new Date(Date.now() - 20 * 86400000).toISOString()) {
    const rr = http_('https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=' + encodeURIComponent(token));
    if (rr.code === 200 && rr.json && rr.json.access_token) { tk = rr.json.access_token; props_().setProperty('IG_TOKEN', tk); props_().setProperty('IG_TOKEN_EM', agoraISO_()); }
  }
  const r = http_('https://graph.instagram.com/me/media?fields=id,caption,media_type,media_url,thumbnail_url,permalink,timestamp&limit=24&access_token=' + encodeURIComponent(tk));
  if (r.code !== 200 || !r.json) throw publicError_('O Instagram recusou o token. Gere um novo e cole em Integrações.', 'INSTAGRAM');
  let ocultos = 0;
  const posts = (r.json.data || []).filter((m) => {
    const rev = Revisor.analisar(m.caption || '', { tipo: 'post' });
    if (rev.situacao === 'bloqueado') { ocultos += 1; return false; }
    return /^https:\/\//.test(String(m.permalink || ''));
  }).map((m) => ({ id: m.id, legenda: clean_(m.caption, 600), imagem: m.media_type === 'VIDEO' ? (m.thumbnail_url || '') : (m.media_url || ''), link: m.permalink, data: diaDe_(m.timestamp), video: m.media_type === 'VIDEO' }))
    .filter((m) => m.imagem);
  setConfig_('instagramPosts', posts);
  props_().setProperty('IG_ATUALIZADO', agoraISO_());
  clearPublicCache_();
  return { mostrados: posts.length, ocultos: ocultos };
}

function postsInstagramPublicos_(cfg) {
  const posts = Array.isArray(cfg.instagramPosts) ? cfg.instagramPosts : [];
  return posts.slice(0, cfg.integracoes.instagramQuantidade || 6);
}


// ===== 24_ResumoBackup.gs
/**
 * 24_ResumoBackup.gs
 * Resumo diário por e-mail e cópia de segurança dos dados.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

function ativarResumoDiario() {
  ScriptApp.getProjectTriggers().filter((t) => t.getHandlerFunction() === 'resumoDiario').forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('resumoDiario').timeBased().everyDays(1).atHour(7).create();
  try { SpreadsheetApp.getUi().alert('Pronto. Todo dia, por volta das 7h, o escritório recebe por e-mail o resumo do que está parado.'); } catch (e) { /* sem interface */ }
}

function resumoDiario() {
  const cfg = getConfig_();
  if (cfg.integracoes.instagramAtivo && props_().getProperty('IG_TOKEN')) { try { instagramAtualizar_(); } catch (e) { console.error(e); } }
  if (pagamentosProntos_()) { try { cobrancasSincronizar_({}); } catch (e) { console.error(e); } }
  const h = painelHoje_({}, { id: 'sistema', papel: 'admin', oab: 'sistema' });
  const linhas = [
    ['Contatos novos', h.atendimentosNovos.length], ['Retornos combinados para hoje ou atrasados', h.retornos.length], ['Possíveis conflitos de interesse', h.conflitos.length],
    ['Clientes sem notícia no prazo', h.casosAtrasados.length], ['Clientes a atualizar nos próximos 3 dias', h.casosEmBreve.length],
    ['Pedidos ao cliente vencidos', h.pendenciasVencidas.length], ['Documentos e respostas de clientes para ver', h.pendenciasRecebidas.length],
    ['Mensagens de clientes sem leitura', h.mensagensNaoLidas.length], ['Reuniões pedidas', h.reunioesPedidas.length],
    ['Notas baixas no termômetro', h.notasBaixas.length], ['Demandas novas de clientes mensalistas', h.demandasNovas.length], ['Demandas com prazo vencido', h.demandasAtrasadas.length], ['Cobranças vencidas', h.cobrancasVencidas.length], ['Propostas paradas ou com dúvida', h.propostas.length], ['Textos do site aguardando aprovação', h.aguardandoAprovacao]
  ].filter((l) => l[1] > 0);
  if (!linhas.length && !h.alertas.length) return;
  const link = cfg.escritorio.siteUrl ? '\n\nAbrir o painel: ' + cfg.escritorio.siteUrl.replace(/\/+$/, '') + '/painel.html' : '';
  avisarEscritorio_('Resumo do dia: ' + linhas.reduce((n, l) => n + l[1], 0) + ' itens pedem atenção',
    linhas.map((l) => '• ' + l[0] + ': ' + l[1]).join('\n') + (h.alertas.length ? '\n\nAvisos:\n' + h.alertas.map((a) => '• ' + a).join('\n') : '') + link);
}

function backupExportar_() {
  const dados = {};
  Object.keys(SCHEMAS).forEach((k) => { dados[k] = readRows_(k).map((r) => { const x = Object.assign({}, r); delete x.senhaHash; return x; }); });
  return { dados: dados, geradoEm: agoraISO_(), aviso: 'Cópia sem senhas. Guarde em local seguro: contém dados de clientes (LGPD).' };
}


// ===== 25_Mensalistas.gs
/**
 * 25_Mensalistas.gs
 * Clientes mensalistas: demandas com lista de prioridades.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

const PRIORIDADES = ['Alta', 'Média', 'Baixa'];
const STATUS_DEMANDA = ['Nova', 'Em andamento', 'Aguardando você', 'Concluída'];
const STATUS_DEMANDA_ABERTA = ['Nova', 'Em andamento', 'Aguardando você'];
const MAX_DEMANDAS_POR_DIA = 15;

function ordenarDemandas_(a, b) {
  const aberta = (d) => (STATUS_DEMANDA_ABERTA.indexOf(d.status) !== -1 ? 0 : 1);
  const pri = (d) => { const i = PRIORIDADES.indexOf(d.prioridade); return i === -1 ? 1 : i; };
  return aberta(a) - aberta(b) || pri(a) - pri(b) || (a.ordem || 999) - (b.ordem || 999) ||
    String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')) || String(b.atualizadoEm).localeCompare(String(a.atualizadoEm));
}

function demandaParaCliente_(d) {
  return { id: d.id, casoId: d.casoId, titulo: d.titulo, descricao: d.descricao, prioridade: d.prioridade, ordem: d.ordem, status: d.status, prazo: d.prazo, origem: d.origem, resposta: d.resposta, historico: d.historico || [], criadoEm: d.criadoEm, atualizadoEm: d.atualizadoEm, concluidaEm: d.concluidaEm };
}

function clienteMensalista_(c) {
  const atual = findById_('clientes', c.id);
  if (!atual || atual.mensalista !== true) throw publicError_('Esta área é para clientes com plano mensal. Fale com o escritório se quiser contratar.', 'FORBIDDEN');
  return atual;
}

function historicoDemanda_(autor, texto) {
  return { id: novoId_('hd'), em: agoraISO_(), autor: autor, texto: clean_(texto, 2000) };
}

// ---- cliente

function clienteDemandaNova_(b, c) {
  clienteMensalista_(c);
  const d = b.item || {};
  const titulo = clean_(d.titulo, 140);
  if (titulo.length < 3) throw publicError_('Dê um título curto para a demanda.', 'VALIDATION');
  let casoId = '';
  if (d.casoId) casoId = casoDoCliente_(d.casoId, c).id;
  limiteDiario_('dem_' + c.id, MAX_DEMANDAS_POR_DIA, 'Você atingiu o limite de demandas de hoje. Se for urgente, ligue para o escritório.');
  const abertas = readRows_('demandas').filter((x) => x.clienteId === c.id && STATUS_DEMANDA_ABERTA.indexOf(x.status) !== -1);
  const item = {
    id: novoId_('dm'), clienteId: c.id, casoId: casoId, titulo: titulo, descricao: clean_(d.descricao, 4000),
    prioridade: oneOf_(d.prioridade, PRIORIDADES, 'Média'), ordem: abertas.length + 1, status: 'Nova',
    prazo: isDate_(d.prazo) && d.prazo >= hojeISO_() ? d.prazo : '', origem: 'cliente', responsavelId: '', resposta: '',
    historico: [historicoDemanda_('cliente', 'Demanda aberta pelo cliente.')], criadoEm: agoraISO_(), atualizadoEm: agoraISO_(), concluidaEm: ''
  };
  writeRow_('demandas', item);
  avisarEscritorio_('Demanda nova de cliente mensalista', 'Um cliente mensalista abriu uma demanda (prioridade ' + item.prioridade + '). Abra o painel para ver.');
  return { item: demandaParaCliente_(item) };
}

function clienteDemandasOrdenar_(b, c) {
  clienteMensalista_(c);
  const ids = Array.isArray(b.ids) ? b.ids.map(String).slice(0, 200) : [];
  const minhas = readRows_('demandas').filter((x) => x.clienteId === c.id);
  ids.forEach((id, i) => {
    const d = minhas.filter((x) => x.id === id)[0];
    if (!d || STATUS_DEMANDA_ABERTA.indexOf(d.status) === -1) return;
    d.ordem = i + 1;
    if (b.prioridades && b.prioridades[id]) d.prioridade = oneOf_(b.prioridades[id], PRIORIDADES, d.prioridade);
    d.atualizadoEm = agoraISO_();
    writeRow_('demandas', d);
  });
  return { itens: readRows_('demandas').filter((x) => x.clienteId === c.id).sort(ordenarDemandas_).map(demandaParaCliente_) };
}

function clienteDemandaComentar_(b, c) {
  clienteMensalista_(c);
  const d = findById_('demandas', b.id);
  if (!d || d.clienteId !== c.id) throw publicError_('Demanda não encontrada.');
  const texto = clean_(b.texto, 2000);
  if (!texto) throw publicError_('Escreva o comentário.', 'VALIDATION');
  limiteDiario_('msg_' + c.id, MAX_CLIENT_MESSAGES_PER_DAY, 'Você atingiu o limite de mensagens de hoje. Se for urgente, ligue para o escritório.');
  d.historico = (d.historico || []).concat([historicoDemanda_('cliente', texto)]).slice(-200);
  if (d.status === 'Aguardando você') d.status = 'Em andamento';
  d.atualizadoEm = agoraISO_();
  writeRow_('demandas', d);
  avisarEscritorio_('Comentário em demanda', 'Um cliente mensalista comentou uma demanda. Abra o painel para ver.');
  return { item: demandaParaCliente_(d) };
}

// ---- escritório

function listarDemandas_(b) {
  const clientes = readRows_('clientes');
  let rows = readRows_('demandas');
  if (b.clienteId) rows = rows.filter((d) => d.clienteId === b.clienteId);
  if (b.abertas) rows = rows.filter((d) => STATUS_DEMANDA_ABERTA.indexOf(d.status) !== -1);
  return { itens: rows.sort(ordenarDemandas_).map((d) => Object.assign({}, d, { clienteNome: (clientes.filter((c) => c.id === d.clienteId)[0] || {}).nome || '' })) };
}

function salvarDemanda_(b, u) {
  const d = b.item || {};
  const atual = d.id ? findById_('demandas', d.id) : null;
  const cliente = findById_('clientes', d.clienteId || (atual && atual.clienteId));
  if (!cliente) throw publicError_('Escolha o cliente.', 'VALIDATION');
  let casoId = atual ? atual.casoId : '';
  if ('casoId' in d) {
    casoId = '';
    if (d.casoId) {
      const k = findById_('casos', d.casoId);
      if (!k || k.clienteId !== cliente.id) throw publicError_('Esse processo não é deste cliente.', 'VALIDATION');
      casoId = k.id;
    }
  }
  const item = Object.assign({}, atual || {
    id: novoId_('dm'), clienteId: cliente.id, origem: 'escritorio', historico: [], criadoEm: agoraISO_(), concluidaEm: '', resposta: '',
    ordem: readRows_('demandas').filter((x) => x.clienteId === cliente.id && STATUS_DEMANDA_ABERTA.indexOf(x.status) !== -1).length + 1
  });
  item.casoId = casoId;
  if (!atual || 'titulo' in d) item.titulo = clean_(d.titulo, 140);
  if (!item.titulo || item.titulo.length < 3) throw publicError_('Dê um título para a demanda.', 'VALIDATION');
  if (!atual || 'descricao' in d) item.descricao = clean_(d.descricao, 4000);
  item.prioridade = oneOf_(d.prioridade, PRIORIDADES, item.prioridade || 'Média');
  const statusAntes = item.status;
  item.status = oneOf_(d.status, STATUS_DEMANDA, item.status || 'Em andamento');
  if ('prazo' in d) item.prazo = isDate_(d.prazo) ? d.prazo : '';
  if ('responsavelId' in d) item.responsavelId = clean_(d.responsavelId, 40);
  if (!item.responsavelId) item.responsavelId = u.id;
  const resposta = clean_(d.resposta, 2000);
  if (resposta) {
    item.resposta = resposta;
    item.historico = (item.historico || []).concat([historicoDemanda_('escritorio', resposta)]);
  }
  if (atual && statusAntes !== item.status) item.historico = (item.historico || []).concat([historicoDemanda_('escritorio', 'Situação: ' + item.status + '.')]);
  item.historico = (item.historico || []).slice(-200);
  item.concluidaEm = item.status === 'Concluída' ? (item.concluidaEm || agoraISO_()) : '';
  item.atualizadoEm = agoraISO_();
  writeRow_('demandas', item);
  if (b.avisar) avisarCliente_(cliente.id, 'Atualização na sua demanda', 'Há uma atualização em uma das suas demandas.');
  return { item: item };
}


// ===== 26_Pagamentos.gs
/**
 * 26_Pagamentos.gs
 * Cobranças dos mensalistas: Asaas (opcional e desligado por padrão) e cobrança manual.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

// Regras da OAB aplicadas aqui:
// - Formas de pagamento NUNCA aparecem no site público (Provimento 205/2021, art. 3º, I) nem servem para atrair clientes
//   (TED OAB-SP, 2010: cartão é aceito como mero meio de pagamento). Por isso só existem dentro da área do cliente.
// - Honorários não viram duplicata nem título de crédito mercantil e não vão a protesto (Código de Ética, art. 52).
//   O sistema emite só boleto, Pix ou cartão pela página de pagamento do Asaas e não oferece protesto nem negativação.

// O escritório abre a própria conta no Asaas, gera a chave de API e cola em Integrações.
// O cliente paga na página do próprio Asaas (boleto, Pix ou cartão). O app nunca recebe dados de cartão.

const ASAAS_URLS = { producao: 'https://api.asaas.com/v3', sandbox: 'https://api-sandbox.asaas.com/v3' };
const STATUS_PAGO = ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'];
const STATUS_ABERTO = ['PENDING', 'OVERDUE'];
const STATUS_COBRANCA_TEXTO = {
  PENDING: 'Aguardando pagamento', OVERDUE: 'Vencida', RECEIVED: 'Paga', CONFIRMED: 'Paga', RECEIVED_IN_CASH: 'Paga',
  REFUNDED: 'Estornada', REFUND_REQUESTED: 'Estorno pedido', REFUND_IN_PROGRESS: 'Estorno em andamento',
  CHARGEBACK_REQUESTED: 'Contestada no cartão', CHARGEBACK_DISPUTE: 'Contestada no cartão', AWAITING_CHARGEBACK_REVERSAL: 'Contestada no cartão',
  AWAITING_RISK_ANALYSIS: 'Em análise', DELETED: 'Cancelada'
};

// Cobrança manual: o escritório emite o boleto ou o Pix no app do próprio banco (Cora, C6, Inter etc.),
// anexa o PDF ou cola o código aqui e dá baixa quando o dinheiro cair. Não precisa de API nem de conta nova.
function statusCobranca_(x) {
  if (x.origem === 'manual' && x.status === 'PENDING' && x.vencimento && x.vencimento < hojeISO_()) return 'OVERDUE';
  return x.status;
}

function pagamentosProntos_() {
  return getConfig_().integracoes.pagamentosAtivo === true && !!props_().getProperty('ASAAS_KEY');
}

function asaasConfig_() {
  const cfg = getConfig_().integracoes;
  if (!cfg.pagamentosAtivo) throw publicError_('Os pagamentos estão desligados. Ligue em Integrações > Pagamentos.', 'CONFIG');
  const chave = props_().getProperty('ASAAS_KEY');
  if (!chave) throw publicError_('Cole antes a chave de API do Asaas em Integrações > Pagamentos.', 'CONFIG');
  const ambiente = cfg.asaasAmbiente === 'producao' ? 'producao' : 'sandbox';
  if (ambiente === 'producao' && chave.indexOf('$aact_prod_') !== 0) throw publicError_('A chave colada é de teste. Para cobrar de verdade, cole a chave de produção do Asaas.', 'CONFIG');
  if (ambiente === 'sandbox' && chave.indexOf('$aact_prod_') === 0) throw publicError_('A chave colada é de produção, mas o modo está em teste. Troque o modo para produção em Integrações.', 'CONFIG');
  return { base: ASAAS_URLS[ambiente], chave: chave, ambiente: ambiente };
}

function asaas_(metodo, caminho, corpo) {
  const a = asaasConfig_();
  const opcoes = { method: metodo, headers: { access_token: a.chave, 'User-Agent': 'PlataformaAdvocacia/1.0' } };
  if (corpo) { opcoes.contentType = 'application/json'; opcoes.payload = JSON.stringify(corpo); }
  const r = http_(a.base + caminho, opcoes);
  if (r.code === 401) throw publicError_('O Asaas não aceitou a chave. Confira se ela foi copiada inteira e se é do ambiente certo.', 'ASAAS');
  if (r.code < 200 || r.code >= 300 || !r.json) {
    const erro = r.json && r.json.errors && r.json.errors[0] && r.json.errors[0].description;
    throw publicError_('O Asaas recusou o pedido' + (erro ? ': ' + clean_(erro, 200) : '.'), 'ASAAS');
  }
  return r.json;
}

function linkAsaas_(url) {
  const u = String(url || '');
  return /^https:\/\/([a-z0-9-]+\.)*asaas\.com\//i.test(u) ? u : '';
}

function cobrancaParaCliente_(x) {
  const status = statusCobranca_(x);
  const aberta = STATUS_ABERTO.indexOf(status) !== -1;
  const manual = x.origem === 'manual';
  return {
    id: x.id, descricao: x.descricao, valor: Number(x.valor) || 0, vencimento: x.vencimento, tipo: x.tipo, status: status, origem: manual ? 'manual' : 'asaas',
    statusTexto: STATUS_COBRANCA_TEXTO[status] || 'Em processamento', paga: STATUS_PAGO.indexOf(status) !== -1, aberta: aberta, pagoEm: x.pagoEm,
    pagarUrl: aberta && !manual ? linkAsaas_(x.invoiceUrl) : '', boletoUrl: aberta && !manual ? linkAsaas_(x.bankSlipUrl) : '',
    comprovanteUrl: !manual && STATUS_PAGO.indexOf(status) !== -1 ? linkAsaas_(x.invoiceUrl) : '',
    temBoletoArquivo: aberta && manual && !!x.boletoArquivo, temPix: aberta && (manual ? !!x.pixCopiaECola : true), temLinha: aberta && (manual ? !!x.linhaDigitavel : true)
  };
}

function valorReais_(v) {
  const n = Math.round((Number(String(v === undefined ? '' : v).replace(',', '.')) || 0) * 100) / 100;
  if (n < 5) throw publicError_('O valor mínimo de uma cobrança é R$ 5,00.', 'VALIDATION');
  if (n > 1000000) throw publicError_('Valor alto demais para uma cobrança.', 'VALIDATION');
  return n;
}

function garantirClienteAsaas_(c) {
  if (c.asaasId) return c.asaasId;
  const doc = digitos_(c.documento);
  if (doc.length !== 11 && doc.length !== 14) throw publicError_('Cadastre o CPF ou CNPJ do cliente antes de cobrar. O Asaas exige.', 'VALIDATION');
  const corpo = { name: c.nome, cpfCnpj: doc, externalReference: c.id };
  if (c.email) corpo.email = c.email;
  if (c.telefone) corpo.mobilePhone = c.telefone;
  const r = asaas_('post', '/customers', corpo);
  c.asaasId = String(r.id || '');
  if (!c.asaasId) throw publicError_('O Asaas não devolveu o cadastro do cliente.', 'ASAAS');
  writeRow_('clientes', c);
  return c.asaasId;
}

function gravarCobrancaAsaas_(p, clienteId, extra) {
  const existente = readRows_('cobrancas').filter((x) => x.asaasId === String(p.id))[0];
  const item = Object.assign({}, existente || { id: novoId_('cb'), clienteId: clienteId, asaasId: String(p.id), criadoEm: agoraISO_() }, extra || {}, {
    tipo: p.subscription ? 'mensal' : ((existente && existente.tipo) || (extra && extra.tipo) || 'avulsa'),
    assinaturaId: p.subscription ? String(p.subscription) : ((existente && existente.assinaturaId) || ''),
    descricao: clean_(p.description || (existente && existente.descricao) || 'Honorários', 500),
    valor: String(Number(p.value) || 0), vencimento: isDate_(p.dueDate) ? p.dueDate : ((existente && existente.vencimento) || ''),
    status: p.deleted ? 'DELETED' : clean_(p.status, 40), invoiceUrl: linkAsaas_(p.invoiceUrl), bankSlipUrl: linkAsaas_(p.bankSlipUrl),
    pagoEm: clean_(p.clientPaymentDate || p.paymentDate || '', 10), atualizadoEm: agoraISO_()
  });
  writeRow_('cobrancas', item);
  return item;
}

function cobrancaCriar_(b) {
  const c = findById_('clientes', b.clienteId);
  if (!c) throw publicError_('Cliente não encontrado.');
  const valor = valorReais_(b.valor);
  const vencimento = isDate_(b.vencimento) ? b.vencimento : '';
  if (!vencimento || vencimento < hojeISO_()) throw publicError_('Escolha um vencimento de hoje em diante.', 'VALIDATION');
  const descricao = clean_(b.descricao, 400) || 'Honorários advocatícios';
  const customer = garantirClienteAsaas_(c);
  const id = novoId_('cb');
  const p = asaas_('post', '/payments', { customer: customer, billingType: 'UNDEFINED', value: valor, dueDate: vencimento, description: descricao, externalReference: id });
  const item = gravarCobrancaAsaas_(p, c.id, { id: id, tipo: 'avulsa' });
  if (b.avisar) avisarCliente_(c.id, 'Nova cobrança disponível', 'Há uma cobrança nova na sua área do cliente. Você pode pagar por boleto, Pix ou cartão.');
  return { item: item };
}

function assinaturaCriar_(b) {
  const c = findById_('clientes', b.clienteId);
  if (!c) throw publicError_('Cliente não encontrado.');
  if (c.assinaturaId) throw publicError_('Este cliente já tem cobrança mensal ativa. Cancele a atual antes de criar outra.', 'VALIDATION');
  const valor = valorReais_(b.valor || c.valorMensal);
  const primeiro = isDate_(b.primeiroVencimento) ? b.primeiroVencimento : '';
  if (!primeiro || primeiro < hojeISO_()) throw publicError_('Escolha a data do primeiro vencimento, de hoje em diante.', 'VALIDATION');
  const customer = garantirClienteAsaas_(c);
  const s = asaas_('post', '/subscriptions', {
    customer: customer, billingType: 'UNDEFINED', value: valor, nextDueDate: primeiro, cycle: 'MONTHLY',
    description: clean_(b.descricao, 400) || 'Honorários mensais', externalReference: c.id
  });
  c.assinaturaId = String(s.id || '');
  c.mensalista = true;
  c.valorMensal = valor;
  c.diaVencimento = Number(primeiro.slice(8, 10));
  writeRow_('clientes', c);
  let sincronizadas = 0;
  try { sincronizadas = cobrancasSincronizar_({ clienteId: c.id }).atualizadas; } catch (e) { console.error(e); }
  return { assinaturaId: c.assinaturaId, cliente: publicCliente_(c), sincronizadas: sincronizadas };
}

function assinaturaCancelar_(b) {
  const c = findById_('clientes', b.clienteId);
  if (!c || !c.assinaturaId) throw publicError_('Este cliente não tem cobrança mensal ativa.');
  asaas_('delete', '/subscriptions/' + encodeURIComponent(c.assinaturaId));
  c.assinaturaId = '';
  writeRow_('clientes', c);
  try { cobrancasSincronizar_({ clienteId: c.id }); } catch (e) { console.error(e); }
  return { cliente: publicCliente_(c) };
}

function cobrancaCancelar_(b) {
  const x = findById_('cobrancas', b.id);
  if (!x) throw publicError_('Cobrança não encontrada.');
  if (STATUS_ABERTO.indexOf(statusCobranca_(x)) === -1) throw publicError_('Só dá para cancelar cobrança ainda não paga.', 'VALIDATION');
  if (x.origem === 'manual') { if (x.boletoArquivo) lixeira_(x.boletoArquivo); x.boletoArquivo = ''; }
  else asaas_('delete', '/payments/' + encodeURIComponent(x.asaasId));
  x.status = 'DELETED';
  x.atualizadoEm = agoraISO_();
  writeRow_('cobrancas', x);
  return { item: x };
}

function cobrancasSincronizar_(b) {
  const clientes = readRows_('clientes').filter((c) => c.asaasId && (!b.clienteId || c.id === b.clienteId));
  let atualizadas = 0;
  clientes.forEach((c) => {
    for (let offset = 0; offset < 1000; offset += 100) {
      const r = asaas_('get', '/payments?customer=' + encodeURIComponent(c.asaasId) + '&limit=100&offset=' + offset);
      (r.data || []).forEach((p) => { gravarCobrancaAsaas_(p, c.id); atualizadas++; });
      if (!r.hasMore) break;
    }
  });
  return { atualizadas: atualizadas, clientes: clientes.length };
}

function listarCobrancas_(b) {
  const clientes = readRows_('clientes');
  let rows = readRows_('cobrancas').filter((x) => x.status !== 'DELETED' || b.todas);
  if (b.clienteId) rows = rows.filter((x) => x.clienteId === b.clienteId);
  const nome = (id) => (clientes.filter((c) => c.id === id)[0] || {}).nome || '';
  const itens = rows.sort((a, c) => String(c.vencimento).localeCompare(String(a.vencimento))).map((x) => Object.assign(cobrancaParaCliente_(x), { clienteId: x.clienteId, clienteNome: nome(x.clienteId), asaasId: x.asaasId }));
  const soma = (f) => Math.round(itens.filter(f).reduce((s, x) => s + x.valor, 0) * 100) / 100;
  return { itens: itens, totais: { aReceber: soma((x) => x.status === 'PENDING'), vencido: soma((x) => x.status === 'OVERDUE'), recebido: soma((x) => x.paga) }, ativo: pagamentosProntos_(), asaasLigado: getConfig_().integracoes.pagamentosAtivo === true };
}

function asaasTestar_() {
  const r = asaas_('get', '/payments?limit=1');
  return { ok: true, ambiente: asaasConfig_().ambiente, cobrancas: Number(r.totalCount) || 0 };
}

// ---- cliente

function cobrancaDoCliente_(id, c) {
  const x = findById_('cobrancas', id);
  if (!x || x.clienteId !== c.id) throw publicError_('Cobrança não encontrada.');
  if (STATUS_ABERTO.indexOf(statusCobranca_(x)) === -1) throw publicError_('Esta cobrança não está em aberto.', 'VALIDATION');
  return x;
}

function clienteCobrancas_(b, c) {
  const minhas = () => readRows_('cobrancas').filter((x) => x.clienteId === c.id && x.status !== 'DELETED' && (x.origem === 'manual' || pagamentosProntos_()));
  if (!pagamentosProntos_()) { const m = minhas(); return { ativo: m.length > 0, itens: m.sort((a, d) => String(d.vencimento).localeCompare(String(a.vencimento))).map(cobrancaParaCliente_) }; }
  const atual = findById_('clientes', c.id);
  const chave = 'sync_cb_' + c.id;
  if (atual && atual.asaasId && !cache_().get(chave)) {
    cache_().put(chave, '1', 600);
    try { cobrancasSincronizar_({ clienteId: c.id }); } catch (e) { console.error(e); }
  }
  return { ativo: true, itens: minhas().sort((a, d) => String(d.vencimento).localeCompare(String(a.vencimento))).map(cobrancaParaCliente_) };
}

function clientePix_(b, c) {
  const x = cobrancaDoCliente_(b.id, c);
  if (x.origem === 'manual') {
    if (!x.pixCopiaECola) throw publicError_('Esta cobrança não tem Pix. Use o boleto ou fale com o escritório.', 'VALIDATION');
    return { copiaECola: x.pixCopiaECola, imagem: '', expiraEm: '' };
  }
  if (!pagamentosProntos_()) throw publicError_('Pagamentos indisponíveis no momento.', 'CONFIG');
  const r = asaas_('get', '/payments/' + encodeURIComponent(x.asaasId) + '/pixQrCode');
  if (!r.payload) throw publicError_('O Pix desta cobrança não está disponível agora. Use o botão Pagar.', 'ASAAS');
  const img = /^[A-Za-z0-9+/=]+$/.test(String(r.encodedImage || '')) ? 'data:image/png;base64,' + r.encodedImage : '';
  return { copiaECola: String(r.payload).slice(0, 1000), imagem: img, expiraEm: clean_(r.expirationDate, 30) };
}

function clienteBoletoLinha_(b, c) {
  const x = cobrancaDoCliente_(b.id, c);
  if (x.origem === 'manual') {
    if (!x.linhaDigitavel) throw publicError_('Esta cobrança não tem linha digitável. Baixe o boleto ou fale com o escritório.', 'VALIDATION');
    return { linhaDigitavel: x.linhaDigitavel };
  }
  if (!pagamentosProntos_()) throw publicError_('Pagamentos indisponíveis no momento.', 'CONFIG');
  const r = asaas_('get', '/payments/' + encodeURIComponent(x.asaasId) + '/identificationField');
  if (!r.identificationField) throw publicError_('A linha do boleto não está disponível agora.', 'ASAAS');
  return { linhaDigitavel: String(r.identificationField).replace(/[^\d .]/g, '').slice(0, 80) };
}

function clienteBoletoArquivo_(b, c) {
  const x = cobrancaDoCliente_(b.id, c);
  if (x.origem !== 'manual' || !x.boletoArquivo) throw publicError_('Boleto não disponível.');
  return { arquivo: arquivoPrivado_(x.boletoArquivo) };
}

// ---- cobrança manual (boleto ou Pix emitido no banco do próprio escritório)

function cobrancaManualSalvar_(b) {
  const d = b.item || {};
  const atual = d.id ? findById_('cobrancas', d.id) : null;
  if (atual && atual.origem !== 'manual') throw publicError_('Cobranças do Asaas são alteradas no próprio Asaas.', 'VALIDATION');
  if (atual && STATUS_PAGO.indexOf(atual.status) !== -1) throw publicError_('Cobrança já paga. Desfaça a baixa antes de alterar.', 'VALIDATION');
  const c = findById_('clientes', d.clienteId || (atual && atual.clienteId));
  if (!c) throw publicError_('Cliente não encontrado.');
  const vencimento = isDate_(d.vencimento) ? d.vencimento : '';
  if (!vencimento) throw publicError_('Informe o vencimento.', 'VALIDATION');
  const pix = clean_(String(d.pixCopiaECola || '').replace(/[\r\n\t]+/g, ''), 1000);
  if (pix && !/^000201/.test(pix)) throw publicError_('O Pix copia e cola deve começar com 000201. Copie de novo no app do banco.', 'VALIDATION');
  const linha = clean_(d.linhaDigitavel, 80).replace(/[^\d .]/g, '');
  if (linha && linha.replace(/\D/g, '').length < 44) throw publicError_('A linha digitável do boleto parece incompleta.', 'VALIDATION');
  const item = Object.assign({}, atual || { id: novoId_('cb'), clienteId: c.id, asaasId: '', assinaturaId: '', invoiceUrl: '', bankSlipUrl: '', origem: 'manual', boletoArquivo: '', boletoNome: '', criadoEm: agoraISO_() }, {
    tipo: d.tipo === 'mensal' ? 'mensal' : 'avulsa', descricao: clean_(d.descricao, 400) || 'Honorários advocatícios', valor: String(valorReais_(d.valor)),
    vencimento: vencimento, status: 'PENDING', pagoEm: '', pixCopiaECola: pix, linhaDigitavel: linha, atualizadoEm: agoraISO_()
  });
  if (d.boleto && d.boleto.dataUrl) {
    if (!/^data:application\/pdf;base64,/.test(String(d.boleto.dataUrl))) throw publicError_('Envie o boleto em PDF.', 'VALIDATION');
    const pasta = subpasta_(subpasta_(getPrivateFolder_(), 'Clientes'), c.id);
    const f = salvarPrivado_(pasta, d.boleto.nome || 'boleto.pdf', d.boleto.dataUrl);
    if (item.boletoArquivo) lixeira_(item.boletoArquivo);
    item.boletoArquivo = f.arquivo; item.boletoNome = f.nome;
  }
  if (!item.boletoArquivo && !item.pixCopiaECola && !item.linhaDigitavel) throw publicError_('Anexe o PDF do boleto, cole a linha digitável ou o Pix copia e cola.', 'VALIDATION');
  writeRow_('cobrancas', item);
  if (b.avisar) avisarCliente_(c.id, 'Nova cobrança disponível', 'Há uma cobrança nova na sua área do cliente.');
  return { item: item };
}

function cobrancaManualBaixa_(b) {
  const x = findById_('cobrancas', b.id);
  if (!x || x.origem !== 'manual') throw publicError_('Cobrança manual não encontrada.');
  if (b.desfazer) { x.status = 'PENDING'; x.pagoEm = ''; }
  else { x.status = 'RECEIVED_IN_CASH'; x.pagoEm = isDate_(b.pagoEm) ? b.pagoEm : hojeISO_(); }
  x.atualizadoEm = agoraISO_();
  writeRow_('cobrancas', x);
  return { item: x };
}


// ===== 27_Noticias.gs
/**
 * 27_Noticias.gs
 * Notícias e informativos de fontes oficiais (tribunais, conselhos, Legislativo), lidos dos feeds RSS/Atom públicos.
 *
 * Regras:
 * - Só título, fonte, data e link para a página oficial. O texto da notícia não é copiado (direitos autorais).
 * - Só endereços oficiais (.jus.br, .leg.br, .gov.br, .mp.br e OAB), tanto do feed quanto do link de cada notícia.
 * - Nada de comentário do escritório junto da notícia: é conteúdo informativo (Provimento 205/2021 da OAB).
 * - Cache de 30 minutos; se uma fonte cair, o site continua mostrando a última lista boa.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

/** Fontes prontas. Endereços conferidos em 16/12/2026 na página de feeds do STJ (stj.jus.br > Conteúdos por Feed). */
const FONTES_NOTICIAS = {
  stj_noticias: { nome: 'STJ', tipo: 'Notícia', url: 'https://res.stj.jus.br/hrestp-c-portalp/RSS.xml' },
  stj_informativo: { nome: 'STJ', tipo: 'Informativo', url: 'https://processo.stj.jus.br/jurisprudencia/externo/InformativoFeed' },
  stj_teses: { nome: 'STJ', tipo: 'Jurisprudência em Teses', url: 'https://scon.stj.jus.br/SCON/JurisprudenciaEmTesesFeed' },
  stj_pesquisa_pronta: { nome: 'STJ', tipo: 'Pesquisa Pronta', url: 'https://scon.stj.jus.br/SCON/PesquisaProntaFeed' }
};

const NOTICIAS_CACHE_SEGUNDOS = 1800;
const NOTICIAS_MAX_EXTRAS = 4;
const HOSTS_OFICIAIS = /(^|\.)(jus\.br|leg\.br|gov\.br|mp\.br|oab\.org\.br)$/i;

/** Aceita só endereços http(s) de órgãos oficiais. Devolve o endereço limpo ou ''. */
function urlOficial_(url) {
  const m = /^(https?):\/\/([^/?#:]+)(:\d+)?([/?#][^\s<>"']*)?$/i.exec(String(url || '').trim());
  if (!m || !HOSTS_OFICIAIS.test(m[2])) return '';
  return m[1].toLowerCase() + '://' + m[2].toLowerCase() + (m[4] || '/');
}

/** Fontes prontas para o painel mostrar (sem os endereços, que não mudam). */
function catalogoNoticias_() {
  return Object.keys(FONTES_NOTICIAS).map((id) => ({ id: id, nome: FONTES_NOTICIAS[id].nome + ' · ' + FONTES_NOTICIAS[id].tipo }));
}

/** Lista das fontes ligadas no painel: as prontas marcadas e as extras que o escritório cadastrou. */
function fontesNoticiasAtivas_(cfg) {
  const i = cfg.integracoes;
  const prontas = (Array.isArray(i.noticiasFontes) ? i.noticiasFontes : []).filter((id) => FONTES_NOTICIAS[id])
    .map((id) => Object.assign({ id: id }, FONTES_NOTICIAS[id]));
  const extras = (Array.isArray(i.noticiasExtras) ? i.noticiasExtras : []).filter((f) => f && urlOficial_(f.url))
    .map((f, n) => ({ id: 'extra' + n, nome: f.nome, tipo: f.tipo || 'Notícia', url: urlOficial_(f.url) }));
  return prontas.concat(extras);
}

// ---------------------------------------------------------------- leitura dos feeds (RSS 2.0 e Atom)

function textoXml_(s) {
  return String(s || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (x, n) => String.fromCharCode(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
}

function campoXml_(bloco, nomes) {
  for (const n of nomes) {
    const m = new RegExp('<' + n + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + n + '>', 'i').exec(bloco);
    if (m && textoXml_(m[1])) return textoXml_(m[1]);
  }
  return '';
}

/** Data do feed em AAAA-MM-DD. Entende ISO (Atom) e o formato do RSS, inclusive com dias e meses em português. */
function dataFeed_(s) {
  const t = String(s || '').trim();
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(t);
  if (m) return m[1] + '-' + m[2] + '-' + m[3];
  const MESES = { jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, abr: 4, may: 5, mai: 5, jun: 6, jul: 7, aug: 8, ago: 8, sep: 9, set: 9, oct: 10, out: 10, nov: 11, dec: 12, dez: 12 };
  m = /(\d{1,2})\s+([a-zç]{3})[a-zç]*\.?\s+(\d{4})/i.exec(t) || null;
  let dia, mes, ano;
  if (m) { dia = m[1]; mes = MESES[m[2].toLowerCase()]; ano = m[3]; }
  else {
    m = /([a-zç]{3})[a-zç]*\.?\s+(\d{1,2})\s+(\d{4})/i.exec(t); // "dez 16 2026"
    if (m) { mes = MESES[m[1].toLowerCase()]; dia = m[2]; ano = m[3]; }
  }
  if (!mes) return '';
  return ano + '-' + String(mes).padStart(2, '0') + '-' + String(dia).padStart(2, '0');
}

/** Itens de um feed: só título, link oficial e data. Descrição e corpo da notícia são ignorados de propósito. */
function lerFeed_(xml, fonte) {
  const texto = String(xml || '');
  const blocos = texto.match(/<item[\s>][\s\S]*?<\/item>/gi) || texto.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocos.slice(0, 30).map((b) => {
    const href = /<link[^>]*\shref\s*=\s*["']([^"']+)["']/i.exec(b);
    const link = urlOficial_(textoXml_(href ? href[1] : campoXml_(b, ['link', 'guid'])));
    return {
      titulo: clean_(campoXml_(b, ['title']), 220),
      link: link,
      data: dataFeed_(campoXml_(b, ['pubDate', 'published', 'updated', 'dc:date'])),
      fonte: clean_(fonte.nome, 40),
      tipo: clean_(fonte.tipo, 40)
    };
  }).filter((n) => n.titulo && n.link);
}

function buscarFonteNoticias_(fonte) {
  const r = http_(fonte.url, { headers: { Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml' }, followRedirects: true });
  if (r.code !== 200) throw new Error('HTTP ' + r.code);
  const itens = lerFeed_(r.texto, fonte);
  if (!itens.length) throw new Error('feed sem notícias reconhecíveis');
  return itens;
}

/** Junta as fontes, tira repetidas e intercala as fontes para o carrossel não ficar só com uma. */
function juntarNoticias_(listas, quantidade) {
  const vistos = {};
  const chave = (n) => n.link + '|' + n.titulo.toLowerCase();
  const filas = listas.map((l) => l.filter((n) => (vistos[chave(n)] ? false : (vistos[chave(n)] = true)))
    .sort((a, b) => String(b.data).localeCompare(String(a.data))));
  const out = [];
  while (out.length < quantidade && filas.some((f) => f.length)) filas.forEach((f) => { if (f.length && out.length < quantidade) out.push(f.shift()); });
  return out;
}

/** Usada pelo site (GET action=noticias). Nunca falha: em último caso devolve a última lista boa ou nada. */
function noticiasPublicas_() {
  const cfg = getConfig_();
  if (!cfg.integracoes.noticiasAtivo) return { itens: [] };
  const emCache = cache_().get('noticias_v1');
  if (emCache) return { itens: JSON.parse(emCache) };
  const listas = [];
  fontesNoticiasAtivas_(cfg).forEach((f) => { try { listas.push(buscarFonteNoticias_(f)); } catch (e) { /* fonte fora do ar: segue com as outras */ } });
  let itens = juntarNoticias_(listas, Math.min(20, Math.max(4, Number(cfg.integracoes.noticiasQuantidade) || 12)));
  if (itens.length) props_().setProperty('NOTICIAS_ULTIMAS', JSON.stringify(itens));
  else { try { itens = JSON.parse(props_().getProperty('NOTICIAS_ULTIMAS') || '[]'); } catch (e) { itens = []; } }
  try { cache_().put('noticias_v1', JSON.stringify(itens), NOTICIAS_CACHE_SEGUNDOS); } catch (e) { /* segue sem cache */ }
  return { itens: itens };
}

/** Painel: testa cada fonte ligada e mostra quantas notícias trouxe ou o erro. Limpa o cache para o site atualizar. */
function noticiasTestar_() {
  const cfg = getConfig_();
  const resultado = fontesNoticiasAtivas_(cfg).map((f) => {
    try {
      const itens = buscarFonteNoticias_(f);
      return { fonte: f.nome + ' · ' + f.tipo, ok: true, quantidade: itens.length, maisRecente: itens[0] ? itens[0].titulo : '' };
    } catch (e) {
      return { fonte: f.nome + ' · ' + f.tipo, ok: false, erro: String(e.message || e).slice(0, 160) };
    }
  });
  try { cache_().remove('noticias_v1'); } catch (e) { /* ok */ }
  return { fontes: resultado };
}

/** Valida o que o painel manda sobre notícias (chamada por salvarConfig_). */
function limparConfigNoticias_(p, i) {
  if ('noticiasAtivo' in p) i.noticiasAtivo = p.noticiasAtivo === true;
  if ('noticiasFontes' in p) i.noticiasFontes = (Array.isArray(p.noticiasFontes) ? p.noticiasFontes : []).filter((id) => FONTES_NOTICIAS[id]);
  if ('noticiasQuantidade' in p) i.noticiasQuantidade = Math.min(20, Math.max(4, Number(p.noticiasQuantidade) || 12));
  if ('noticiasExtras' in p) {
    const extras = Array.isArray(p.noticiasExtras) ? p.noticiasExtras : [];
    if (extras.some((f) => f && f.url && !urlOficial_(f.url))) {
      throw publicError_('Use só endereços de órgãos oficiais (terminados em .jus.br, .leg.br, .gov.br, .mp.br ou da OAB).', 'VALIDATION');
    }
    i.noticiasExtras = extras.slice(0, NOTICIAS_MAX_EXTRAS).map((f) => ({ nome: clean_(f && f.nome, 40), tipo: clean_(f && f.tipo, 40) || 'Notícia', url: urlOficial_(f && f.url) }))
      .filter((f) => f.nome && f.url);
  }
  try { cache_().remove('noticias_v1'); } catch (e) { /* ok */ }
}


// ===== 90_Revisor.gs
/**
 * 90_Revisor.gs
 * Revisor Ético da OAB.
 * CÓPIA de js/core/revisor.js, gerada por ferramentas/montar.js. Edite o original, não este arquivo.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

/* Revisor Ético: confere textos de publicidade contra o Provimento 205/2021 do CFOAB
 * e o Código de Ética e Disciplina da OAB (arts. 39 a 47).
 * O mesmo arquivo roda no navegador (painel) e no servidor (Apps Script), então a regra é uma só.
 * A ferramenta ajuda a cumprir; a decisão final e a responsabilidade são do advogado (Prov. 205, art. 1º, §1º).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
var Revisor = (function () {
  var BLOQUEIO = 'bloqueio';
  var ATENCAO = 'atencao';

  // Cada regra procura no texto sem acentos e em minúsculas. "excecao" é testada ao redor do trecho.
  var REGRAS = [
    {
      id: 'promessa', nivel: BLOQUEIO, titulo: 'Promessa de resultado',
      base: 'Prov. 205/2021, art. 6º',
      re: /\b(garantimos|garantido|garantida|garantia de (resultado|sucesso|vitoria|exito|ganho)|causa ganha|vitoria (certa|garantida)|100 ?%|sucesso (garantido|certo|absoluto)|resultado (garantido|certo|assegurado)|(voce|vc) (vai|ira) (ganhar|receber)|ganhe (sua|a|o) (acao|causa|indenizacao|processo)|receba (sua|a|ate) indenizac\w*|sem (nenhum )?risco|asseguramos (o|a) (resultado|vitoria|ganho))/g,
      explicacao: 'A publicidade não pode prometer resultado nem passar a ideia de causa ganha.',
      sugestao: 'Descreva o serviço e o que o cliente pode esperar do atendimento, sem falar em resultado.'
    },
    {
      id: 'honorarios', nivel: BLOQUEIO, titulo: 'Honorários, preço, desconto ou gratuidade',
      base: 'Prov. 205/2021, art. 3º, I, e anexo',
      re: /\b(gratis|gratuit[ao]s?|sem custo|custo zero|de graca|desconto|promoc(ao|oes|ional)|parcelamos|parcele|parcelad[ao]|a partir de r\$|r\$ ?\d|honorarios (acessiveis|baratos|a partir|reduzidos|baixos|justos)|preco(s)? (justo|baixo|acessivel|imbativel|especial)|so paga (se|quando) ganhar|so cobra(mos)? (se|quando) ganhar|pague (so|somente|apenas) (se|quando|no final)|sem honorarios)/g,
      excecao: /(justica gratuita|gratuidade d[ae] justica|judiciaria gratuita|defensoria|inss|sus\b|cartorio|para o (empregado|trabalhador|consumidor|segurado)|por lei|e gratuito por lei)/,
      explicacao: 'Falar em valores, formas de pagamento, gratuidade ou descontos para atrair cliente é vedado.',
      sugestao: 'Retire a menção a valor ou gratuidade. Honorários são tratados só com quem pediu proposta.'
    },
    {
      id: 'engrandecimento', nivel: BLOQUEIO, titulo: 'Autoengrandecimento',
      base: 'Prov. 205/2021, art. 3º, IV; CED, art. 39',
      re: /\b(melhor(es)? (escritorio|advogad\w*|banca|equipe|atendimento|servico)|(o|os|a|as) melhor(es)? (do|da|de) (brasil|ceara|fortaleza|nordeste|regiao|cidade|estado|pais|mercado)|numero (1|um)\b|n[o°º] ?1\b|lider(es)? (em|no|na|de mercado|absolut\w*)|referencia (em|no|na|nacional|regional)|mais (experiente|renomad\w*|premiad\w*|respeitad\w*|conceituad\w*|reconhecid\w*)|imbativel|incomparavel|sem igual|inigualavel|excelencia (comprovada|reconhecida)|maior(es)? escritorio\w*|os maiores)/g,
      explicacao: 'Expressões que exaltam o escritório ou o advogado não são permitidas.',
      sugestao: 'Troque por informação objetiva e verificável: áreas, formação, forma de atendimento.'
    },
    {
      id: 'comparacao', nivel: BLOQUEIO, titulo: 'Comparação com colegas',
      base: 'Prov. 205/2021, art. 3º, IV; CED, art. 43',
      re: /\b((melhor|mais \w+) (do )?que (outros|os demais|qualquer|a concorrencia)|diferente de outros (escritorios|advogados)|ao contrario de outros (escritorios|advogados)|concorrent\w*)/g,
      explicacao: 'A publicidade não pode se comparar com outros advogados ou escritórios.',
      sugestao: 'Fale só do próprio trabalho, sem referência a colegas.'
    },
    {
      id: 'captacao', nivel: BLOQUEIO, titulo: 'Chamada para contratar ou linguagem de venda',
      base: 'Prov. 205/2021, arts. 3º e 4º; CED, art. 39',
      re: /\b(ligue (ja|agora)|contrate (ja|agora|hoje|nossos|o escritorio|um advogado agora)|nao perca (tempo|essa|esta|seu direito|seus direitos)|ultimas vagas|vagas limitadas|aproveite|chame (ja|agora) no whats\w*|fale (ja|agora) com|clique (aqui )?e (garanta|contrate|receba)|oferta|imperdivel|so hoje|tempo limitado|corra)/g,
      explicacao: 'A publicidade é informativa. Chamadas de venda configuram captação de clientela.',
      sugestao: 'Use convites neutros, como "Fale conosco" ou "Iniciar atendimento".'
    },
    {
      id: 'resultado', nivel: BLOQUEIO, titulo: 'Caso concreto ou resultado obtido',
      base: 'Prov. 205/2021, arts. 4º e 6º',
      re: /\b(ganhamos|vencemos|conseguimos (a|uma|o|que|reverter|anular|liberar|recuperar)|obtivemos (a|uma|o) (vitoria|sentenca|decisao|liminar|indenizacao|acordo)|sentenca favoravel|nosso cliente (recebeu|ganhou|conseguiu|obteve)|cliente (recebeu|ganhou|conseguiu|obteve)|indenizacao de r\$|recuperamos|ja conseguimos|casos ganhos|causas ganhas|acoes ganhas|\d+ ?(mil )?(casos|processos|acoes|causas) (ganh|vencid))/g,
      explicacao: 'Não é permitido divulgar resultados obtidos nem usar caso concreto para oferecer serviço.',
      sugestao: 'Explique o direito em tese, sem citar casos do escritório.'
    },
    {
      id: 'clientes', nivel: BLOQUEIO, titulo: 'Lista ou nome de clientes',
      base: 'CED, art. 42, IV; sigilo (CED, arts. 35 e 36)',
      re: /\b(nossos clientes (sao|incluem)|clientes como|entre nossos clientes|carteira de clientes (inclui|conta)|atendemos (empresas como|a empresa|o banco|grandes empresas como|marcas como))/g,
      explicacao: 'Divulgar lista de clientes ou de demandas é vedado.',
      sugestao: 'Retire nomes de clientes. Descreva os setores atendidos de forma genérica, se necessário.'
    },
    {
      id: 'simbolos', nivel: BLOQUEIO, titulo: 'Símbolo ou aval da OAB',
      base: 'Prov. 205/2021, art. 5º, §2º',
      re: /\b(selo (oficial )?da oab|logo(tipo|marca)? da oab|brasao da (oab|republica)|aprovado pela oab|certificado pela oab|recomendado pela oab|credenciado (pela|na) oab|indicado pela oab)/g,
      explicacao: 'É vedado usar símbolos oficiais da OAB ou sugerir aval da Ordem.',
      sugestao: 'Informe apenas o número de inscrição na OAB.'
    },
    {
      id: 'mercantil', nivel: BLOQUEIO, titulo: 'Mercantilização',
      base: 'CED, art. 39; Prov. 205/2021, art. 4º',
      re: /\b(pacote(s)? (de servicos|juridico\w*|completo)|combo|plano (basico|premium|gold|ouro|prata|vip)|cashback|brinde(s)?|sorteio|cupom)/g,
      explicacao: 'A advocacia não pode ser oferecida como mercadoria.',
      sugestao: 'Descreva o serviço sem formato de oferta comercial.'
    },
    {
      id: 'litigar', nivel: BLOQUEIO, titulo: 'Incentivo a processar',
      base: 'CED, art. 41',
      re: /\b(processe (ja|agora|seu|sua|o|a)|entre (ja|agora) na justica|voce pode estar perdendo dinheiro|seu dinheiro de volta|nao deixe barato|va a forra|voce tem direito a receber)/g,
      explicacao: 'O conteúdo não pode estimular o leitor a entrar na Justiça.',
      sugestao: 'Explique o direito de forma neutra e diga que cada caso precisa ser analisado.'
    },
    {
      id: 'sigilo', nivel: BLOQUEIO, titulo: 'Dado de processo ou de pessoa',
      base: 'CED, arts. 35 e 36; LGPD',
      re: /(\b\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}\b|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b)/g,
      explicacao: 'Número de processo, CPF ou CNPJ em conteúdo público pode expor cliente e quebrar o sigilo.',
      sugestao: 'Retire o número. Conteúdo público fala do direito em tese.'
    },
    {
      id: 'ostentacao', nivel: BLOQUEIO, titulo: 'Ostentação',
      base: 'Prov. 205/2021, art. 6º, parágrafo único',
      re: /\b(ferrari|porsche|lamborghini|carro importado|iate|jatinho|hotel de luxo|resort de luxo|mansao|vida de luxo)/g,
      explicacao: 'É vedado ostentar bens, viagens ou consumo.',
      sugestao: 'Retire a referência.'
    },
    {
      id: 'especialista', nivel: ATENCAO, titulo: 'Especialidade',
      base: 'Prov. 205/2021, art. 3º, III',
      re: /\b(especialist\w*|especializad\w*|especialidade\w*)/g,
      explicacao: 'Só se pode anunciar especialidade com título certificado ou notória especialização.',
      sugestao: 'Confirme o título e anexe o certificado no cadastro do advogado (dossiê).'
    },
    {
      id: 'superlativo', nivel: ATENCAO, titulo: 'Palavra de exaltação',
      base: 'Prov. 205/2021, art. 3º, IV',
      re: /\b(o melhor|a melhor|os melhores|as melhores|unico no|unica no|exclusiv\w*|top|elite|renomad\w*|premiad\w*|famos[ao]s?|de sucesso|consagrad\w*|altamente qualificad\w*)\b/g,
      explicacao: 'Confira se a palavra exalta o escritório. Em frase neutra ela pode ser aceitável.',
      sugestao: 'Prefira termos objetivos.'
    },
    {
      id: 'estrutura', nivel: ATENCAO, titulo: 'Estrutura física do escritório',
      base: 'Prov. 205/2021, art. 6º',
      re: /\b(amplo escritorio|escritorio amplo|estrutura (moderna|completa|de ponta|robusta)|instalacoes (modernas|amplas|luxuosas|sofisticadas)|salas? de reuni(ao|oes) (ampla|moderna)s?|estacionamento proprio)/g,
      explicacao: 'Em publicidade ativa (anúncio, post impulsionado) não se informa o tamanho ou a estrutura do escritório.',
      sugestao: 'No site, prefira só o endereço e o horário.'
    },
    {
      id: 'medo', nivel: ATENCAO, titulo: 'Urgência ou medo',
      base: 'CED, arts. 39 e 41',
      re: /\b(antes que seja tarde|prazo acabando|perca seus direitos|voce pode perder tudo|nao espere mais)/g,
      explicacao: 'Linguagem de urgência ou medo tende a ser lida como captação.',
      sugestao: 'Informe o prazo legal de forma neutra, quando for o caso.'
    },
    {
      id: 'depoimento', nivel: ATENCAO, titulo: 'Depoimento de cliente',
      base: 'Prov. 205/2021, arts. 3º e 6º',
      re: /\b(depoimentos?|o que (nossos )?clientes dizem|clientes satisfeitos|avaliac(ao|oes) de clientes)/g,
      explicacao: 'Depoimento publicado pelo escritório costuma ser visto como autopromoção ou resultado.',
      sugestao: 'Deixe as avaliações no perfil do Google, escritas pelo próprio cliente.'
    },
    {
      id: 'numeros', nivel: ATENCAO, titulo: 'Números do escritório',
      base: 'Prov. 205/2021, art. 1º, §2º',
      re: /\b(mais de \d+|\d+ ?(mil )?(clientes|casos|processos|acoes) (atendid|resolvid|patrocinad))/g,
      explicacao: 'Todo número divulgado precisa ser comprovável se a OAB pedir.',
      sugestao: 'Anexe a prova no dossiê ou retire o número.'
    },
    {
      id: 'outra_atividade', nivel: ATENCAO, titulo: 'Outra atividade junto com a advocacia',
      base: 'Prov. 205/2021, art. 8º; CED, art. 40, IV',
      re: /\b(contabilidade|escritorio contabil|imobiliaria|corretagem|despachante|corretora de seguros|assessoria contabil)\b/g,
      explicacao: 'A advocacia não pode ser divulgada junto com outra atividade (exceto magistério).',
      sugestao: 'Se o texto só explica um tema, tudo bem. Se oferece os dois serviços, separe.'
    }
  ];

  // Regras que só valem para artigos e perguntas frequentes (conteúdo publicado na mídia).
  var REGRAS_ARTIGO = [
    {
      id: 'contato_artigo', nivel: ATENCAO, titulo: 'Telefone ou endereço em artigo',
      base: 'CED, art. 40, V',
      re: /(\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b|whats\w*|rua [a-z]|avenida [a-z]|av\. [a-z])/g,
      explicacao: 'Em artigos e colunas não se informa telefone nem endereço. E-mail e site são permitidos.',
      sugestao: 'Retire o telefone ou endereço do texto do artigo.'
    }
  ];

  function normalizar(texto) {
    // Remove acentos caractere a caractere, para o trecho achado apontar a mesma posição no original.
    var s = String(texto || '');
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      var n = c.normalize ? c.normalize('NFD').replace(/[̀-ͯ]/g, '') : c;
      out += (n.length === 1 ? n : c).toLowerCase();
    }
    return out;
  }

  function analisar(texto, opcoes) {
    var tipo = (opcoes && opcoes.tipo) || '';
    var original = String(texto || '');
    var norm = normalizar(original);
    var regras = REGRAS.concat(tipo === 'artigo' || tipo === 'faq' ? REGRAS_ARTIGO : []);
    var achados = [];
    regras.forEach(function (r) {
      var re = new RegExp(r.re.source, 'g');
      var m;
      var vistos = 0;
      while ((m = re.exec(norm)) !== null && vistos < 5) {
        if (m[0] === '') { re.lastIndex++; continue; }
        var ini = m.index;
        var fim = ini + m[0].length;
        if (r.excecao) {
          var janela = norm.slice(Math.max(0, ini - 30), Math.min(norm.length, fim + 30));
          if (r.excecao.test(janela)) continue;
        }
        vistos++;
        achados.push({
          regra: r.id, nivel: r.nivel, titulo: r.titulo, base: r.base,
          explicacao: r.explicacao, sugestao: r.sugestao,
          trecho: original.slice(ini, fim), inicio: ini, fim: fim
        });
      }
    });
    achados.sort(function (a, b) { return a.inicio - b.inicio; });
    var bloqueios = achados.filter(function (a) { return a.nivel === BLOQUEIO; }).length;
    return {
      achados: achados,
      bloqueios: bloqueios,
      atencoes: achados.length - bloqueios,
      situacao: bloqueios ? 'bloqueado' : (achados.length ? 'atencao' : 'livre')
    };
  }

  // Junta vários campos de um cadastro num texto só, guardando de qual campo veio cada achado.
  function analisarCampos(campos, opcoes) {
    var todos = [];
    Object.keys(campos || {}).forEach(function (nome) {
      var r = analisar(campos[nome], opcoes);
      r.achados.forEach(function (a) { a.campo = nome; todos.push(a); });
    });
    var bloqueios = todos.filter(function (a) { return a.nivel === BLOQUEIO; }).length;
    return {
      achados: todos, bloqueios: bloqueios, atencoes: todos.length - bloqueios,
      situacao: bloqueios ? 'bloqueado' : (todos.length ? 'atencao' : 'livre')
    };
  }

  function listarRegras() {
    return REGRAS.concat(REGRAS_ARTIGO).map(function (r) {
      return { id: r.id, nivel: r.nivel, titulo: r.titulo, base: r.base, explicacao: r.explicacao };
    });
  }

  return { analisar: analisar, analisarCampos: analisarCampos, listarRegras: listarRegras, normalizar: normalizar, BLOQUEIO: BLOQUEIO, ATENCAO: ATENCAO };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Revisor;


// ===== 91_Tradutor.gs
/**
 * 91_Tradutor.gs
 * Tradutor de andamentos para linguagem simples.
 * CÓPIA de js/core/tradutor.js, gerada por ferramentas/montar.js. Edite o original, não este arquivo.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

/* Tradutor de andamentos: sugere uma explicação em português simples para os termos que aparecem
 * nos sistemas dos tribunais. O advogado sempre revisa o texto antes de o cliente ver.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
var Tradutor = (function () {
  // termos: palavras que aparecem no andamento (sem acento, minúsculas). A primeira que casar vence,
  // por isso os termos mais específicos vêm antes dos genéricos.
  var DIC = [
    { termos: ['transito em julgado', 'transitou em julgado'], titulo: 'Decisão definitiva',
      texto: 'A decisão ficou definitiva: não cabe mais recurso contra ela.',
      proximo: 'O escritório vai ver se é preciso cobrar ou cumprir o que foi decidido.' },
    { termos: ['conclusos para sentenca', 'concluso para sentenca'], titulo: 'Com o juiz para decidir o processo',
      texto: 'O processo foi para o juiz analisar e dar a sentença, que é a decisão sobre o pedido.',
      proximo: 'Aguardar a sentença. O tempo depende da quantidade de processos do juízo.' },
    { termos: ['conclusos para decisao', 'concluso para decisao'], titulo: 'Com o juiz para decidir um ponto',
      texto: 'O processo foi para o juiz decidir uma questão específica, antes da decisão final.',
      proximo: 'Aguardar a decisão do juiz.' },
    { termos: ['conclusos para despacho', 'concluso para despacho', 'conclusos'], titulo: 'Com o juiz',
      texto: 'O processo foi para o juiz dar a próxima ordem de andamento.',
      proximo: 'Aguardar o juiz. Não depende de você neste momento.' },
    { termos: ['acordo homologado', 'homologacao de acordo', 'homologo o acordo'], titulo: 'Acordo aprovado pelo juiz',
      texto: 'O juiz aprovou o acordo feito entre as partes. Ele passa a valer como decisão.',
      proximo: 'Cumprir o que foi combinado no acordo, nas datas previstas.' },
    { termos: ['sentenca', 'julgo procedente', 'julgo improcedente', 'julgo parcialmente'], titulo: 'Sentença',
      texto: 'O juiz decidiu o pedido do processo nesta instância.',
      proximo: 'O escritório vai analisar a sentença e conversar com você sobre os próximos passos, inclusive recurso, se for o caso.' },
    { termos: ['acordao'], titulo: 'Decisão do tribunal',
      texto: 'O tribunal julgou o recurso e publicou a decisão do grupo de desembargadores (acórdão).',
      proximo: 'O escritório vai analisar a decisão e avaliar se cabe outro recurso.' },
    { termos: ['inclusao em pauta', 'incluido em pauta', 'pauta de julgamento'], titulo: 'Recurso marcado para julgamento',
      texto: 'O tribunal marcou a data em que o recurso será julgado.',
      proximo: 'Aguardar o julgamento na data marcada.' },
    { termos: ['tutela de urgencia deferida', 'liminar deferida', 'tutela antecipada deferida', 'defiro a tutela', 'defiro a liminar'], titulo: 'Pedido urgente aceito',
      texto: 'O juiz aceitou o pedido urgente e deu uma decisão provisória, que vale enquanto o processo continua.',
      proximo: 'O escritório vai cuidar para que a decisão seja cumprida.' },
    { termos: ['tutela de urgencia indeferida', 'liminar indeferida', 'indefiro a tutela', 'indefiro a liminar'], titulo: 'Pedido urgente negado',
      texto: 'O juiz negou, por enquanto, o pedido urgente. O processo continua normalmente.',
      proximo: 'O escritório vai avaliar se cabe recurso contra essa decisão.' },
    { termos: ['embargos de declaracao'], titulo: 'Pedido de esclarecimento',
      texto: 'Uma das partes pediu ao juiz que esclareça ou corrija um ponto da decisão.',
      proximo: 'Aguardar a resposta do juiz.' },
    { termos: ['agravo de instrumento'], titulo: 'Recurso contra decisão no meio do processo',
      texto: 'Foi apresentado um recurso ao tribunal contra uma decisão dada antes da sentença.',
      proximo: 'Aguardar a análise do tribunal.' },
    { termos: ['recurso ordinario'], titulo: 'Recurso trabalhista',
      texto: 'Foi apresentado recurso contra a sentença trabalhista, para o tribunal regional reanalisar o caso.',
      proximo: 'A outra parte pode responder. Depois o tribunal julga.' },
    { termos: ['apelacao', 'recurso de apelacao', 'recurso inominado'], titulo: 'Recurso contra a sentença',
      texto: 'Foi apresentado recurso contra a sentença, para que o tribunal reanalise o caso.',
      proximo: 'A outra parte pode responder. Depois o processo sobe para o tribunal.' },
    { termos: ['contrarrazoes'], titulo: 'Resposta ao recurso',
      texto: 'Foi apresentada a resposta ao recurso da outra parte.',
      proximo: 'O processo deve seguir para o tribunal julgar o recurso.' },
    { termos: ['remessa', 'remetidos os autos', 'autos remetidos', 'remessa ao tribunal'], titulo: 'Processo enviado',
      texto: 'O processo foi enviado para outro setor ou para o tribunal.',
      proximo: 'Aguardar o recebimento e a análise pelo novo setor.' },
    { termos: ['recebidos os autos', 'autos recebidos', 'recebimento dos autos'], titulo: 'Processo recebido',
      texto: 'O setor ou tribunal confirmou que recebeu o processo.',
      proximo: 'Aguardar o próximo passo desse setor.' },
    { termos: ['retorno dos autos', 'baixa dos autos', 'autos retornaram'], titulo: 'Processo voltou à origem',
      texto: 'O processo voltou do tribunal para a vara onde começou.',
      proximo: 'O juiz da vara vai dar o próximo andamento.' },
    { termos: ['audiencia una'], titulo: 'Audiência trabalhista',
      texto: 'Foi marcada a audiência em que se tenta o acordo e, se não houver, já se ouvem as partes e as testemunhas.',
      proximo: 'O escritório vai orientar você sobre como se preparar e sobre testemunhas.' },
    { termos: ['audiencia de conciliacao', 'audiencia de mediacao', 'sessao de conciliacao'], titulo: 'Audiência para tentar acordo',
      texto: 'Foi marcada uma audiência para as partes tentarem um acordo.',
      proximo: 'O escritório vai combinar com você a presença e a proposta, se houver.' },
    { termos: ['audiencia de instrucao'], titulo: 'Audiência para ouvir as partes e testemunhas',
      texto: 'Foi marcada a audiência em que o juiz ouve as partes e as testemunhas.',
      proximo: 'O escritório vai orientar você sobre a preparação.' },
    { termos: ['audiencia redesignada', 'redesignacao de audiencia', 'audiencia cancelada'], titulo: 'Audiência remarcada',
      texto: 'A audiência mudou de data ou foi cancelada.',
      proximo: 'Confira a nova data informada pelo escritório.' },
    { termos: ['audiencia designada', 'designada audiencia', 'audiencia'], titulo: 'Audiência',
      texto: 'Há movimento de audiência no processo.',
      proximo: 'O escritório vai informar data, horário e se a sua presença é necessária.' },
    { termos: ['pericia', 'perito nomeado', 'nomeacao de perito'], titulo: 'Perícia',
      texto: 'O juiz determinou uma perícia, que é um exame técnico feito por um especialista nomeado.',
      proximo: 'O escritório vai informar se você precisa comparecer ou entregar algo.' },
    { termos: ['laudo pericial', 'laudo'], titulo: 'Resultado da perícia',
      texto: 'O perito entregou o laudo com a conclusão do exame técnico.',
      proximo: 'As partes podem se manifestar sobre o laudo.' },
    { termos: ['contestacao'], titulo: 'Defesa da outra parte',
      texto: 'Foi apresentada a contestação, que é a defesa da parte processada.',
      proximo: 'Normalmente o autor pode responder à defesa.' },
    { termos: ['replica', 'impugnacao a contestacao'], titulo: 'Resposta à defesa',
      texto: 'Foi apresentada a resposta à defesa da outra parte.',
      proximo: 'O juiz deve organizar as próximas etapas do processo.' },
    { termos: ['especificacao de provas', 'especifiquem provas', 'especificar provas'], titulo: 'Indicar provas',
      texto: 'O juiz pediu que as partes digam quais provas querem produzir.',
      proximo: 'O escritório pode pedir sua ajuda com documentos ou testemunhas.' },
    { termos: ['saneamento', 'saneador'], titulo: 'Processo organizado pelo juiz',
      texto: 'O juiz organizou o processo: definiu os pontos em discussão e as provas que serão feitas.',
      proximo: 'Seguem as provas definidas.' },
    { termos: ['cumprimento de sentenca'], titulo: 'Fase de cumprimento',
      texto: 'Começou a fase de fazer cumprir o que foi decidido, por exemplo a cobrança de valores.',
      proximo: 'O escritório acompanha os prazos de pagamento e as medidas de cobrança.' },
    { termos: ['impugnacao ao cumprimento'], titulo: 'Contestação da cobrança',
      texto: 'A parte cobrada apresentou discordância sobre o valor ou a forma da cobrança.',
      proximo: 'O juiz vai decidir a discordância.' },
    { termos: ['embargos a execucao', 'embargos do devedor'], titulo: 'Defesa na cobrança',
      texto: 'A parte cobrada apresentou defesa contra a execução.',
      proximo: 'O juiz vai analisar a defesa.' },
    { termos: ['sisbajud', 'bacenjud', 'bloqueio de valores', 'bloqueio online'], titulo: 'Busca de valores em conta',
      texto: 'O juiz mandou procurar e bloquear valores em contas bancárias da parte devedora.',
      proximo: 'Aguardar o resultado da busca.' },
    { termos: ['penhora'], titulo: 'Penhora',
      texto: 'Um bem ou valor foi separado pela Justiça para garantir o pagamento da dívida.',
      proximo: 'O escritório acompanha a avaliação e os próximos atos.' },
    { termos: ['alvara', 'levantamento de valores', 'expedicao de alvara'], titulo: 'Liberação de valores',
      texto: 'O juiz autorizou a retirada de valores depositados no processo.',
      proximo: 'O escritório vai informar como e quando o valor será repassado.' },
    { termos: ['rpv', 'requisicao de pequeno valor'], titulo: 'Pagamento pelo poder público (RPV)',
      texto: 'Foi pedida ao órgão público a ordem de pagamento de um valor menor (RPV).',
      proximo: 'O pagamento segue o prazo legal do órgão público.' },
    { termos: ['precatorio'], titulo: 'Pagamento pelo poder público (precatório)',
      texto: 'Foi expedido o precatório, que é a ordem para o poder público pagar o valor devido.',
      proximo: 'O pagamento segue a fila e o calendário do tribunal.' },
    { termos: ['calculos', 'contadoria', 'homologacao de calculos'], titulo: 'Cálculo de valores',
      texto: 'Está sendo feito ou conferido o cálculo dos valores do processo.',
      proximo: 'As partes podem conferir o cálculo.' },
    { termos: ['citacao', 'cite-se', 'citado'], titulo: 'Chamado da outra parte',
      texto: 'A outra parte está sendo comunicada oficialmente de que existe o processo.',
      proximo: 'Depois da comunicação, ela tem prazo para se defender.' },
    { termos: ['mandado'], titulo: 'Ordem entregue por oficial',
      texto: 'Foi emitida uma ordem do juiz para ser cumprida por um oficial de justiça.',
      proximo: 'Aguardar o cumprimento pelo oficial.' },
    { termos: ['carta precatoria'], titulo: 'Pedido a outra comarca',
      texto: 'Foi pedido a um juiz de outra cidade que pratique um ato do processo, como ouvir alguém.',
      proximo: 'Aguardar o cumprimento na outra cidade.' },
    { termos: ['edital'], titulo: 'Comunicação por edital',
      texto: 'A comunicação foi publicada em edital, usada quando a pessoa não é encontrada.',
      proximo: 'Aguardar o prazo do edital.' },
    { termos: ['juntada de ar', 'aviso de recebimento'], titulo: 'Comprovante de entrega dos Correios',
      texto: 'Foi anexado ao processo o comprovante de que uma carta foi entregue (ou não).',
      proximo: 'O processo segue a partir dessa comunicação.' },
    { termos: ['juntada de peticao', 'peticao juntada', 'juntada de documento', 'juntada'], titulo: 'Documento anexado',
      texto: 'Um documento ou pedido foi anexado ao processo.',
      proximo: 'Normalmente o juiz ou a outra parte analisa o que foi anexado.' },
    { termos: ['intimacao', 'intimado', 'intime-se', 'intimem-se'], titulo: 'Aviso oficial',
      texto: 'Uma das partes ou o advogado recebeu um aviso oficial do processo, muitas vezes com prazo para agir.',
      proximo: 'O escritório controla o prazo, se houver.' },
    { termos: ['disponibilizado no dje', 'publicado no dje', 'publicacao', 'diario de justica'], titulo: 'Publicação oficial',
      texto: 'Um ato do processo foi publicado no diário oficial da Justiça. Daí começam a contar os prazos.',
      proximo: 'O escritório controla o prazo, se houver.' },
    { termos: ['decurso de prazo', 'prazo decorrido', 'decorrido o prazo'], titulo: 'Prazo encerrado',
      texto: 'Terminou o prazo que uma das partes tinha para fazer algo no processo.',
      proximo: 'O processo segue para o próximo passo.' },
    { termos: ['vista ao ministerio publico', 'ministerio publico'], titulo: 'Análise do Ministério Público',
      texto: 'O processo foi para o Ministério Público dar sua opinião, o que é obrigatório em alguns casos.',
      proximo: 'Aguardar a manifestação do Ministério Público.' },
    { termos: ['emenda a inicial', 'emende a inicial', 'emendar a inicial'], titulo: 'Ajuste no pedido inicial',
      texto: 'O juiz pediu que o pedido inicial seja completado ou corrigido.',
      proximo: 'O escritório faz o ajuste e pode pedir algum documento a você.' },
    { termos: ['distribuicao', 'distribuido', 'protocolad'], titulo: 'Processo iniciado',
      texto: 'O processo foi registrado na Justiça e enviado para uma vara.',
      proximo: 'O juiz vai fazer a primeira análise.' },
    { termos: ['redistribuicao', 'redistribuido'], titulo: 'Mudança de vara',
      texto: 'O processo foi transferido para outra vara ou outro juiz.',
      proximo: 'O novo juízo segue com o processo.' },
    { termos: ['suspensao', 'suspenso', 'sobrestado', 'sobrestamento'], titulo: 'Processo parado por um tempo',
      texto: 'O processo foi suspenso por um período, por motivo previsto em lei ou pedido das partes.',
      proximo: 'Ele volta a andar quando terminar a suspensão.' },
    { termos: ['arquivamento definitivo', 'arquivado definitivamente', 'baixa definitiva'], titulo: 'Processo encerrado e arquivado',
      texto: 'O processo foi encerrado e arquivado.',
      proximo: 'Em regra, não há mais nada a fazer neste processo.' },
    { termos: ['arquivamento provisorio', 'arquivado provisoriamente'], titulo: 'Processo arquivado por enquanto',
      texto: 'O processo foi arquivado provisoriamente e pode voltar a andar se houver novidade.',
      proximo: 'O escritório acompanha se surgir algo novo.' },
    { termos: ['desarquivamento', 'desarquivado'], titulo: 'Processo reaberto',
      texto: 'O processo saiu do arquivo e voltou a andar.',
      proximo: 'Aguardar o próximo ato.' },
    { termos: ['extincao', 'extinto', 'extingo o processo'], titulo: 'Processo encerrado',
      texto: 'O processo foi encerrado pelo juiz.',
      proximo: 'O escritório vai explicar o motivo e se há algo a fazer.' },
    { termos: ['revelia', 'revel'], titulo: 'A outra parte não se defendeu',
      texto: 'A parte processada não apresentou defesa no prazo.',
      proximo: 'O processo segue. Isso não significa resultado garantido.' },
    { termos: ['segredo de justica', 'sigilo'], titulo: 'Processo em sigilo',
      texto: 'O processo corre em segredo de justiça: só as partes e seus advogados podem ver o conteúdo.',
      proximo: 'Nada muda para você.' },
    { termos: ['oficio', 'expedicao de oficio'], titulo: 'Comunicação a outro órgão',
      texto: 'O juiz mandou enviar uma comunicação a outro órgão, como um banco ou uma repartição.',
      proximo: 'Aguardar a resposta do órgão.' },
    { termos: ['certidao'], titulo: 'Certidão',
      texto: 'O cartório registrou uma informação oficial no processo, como a data de um prazo.',
      proximo: 'Normalmente é só um registro. Não depende de você.' },
    { termos: ['ato ordinatorio'], titulo: 'Movimento de rotina',
      texto: 'O cartório deu um andamento de rotina, sem decisão do juiz.',
      proximo: 'O processo segue normalmente.' },
    { termos: ['despacho', 'despachado'], titulo: 'Ordem do juiz',
      texto: 'O juiz deu uma ordem simples para o processo andar.',
      proximo: 'O escritório verifica se a ordem exige alguma providência.' },
    { termos: ['decisao', 'decisao interlocutoria'], titulo: 'Decisão do juiz',
      texto: 'O juiz decidiu uma questão do processo, antes da decisão final.',
      proximo: 'O escritório vai analisar a decisão.' }
  ];

  function norm(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function sugerir(andamento) {
    var t = norm(andamento);
    if (!t.trim()) return null;
    for (var i = 0; i < DIC.length; i++) {
      for (var j = 0; j < DIC[i].termos.length; j++) {
        if (t.indexOf(DIC[i].termos[j]) !== -1) {
          return { titulo: DIC[i].titulo, texto: DIC[i].texto, proximo: DIC[i].proximo, termo: DIC[i].termos[j] };
        }
      }
    }
    return null;
  }

  return { sugerir: sugerir, total: DIC.length };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Tradutor;


// ===== 99_Rotas.gs
/**
 * 99_Rotas.gs
 * Tabelas de comandos: qual função atende cada pedido do painel e da área do cliente, e quem pode usar.
 * As tabelas são montadas na primeira chamada, e não ao carregar o arquivo. Assim a ordem dos arquivos
 * no editor do Apps Script não importa: quando a função roda, todos os arquivos já foram carregados.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */

/** Papéis que podem aprovar e publicar (advogados) e papéis de administração. */
const GESTAO = ['admin', 'advogado'];
const ADMIN = ['admin'];

/** Comandos do painel do escritório. "papeis" limita quem pode usar; sem "papeis", qualquer usuário ativo. */
function acoesEscritorio_() {
  if (!acoesEscritorio_.tabela) {
    acoesEscritorio_.tabela = {
      // Conta e configuração
      me: { fn: (b, u) => ({ usuario: publicUser_(u) }) },
      hoje: { fn: painelHoje_ },
      minha_senha: { fn: trocarMinhaSenha_ },
      config_get: { fn: () => ({ config: configAdmin_() }) },
      config_save: { fn: salvarConfig_, papeis: GESTAO },

      // Site público, Revisor Ético e Dossiê
      site_aprovar: { fn: aprovarSite_, papeis: GESTAO },
      revisor_analisar: { fn: (b) => ({ revisao: Revisor.analisar(String(b.texto || '').slice(0, 20000), { tipo: b.tipo }) }) },
      areas_list: { fn: () => ({ itens: readRows_('areas').sort(byOrder_) }) },
      areas_save: { fn: salvarArea_ },
      equipe_list: { fn: () => ({ itens: readRows_('equipe').sort(byOrder_) }) },
      equipe_save: { fn: salvarEquipe_ },
      conteudos_list: { fn: () => ({ itens: readRows_('conteudos').sort((a, b) => String(b.atualizadoEm).localeCompare(String(a.atualizadoEm))) }) },
      conteudos_save: { fn: salvarConteudo_ },
      site_aprovar_item: { fn: aprovar_, papeis: GESTAO },
      site_excluir: { fn: excluirItemSite_, papeis: GESTAO },
      site_ordenar: { fn: ordenarSite_ },
      dossie_list: { fn: listarDossie_ },
      dossie_prova: { fn: baixarProva_ },

      // Contatos (CRM)
      atendimentos_list: { fn: listarAtendimentos_ },
      atendimento_update: { fn: atualizarAtendimento_ },
      atendimento_anexo: { fn: baixarAnexoAtendimento_ },
      atendimento_delete: { fn: excluirAtendimento_, papeis: GESTAO },
      atendimento_converter: { fn: converterAtendimento_, papeis: GESTAO },
      crm_novo: { fn: crmNovoContato_ },
      crm_registrar: { fn: crmRegistrar_ },
      crm_documento: { fn: crmDocumento_ },
      crm_relatorio: { fn: crmRelatorio_ },

      // Clientes
      clientes_list: { fn: listarClientes_ },
      cliente_save: { fn: salvarCliente_, papeis: GESTAO },
      cliente_nova_senha: { fn: novaSenhaCliente_, papeis: GESTAO },
      cliente_exportar: { fn: exportarCliente_, papeis: GESTAO },
      cliente_delete: { fn: excluirCliente_, papeis: ADMIN },

      // Casos
      casos_list: { fn: listarCasos_ },
      caso_get: { fn: verCaso_ },
      caso_save: { fn: salvarCaso_ },
      caso_delete: { fn: excluirCaso_, papeis: GESTAO },
      andamento_save: { fn: salvarAndamento_ },
      andamento_delete: { fn: excluirSimples_('andamentos') },
      pendencia_save: { fn: salvarPendencia_ },
      pendencia_delete: { fn: excluirSimples_('pendencias') },
      documento_upload: { fn: enviarDocumentoEscritorio_ },
      documento_baixar: { fn: (b) => baixarDocumento_(b.id) },
      documento_delete: { fn: excluirSimples_('documentos'), papeis: GESTAO },
      mensagem_enviar: { fn: mensagemEscritorio_ },
      reunioes_list: { fn: listarSimples_('reunioes') },
      reuniao_update: { fn: atualizarReuniao_ },
      termometro_list: { fn: listarSimples_('termometro') },
      termometro_tratar: { fn: tratarTermometro_ },
      propostas_list: { fn: listarSimples_('propostas') },
      proposta_save: { fn: salvarProposta_, papeis: GESTAO },
      proposta_enviar: { fn: enviarProposta_, papeis: GESTAO },
      proposta_delete: { fn: excluirSimples_('propostas'), papeis: GESTAO },

      // Usuários do escritório
      usuarios_list: { fn: () => ({ itens: readRows_('usuarios').map(publicUser_) }), papeis: ADMIN },
      usuario_save: { fn: salvarUsuario_, papeis: ADMIN },

      // Integrações
      integracoes_status: { fn: statusIntegracoes_, papeis: GESTAO },
      integracao_chave: { fn: salvarChave_, papeis: ADMIN },
      astrea_iniciar: { fn: astreaIniciar_, papeis: ADMIN },
      astrea_concluir: { fn: astreaConcluir_, papeis: ADMIN },
      astrea_processos: { fn: astreaProcessos_, papeis: GESTAO },
      astrea_vincular: { fn: astreaVincular_, papeis: GESTAO },
      astrea_importar: { fn: astreaImportar_ },
      datajud_buscar: { fn: datajudBuscar_ },
      datajud_importar: { fn: datajudImportar_ },
      ia_andamento: { fn: iaAndamento_ },
      ia_testar: { fn: iaTestar_, papeis: ADMIN },
      instagram_atualizar: { fn: instagramAtualizar_, papeis: GESTAO },
      noticias_testar: { fn: noticiasTestar_, papeis: GESTAO },

      // Mensalistas e cobranças
      demandas_list: { fn: listarDemandas_ },
      demanda_save: { fn: salvarDemanda_ },
      demanda_delete: { fn: excluirSimples_('demandas'), papeis: GESTAO },
      cobrancas_list: { fn: listarCobrancas_, papeis: GESTAO },
      cobranca_criar: { fn: cobrancaCriar_, papeis: GESTAO },
      cobranca_cancelar: { fn: cobrancaCancelar_, papeis: GESTAO },
      cobrancas_sincronizar: { fn: cobrancasSincronizar_, papeis: GESTAO },
      assinatura_criar: { fn: assinaturaCriar_, papeis: GESTAO },
      assinatura_cancelar: { fn: assinaturaCancelar_, papeis: GESTAO },
      asaas_testar: { fn: asaasTestar_, papeis: ADMIN },
      cobranca_manual_salvar: { fn: cobrancaManualSalvar_, papeis: GESTAO },
      cobranca_manual_baixa: { fn: cobrancaManualBaixa_, papeis: GESTAO },
      cobranca_boleto_baixar: { fn: (b) => { const x = findById_('cobrancas', b.id); if (!x || !x.boletoArquivo) throw publicError_('Boleto não encontrado.'); return { arquivo: arquivoPrivado_(x.boletoArquivo) }; }, papeis: GESTAO },

      // Cópia de segurança
      backup_exportar: { fn: backupExportar_, papeis: ADMIN }
    };
  }
  return acoesEscritorio_.tabela;
}

/** Comandos da área do cliente. Cada função recebe (pedido, cliente) e só enxerga os dados desse cliente. */
function acoesCliente_() {
  if (!acoesCliente_.tabela) {
    acoesCliente_.tabela = {
      client_me: clienteInicio_,
      client_mensagem: clienteMensagem_,
      client_upload: clienteUpload_,
      client_pendencia: clienteResponderPendencia_,
      client_documento: (b, c) => baixarDocumento_(b.id, c.id),
      client_reuniao: clienteReuniao_,
      client_termometro: clienteTermometro_,
      client_proposta_abrir: clientePropostaAbrir_,
      client_proposta_responder: clientePropostaResponder_,
      client_senha: clienteSenha_,
      client_meus_dados: (b, c) => ({ dados: dadosDoCliente_(c.id), geradoEm: agoraISO_() }),
      client_demanda_nova: clienteDemandaNova_,
      client_demandas_ordenar: clienteDemandasOrdenar_,
      client_demanda_comentar: clienteDemandaComentar_,
      client_cobrancas: clienteCobrancas_,
      client_pix: clientePix_,
      client_boleto_linha: clienteBoletoLinha_,
      client_boleto_arquivo: clienteBoletoArquivo_
    };
  }
  return acoesCliente_.tabela;
}

  return {doGet: doGet, doPost: doPost, prepararPlanilha: prepararPlanilha, criarUsuario_: criarUsuario_, salvarCliente_: salvarCliente_, salvarCaso_: salvarCaso_, salvarAndamento_: salvarAndamento_, salvarPendencia_: salvarPendencia_, salvarProposta_: salvarProposta_, enviarProposta_: enviarProposta_, criarAtendimento_: criarAtendimento_, readRows_: readRows_, writeRow_: writeRow_, findById_: findById_, setConfig_: setConfig_, getConfig_: getConfig_, clearPublicCache_: clearPublicCache_, agoraISO_: agoraISO_, hojeISO_: hojeISO_, somaDias_: somaDias_, novoId_: novoId_};
};
