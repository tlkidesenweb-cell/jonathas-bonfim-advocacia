/*
 * Comunicação com o servidor (Google Apps Script) ou, sem servidor, com o modo demonstração.
 * O corpo vai como text/plain para evitar a pré-verificação de CORS do Google.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
class ApiErro extends Error {
  constructor(mensagem, codigo, extra) {
    super(mensagem);
    this.name = 'ApiErro';
    this.codigo = codigo || 'FALHA';
    this.extra = extra || {};
  }
}

window.Api = (() => {
  const cfg = window.APP_CONFIG || {};
  const configurado = () => /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(String(cfg.apiUrl || '').trim());
  let demoPromessa = null;

  function carregarScript(src) {
    return new Promise((ok, falha) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = ok;
      s.onerror = () => falha(new ApiErro('Não foi possível abrir a demonstração.', 'DEMO'));
      document.head.appendChild(s);
    });
  }

  // Ao mudar os dados de exemplo (semente), suba este número: a demonstração recomeça limpa no navegador de quem já a abriu.
  const VERSAO_DADOS_DEMO = '4';
  const CHAVE_VERSAO_DEMO = 'demoAdvVersaoDados';

  const armazenamento = {
    ler: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    gravar: (k, v) => localStorage.setItem(k, v)
  };

  function apagarDadosDemo() {
    try { Object.keys(localStorage).filter((k) => k.indexOf('demoAdv_') === 0).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* navegador sem armazenamento */ }
  }

  function demo() {
    if (!demoPromessa) {
      demoPromessa = (async () => {
        for (const s of ['js/demo/simulador.js', 'js/demo/shims.js', 'js/demo/codigo-servidor.js', 'js/demo/semente.js', 'js/demo/telas.js']) await carregarScript(s);
        if (armazenamento.ler(CHAVE_VERSAO_DEMO) !== VERSAO_DADOS_DEMO) {
          apagarDadosDemo();
          armazenamento.gravar(CHAVE_VERSAO_DEMO, VERSAO_DADOS_DEMO);
        }
        const shims = window.criarShimsDemo(armazenamento);
        window.SimuladorDemo = shims.demo.simulador; // botões das páginas simuladas (js/demo/telas.js)
        const srv = window.criarServidorDemo(shims);
        if (!shims.demo.temDados()) window.semearDemo(srv);
        return { srv, shims };
      })();
    }
    return demoPromessa;
  }

  // No modo demonstração as imagens ficam no navegador: troca o endereço do Google pelo arquivo guardado.
  function trocarImagens(v, shims) {
    if (typeof v === 'string') {
      const m = /^https:\/\/lh3\.googleusercontent\.com\/d\/(demo[a-f0-9]+)$/.exec(v);
      return m ? (shims.demo.imagem(m[1]) || v) : v;
    }
    if (Array.isArray(v)) return v.map((x) => trocarImagens(x, shims));
    if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { o[k] = trocarImagens(v[k], shims); }); return o; }
    return v;
  }

  function conferir(payload) {
    if (!payload || payload.ok !== true) {
      const extra = Object.assign({}, payload || {});
      delete extra.ok; delete extra.error; delete extra.code;
      throw new ApiErro((payload && payload.error) || 'Não foi possível concluir.', (payload && payload.code) || 'FALHA', extra);
    }
    return payload;
  }

  async function chamar(metodo, dados) {
    if (!configurado()) {
      const { srv, shims } = await demo();
      await new Promise((r) => setTimeout(r, 150));
      const saida = metodo === 'GET' ? srv.doGet({ parameter: dados }) : srv.doPost({ postData: { contents: JSON.stringify(dados) } });
      return trocarImagens(conferir(JSON.parse(saida.getContent())), shims);
    }
    const url = new URL(cfg.apiUrl.trim());
    if (metodo === 'GET') Object.keys(dados).forEach((k) => url.searchParams.set(k, dados[k]));
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), cfg.tempoLimiteMs || 30000);
    let resp;
    try {
      resp = await fetch(url.toString(), {
        method: metodo, redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: ctrl.signal,
        headers: metodo === 'POST' ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
        body: metodo === 'POST' ? JSON.stringify(dados) : undefined
      });
    } catch (e) {
      if (e.name === 'AbortError') throw new ApiErro('O servidor demorou para responder. Tente de novo.', 'TEMPO');
      throw new ApiErro('Sem conexão com o servidor. Confira a internet e tente de novo.', 'REDE');
    } finally { clearTimeout(timer); }
    let payload;
    try { payload = JSON.parse(await resp.text()); } catch (e) {
      throw new ApiErro('O servidor respondeu em formato inesperado. Confira se a implantação está com acesso "Qualquer pessoa".', 'RESPOSTA');
    }
    return conferir(payload);
  }

  return {
    configurado,
    emDemonstracao: () => !configurado(),
    get: (action, params) => chamar('GET', Object.assign({ action }, params || {})),
    post: (action, dados) => chamar('POST', Object.assign({ action }, dados || {})),
    emailsDemo: async () => (configurado() ? [] : (await demo()).shims.demo.emails()),
    reiniciarDemo: apagarDadosDemo
  };
})();
