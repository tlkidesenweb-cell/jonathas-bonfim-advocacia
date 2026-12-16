/*
 * Peças de tela usadas no site, na área do cliente e no painel.
 * Todo texto vindo do servidor entra como texto (nunca como HTML), para evitar código malicioso.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
window.UI = (() => {
  const $ = (sel, raiz) => (raiz || document).querySelector(sel);
  const $$ = (sel, raiz) => Array.from((raiz || document).querySelectorAll(sel));

  // h('div', {class: 'x', onclick: fn, dataset: {...}}, 'texto', outroNo)
  function h(tag, props, ...filhos) {
    const e = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k === 'dataset') Object.assign(e.dataset, v);
      else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
      else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
      else if (k === 'value') e.value = v;
      else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'required' || k === 'multiple' || k === 'hidden') e[k] = !!v;
      else e.setAttribute(k, v === true ? '' : v);
    });
    filhos.flat(Infinity).forEach((f) => {
      if (f === null || f === undefined || f === false) return;
      e.appendChild(f instanceof Node ? f : document.createTextNode(String(f)));
    });
    return e;
  }

  function limpar(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }
  function trocar(el, ...filhos) { limpar(el); filhos.flat(Infinity).forEach((f) => f && el.appendChild(f instanceof Node ? f : document.createTextNode(String(f)))); return el; }

  // Parágrafos a partir de texto com linhas em branco. Linhas com "- " viram lista.
  function paragrafos(texto) {
    const frag = document.createDocumentFragment();
    String(texto || '').split(/\n\s*\n/).forEach((bloco) => {
      const linhas = bloco.split('\n').map((l) => l.trim()).filter(Boolean);
      if (!linhas.length) return;
      if (linhas.every((l) => /^[-•]\s+/.test(l))) frag.appendChild(h('ul', null, linhas.map((l) => h('li', null, l.replace(/^[-•]\s+/, '')))));
      else frag.appendChild(h('p', null, linhas.join(' ')));
    });
    return frag;
  }

  const meses = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  function dataBR(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    if (!m) return '';
    if (String(iso).length > 10) { const d = new Date(iso); if (!isNaN(d)) return d.toLocaleDateString('pt-BR', { timeZone: 'America/Fortaleza' }); }
    return m[3] + '/' + m[2] + '/' + m[1];
  }
  function dataCurta(iso) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ''));
    return m ? Number(m[3]) + ' ' + meses[Number(m[2]) - 1] : '';
  }
  function dataHoraBR(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleString('pt-BR', { timeZone: 'America/Fortaleza', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function hojeISO() { return new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10); }
  function somaDias(iso, dias) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + dias); return d.toISOString().slice(0, 10); }

  function toast(msg, tipo) {
    let area = $('#avisos-flutuantes');
    if (!area) { area = h('div', { id: 'avisos-flutuantes', 'aria-live': 'polite' }); document.body.appendChild(area); }
    const t = h('div', { class: 'toast ' + (tipo || '') }, msg);
    area.appendChild(t);
    setTimeout(() => t.classList.add('saindo'), tipo === 'erro' ? 6500 : 3800);
    setTimeout(() => t.remove(), tipo === 'erro' ? 7000 : 4300);
  }
  function erro(e) {
    console.error(e);
    toast((e && e.message) || 'Algo deu errado. Tente de novo.', 'erro');
  }

  // Janela (modal). Retorna {fechar, el}.
  function modal(opcoes) {
    const fechar = () => { d.close(); d.remove(); if (opcoes.aoFechar) opcoes.aoFechar(); };
    const acoes = (opcoes.acoes || []).map((a) => h('button', { type: 'button', class: 'btn ' + (a.classe || ''), onclick: () => a.onClick ? a.onClick(fechar) : fechar() }, a.texto));
    const d = h('dialog', { class: 'modal ' + (opcoes.classe || '') },
      h('div', { class: 'modal-topo' }, h('h2', null, opcoes.titulo || ''), h('button', { type: 'button', class: 'modal-x', 'aria-label': 'Fechar', onclick: fechar }, '×')),
      h('div', { class: 'modal-corpo' }, opcoes.corpo || ''),
      acoes.length ? h('div', { class: 'modal-acoes' }, acoes) : null);
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); fechar(); });
    document.body.appendChild(d);
    d.showModal();
    return { fechar, el: d };
  }
  function confirmar(texto, botao, perigo) {
    return new Promise((ok) => {
      modal({ titulo: 'Confirme', corpo: h('p', null, texto), aoFechar: () => ok(false), acoes: [
        { texto: 'Voltar', classe: 'btn-claro', onClick: (f) => f() },
        { texto: botao || 'Confirmar', classe: perigo ? 'btn-perigo' : 'btn-primario', onClick: (f) => { ok(true); f(); } }
      ] });
    });
  }

  async function ocupado(botao, tarefa) {
    const texto = botao ? botao.textContent : '';
    if (botao) { botao.disabled = true; botao.classList.add('carregando'); }
    try { return await tarefa(); } finally { if (botao) { botao.disabled = false; botao.classList.remove('carregando'); botao.textContent = texto; } }
  }

  // Lê um arquivo como data URL. Fotos grandes são reduzidas para caber no limite.
  function arquivoParaDataUrl(arquivo, maxMB) {
    maxMB = maxMB || 5;
    return new Promise((ok, falha) => {
      const ler = (blob) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => falha(new Error('Não foi possível ler o arquivo.')); r.readAsDataURL(blob); };
      if (/^image\/(jpeg|png|webp)$/.test(arquivo.type) && arquivo.size > 1.2 * 1048576) {
        const img = new Image();
        img.onload = () => {
          const escala = Math.min(1, 1800 / Math.max(img.width, img.height));
          const c = document.createElement('canvas');
          c.width = Math.round(img.width * escala); c.height = Math.round(img.height * escala);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(img.src);
          c.toBlob((b) => ler(b), 'image/jpeg', 0.85);
        };
        img.onerror = () => ler(arquivo);
        img.src = URL.createObjectURL(arquivo);
        return;
      }
      if (arquivo.size > maxMB * 1048576) { falha(new Error('Arquivo grande demais (máximo ' + maxMB + ' MB).')); return; }
      ler(arquivo);
    });
  }

  function baixarBase64(arq) {
    const bin = atob(arq.base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: arq.mime || 'application/octet-stream' }));
    const a = h('a', { href: url, download: arq.nome || 'arquivo' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  function baixarJSON(obj, nome) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }));
    const a = h('a', { href: url, download: nome });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function linkWhatsApp(numero, msg) {
    const n = String(numero || '').replace(/\D/g, '');
    if (!n) return '';
    return 'https://wa.me/' + (n.length <= 11 ? '55' + n : n) + (msg ? '?text=' + encodeURIComponent(msg) : '');
  }
  function telefoneBR(t) {
    const d = String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return t || '';
  }
  const linkSeguro = (u) => (/^https:\/\//i.test(String(u || '')) ? u : '');

  // Ícones simples em linha (sem depender de serviço externo).
  const ICONES = {
    predio: 'M4 21V5l8-3 8 3v16M9 21v-4h6v4M8 8h1M8 12h1M15 8h1M15 12h1',
    balanca: 'M12 3v18M5 21h14M6 7h12M6 7l-3 7a3 3 0 006 0zM18 7l-3 7a3 3 0 006 0z',
    escudo: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z M9 12l2 2 4-4',
    antena: 'M12 10v11M8 21h8M5 7a10 10 0 0114 0M8 10a5 5 0 018 0M12 10a1 1 0 100-.01',
    documento: 'M6 2h9l5 5v15H6zM14 2v6h6M9 13h7M9 17h7',
    pessoas: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M17 11a3 3 0 100-6M22 21v-1a5 5 0 00-4-5',
    whatsapp: 'M3 21l1.6-4.7A9 9 0 1112 21a9 9 0 01-4.3-1.1zM9 8c0 4 3 7 7 7l1-1.6-2-1-1 1c-1.5-.6-2.6-1.7-3.2-3.2l1-1-1-2z',
    email: 'M3 5h18v14H3zM3 6l9 7 9-7',
    local: 'M12 22s7-6.5 7-12a7 7 0 10-14 0c0 5.5 7 12 7 12zM12 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z',
    agenda: 'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4M8 14h3v3H8z',
    telefone: 'M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2z',
    relogio: 'M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2',
    instagram: 'M7 3h10a4 4 0 014 4v10a4 4 0 01-4 4H7a4 4 0 01-4-4V7a4 4 0 014-4zM12 16a4 4 0 100-8 4 4 0 000 8zM17.5 6.5h.01',
    linkedin: 'M4 9h4v11H4zM6 4a2 2 0 110 4 2 2 0 010-4zM10 9h4v1.6c.6-1 1.8-1.8 3.5-1.8 3 0 3.5 2 3.5 4.6V20h-4v-5.6c0-1.3 0-3-1.8-3S13 13 13 14.3V20h-3z',
    cadeado: 'M6 11h12v10H6zM8 11V7a4 4 0 018 0v4',
    seta: 'M5 12h14M13 6l6 6-6 6',
    check: 'M4 12l5 5L20 6',
    alerta: 'M12 3l10 18H2zM12 10v5M12 18h.01',
    menu: 'M3 6h18M3 12h18M3 18h18',
    sair: 'M15 3h5v18h-5M10 17l5-5-5-5M15 12H3',
    clipe: 'M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7',
    baixar: 'M12 3v12M7 10l5 5 5-5M4 21h16',
    mensagem: 'M4 4h16v12H8l-4 4z',
    grafico: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
    funil: 'M3 4h18l-7 8v6l-4 2v-8z',
    inicio: 'M3 11l9-8 9 8M5 10v11h14V10',
    engrenagem: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z'
  };
  function icone(nome, classe) {
    const ns = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(ns, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'ico ' + (classe || ''));
    const p = document.createElementNS(ns, 'path');
    p.setAttribute('d', ICONES[nome] || ICONES.documento);
    s.appendChild(p);
    return s;
  }

  function campo(rotulo, controle, ajuda) {
    return h('label', { class: 'campo' }, h('span', { class: 'rotulo' }, rotulo), controle, ajuda ? h('small', { class: 'ajuda' }, ajuda) : null);
  }
  function selecao(nome, opcoes, valor, extra) {
    return h('select', Object.assign({ name: nome }, extra || {}), opcoes.map((o) => {
      const v = typeof o === 'object' ? o.valor : o, t = typeof o === 'object' ? o.texto : o;
      return h('option', { value: v, selected: String(v) === String(valor) }, t);
    }));
  }
  function dadosForm(form) {
    const o = {};
    new FormData(form).forEach((v, k) => { if (typeof v === 'string') o[k] = v; });
    $$('input[type=checkbox][name]', form).forEach((c) => { o[c.name] = c.checked; });
    return o;
  }

  // Selo de demonstração e aviso de instalação
  function faixaDemo() {
    if (!window.Api || !Api.emDemonstracao() || $('.faixa-demo')) return;
    document.body.classList.add('com-demo');
    document.body.prepend(h('div', { class: 'faixa-demo' }, 'Modo demonstração: os dados são de exemplo e ficam só neste aparelho.'));
  }

  // Valor em reais, no formato brasileiro (R$ 1.234,56).
  const reais = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  // Classe de cor da etiqueta de prioridade (Alta, Média, Baixa).
  const classePrioridade = (p) => ({ Alta: 'alta', 'Média': 'media', Baixa: 'baixa' }[p] || '');

  // Copia um texto para a área de transferência, com plano B para navegadores antigos.
  async function copiar(texto) {
    try {
      await navigator.clipboard.writeText(texto);
    } catch (e) {
      const t = h('textarea', { style: { position: 'fixed', opacity: '0' } }, texto);
      document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove();
    }
    toast('Copiado.', 'ok');
  }

  // Deixa a página instalável como aplicativo e mostra o botão "Instalar app" quando o navegador permite.
  function registrarApp() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
    window.addEventListener('beforeinstallprompt', (ev) => {
      ev.preventDefault();
      if (document.querySelector('.botao-instalar')) return;
      const b = h('button', { type: 'button', class: 'btn btn-escuro btn-pequeno botao-instalar', onclick: async () => {
        b.remove();
        ev.prompt();
        try { await ev.userChoice; } catch (e) { /* a pessoa fechou o aviso */ }
      } }, icone('baixar'), 'Instalar app');
      document.body.appendChild(b);
    });
    window.addEventListener('appinstalled', () => { const b = document.querySelector('.botao-instalar'); if (b) b.remove(); });
  }

  return { $, $$, h, limpar, trocar, paragrafos, dataBR, dataCurta, dataHoraBR, hojeISO, somaDias, toast, erro, modal, confirmar, ocupado,
    arquivoParaDataUrl, baixarBase64, baixarJSON, linkWhatsApp, telefoneBR, linkSeguro, icone, campo, selecao, dadosForm, faixaDemo, registrarApp, reais, classePrioridade, copiar };
})();
