/**
 * ferramentas/montar.js
 * Gera os arquivos derivados a partir das fontes. Rode depois de mudar o servidor, o Revisor ou o Tradutor:
 *
 *   node ferramentas/montar.js
 *
 * O que ele faz:
 *  1. copia js/core/revisor.js e js/core/tradutor.js para apps-script/90_Revisor.gs e 91_Tradutor.gs
 *     (a mesma regra roda no navegador e no servidor);
 *  2. grava apps-script/appsscript.json (fuso, Drive API, App da Web);
 *  3. junta todos os apps-script/*.gs em js/demo/codigo-servidor.js, o servidor do modo demonstração.
 *
 * Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const SERVIDOR = path.join(RAIZ, 'apps-script');
const DIREITOS = 'Plataforma para escritórios de advocacia. Os direitos são da Antero Consultoria e Registro de Marcas.';

/** Arquivos copiados do navegador para o servidor. */
const COPIAS = [
  { origem: 'js/core/revisor.js', destino: '90_Revisor.gs', assunto: 'Revisor Ético da OAB' },
  { origem: 'js/core/tradutor.js', destino: '91_Tradutor.gs', assunto: 'Tradutor de andamentos para linguagem simples' }
];

/** Funções do servidor que o modo demonstração e os testes usam diretamente. */
const EXPOSTAS = ['doGet', 'doPost', 'prepararPlanilha', 'criarUsuario_', 'salvarCliente_', 'salvarCaso_', 'salvarAndamento_', 'salvarPendencia_',
  'salvarProposta_', 'enviarProposta_', 'criarAtendimento_', 'readRows_', 'writeRow_', 'findById_', 'setConfig_', 'getConfig_', 'clearPublicCache_',
  'agoraISO_', 'hojeISO_', 'somaDias_', 'novoId_'];

/** Serviços do Google que o modo demonstração substitui por versões no navegador (js/demo/shims.js). */
const SERVICOS_GOOGLE = ['SpreadsheetApp', 'CacheService', 'PropertiesService', 'LockService', 'Utilities', 'DriveApp', 'Drive', 'MailApp',
  'UrlFetchApp', 'ScriptApp', 'ContentService'];

const MANIFESTO = {
  timeZone: 'America/Fortaleza',
  dependencies: { enabledAdvancedServices: [{ userSymbol: 'Drive', serviceId: 'drive', version: 'v3' }] },
  exceptionLogging: 'STACKDRIVER',
  runtimeVersion: 'V8',
  webapp: { executeAs: 'USER_DEPLOYING', access: 'ANYONE_ANONYMOUS' }
};

function ler(relativo) {
  return fs.readFileSync(path.join(RAIZ, relativo), 'utf8');
}

function copiarRegrasCompartilhadas() {
  COPIAS.forEach((c) => {
    const cabecalho = '/**\n * ' + c.destino + '\n * ' + c.assunto + '.\n * CÓPIA de ' + c.origem + ', gerada por ferramentas/montar.js. Edite o original, não este arquivo.\n *\n * ' + DIREITOS + '\n */\n\n';
    fs.writeFileSync(path.join(SERVIDOR, c.destino), cabecalho + ler(c.origem));
  });
}

function gravarManifesto() {
  fs.writeFileSync(path.join(SERVIDOR, 'appsscript.json'), JSON.stringify(MANIFESTO, null, 2) + '\n');
}

/** Lista os arquivos do servidor na ordem do nome (01_ ... 99_). */
function arquivosDoServidor() {
  return fs.readdirSync(SERVIDOR).filter((f) => f.endsWith('.gs')).sort();
}

function gerarServidorDemo(arquivos) {
  const codigo = arquivos.map((f) => '\n// ===== ' + f + '\n' + fs.readFileSync(path.join(SERVIDOR, f), 'utf8')).join('\n');
  const saida = '/*\n * Gerado por ferramentas/montar.js a partir de apps-script/*.gs. Não edite à mão.\n' +
    ' * É o MESMO servidor, rodando no navegador para a demonstração.\n * ' + DIREITOS + '\n */\n' +
    'window.criarServidorDemo = function (G) {\n' +
    SERVICOS_GOOGLE.map((g) => '  var ' + g + ' = G.' + g + ';').join('\n') + '\n' +
    codigo + '\n  return {' + EXPOSTAS.map((e) => e + ': ' + e).join(', ') + '};\n};\n';
  fs.writeFileSync(path.join(RAIZ, 'js/demo/codigo-servidor.js'), saida);
  return saida.length;
}

copiarRegrasCompartilhadas();
gravarManifesto();
const arquivos = arquivosDoServidor();
const tamanho = gerarServidorDemo(arquivos);
console.log(arquivos.length + ' arquivos .gs; servidor da demonstração com ' + Math.round(tamanho / 1024) + ' KB');
