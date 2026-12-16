/*
 * Modo demonstração: simulador dos serviços de fora (Astrea, DataJud do CNJ, Claude, Instagram, Asaas e os feeds de notícias dos tribunais).
 *
 * Substitui o UrlFetchApp do Google só na demonstração. O código do servidor é o mesmo da instalação real:
 * ele monta o pedido como faria de verdade, e este arquivo responde no mesmo formato que cada serviço usa,
 * com dados de exemplo. Nada sai do navegador, nenhuma chave real é usada e nenhuma cobrança é criada.
 *
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(function (raiz) {
  'use strict';

  // ------------------------------------------------------------------ utilidades

  const hojeISO = () => new Date().toISOString().slice(0, 10);
  const somaDias = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const somaMeses = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
  const digitos = (s) => String(s || '').replace(/\D/g, '');

  /** Número pseudoaleatório estável a partir de um texto (mesma entrada, mesma resposta). */
  function semente(texto) {
    let h = 2166136261;
    for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 100000) / 100000; };
  }

  function idAleatorio(prefixo, tamanho, alfabeto) {
    const abc = alfabeto || 'abcdefghijklmnopqrstuvwxyz0123456789';
    let s = '';
    for (let i = 0; i < tamanho; i++) s += abc[Math.floor(Math.random() * abc.length)];
    return prefixo + s;
  }

  function lerCorpo(opcoes) {
    const p = opcoes && opcoes.payload;
    if (!p) return {};
    if (typeof p === 'object') return p;
    try { return JSON.parse(p); } catch (e) { /* formulário */ }
    const o = {};
    String(p).split('&').forEach((par) => { const i = par.indexOf('='); if (i > 0) o[decodeURIComponent(par.slice(0, i))] = decodeURIComponent(par.slice(i + 1).replace(/\+/g, ' ')); });
    return o;
  }

  function cabecalho(opcoes, nome) {
    const h = (opcoes && opcoes.headers) || {};
    const k = Object.keys(h).filter((x) => x.toLowerCase() === nome.toLowerCase())[0];
    return k ? String(h[k]) : '';
  }

  /** Resposta no formato do UrlFetchApp do Google. */
  function resposta(codigo, corpo) {
    const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
    return { getResponseCode: () => codigo, getContentText: () => texto };
  }

  // ------------------------------------------------------------------ imagens (SVG e PNG gerados aqui)

  function base64(texto) {
    if (typeof raiz.btoa === 'function') return raiz.btoa(unescape(encodeURIComponent(texto)));
    return Buffer.from(texto, 'utf8').toString('base64'); // testes no Node
  }

  function escaparXml(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  /** Arte quadrada no estilo das artes do escritório, para os posts simulados do Instagram. */
  function arteInstagram(titulo, destaque, n) {
    const fundos = [['#0D0C2E', '#011548'], ['#011548', '#005A65'], ['#005A65', '#0D0C2E']][n % 3];
    const linhas = [];
    String(titulo).split(' ').forEach((p) => { const u = linhas[linhas.length - 1]; if (u && (u + ' ' + p).length <= 18) linhas[linhas.length - 1] = u + ' ' + p; else linhas.push(p); });
    const texto = linhas.slice(0, 4).map((l, i) => '<text x="80" y="' + (430 + i * 92) + '" font-size="76" font-family="Georgia, serif" fill="#fff">' + escaparXml(l) + '</text>').join('');
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + fundos[0] + '"/><stop offset="1" stop-color="' + fundos[1] + '"/></linearGradient></defs>' +
      '<rect width="1080" height="1080" fill="url(#g)"/>' +
      '<rect x="80" y="250" width="' + (40 + destaque.length * 26) + '" height="76" rx="6" fill="#005A65"/>' +
      '<text x="100" y="303" font-size="44" font-family="Arial, sans-serif" fill="#fff" letter-spacing="4">' + escaparXml(destaque.toUpperCase()) + '</text>' +
      texto +
      '<text x="80" y="990" font-size="34" font-family="Arial, sans-serif" fill="#cfd6e6">Publicação de exemplo · demonstração</text></svg>';
    return 'data:image/svg+xml;base64,' + base64(svg);
  }

  // PNG mínimo (tons de cinza, sem compressão), usado no QR Code simulado do Pix.
  const TABELA_CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = TABELA_CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
  const u32 = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  function blocoPng(tipo, dados) {
    const t = tipo.split('').map((c) => c.charCodeAt(0));
    return u32(dados.length).concat(t, dados, u32(crc32(t.concat(dados))));
  }
  function png(largura, altura, pixel) {
    const cru = [];
    for (let y = 0; y < altura; y++) { cru.push(0); for (let x = 0; x < largura; x++) cru.push(pixel(x, y)); }
    const zlib = [0x78, 0x01];
    for (let i = 0; i < cru.length; i += 65535) {
      const parte = cru.slice(i, i + 65535), fim = i + 65535 >= cru.length ? 1 : 0;
      zlib.push(fim, parte.length & 255, parte.length >>> 8, ~parte.length & 255, (~parte.length >>> 8) & 255);
      for (let j = 0; j < parte.length; j++) zlib.push(parte[j]);
    }
    let a = 1, b = 0;
    for (let i = 0; i < cru.length; i++) { a = (a + cru[i]) % 65521; b = (b + a) % 65521; }
    zlib.push.apply(zlib, u32(((b << 16) | a) >>> 0));
    const bytes = [137, 80, 78, 71, 13, 10, 26, 10]
      .concat(blocoPng('IHDR', u32(largura).concat(u32(altura), [8, 0, 0, 0, 0])), blocoPng('IDAT', zlib), blocoPng('IEND', []));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return typeof raiz.btoa === 'function' ? raiz.btoa(bin) : Buffer.from(bin, 'binary').toString('base64');
  }

  /** Desenho com aparência de QR Code (não é lido por aplicativos de banco: é só ilustração). */
  function qrSimulado(texto) {
    const N = 29, ESC = 7, MARGEM = 4, rnd = semente(texto);
    const mod = [];
    for (let y = 0; y < N; y++) { mod.push([]); for (let x = 0; x < N; x++) mod[y].push(rnd() > 0.5); }
    const olho = (ox, oy) => { for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) mod[oy + y][ox + x] = x === 0 || y === 0 || x === 6 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4); for (let i = -1; i <= 7; i++) [[ox + i, oy - 1], [ox + i, oy + 7], [ox - 1, oy + i], [ox + 7, oy + i]].forEach(([x, y]) => { if (x >= 0 && y >= 0 && x < N && y < N) mod[y][x] = false; }); };
    olho(0, 0); olho(N - 7, 0); olho(0, N - 7);
    const lado = (N + MARGEM * 2) * ESC;
    return png(lado, lado, (x, y) => {
      const mx = Math.floor(x / ESC) - MARGEM, my = Math.floor(y / ESC) - MARGEM;
      return mx >= 0 && my >= 0 && mx < N && my < N && mod[my][mx] ? 0 : 255;
    });
  }

  // ------------------------------------------------------------------ Pix e boleto de exemplo

  function crc16(t) {
    let c = 0xffff;
    for (let i = 0; i < t.length; i++) { c ^= t.charCodeAt(i) << 8; for (let k = 0; k < 8; k++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xffff : (c << 1) & 0xffff; }
    return c.toString(16).toUpperCase().padStart(4, '0');
  }
  const campoEmv = (id, valor) => id + String(valor.length).padStart(2, '0') + valor;

  /** Pix copia e cola no formato do Banco Central, com chave e recebedor fictícios. */
  function pixCopiaECola(valor, txid) {
    const conta = campoEmv('00', 'br.gov.bcb.pix') + campoEmv('01', 'demonstracao@example.com');
    const corpo = campoEmv('00', '01') + campoEmv('26', conta) + campoEmv('52', '0000') + campoEmv('53', '986') +
      campoEmv('54', Number(valor).toFixed(2)) + campoEmv('58', 'BR') + campoEmv('59', 'SIMULACAO ESCRITORIO') + campoEmv('60', 'FORTALEZA') +
      campoEmv('62', campoEmv('05', String(txid).replace(/[^A-Za-z0-9]/g, '').slice(0, 25))) + '6304';
    return corpo + crc16(corpo);
  }

  /** Linha digitável com 47 números, banco 000 (inexistente), vencimento e valor da cobrança. */
  function linhaDigitavel(valor, vencimento, id) {
    const fator = String(Math.max(1000, Math.round((new Date(vencimento + 'T12:00:00Z') - new Date('2022-05-29T12:00:00Z')) / 86400000) + 1000)).slice(-4);
    const v = String(Math.round(Number(valor) * 100)).padStart(10, '0');
    const livre = (digitos(id) + '1234567890123456789012345').slice(0, 25);
    const n = '0009' + livre.slice(0, 5) + '1' + livre.slice(5, 15) + '2' + livre.slice(15, 25) + '3' + '9' + fator + v;
    return n.slice(0, 5) + '.' + n.slice(5, 10) + ' ' + n.slice(10, 15) + '.' + n.slice(15, 21) + ' ' + n.slice(21, 26) + '.' + n.slice(26, 32) + ' ' + n.slice(32, 33) + ' ' + n.slice(33, 47);
  }

  // ------------------------------------------------------------------ simulador

  /**
   * dep: { ler(chave, padrao), gravar(chave, valor), limparCache(prefixo) } do modo demonstração.
   * Devolve { UrlFetchApp, imagem(id), painel } — painel traz os botões "simular" das telas de demonstração.
   */
  function criarSimuladorDemo(dep) {
    const estado = Object.assign({ astreaAutorizado: false, astreaDevice: '', clientes: {}, cobrancas: {}, assinaturas: {} }, dep.ler('simulador', {}));
    const salvar = () => dep.gravar('simulador', estado);

    // ------------------------------------------------ Astrea (Aurum)

    const PROCESSOS_ASTREA = [
      { id: '4815001', lawsuitNumber: '0201234-56.2025.8.06.0001', title: 'Construtora Exemplo x Comercial Alfa (cobrança)', court: 'TJCE · 12ª Vara Cível de Fortaleza', customers: [{ name: 'Construtora Exemplo Ltda' }], status: 'ACTIVE' },
      { id: '4815002', lawsuitNumber: '3004567-89.2025.8.06.0167', title: 'Maria Souza x Banco Exemplo (cobrança indevida)', court: 'TJCE · Juizado Especial Cível de Sobral', customers: [{ name: 'Maria Souza (exemplo)' }], status: 'ACTIVE' },
      { id: '4815003', lawsuitNumber: '0000876-12.2024.5.07.0003', title: 'Reclamação trabalhista (encarregado de obra)', court: 'TRT7 · 3ª Vara do Trabalho de Fortaleza', customers: [{ name: 'Construtora Exemplo Ltda' }], status: 'ACTIVE' }
    ];
    const TERMOS = [
      ['Distribuído por sorteio', 'DISTRIBUTION'], ['Conclusos para despacho', 'CONCLUSION'], ['Despacho de mero expediente', 'ORDER'],
      ['Expedição de mandado de citação', 'SUMMONS'], ['Juntada de petição de contestação', 'JOINDER'], ['Audiência de conciliação designada', 'HEARING'],
      ['Conclusos para decisão', 'CONCLUSION'], ['Decisão interlocutória', 'DECISION'], ['Publicado no Diário de Justiça Eletrônico', 'PUBLICATION']
    ];

    function astrea(url, opcoes) {
      const caminho = url.replace(/^https:\/\/api\.astrea\.net\.br/, '').split('?')[0];
      const corpo = lerCorpo(opcoes);
      if (caminho === '/auth/device') {
        if (!corpo.client_id || !corpo.client_secret) return resposta(401, { error: 'invalid_client' });
        estado.astreaDevice = idAleatorio('dev_', 24);
        estado.astreaAutorizado = false;
        salvar();
        return resposta(200, { device_code: estado.astreaDevice, user_code: 'DEMO-' + Math.floor(1000 + Math.random() * 9000), verification_uri: 'https://app.astrea.net.br/device', verification_uri_complete: 'https://app.astrea.net.br/device?demo=1', expires_in: 600, interval: 5 });
      }
      if (caminho === '/token') {
        if (corpo.grant_type === 'refresh_token') return resposta(200, { access_token: idAleatorio('at_', 32), refresh_token: corpo.refresh_token, expires_in: 600, token_type: 'Bearer' });
        if (corpo.device_code !== estado.astreaDevice) return resposta(400, { error: 'expired_token' });
        if (!estado.astreaAutorizado) return resposta(400, { error: 'authorization_pending' });
        return resposta(200, { access_token: idAleatorio('at_', 32), refresh_token: idAleatorio('rt_', 32), expires_in: 600, token_type: 'Bearer' });
      }
      if (!/^Bearer at_/.test(cabecalho(opcoes, 'Authorization'))) return resposta(401, { code: 'UNAUTHORIZED' });
      if (caminho === '/v1/api/lawsuits/query') {
        return resposta(200, { items: PROCESSOS_ASTREA.map((p, i) => Object.assign({}, p, { lastMovementDate: somaDias(hojeISO(), -(i * 4 + 1)) })), nextCursor: '' });
      }
      const m = /^\/v1\/api\/lawsuits\/([^/]+)\/historicals\/query$/.exec(caminho);
      if (m) {
        const id = decodeURIComponent(m[1]), rnd = semente('astrea' + id);
        const inicio = corpo.beginDate || somaDias(hojeISO(), -90), fim = corpo.endDate || hojeISO();
        const itens = TERMOS.slice(0, 5 + Math.floor(rnd() * 4)).map((t, i, lista) => ({
          id: id + '-' + (i + 1), date: somaDias(hojeISO(), -((lista.length - i) * 8)) + 'T10:00:00-03:00', description: t[0], type: t[1]
        })).filter((h) => h.date.slice(0, 10) >= inicio && h.date.slice(0, 10) <= fim);
        return resposta(200, { items: itens.reverse(), nextCursor: '' });
      }
      return resposta(404, { code: 'NOT_FOUND' });
    }

    // ------------------------------------------------ DataJud (CNJ)

    const ORGAOS = { tjce: 'Vara Cível da Comarca de Fortaleza', trt7: 'Vara do Trabalho de Fortaleza', trf5: 'Vara Federal da Seção Judiciária do Ceará', stj: 'Gabinete de Ministro' };
    const MOVIMENTOS_CNJ = [
      [26, 'Distribuição', [{ nome: 'sorteio' }]], [51, 'Conclusão', [{ nome: 'para despacho' }]], [11010, 'Mero expediente', []],
      [60, 'Expedição de documento', [{ nome: 'Mandado' }]], [85, 'Petição', [{ nome: 'Contestação' }]], [970, 'Audiência', [{ nome: 'conciliação' }, { nome: 'designada' }]],
      [51, 'Conclusão', [{ nome: 'para decisão' }]], [332, 'Concessão', [{ nome: 'tutela provisória' }]], [92, 'Publicação', []], [85, 'Petição', [{ nome: 'Réplica' }]]
    ];

    function datajud(url, opcoes) {
      if (!/^APIKey .+/.test(cabecalho(opcoes, 'Authorization'))) return resposta(401, { error: 'Unauthorized' });
      const alias = (/api_publica_([a-z0-9-]+)\/_search/.exec(url) || [])[1] || 'tjce';
      const numero = (((lerCorpo(opcoes).query || {}).match || {}).numeroProcesso) || '';
      const rnd = semente('cnj' + numero);
      const qtd = 6 + Math.floor(rnd() * 4);
      const movimentos = MOVIMENTOS_CNJ.slice(0, qtd).map((m, i) => ({
        // o último movimento é de ontem, para a importação sempre trazer novidade na demonstração
        codigo: m[0], nome: m[1], dataHora: somaDias(hojeISO(), -(i === qtd - 1 ? 1 : (qtd - i) * 9 + Math.floor(rnd() * 3))) + 'T' + String(9 + i).padStart(2, '0') + ':30:00.000Z',
        complementosTabelados: m[2].map((c) => ({ nome: c.nome, descricao: c.nome }))
      }));
      const vara = (1 + Math.floor(rnd() * 30)) + 'ª ';
      return resposta(200, { took: 12, timed_out: false, hits: { total: { value: 1 }, hits: [{ _index: 'api_publica_' + alias, _source: {
        numeroProcesso: numero, tribunal: alias.toUpperCase(), grau: 'G1', dataAjuizamento: somaDias(hojeISO(), -(qtd * 9 + 20)).replace(/-/g, '') + '000000',
        classe: { codigo: 7, nome: alias.indexOf('trt') === 0 ? 'Ação Trabalhista - Rito Ordinário' : 'Procedimento Comum Cível' },
        orgaoJulgador: { nome: vara + (ORGAOS[alias] || 'Vara') }, movimentos: movimentos
      } }] } });
    }

    // ------------------------------------------------ Claude (Anthropic)

    const EXPLICACOES = [
      [/contesta/i, 'A outra parte apresentou a defesa', 'A outra parte entregou ao juiz a versão dela sobre o caso. Isso é normal e esperado.', 'Vamos analisar a defesa e responder, se for preciso.'],
      [/audi[eê]ncia/i, 'Audiência marcada', 'O juiz marcou uma audiência. É um encontro para tentar um acordo ou ouvir as partes.', 'O escritório vai confirmar a data e orientar você antes.'],
      [/conclus/i, 'O processo está com o juiz', 'O processo foi enviado ao juiz para ele analisar e decidir o próximo passo.', 'Aguardar a decisão do juiz. Não há nada a fazer agora.'],
      [/cita[çc]/i, 'A outra parte vai ser avisada', 'A Justiça enviou um aviso oficial para a outra parte saber do processo.', 'Depois do aviso, a outra parte terá prazo para se defender.'],
      [/senten/i, 'O juiz decidiu o processo', 'Saiu a decisão do juiz sobre o pedido. O advogado vai explicar o que ela significa.', 'O escritório vai avaliar a decisão e os próximos passos.'],
      [/tutela|liminar/i, 'O juiz deu uma decisão urgente', 'O juiz analisou um pedido urgente antes do fim do processo.', 'O escritório vai explicar o efeito prático da decisão.']
    ];

    function claude(url, opcoes) {
      if (!cabecalho(opcoes, 'x-api-key')) return resposta(401, { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } });
      const corpo = lerCorpo(opcoes);
      const schema = (((corpo.output_config || {}).format || {}).schema) || {};
      const pergunta = String(((corpo.messages || [])[0] || {}).content || '');
      let saida;
      if ((schema.required || []).indexOf('ok') !== -1) saida = { ok: 'ok' };
      else {
        const termo = pergunta.replace(/^Andamento técnico:\s*/i, '').trim();
        const achado = EXPLICACOES.filter((e) => e[0].test(termo))[0];
        saida = achado ? { titulo: achado[1], explicacao: achado[2], proximoPasso: achado[3] }
          : { titulo: 'Nova movimentação no processo', explicacao: 'O processo teve uma movimentação ("' + termo.slice(0, 80) + '"). Isso faz parte do andamento normal.', proximoPasso: 'O advogado vai conferir e avisar se houver algo a fazer.' };
      }
      const texto = JSON.stringify(saida);
      return resposta(200, { id: idAleatorio('msg_demo_', 20), type: 'message', role: 'assistant', model: corpo.model, content: [{ type: 'text', text: texto }], stop_reason: 'end_turn', usage: { input_tokens: 180 + pergunta.length, output_tokens: 40 + texto.length } });
    }

    // ------------------------------------------------ Instagram

    const POSTS_INSTAGRAM = [
      ['Você sabe o que é uma holding familiar?', 'Família', 'Holding familiar: entenda em poucas palavras como ela organiza os bens da família. Conteúdo informativo.'],
      ['Contrato social: quando atualizar', 'Empresas', 'Mudou de endereço, de sócios ou de atividade? O contrato social precisa acompanhar. Conteúdo informativo.'],
      ['Auto de infração: prazos de defesa', 'Tributário', 'Recebeu um auto de infração? Fique atento aos prazos de defesa administrativa. Conteúdo informativo.'],
      ['Ligue já: últimas vagas!', 'Promoção', 'Ligue já! Últimas vagas para revisão do seu benefício. Aproveite, só hoje.'],
      ['Distrato de imóvel na planta', 'Imobiliário', 'Desistiu do imóvel na planta? Entenda como funciona o distrato. Conteúdo informativo.'],
      ['Banco de horas: o que diz a lei', 'Trabalhista', 'Banco de horas precisa de regras claras. Veja os pontos principais. Conteúdo informativo.'],
      ['LGPD para pequenas empresas', 'Empresas', 'Sua empresa guarda dados de clientes? A LGPD vale para você também. Conteúdo informativo.']
    ];
    const IMAGENS = {};
    POSTS_INSTAGRAM.forEach((p, i) => { IMAGENS['demoa0' + i] = () => arteInstagram(p[0], p[1], i); });

    function instagram(url) {
      const token = (/access_token=([^&]+)/.exec(url) || [])[1];
      if (!token) return resposta(400, { error: { message: 'Missing access token', type: 'OAuthException', code: 190 } });
      if (/\/refresh_access_token/.test(url)) return resposta(200, { access_token: decodeURIComponent(token), token_type: 'bearer', expires_in: 5184000 });
      if (/\/me\/media/.test(url)) {
        return resposta(200, { data: POSTS_INSTAGRAM.map((p, i) => ({
          id: '1790000000000' + i, caption: p[2], media_type: 'IMAGE', media_url: 'https://lh3.googleusercontent.com/d/demoa0' + i,
          permalink: 'https://www.instagram.com/', timestamp: somaDias(hojeISO(), -i * 3) + 'T12:00:00+0000'
        })), paging: {} });
      }
      return resposta(404, { error: { message: 'Unsupported request' } });
    }

    // ------------------------------------------------ Asaas

    function atualizarVencidas() {
      Object.keys(estado.cobrancas).forEach((id) => { const p = estado.cobrancas[id]; if (p.status === 'PENDING' && p.dueDate < hojeISO()) p.status = 'OVERDUE'; });
    }

    function novaCobranca(dados, base) {
      const id = idAleatorio('pay_', 16);
      const codigo = id.slice(4);
      const site = /sandbox/.test(base) ? 'https://sandbox.asaas.com' : 'https://www.asaas.com';
      const p = Object.assign({ object: 'payment', id: id, dateCreated: hojeISO(), billingType: 'UNDEFINED', status: 'PENDING', deleted: false,
        invoiceUrl: site + '/i/' + codigo, bankSlipUrl: site + '/b/pdf/' + codigo, invoiceNumber: String(100000 + Object.keys(estado.cobrancas).length + 1) }, dados);
      estado.cobrancas[id] = p;
      return p;
    }

    /** Como no Asaas: a cobrança de cada mês de uma assinatura aparece cerca de 40 dias antes do vencimento. */
    function gerarMensalidades(base) {
      Object.keys(estado.assinaturas).forEach((sid) => {
        const s = estado.assinaturas[sid];
        while (!s.deleted && s.nextDueDate <= somaDias(hojeISO(), 40)) {
          novaCobranca({ customer: s.customer, subscription: sid, value: s.value, dueDate: s.nextDueDate, description: s.description, externalReference: s.externalReference }, base);
          s.nextDueDate = somaMeses(s.nextDueDate, 1);
        }
      });
    }

    function erroAsaas(codigo, descricao) { return resposta(400, { errors: [{ code: codigo, description: descricao }] }); }

    function asaas(url, opcoes) {
      if (!/^\$aact_/.test(cabecalho(opcoes, 'access_token'))) return resposta(401, { errors: [{ code: 'invalid_access_token', description: 'A chave de API informada não pertence a este ambiente' }] });
      const base = (/^https:\/\/[^/]+\/v3/.exec(url) || [''])[0];
      const metodo = String((opcoes && opcoes.method) || 'get').toLowerCase();
      const [caminho, consulta] = url.slice(base.length).split('?');
      const q = {};
      String(consulta || '').split('&').filter(Boolean).forEach((par) => { const [k, v] = par.split('='); q[k] = decodeURIComponent(v || ''); });
      const corpo = lerCorpo(opcoes);
      let m;

      if (caminho === '/customers' && metodo === 'post') {
        const doc = digitos(corpo.cpfCnpj);
        if (doc.length !== 11 && doc.length !== 14) return erroAsaas('invalid_cpfCnpj', 'O CPF/CNPJ informado é inválido.');
        const c = { object: 'customer', id: idAleatorio('cus_', 12, '0123456789'), name: corpo.name, cpfCnpj: doc, email: corpo.email || '', externalReference: corpo.externalReference || '' };
        estado.clientes[c.id] = c; salvar();
        return resposta(200, c);
      }
      if (caminho === '/payments' && metodo === 'post') {
        if (!estado.clientes[corpo.customer]) return erroAsaas('invalid_customer', 'Cliente não encontrado.');
        const p = novaCobranca({ customer: corpo.customer, value: Number(corpo.value), dueDate: corpo.dueDate, description: corpo.description || '', externalReference: corpo.externalReference || '' }, base);
        salvar();
        return resposta(200, p);
      }
      if (caminho === '/subscriptions' && metodo === 'post') {
        if (!estado.clientes[corpo.customer]) return erroAsaas('invalid_customer', 'Cliente não encontrado.');
        const s = { object: 'subscription', id: idAleatorio('sub_', 16), customer: corpo.customer, value: Number(corpo.value), nextDueDate: corpo.nextDueDate, cycle: corpo.cycle || 'MONTHLY', description: corpo.description || '', externalReference: corpo.externalReference || '', status: 'ACTIVE', deleted: false };
        estado.assinaturas[s.id] = s;
        gerarMensalidades(base); salvar();
        return resposta(200, s);
      }
      if ((m = /^\/subscriptions\/([^/]+)$/.exec(caminho)) && metodo === 'delete') {
        const s = estado.assinaturas[m[1]];
        if (!s) return resposta(404, { errors: [{ code: 'not_found', description: 'Assinatura não encontrada.' }] });
        s.deleted = true; s.status = 'INACTIVE';
        Object.keys(estado.cobrancas).forEach((id) => { const p = estado.cobrancas[id]; if (p.subscription === s.id && (p.status === 'PENDING' || p.status === 'OVERDUE')) p.deleted = true; });
        salvar();
        return resposta(200, { deleted: true, id: s.id });
      }
      if (caminho === '/payments' && metodo === 'get') {
        gerarMensalidades(base); atualizarVencidas(); salvar();
        const todas = Object.keys(estado.cobrancas).map((id) => estado.cobrancas[id]).filter((p) => !q.customer || p.customer === q.customer);
        const offset = Number(q.offset) || 0, limite = Number(q.limit) || 10;
        return resposta(200, { object: 'list', hasMore: offset + limite < todas.length, totalCount: todas.length, limit: limite, offset: offset, data: todas.slice(offset, offset + limite) });
      }
      if ((m = /^\/payments\/([^/]+)(\/pixQrCode|\/identificationField)?$/.exec(caminho))) {
        const p = estado.cobrancas[m[1]];
        if (!p) return resposta(404, { errors: [{ code: 'not_found', description: 'Cobrança não encontrada.' }] });
        if (metodo === 'delete') { p.deleted = true; salvar(); return resposta(200, { deleted: true, id: p.id }); }
        if (m[2] === '/pixQrCode') {
          const payload = pixCopiaECola(p.value, p.id);
          return resposta(200, { encodedImage: qrSimulado(payload), payload: payload, expirationDate: somaDias(p.dueDate, 1) + ' 23:59:59' });
        }
        if (m[2] === '/identificationField') {
          const linha = linhaDigitavel(p.value, p.dueDate, p.invoiceNumber);
          return resposta(200, { identificationField: linha, nossoNumero: p.invoiceNumber, barCode: digitos(linha).slice(0, 44) });
        }
        atualizarVencidas();
        return resposta(200, p);
      }
      return resposta(404, { errors: [{ code: 'not_found', description: 'Recurso não encontrado.' }] });
    }

    // ------------------------------------------------ feeds de notícias e informativos (RSS e Atom)

    /**
     * Notícias de exemplo, com links para a página inicial de cada órgão. O formato é o mesmo dos feeds reais:
     * RSS 2.0 com data em português (como o do STJ) e Atom para os informativos.
     */
    const NOTICIAS_EXEMPLO = [
      ['Notícia de exemplo: tribunal uniformiza entendimento sobre prazo em recursos', 'https://www.stj.jus.br/'],
      ['Notícia de exemplo: plenário conclui julgamento sobre direito do consumidor', 'https://portal.stf.jus.br/'],
      ['Notícia de exemplo: conselho publica nova orientação sobre processo eletrônico', 'https://www.cnj.jus.br/'],
      ['Notícia de exemplo: corte define tese sobre contratos bancários', 'https://www.stj.jus.br/'],
      ['Notícia de exemplo: mutirão de conciliação atende famílias no Ceará', 'https://www.tjce.jus.br/'],
      ['Notícia de exemplo: tribunal trabalhista divulga calendário de audiências', 'https://www.tst.jus.br/']
    ];
    const INFORMATIVOS_EXEMPLO = [
      ['Informativo de exemplo: edição com julgados de direito civil e processual', 'https://www.stj.jus.br/'],
      ['Informativo de exemplo: edição com destaques de direito tributário', 'https://www.stj.jus.br/'],
      ['Informativo de exemplo: edição extraordinária sobre recursos repetitivos', 'https://www.stj.jus.br/']
    ];
    const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sab'];
    const MESES_PT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

    function dataRssPt(iso) {
      const d = new Date(iso + 'T10:00:00Z');
      return DIAS_SEMANA[d.getUTCDay()] + ', ' + MESES_PT[d.getUTCMonth()] + ' ' + String(d.getUTCDate()).padStart(2, '0') + ' ' + d.getUTCFullYear() + ' 10:00:00';
    }

    function feedRss(lista) {
      const itens = lista.map(([titulo, link], i) => '<item><title><![CDATA[' + titulo + ']]></title><link>' + link + '</link>' +
        '<description><![CDATA[Texto da notícia, que o site não copia.]]></description><pubDate>' + dataRssPt(somaDias(hojeISO(), -i)) + '</pubDate></item>').join('');
      return '<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>Notícias (exemplo)</title>' + itens + '</channel></rss>';
    }

    function feedAtom(lista) {
      const itens = lista.map(([titulo, link], i) => '<entry><title>' + escaparXml(titulo) + '</title><link href="' + escaparXml(link) + '"/>' +
        '<updated>' + somaDias(hojeISO(), -2 - i * 7) + 'T12:00:00Z</updated><summary>Resumo que o site não copia.</summary></entry>').join('');
      return '<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><title>Informativos (exemplo)</title>' + itens + '</feed>';
    }

    function feedNoticias(u) {
      if (/InformativoFeed|TesesFeed|PesquisaProntaFeed/i.test(u)) return resposta(200, feedAtom(INFORMATIVOS_EXEMPLO));
      const host = (/^https?:\/\/([^/?#:]+)/i.exec(u) || [])[1].toLowerCase();
      if (/(^|\.)stj\.jus\.br$/.test(host)) return resposta(200, feedRss(NOTICIAS_EXEMPLO));
      // Fonte extra cadastrada no painel: notícias de exemplo com o nome e a página inicial do próprio órgão.
      return resposta(200, feedRss(NOTICIAS_EXEMPLO.slice(0, 3).map(([t]) => [t + ' (' + host + ')', 'https://' + host + '/'])));
    }

    // ------------------------------------------------ roteador (UrlFetchApp.fetch)

    function buscar(url, opcoes) {
      const u = String(url || '');
      if (/^https:\/\/api\.astrea\.net\.br\//.test(u)) return astrea(u, opcoes);
      if (/^https:\/\/api-publica\.datajud\.cnj\.jus\.br\//.test(u)) return datajud(u, opcoes);
      if (/^https:\/\/api\.anthropic\.com\//.test(u)) return claude(u, opcoes);
      if (/^https:\/\/graph\.instagram\.com\//.test(u)) return instagram(u);
      if (/^https:\/\/api(-sandbox)?\.asaas\.com\/v3\//.test(u)) return asaas(u, opcoes);
      if (/^https?:\/\/[^/?#]+\.(jus|leg|gov|mp)\.br\//i.test(u)) return feedNoticias(u);
      return resposta(503, { code: 'DEMO', message: 'Serviço não simulado na demonstração.' });
    }

    // ------------------------------------------------ ações das telas de demonstração

    const painel = {
      /** Na página simulada da Aurum: a pessoa entrou e autorizou o acesso. */
      autorizarAstrea() { estado.astreaAutorizado = true; salvar(); },

      /** Dados da página simulada de pagamento do Asaas, a partir do código do link (/i/código ou /b/pdf/código). */
      cobranca(codigo) {
        const p = estado.cobrancas['pay_' + codigo];
        if (!p) return null;
        atualizarVencidas();
        const c = estado.clientes[p.customer] || {};
        return Object.assign({}, p, {
          clienteNome: c.name || '', pix: pixCopiaECola(p.value, p.id), qr: 'data:image/png;base64,' + qrSimulado(pixCopiaECola(p.value, p.id)),
          linhaDigitavel: linhaDigitavel(p.value, p.dueDate, p.invoiceNumber), paga: ['RECEIVED', 'CONFIRMED', 'RECEIVED_IN_CASH'].indexOf(p.status) !== -1
        });
      },

      /** Simula a confirmação do pagamento, como o Asaas faria depois do Pix, do cartão ou da compensação do boleto. */
      pagar(codigo, forma) {
        const p = estado.cobrancas['pay_' + codigo];
        if (!p || p.deleted) return false;
        p.billingType = forma === 'cartao' ? 'CREDIT_CARD' : forma === 'boleto' ? 'BOLETO' : 'PIX';
        p.status = forma === 'cartao' ? 'CONFIRMED' : 'RECEIVED';
        p.paymentDate = hojeISO(); p.clientPaymentDate = hojeISO();
        salvar();
        dep.limparCache('sync_cb_'); // a área do cliente busca a situação nova no Asaas na próxima abertura
        return true;
      }
    };

    return {
      UrlFetchApp: { fetch: buscar },
      imagem: (id) => (IMAGENS[id] ? IMAGENS[id]() : ''),
      painel: painel
    };
  }

  raiz.criarSimuladorDemo = criarSimuladorDemo;
  if (typeof module !== 'undefined' && module.exports) module.exports = { criarSimuladorDemo: criarSimuladorDemo };
})(typeof window !== 'undefined' ? window : globalThis);
