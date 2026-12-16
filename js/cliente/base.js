/*
 * Área do cliente (Meu Processo): base com entrada, sessão, abas e o registro das telas.
 * Cada aba fica no seu arquivo em js/cliente/ e se registra com AreaCliente.registrar(id, tela).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
window.AreaCliente = (() => {
  const { $, h, trocar, icone, campo, erro, ocupado } = UI;
  const CHAVE = 'sessaoCliente';
  const app = $('#app');
  const estado = { token: localStorage.getItem(CHAVE) || '', d: null, aba: 'inicio', cobrancas: null, publico: null };

  const telas = {};

  async function chamar(acao, dados) {
    try {
      return await Api.post(acao, Object.assign({ token: estado.token }, dados || {}));
    } catch (e) {
      if (e.codigo === 'AUTH' || e.codigo === 'SESSAO') { sair(true); throw new Error('Sua sessão terminou. Entre de novo.'); }
      throw e;
    }
  }

  // Guarda o token novo (depois de entrar ou trocar a senha).
  function guardarToken(token) {
    estado.token = token;
    localStorage.setItem(CHAVE, token);
  }

  // Cada tela (js/cliente/*.js) se registra aqui com o id da aba.
  function registrar(id, desenharTela) {
    telas[id] = desenharTela;
  }

  // ---------------------------------------------------------------- início
  async function iniciar() {
    UI.faixaDemo();
    try {
      estado.publico = await Api.get('public');
      Tema.aplicar(estado.publico.aparencia);
      const e = estado.publico.escritorio;
      $('#nome-escritorio').textContent = e.nomeCurto || e.nome;
      document.title = 'Área do cliente | ' + (e.nomeCurto || e.nome);
    } catch (e) { /* segue sem personalizar */ }
    UI.registrarApp();
    if (estado.token) await carregar(); else telaEntrar();
  }

  function sair(silencioso) {
    if (estado.token && !silencioso) Api.post('client_logout', { token: estado.token }).catch(() => {});
    localStorage.removeItem(CHAVE);
    Object.assign(estado, { token: '', d: null, cobrancas: null, aba: 'inicio' });
    trocar($('#topo-acoes'));
    telaEntrar();
  }

  function telaEntrar() {
    const form = h('form', { class: 'card' },
      h('h2', null, 'Entrar'),
      h('p', { class: 'meta', style: { color: 'var(--suave)' } }, 'Use o e-mail e a senha que o escritório enviou.'),
      campo('E-mail', h('input', { name: 'email', type: 'email', required: true, autocomplete: 'username' })),
      campo('Senha', h('input', { name: 'senha', type: 'password', required: true, autocomplete: 'current-password' })),
      h('button', { type: 'submit', class: 'btn btn-primario', style: { width: '100%' } }, 'Entrar'),
      h('p', { class: 'meta', style: { marginTop: '1rem', fontSize: '.85rem', color: 'var(--suave)' } }, 'Esqueceu a senha? Fale com o escritório, que gera uma nova para você.'));
    if (Api.emDemonstracao() && window.ACESSOS_DEMO) {
      form.appendChild(h('div', { class: 'aviso' }, h('strong', null, 'Para testar: '),
        window.ACESSOS_DEMO.cliente.email + ' / ' + window.ACESSOS_DEMO.cliente.senha + ' (cliente comum) ou ',
        window.ACESSOS_DEMO.mensalista.email + ' / ' + window.ACESSOS_DEMO.mensalista.senha + ' (mensalista).',
        h('br'), 'O acesso do escritório (' + window.ACESSOS_DEMO.escritorio.email + ') entra pelo ', h('a', { href: 'painel.html' }, 'painel do escritório'), ', não por aqui.'));
    }
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      await ocupado(form.querySelector('button'), async () => {
        if (Api.emDemonstracao() && window.ACESSOS_DEMO && form.elements.email.value.trim().toLowerCase() === window.ACESSOS_DEMO.escritorio.email) {
          UI.toast('Este é o acesso do escritório. Entre pelo painel do escritório (painel.html).', 'erro');
          return;
        }
        try {
          const r = await Api.post('client_login', { email: form.elements.email.value, password: form.elements.senha.value });
          guardarToken(r.token);
          await carregar();
        } catch (e) { erro(e); }
      });
    });
    trocar(app, h('div', { class: 'entrar' }, form));
  }

  async function carregar() {
    try {
      estado.d = await chamar('client_me');
    } catch (e) { erro(e); if (!estado.token) return; sair(true); return; }
    estado.cobrancas = null;
    if (estado.d.cliente && estado.d.cliente.mensalista) {
      try { estado.cobrancas = await chamar('client_cobrancas'); } catch (e) { estado.cobrancas = { ativo: false, itens: [] }; }
    }
    trocar($('#topo-acoes'), h('button', { type: 'button', class: 'btn btn-contorno-claro btn-pequeno', onclick: () => sair() }, icone('sair'), 'Sair'));
    desenhar();
  }

  // ---------------------------------------------------------------- abas
  function abas() {
    const d = estado.d, mensalista = d.cliente && d.cliente.mensalista;
    const pendAbertas = d.pendencias.filter((p) => p.status === 'Aberta').length;
    const cobAbertas = estado.cobrancas ? estado.cobrancas.itens.filter((x) => x.aberta).length : 0;
    const lista = [{ id: 'inicio', nome: 'Início', ico: 'inicio' }, { id: 'casos', nome: 'Meus casos', ico: 'balanca', n: pendAbertas }];
    if (mensalista) lista.push({ id: 'demandas', nome: 'Demandas', ico: 'documento' });
    if (mensalista && estado.cobrancas && (estado.cobrancas.ativo || estado.cobrancas.itens.length)) lista.push({ id: 'pagamentos', nome: 'Pagamentos', ico: 'grafico', n: cobAbertas });
    lista.push({ id: 'documentos', nome: 'Documentos', ico: 'clipe' }, { id: 'reunioes', nome: 'Reuniões', ico: 'agenda' });
    if (d.propostas.length) lista.push({ id: 'propostas', nome: 'Propostas', ico: 'mensagem', n: d.propostas.filter((p) => p.status === 'Enviada').length });
    lista.push({ id: 'dados', nome: 'Meus dados', ico: 'cadeado' });
    return lista;
  }

  function desenhar() {
    const lista = abas();
    if (!lista.some((a) => a.id === estado.aba)) estado.aba = 'inicio';
    const nav = h('nav', { class: 'abas', 'aria-label': 'Seções' }, lista.map((a) => h('button', { type: 'button', class: a.id === estado.aba ? 'ativa' : '', onclick: () => { estado.aba = a.id; desenhar(); window.scrollTo(0, 0); } },
      icone(a.ico), a.nome, a.n ? h('span', { class: 'contador' }, a.n) : null)));
    trocar(app, nav, h('div', { class: 'painel-conteudo' }, telas[estado.aba]()));
  }

  return { estado, chamar, desenhar, guardarToken, registrar, iniciar };
})();
