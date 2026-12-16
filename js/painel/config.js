/*
 * Painel > Escritório: dados do escritório, usuários, integrações (Astrea, CNJ, Claude, Instagram,
 * Asaas, notícias dos tribunais), minha senha e cópia de segurança. Chaves ficam só no servidor (Apps Script), nunca no site.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, trocar, dataHoraBR, icone, campo, toast, erro, modal, confirmar, ocupado, selecao, baixarJSON } = UI;
  let sub = 'dados';

  async function render(area) {
    const subs = [{ id: 'dados', nome: 'Dados do escritório' }]
      .concat(Painel.admin() ? [{ id: 'usuarios', nome: 'Usuários' }] : [])
      .concat(Painel.gestao() ? [{ id: 'integracoes', nome: 'Integrações' }] : [])
      .concat([{ id: 'senha', nome: 'Minha senha' }])
      .concat(Painel.admin() ? [{ id: 'backup', nome: 'Cópia de segurança' }] : []);
    if (!subs.some((s) => s.id === sub)) sub = 'dados';
    const nav = h('div', { class: 'ferramentas subabas' }, subs.map((s) => h('button', { type: 'button', class: 'btn btn-pequeno ' + (s.id === sub ? 'btn-escuro' : 'btn-claro'), onclick: () => { sub = s.id; render(area); } }, s.nome)));
    const corpo = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    trocar(area, nav, corpo);
    await ({ dados, usuarios, integracoes, senha, backup })[sub](corpo, area);
  }

  // ---------------------------------------------------------------- dados
  async function dados(corpo, area) {
    const e = (await Painel.chamar('config_get')).config.escritorio;
    const CAMPOS = [
      ['nome', 'Nome completo do escritório'], ['nomeCurto', 'Nome curto'], ['subtitulo', 'Subtítulo'],
      ['tipo', 'Tipo', 'select', [{ valor: 'advogado', texto: 'Advogado individual' }, { valor: 'sociedade', texto: 'Sociedade de advogados' }]],
      ['registroOab', 'Inscrição ou registro na OAB (obrigatório no rodapé)', 'text', null, 'Ex.: OAB/CE 12.345 ou registro da sociedade na OAB/CE.'],
      ['cnpj', 'CNPJ'], ['email', 'E-mail do escritório', 'email'], ['emailNotificacao', 'E-mail que recebe os avisos internos', 'email'],
      ['telefone', 'Telefone', 'tel'], ['whatsapp', 'WhatsApp (com DDD)', 'tel'], ['whatsappMensagem', 'Mensagem inicial do WhatsApp'],
      ['endereco', 'Endereço'], ['cidade', 'Cidade'], ['horario', 'Horário de atendimento'],
      ['mapaUrl', 'Link do mapa (Google Maps)', 'url'], ['agendamentoUrl', 'Link de agendamento de consulta', 'url', null, 'Se ficar em branco, o botão leva ao formulário de primeiro atendimento.'],
      ['instagram', 'Instagram (só o @, sem o símbolo)'], ['linkedin', 'Link do LinkedIn', 'url'],
      ['siteUrl', 'Endereço do site publicado', 'url', null, 'Usado nos e-mails para os clientes.']
    ];
    const pode = Painel.gestao();
    const ctl = {};
    const form = h('form', { onsubmit: (ev) => ev.preventDefault() }, CAMPOS.map(([k, rot, tipo, opc, ajuda]) => {
      ctl[k] = tipo === 'select' ? selecao(k, opc, e[k]) : h('input', { name: k, type: tipo || 'text', value: e[k] || '', disabled: !pode });
      if (!pode) ctl[k].disabled = true;
      return campo(rot, ctl[k], ajuda);
    }));
    trocar(corpo, h('h2', null, 'Dados do escritório'),
      !pode ? h('p', { class: 'aviso' }, 'Só advogados e administradores mudam estes dados.') : null,
      form,
      pode ? h('button', { type: 'button', class: 'btn btn-primario', onclick: (ev) => ocupado(ev.currentTarget, async () => {
        if (!form.reportValidity()) return;
        const x = {}; Object.keys(ctl).forEach((k) => { x[k] = ctl[k].value; });
        try { await Painel.chamar('config_save', { escritorio: x }); toast('Dados salvos.', 'ok'); render(area); } catch (er) { erro(er); }
      }) }, 'Salvar') : null);
  }

  // ---------------------------------------------------------------- usuários
  async function usuarios(corpo, area) {
    const r = await Painel.chamar('usuarios_list');
    const PAPEIS = [{ valor: 'admin', texto: 'Administrador' }, { valor: 'advogado', texto: 'Advogado' }, { valor: 'equipe', texto: 'Equipe (não publica sozinho)' }];
    const nomePapel = (p) => (PAPEIS.filter((x) => x.valor === p)[0] || {}).texto || p;
    const editar = (u) => Painel.formulario({
      titulo: u ? 'Editar ' + u.nome : 'Novo usuário',
      valores: u || { papel: 'equipe', ativo: true },
      campos: [
        { nome: 'nome', rotulo: 'Nome', obrigatorio: true },
        { nome: 'email', rotulo: 'E-mail (login)', tipo: 'email', obrigatorio: true },
        { nome: 'oab', rotulo: 'Inscrição na OAB', ajuda: 'Obrigatória para advogado. Só quem tem OAB assume publicações com justificativa.' },
        { nome: 'papel', rotulo: 'Papel', tipo: 'select', opcoes: PAPEIS },
        { nome: 'senha', rotulo: u ? 'Nova senha (deixe em branco para manter)' : 'Senha inicial', tipo: 'password', obrigatorio: !u, ajuda: 'Pelo menos 8 caracteres.' },
        { nome: 'ativo', rotulo: 'Usuário ativo', tipo: 'checkbox' }
      ],
      salvar: async (d) => { if (u) d.id = u.id; await Painel.chamar('usuario_save', { item: d }); toast('Usuário salvo.', 'ok'); render(area); }
    });
    trocar(corpo,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Usuários do painel'), h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editar(null) }, '+ Novo usuário')),
      h('ul', { class: 'lista' }, r.itens.map((u) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, u.nome, ' ', h('span', { class: 'etiqueta' }, nomePapel(u.papel)), u.ativo ? null : h('span', { class: 'etiqueta perigo', style: { marginLeft: '.4rem' } }, 'Inativo')),
          h('div', { class: 'meta' }, [u.email, u.oab, u.ultimoAcesso ? 'último acesso ' + dataHoraBR(u.ultimoAcesso) : 'nunca entrou'].filter(Boolean).join(' · '))),
        h('div', { class: 'acoes-linha' }, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => editar(u) }, 'Editar'))))));
  }

  // ---------------------------------------------------------------- integrações
  async function integracoes(corpo, area) {
    const st = await Painel.chamar('integracoes_status');
    const cfg = st.config || {};
    const ch = st.chaves || {};
    const adm = Painel.admin();
    const ligada = (ok) => h('span', { class: 'etiqueta ' + (ok ? 'ok' : '') }, ok ? 'Ligado' : 'Desligado');
    const temChave = (n) => h('span', { class: 'etiqueta ' + (ch[n] ? 'ok' : '') }, ch[n] ? 'Chave salva' : 'Sem chave');

    const salvarFlags = async (p, msg) => {
      try { await Painel.chamar('config_save', { integracoes: p }); toast(msg || 'Salvo.', 'ok'); render(area); } catch (e) { erro(e); }
    };
    const interruptor = (k, rot) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: cfg[k] === true, onchange: (e) => salvarFlags({ [k]: e.target.checked }) }), h('span', null, rot));
    const chave = (nome, rot, ajuda) => {
      if (!adm) return h('p', { class: 'meta' }, rot + ': ', temChave(nome), ' (só o administrador troca chaves)');
      const inp = h('input', { type: 'password', autocomplete: 'off', placeholder: ch[nome] ? 'Já salva. Cole outra para trocar.' : 'Cole aqui' });
      return h('div', null, campo(rot, inp, ajuda), h('div', { class: 'ferramentas' },
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => {
          if (!inp.value.trim()) { toast('Cole a chave antes.', 'erro'); return; }
          try { await Painel.chamar('integracao_chave', { nome: nome, valor: inp.value.trim() }); toast('Chave guardada no servidor.', 'ok'); render(area); } catch (e) { erro(e); }
        }) }, 'Salvar chave'),
        ch[nome] ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Apagar esta chave do servidor?', 'Apagar', true)) { try { await Painel.chamar('integracao_chave', { nome: nome, valor: '' }); render(area); } catch (e) { erro(e); } } } }, 'Apagar chave') : null));
    };
    const bloco = (titulo, status, ...filhos) => h('div', { class: 'bloco' }, h('div', { class: 'bloco-topo' }, h('h3', null, titulo), status), ...filhos);

    trocar(corpo,
      h('h2', null, 'Integrações'),
      h('p', { class: 'meta' }, 'As que usam conta ou chave começam desligadas e nenhuma é obrigatória. As chaves ficam guardadas no servidor do escritório (Apps Script) e não aparecem no site. O passo a passo de cada uma está no LEIA-ME.'),

      Api.emDemonstracao() && adm ? blocoDemonstracao(cfg, area, bloco) : null,

      bloco('Pagamentos pelo Asaas', ligada(cfg.pagamentosAtivo),
        h('p', null, 'Com o Asaas, o cliente mensalista paga por boleto, Pix ou cartão numa página do próprio Asaas. A conta é do escritório e as tarifas são as do Asaas. Sem o Asaas, use a cobrança manual em Mensalistas.'),
        chave('ASAAS_KEY', 'Chave de API do Asaas', 'No Asaas: Integrações > Chaves de API. Comece pelo ambiente de testes (sandbox).'),
        adm ? campo('Ambiente', selecao('amb', [{ valor: 'sandbox', texto: 'Testes (sandbox)' }, { valor: 'producao', texto: 'Produção (cobranças de verdade)' }], cfg.asaasAmbiente, { onchange: async (e) => {
          if (e.target.value === 'producao' && !(await confirmar('Mudar para produção? As cobranças criadas daqui em diante serão reais.', 'Mudar'))) { e.target.value = 'sandbox'; return; }
          salvarFlags({ asaasAmbiente: e.target.value }, 'Ambiente salvo. Confira se a chave é do mesmo ambiente.');
        } })) : h('p', { class: 'meta' }, 'Ambiente: ' + (cfg.asaasAmbiente === 'producao' ? 'produção' : 'testes')),
        adm ? interruptor('pagamentosAtivo', 'Ligar pagamentos pelo Asaas') : null,
        adm && ch.ASAAS_KEY ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => { try { const r = await Painel.chamar('asaas_testar'); toast('Conexão com o Asaas funcionando (' + (r.ambiente === 'producao' ? 'produção' : 'testes') + ').', 'ok'); } catch (e) { erro(e); } }) }, 'Testar conexão') : null),

      bloco('Astrea (Aurum)', ligada(cfg.astreaAtivo && ch.ASTREA_REFRESH),
        h('p', null, 'Traz os processos e andamentos do Astrea para o painel, como rascunho, para você explicar ao cliente em linguagem simples. Precisa de acesso à API liberado pela Aurum (client id e secret).'),
        chave('ASTREA_CLIENT_ID', 'Client ID do Astrea'), chave('ASTREA_CLIENT_SECRET', 'Client secret do Astrea'),
        adm ? interruptor('astreaAtivo', 'Ligar Astrea') : null,
        adm && ch.ASTREA_CLIENT_ID && ch.ASTREA_CLIENT_SECRET ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => conectarAstrea(area) }, ch.ASTREA_REFRESH ? 'Conectar de novo' : 'Conectar à conta do Astrea') : null,
        Painel.gestao() && ch.ASTREA_REFRESH ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => vincularAstrea() }, 'Vincular processos aos casos') : null),

      bloco('Andamentos do CNJ (DataJud)', ligada(cfg.datajudAtivo),
        h('p', null, 'API pública e gratuita do CNJ. Busca os movimentos pelo número do processo. Pode ter atraso em relação ao tribunal.'),
        chave('DATAJUD_KEY', 'Chave pública do DataJud', 'A chave pública fica na página da API do DataJud, no site do CNJ.'),
        adm ? interruptor('datajudAtivo', 'Ligar DataJud') : null),

      bloco('Claude (inteligência artificial)', ligada(cfg.iaAtiva),
        h('p', null, 'Sugere a explicação em linguagem simples de um andamento. A sugestão sempre passa pelo advogado antes de chegar ao cliente. O uso é cobrado pela Anthropic na conta do escritório; sem ela, o dicionário próprio continua funcionando.'),
        chave('ANTHROPIC_KEY', 'Chave da API do Claude', 'Criada no console da Anthropic, na conta do escritório.'),
        adm ? interruptor('iaAtiva', 'Ligar Claude') : null,
        adm && ch.ANTHROPIC_KEY ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => { try { await Painel.chamar('ia_testar'); toast('Claude respondendo.', 'ok'); } catch (e) { erro(e); } }) }, 'Testar') : null),

      bloco('Instagram no site', ligada(cfg.instagramAtivo),
        h('p', null, 'Mostra os últimos posts no site. Precisa de conta profissional e de um token da Meta. Cada post passa pelo Revisor Ético: o que tiver problema não aparece.'),
        chave('IG_TOKEN', 'Token do Instagram', 'O token vence a cada 60 dias. O LEIA-ME explica como gerar.'),
        adm ? interruptor('instagramAtivo', 'Ligar Instagram no site') : null,
        adm ? campo('Quantos posts mostrar', h('input', { type: 'number', min: 3, max: 12, value: cfg.instagramQuantidade || 6, onchange: (e) => salvarFlags({ instagramQuantidade: Number(e.target.value) }) })) : null,
        st.instagramAtualizadoEm ? h('p', { class: 'meta' }, 'Última atualização: ' + dataHoraBR(st.instagramAtualizadoEm)) : null,
        ch.IG_TOKEN ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => { try { const r = await Painel.chamar('instagram_atualizar'); toast(r.mostrados + ' post(s) no site, ' + r.ocultos + ' ocultado(s) pelo Revisor.', 'ok'); render(area); } catch (e) { erro(e); } }) }, 'Atualizar posts agora') : null),

      blocoNoticias(cfg, st.fontesNoticias || [], area, bloco, ligada, salvarFlags, interruptor),

      bloco('WhatsApp', h('span', { class: 'etiqueta ok' }, 'Pronto'),
        h('p', null, 'O site e o painel usam o link oficial do WhatsApp (wa.me), sem custo e sem cadastro. Cada conversa é aberta por uma pessoa, uma a uma, como pede a OAB. Preencha o número em Dados do escritório.')));
  }

  // ---------------------------------------------------------------- notícias e informativos no site
  // O servidor lê os feeds públicos dos tribunais (27_Noticias.gs). O site mostra só título, fonte, data e link.

  const OFICIAL = /^https?:\/\/([^/?#:]+\.)?(jus\.br|leg\.br|gov\.br|mp\.br|oab\.org\.br)([/?#:]|$)/i;

  function blocoNoticias(cfg, catalogo, area, bloco, ligada, salvarFlags, interruptor) {
    const gestao = Painel.gestao();
    const marcadas = Array.isArray(cfg.noticiasFontes) ? cfg.noticiasFontes : [];
    const extras = Array.isArray(cfg.noticiasExtras) ? cfg.noticiasExtras.slice() : [];
    const resultado = h('div', { class: 'meta' });

    const fontes = catalogo.map((f) => h('label', { class: 'check' },
      h('input', { type: 'checkbox', checked: marcadas.indexOf(f.id) !== -1, disabled: !gestao, onchange: (e) => {
        const lista = marcadas.filter((x) => x !== f.id).concat(e.target.checked ? [f.id] : []);
        salvarFlags({ noticiasFontes: lista });
      } }), h('span', null, f.nome)));

    const linhaExtra = (f, i) => h('li', null, h('strong', null, f.nome + ' · ' + (f.tipo || 'Notícia')), ' ', h('span', { class: 'meta' }, f.url), ' ',
      gestao ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => salvarFlags({ noticiasExtras: extras.filter((x, j) => j !== i) }, 'Fonte removida.') }, 'Remover') : null);

    const nome = h('input', { type: 'text', maxlength: 40, placeholder: 'Ex.: TJCE' });
    const tipo = selecao('tipoFonte', [{ valor: 'Notícia', texto: 'Notícias' }, { valor: 'Informativo', texto: 'Informativo' }], 'Notícia');
    const url = h('input', { type: 'url', placeholder: 'https://… (endereço do feed RSS)' });
    const adicionar = () => {
      const u = url.value.trim();
      if (!nome.value.trim() || !u) { toast('Preencha o nome e o endereço do feed.', 'erro'); return; }
      if (!OFICIAL.test(u)) { toast('Use só endereços oficiais (.jus.br, .leg.br, .gov.br, .mp.br ou da OAB).', 'erro'); return; }
      if (extras.length >= 4) { toast('Até 4 fontes extras.', 'erro'); return; }
      salvarFlags({ noticiasExtras: extras.concat([{ nome: nome.value.trim(), tipo: tipo.value, url: u }]) }, 'Fonte adicionada. Use "Testar fontes" para conferir.');
    };

    const testar = (ev) => ocupado(ev.currentTarget, async () => {
      try {
        const r = await Painel.chamar('noticias_testar');
        trocar(resultado, h('ul', null, (r.fontes || []).map((f) => h('li', null, h('strong', null, f.fonte + ': '),
          f.ok ? f.quantidade + ' item(ns). Mais recente: ' + (f.maisRecente || '') : 'não respondeu (' + f.erro + '). O site segue com as outras fontes.'))));
        if (!(r.fontes || []).length) trocar(resultado, 'Nenhuma fonte marcada.');
      } catch (e) { erro(e); }
    });

    return bloco('Notícias e informativos no site', ligada(cfg.noticiasAtivo),
      h('p', null, 'Mostra no site um carrossel com as últimas notícias e informativos de jurisprudência publicados pelos tribunais, passando a cada 3 segundos. Cada cartão leva ao site oficial. Gratuito e sem chave. O site mostra só título, fonte e data, sem copiar o texto e sem comentário do escritório, como pede o Provimento 205 da OAB.'),
      gestao ? interruptor('noticiasAtivo', 'Mostrar notícias e informativos no site') : null,
      h('h4', null, 'Fontes'), h('div', { class: 'grade-checks' }, fontes),
      gestao ? campo('Quantos itens no carrossel', h('input', { type: 'number', min: 4, max: 20, value: cfg.noticiasQuantidade || 12, onchange: (e) => salvarFlags({ noticiasQuantidade: Number(e.target.value) }) })) : null,
      h('h4', null, 'Outras fontes oficiais (até 4)'),
      extras.length ? h('ul', null, extras.map(linhaExtra)) : h('p', { class: 'meta' }, 'Nenhuma. Você pode incluir o feed RSS de outro tribunal ou órgão oficial, como o TJCE ou o CNJ, quando tiver o endereço.'),
      gestao && extras.length < 4 ? h('div', { class: 'grade-2' }, campo('Nome', nome), campo('Tipo', tipo), campo('Endereço do feed', url, 'Só endereços oficiais: .jus.br, .leg.br, .gov.br, .mp.br ou OAB.')) : null,
      gestao && extras.length < 4 ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: adicionar }, 'Adicionar fonte') : null,
      gestao ? h('div', { class: 'ferramentas' }, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: testar }, 'Testar fontes')) : null,
      resultado);
  }

  // ---------------------------------------------------------------- demonstração das integrações
  // Só no modo demonstração: liga tudo com chaves de exemplo. Os serviços respondem pelo simulador (js/demo/simulador.js),
  // no mesmo formato da instalação real, sem sair do navegador e sem cobrança.

  const CHAVES_EXEMPLO = {
    ASAAS_KEY: '$aact_hmlg_000DEMONSTRACAO', ASTREA_CLIENT_ID: 'demo-client-id', ASTREA_CLIENT_SECRET: 'demo-client-secret',
    DATAJUD_KEY: 'demo-chave-publica-cnj', ANTHROPIC_KEY: 'sk-ant-demonstracao', IG_TOKEN: 'IGDEMONSTRACAO'
  };
  const ROTEIRO_DEMO = [
    ['Astrea', 'Aqui em Integrações, clique em "Conectar à conta do Astrea" e autorize na página simulada da Aurum. Depois use "Vincular processos aos casos".'],
    ['CNJ (DataJud)', 'Em Clientes, abra o caso "Ação de cobrança" da Construtora Exemplo e clique em "Importar andamentos". Eles chegam como rascunho para você revisar.'],
    ['Claude', 'No mesmo caso, crie um novo andamento, cole o texto do tribunal e clique em "Sugerir com o Claude".'],
    ['Instagram', 'Abra o site. A seção do Instagram mostra os posts de exemplo, e um deles fica de fora porque o Revisor Ético barrou o texto.'],
    ['Asaas', 'Em Mensalistas > Cobranças, escolha a Construtora Exemplo e crie a mensalidade automática. Depois entre na área do cliente com ' + ((window.ACESSOS_DEMO || {}).mensalista || {}).email + ', abra Pagamentos e clique em Pagar.'],
    ['Notícias', 'Já vem ligada. Abra o site: o carrossel "Notícias e informativos dos tribunais" passa sozinho a cada 3 segundos. Na demonstração os títulos são de exemplo e levam à página inicial de cada tribunal.'],
    ['WhatsApp', 'No site, o botão do WhatsApp mostra antes a conversa que vai abrir.']
  ];

  function blocoDemonstracao(cfg, area, bloco) {
    const tudoLigado = cfg.pagamentosAtivo && cfg.astreaAtivo && cfg.datajudAtivo && cfg.iaAtiva && cfg.instagramAtivo;
    return bloco('Teste das integrações (demonstração)', h('span', { class: 'etiqueta alerta' }, 'Simulação'),
      h('p', null, 'Na demonstração, cada integração responde com dados de exemplo, no mesmo formato do serviço real. Nada sai deste navegador, nenhuma conta é usada e nada é cobrado.'),
      h('div', { class: 'ferramentas' },
        tudoLigado ? null : h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, () => ligarExemplos(area)) }, 'Ligar todas com dados de exemplo'),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: mostrarRoteiro }, 'Onde ver cada uma')));
  }

  async function ligarExemplos(area) {
    try {
      for (const nome of Object.keys(CHAVES_EXEMPLO)) await Painel.chamar('integracao_chave', { nome: nome, valor: CHAVES_EXEMPLO[nome] });
      await Painel.chamar('config_save', { integracoes: { pagamentosAtivo: true, asaasAmbiente: 'sandbox', astreaAtivo: true, datajudAtivo: true, iaAtiva: true, instagramAtivo: true } });
      await Painel.chamar('instagram_atualizar');
      toast('Integrações de exemplo ligadas.', 'ok');
      await render(area);
      mostrarRoteiro();
    } catch (e) { erro(e); }
  }

  function mostrarRoteiro() {
    modal({ titulo: 'Onde ver cada integração', corpo: h('ol', { class: 'roteiro-demo' }, ROTEIRO_DEMO.map(([nome, texto]) => h('li', null, h('strong', null, nome + ': '), texto))) });
  }

  async function conectarAstrea(area) {
    let r;
    try { r = await Painel.chamar('astrea_iniciar'); } catch (e) { erro(e); return; }
    const info = h('p', { class: 'meta' }, 'Aguardando você autorizar…');
    const m = modal({ titulo: 'Conectar ao Astrea', corpo: h('div', null,
      h('p', null, 'Abra a página da Aurum, entre com a conta do escritório e digite este código:'),
      h('div', { class: 'codigo-copia' }, h('strong', null, r.codigo)),
      h('a', { class: 'btn btn-primario', href: UI.linkSeguro(r.link), target: '_blank', rel: 'noopener' }, 'Abrir a página da Aurum'),
      info), aoFechar: () => { parar = true; } });
    let parar = false;
    const fim = Date.now() + 10 * 60000;
    const passo = async () => {
      if (parar || Date.now() > fim) return;
      try {
        const x = await Painel.chamar('astrea_concluir');
        if (x.conectado) { toast('Astrea conectado.', 'ok'); m.fechar(); render(area); return; }
      } catch (e) { info.textContent = e.message; return; }
      setTimeout(passo, Math.max(5, Number(r.intervalo) || 5) * 1000);
    };
    setTimeout(passo, 5000);
  }

  async function vincularAstrea() {
    const casos = (await Painel.chamar('casos_list')).itens.filter((k) => k.situacao !== 'Encerrado');
    const lista = h('ul', { class: 'lista' });
    let proximo = '';
    const carregar = async () => {
      try {
        const r = await Painel.chamar('astrea_processos', { cursor: proximo });
        proximo = r.proximo || '';
        r.itens.forEach((p) => {
          const sel = selecao('caso', [{ valor: '', texto: 'Escolha o caso' }].concat(casos.map((k) => ({ valor: k.id, texto: k.titulo + ' · ' + k.clienteNome }))), p.casoId || '');
          lista.appendChild(h('li', null, h('div', { class: 'principal' }, h('div', { class: 'titulo' }, p.titulo || p.numero), h('div', { class: 'meta' }, [p.numero, p.orgao, p.clientes, p.ultimoAndamento].filter(Boolean).join(' · '))),
            h('div', { class: 'acoes-linha' }, sel, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
              if (!sel.value) { toast('Escolha o caso.', 'erro'); return; }
              try { await Painel.chamar('astrea_vincular', { casoId: sel.value, astreaId: p.id, numero: p.numero }); toast('Vinculado. No caso, use "Importar andamentos".', 'ok'); } catch (e) { erro(e); }
            }) }, 'Vincular'))));
        });
        mais.hidden = !proximo;
      } catch (e) { erro(e); }
    };
    const mais = h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', hidden: true, onclick: carregar }, 'Carregar mais');
    modal({ titulo: 'Processos do Astrea', classe: 'largo', corpo: h('div', null, casos.length ? null : h('p', { class: 'aviso' }, 'Crie os casos em Clientes antes de vincular.'), lista, mais) });
    carregar();
  }

  // ---------------------------------------------------------------- senha
  function senha(corpo) {
    const atual = h('input', { type: 'password', autocomplete: 'current-password', required: true });
    const nova = h('input', { type: 'password', autocomplete: 'new-password', required: true, minlength: 8 });
    const rep = h('input', { type: 'password', autocomplete: 'new-password', required: true });
    const form = h('form', { class: 'card', style: { maxWidth: '420px' } }, campo('Senha atual', atual), campo('Nova senha (8 ou mais caracteres)', nova), campo('Repita a nova senha', rep),
      h('button', { type: 'submit', class: 'btn btn-primario' }, 'Trocar senha'));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (nova.value !== rep.value) { toast('As senhas novas não conferem.', 'erro'); return; }
      ocupado(form.querySelector('button'), async () => {
        try {
          const r = await Painel.chamar('minha_senha', { atual: atual.value, nova: nova.value });
          if (r.token) { Painel.estado.token = r.token; localStorage.setItem('sessaoEscritorio', r.token); }
          form.reset(); toast('Senha trocada. Outros aparelhos vão pedir login de novo.', 'ok');
        } catch (e) { erro(e); }
      });
    });
    trocar(corpo, h('h2', null, 'Minha senha'), form);
  }

  // ---------------------------------------------------------------- backup
  function backup(corpo) {
    trocar(corpo, h('h2', null, 'Cópia de segurança'),
      h('p', null, 'Baixa um arquivo com os dados da planilha (sem senhas). Os arquivos enviados continuam no Google Drive do escritório. Guarde a cópia em local seguro: ela tem dados de clientes (LGPD).'),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: (ev) => ocupado(ev.currentTarget, async () => {
        try { const r = await Painel.chamar('backup_exportar'); baixarJSON(r, 'copia-seguranca-' + r.geradoEm.slice(0, 10) + '.json'); if (r.aviso) toast(r.aviso, 'ok'); } catch (e) { erro(e); }
      }) }, icone('baixar'), 'Baixar cópia agora'));
  }

  Painel.registrar({ id: 'escritorio', nome: 'Escritório', ico: 'engrenagem', render: render });
})();
