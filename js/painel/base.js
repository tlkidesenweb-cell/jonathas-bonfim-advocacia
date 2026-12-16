/*
 * Base do painel: entrada, sessão, menu de seções e peças comuns.
 * Cada seção (Hoje, Contatos, Clientes...) se registra com Painel.registrar.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
window.Painel = (() => {
  const { $, h, trocar, icone, campo, toast, erro, modal, ocupado } = UI;
  const CHAVE = 'sessaoEscritorio';
  const secoes = [];
  const estado = { token: localStorage.getItem(CHAVE) || '', usuario: null, secao: 'hoje', contadores: {}, publico: null };
  const app = $('#app');

  function registrar(s) { secoes.push(s); }

  async function chamar(acao, dados) {
    try {
      return await Api.post(acao, Object.assign({ token: estado.token }, dados || {}));
    } catch (e) {
      if (e.codigo === 'AUTH') { sair(true); }
      throw e;
    }
  }

  const gestao = () => estado.usuario && ['admin', 'advogado'].indexOf(estado.usuario.papel) !== -1;
  const admin = () => estado.usuario && estado.usuario.papel === 'admin';

  // Formulário simples em janela. campos: [{nome, rotulo, tipo, opcoes, ajuda, obrigatorio, linhas, min}]
  function formulario(opcoes) {
    const v = opcoes.valores || {};
    const controles = {};
    const corpo = h('form', null, opcoes.antes || null, (opcoes.campos || []).map((c) => {
      let ctl;
      const val = v[c.nome] === undefined || v[c.nome] === null ? '' : v[c.nome];
      if (c.tipo === 'textarea') ctl = h('textarea', { name: c.nome, rows: c.linhas || 4, maxlength: c.max || 4000, required: c.obrigatorio, placeholder: c.placeholder || null }, String(val));
      else if (c.tipo === 'select') ctl = UI.selecao(c.nome, c.opcoes, val);
      else if (c.tipo === 'checkbox') return h('label', { class: 'check' }, (controles[c.nome] = h('input', { type: 'checkbox', name: c.nome, checked: !!val })), h('span', null, c.rotulo));
      else if (c.tipo === 'arquivo') ctl = h('input', { type: 'file', name: c.nome, accept: c.aceita || null });
      else ctl = h('input', { name: c.nome, type: c.tipo || 'text', value: val, required: c.obrigatorio, maxlength: c.max || null, min: c.min || null, placeholder: c.placeholder || null, step: c.passo || null, inputmode: c.inputmode || null });
      controles[c.nome] = ctl;
      return campo(c.rotulo, ctl, c.ajuda);
    }), opcoes.depois || null);
    corpo.addEventListener('submit', (ev) => ev.preventDefault());
    const m = modal({ titulo: opcoes.titulo, classe: opcoes.largo ? 'largo' : '', corpo: corpo, acoes: (opcoes.extras || []).concat([
      { texto: 'Cancelar', classe: 'btn-claro' },
      { texto: opcoes.botao || 'Salvar', classe: opcoes.perigo ? 'btn-perigo' : 'btn-primario', onClick: async (fechar) => {
        if (!corpo.reportValidity()) return;
        const dados = {};
        Object.keys(controles).forEach((k) => {
          const c = controles[k];
          dados[k] = c.type === 'checkbox' ? c.checked : c.type === 'file' ? (c.files[0] || null) : c.value;
        });
        const bs = m.el.querySelectorAll('.modal-acoes .btn');
        const botao = bs[bs.length - 1];
        await ocupado(botao, async () => {
          try { const r = await opcoes.salvar(dados); if (r !== false) fechar(); } catch (e) { mostrarRevisao(e); erro(e); }
        });
      } }]) });
    return m;
  }

  // Quando o servidor recusa por causa do Revisor Ético, mostra os achados.
  function mostrarRevisao(e) {
    if (!e || e.codigo !== 'REVISOR' || !e.extra || !e.extra.revisao) return;
    modal({ titulo: 'Revisor Ético da OAB', classe: 'largo', corpo: h('div', null, h('p', null, e.message), blocoAchados(e.extra.revisao)) });
  }

  function blocoAchados(r) {
    if (!r || !r.achados || !r.achados.length) return h('p', { class: 'aviso' }, 'Nenhum ponto de atenção encontrado.');
    return h('div', null, r.achados.map((a) => h('div', { class: 'revisao-achado ' + (a.nivel === 'bloqueio' ? 'bloqueio' : '') },
      h('strong', null, (a.nivel === 'bloqueio' ? 'Impede publicar: ' : 'Atenção: ') + a.titulo),
      a.trecho ? h('div', null, 'Trecho: "' + a.trecho + '"') : null,
      a.explicacao ? h('div', null, a.explicacao) : null,
      a.sugestao ? h('div', null, h('em', null, 'Sugestão: ' + a.sugestao)) : null,
      a.base ? h('div', { class: 'meta' }, a.base) : null)));
  }

  // Revisor ao vivo: mostra os achados enquanto a pessoa escreve.
  function revisorAoVivo(campos, tipo) {
    const saida = h('div', { class: 'revisor-vivo' });
    const atualizar = () => {
      const texto = campos.map((c) => c.value).join('\n');
      const r = Revisor.analisar(texto, { tipo: tipo });
      trocar(saida, h('div', { class: 'meta', style: { margin: '.4rem 0' } }, r.situacao === 'livre' ? 'Revisor Ético: nada a apontar.' : 'Revisor Ético: ' + r.bloqueios + ' impedimento(s), ' + r.atencoes + ' ponto(s) de atenção.'),
        r.achados.length ? blocoAchados(r) : null);
    };
    campos.forEach((c) => c.addEventListener('input', atualizar));
    setTimeout(atualizar, 0);
    return saida;
  }

  async function iniciar() {
    UI.faixaDemo();
    try {
      estado.publico = await Api.get('public');
      Tema.aplicar(estado.publico.aparencia);
      $('#nome-escritorio').textContent = estado.publico.escritorio.nomeCurto || estado.publico.escritorio.nome;
    } catch (e) { /* segue */ }
    UI.registrarApp();
    if (estado.token) await carregarUsuario(); else telaEntrar();
  }

  function sair(silencioso) {
    if (estado.token && !silencioso) Api.post('logout', { token: estado.token }).catch(() => {});
    localStorage.removeItem(CHAVE);
    estado.token = ''; estado.usuario = null;
    trocar($('#topo-acoes'));
    telaEntrar();
  }

  function telaEntrar() {
    const form = h('form', { class: 'card' }, h('h2', null, 'Painel do escritório'),
      campo('E-mail', h('input', { name: 'email', type: 'email', required: true, autocomplete: 'username' })),
      campo('Senha', h('input', { name: 'senha', type: 'password', required: true, autocomplete: 'current-password' })),
      h('button', { type: 'submit', class: 'btn btn-primario', style: { width: '100%' } }, 'Entrar'));
    if (Api.emDemonstracao() && window.ACESSOS_DEMO) form.appendChild(h('div', { class: 'aviso', style: { marginTop: '1rem' } }, h('strong', null, 'Para testar: '), window.ACESSOS_DEMO.escritorio.email + ' / ' + window.ACESSOS_DEMO.escritorio.senha));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      await ocupado(form.querySelector('button'), async () => {
        try {
          const r = await Api.post('login', { email: form.elements.email.value, password: form.elements.senha.value });
          estado.token = r.token; localStorage.setItem(CHAVE, r.token);
          estado.usuario = r.usuario;
          montar();
        } catch (e) { erro(e); }
      });
    });
    trocar(app, h('div', { class: 'entrar' }, form));
  }

  async function carregarUsuario() {
    try { estado.usuario = (await chamar('me')).usuario; montar(); } catch (e) { if (estado.token) erro(e); telaEntrar(); }
  }

  function montar() {
    trocar($('#topo-acoes'), h('span', { style: { display: 'flex', gap: '.6rem', alignItems: 'center' } },
      h('span', { class: 'meta', style: { color: 'rgba(255,255,255,.8)', fontSize: '.82rem' } }, estado.usuario.nome),
      h('button', { type: 'button', class: 'btn btn-contorno-claro btn-pequeno', onclick: () => sair() }, icone('sair'), 'Sair')));
    const hash = location.hash.replace('#', '');
    if (hash && secoes.some((s) => s.id === hash)) estado.secao = hash;
    abrir(estado.secao);
  }

  function visiveis() { return secoes.filter((s) => !s.papeis || s.papeis.indexOf(estado.usuario.papel) !== -1); }

  function abrir(id) {
    estado.secao = id;
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
    const nav = h('nav', { class: 'abas', 'aria-label': 'Seções do painel' }, visiveis().map((s) => h('button', { type: 'button', class: s.id === id ? 'ativa' : '', onclick: () => abrir(s.id) },
      icone(s.ico), s.nome, estado.contadores[s.id] ? h('span', { class: 'contador' }, estado.contadores[s.id]) : null)));
    const area = h('div', { class: 'painel-conteudo' }, h('p', { class: 'vazio' }, 'Carregando…'));
    trocar(app, nav, area);
    window.scrollTo(0, 0);
    const s = secoes.filter((x) => x.id === id)[0] || visiveis()[0];
    Promise.resolve(s.render(area)).catch((e) => { erro(e); trocar(area, h('p', { class: 'vazio' }, e.message)); });
  }

  function recarregar() { abrir(estado.secao); }
  function contadores(c) { estado.contadores = c || {}; }

  return { registrar, chamar, iniciar, abrir, recarregar, contadores, formulario, blocoAchados, revisorAoVivo, mostrarRevisao, gestao, admin, estado };
})();
