/*
 * Painel > Site: edição de textos, áreas, equipe, artigos e perguntas frequentes, aparência,
 * aprovações e Dossiê de conformidade. Tudo passa pelo Revisor Ético antes de ir ao ar.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, trocar, dataBR, dataHoraBR, icone, campo, toast, erro, modal, confirmar, ocupado, arquivoParaDataUrl, baixarBase64, selecao } = UI;
  const ICONES = ['predio', 'balanca', 'escudo', 'antena', 'documento', 'pessoas', 'cadeado', 'grafico'];
  const STATUS_OPC = [{ valor: 'publicado', texto: 'Publicar no site' }, { valor: 'oculto', texto: 'Guardar sem publicar' }];
  const ROTULO_STATUS = { publicado: 'No ar', aguardando: 'Aguardando advogado', oculto: 'Fora do ar' };
  const SUBS = [
    { id: 'textos', nome: 'Textos' }, { id: 'areas', nome: 'Áreas' }, { id: 'equipe', nome: 'Equipe' }, { id: 'conteudos', nome: 'Artigos e dúvidas' },
    { id: 'aparencia', nome: 'Aparência' }, { id: 'aprovar', nome: 'Aprovações' }, { id: 'dossie', nome: 'Dossiê OAB' }
  ];
  let sub = 'textos';

  async function render(area) {
    const nav = h('div', { class: 'ferramentas subabas' }, SUBS.map((s) => h('button', { type: 'button', class: 'btn btn-pequeno ' + (s.id === sub ? 'btn-escuro' : 'btn-claro'), onclick: () => { sub = s.id; render(area); } }, s.nome)),
      h('a', { class: 'btn btn-claro btn-pequeno', href: 'index.html', target: '_blank', rel: 'noopener' }, 'Ver o site'));
    const corpo = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    trocar(area, nav, corpo);
    await ({ textos, areas: lista('areas'), equipe: lista('equipe'), conteudos: lista('conteudos'), aparencia, aprovar, dossie })[sub](corpo, area);
  }

  const campoJustificativa = () => Painel.gestao() ? [{ nome: 'justificativa', rotulo: 'Justificativa do advogado (só se o Revisor apontar impedimento e você entender que o texto está correto)', tipo: 'textarea', linhas: 2, ajuda: 'Fica registrada no Dossiê com seu nome e OAB.' }] : [];
  const avisoEquipe = () => Painel.gestao() ? null : h('p', { class: 'aviso' }, 'Seu usuário é da equipe: o que você salvar fica aguardando a aprovação de um advogado.');
  const statusTexto = (s) => h('span', { class: 'etiqueta ' + (s === 'publicado' ? 'ok' : s === 'aguardando' ? 'alerta' : '') }, ROTULO_STATUS[s] || s);

  // ---------------------------------------------------------------- textos
  async function textos(corpo, area) {
    const r = await Painel.chamar('config_get');
    const s = r.config.site;
    const CAMPOS = [
      ['heroTitulo', 'Título da capa'], ['heroDestaque', 'Palavras em destaque no título'], ['heroTexto', 'Texto da capa', 3],
      ['sobreTitulo', 'Título do "Sobre"'], ['sobreTexto', 'Texto do "Sobre"', 5],
      ['atendimentoTitulo', 'Título do primeiro atendimento'], ['atendimentoTexto', 'Texto do primeiro atendimento', 3],
      ['portalTitulo', 'Título da área do cliente'], ['portalTexto', 'Texto da área do cliente', 3],
      ['avisoInformativo', 'Aviso do rodapé', 2]
    ];
    const ctl = {};
    const just = h('textarea', { rows: 2, placeholder: 'Só se o Revisor apontar impedimento' });
    const form = h('form', { onsubmit: (ev) => ev.preventDefault() }, CAMPOS.map(([k, rot, linhas]) => {
      ctl[k] = linhas ? h('textarea', { rows: linhas }, s[k] || '') : h('input', { value: s[k] || '' });
      return campo(rot, ctl[k]);
    }));
    const vivo = Painel.revisorAoVivo(Object.values(ctl), 'site');
    trocar(corpo,
      h('h2', null, 'Textos do site'), avisoEquipe(),
      r.config.siteRascunho ? h('p', { class: 'aviso alerta' }, 'Há uma versão dos textos aguardando aprovação. Veja em Aprovações.') : null,
      h('p', { class: 'meta' }, 'O Revisor Ético confere cada palavra enquanto você escreve, pelas regras do Provimento 205/2021 e do Código de Ética da OAB.'),
      form, vivo,
      Painel.gestao() ? campo('Justificativa do advogado (opcional)', just) : null,
      h('button', { type: 'button', class: 'btn btn-primario', onclick: (ev) => ocupado(ev.currentTarget, async () => {
        const site = {}; Object.keys(ctl).forEach((k) => { site[k] = ctl[k].value; });
        try {
          const x = await Painel.chamar('config_save', { site: site, justificativa: just.value });
          toast(x.salvo && x.salvo.site === 'aguardando' ? 'Enviado para aprovação de um advogado.' : 'Textos publicados.', 'ok');
          render(area);
        } catch (e) { Painel.mostrarRevisao(e); erro(e); }
      }) }, 'Salvar textos'));
  }

  // ---------------------------------------------------------------- listas (áreas, equipe, conteúdos)
  function lista(ent) {
    return async (corpo, area) => {
      const r = await Painel.chamar(ent + '_list');
      const nome = { areas: 'Áreas de atuação', equipe: 'Equipe', conteudos: 'Artigos e perguntas frequentes' }[ent];
      const editar = { areas: editarArea, equipe: editarMembro, conteudos: editarConteudo }[ent];
      const ids = r.itens.map((x) => x.id);
      const mover = async (i, dir) => {
        const j = i + dir; if (j < 0 || j >= ids.length) return;
        const t = ids[i]; ids[i] = ids[j]; ids[j] = t;
        try { await Painel.chamar('site_ordenar', { entidade: ent, ids: ids }); render(area); } catch (e) { erro(e); }
      };
      trocar(corpo,
        h('div', { class: 'bloco-topo' }, h('h2', null, nome), h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editar(null, area) }, '+ Adicionar')),
        avisoEquipe(),
        ent === 'equipe' ? h('p', { class: 'meta' }, 'Advogados aparecem com a inscrição na OAB. Títulos acadêmicos só vão ao ar com o comprovante anexado, que fica guardado no Dossiê. Quem estiver marcado como destaque aparece no site em um bloco próprio, logo depois de "Sobre o escritório".') : null,
        r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((x, i) => h('li', null,
          h('div', { class: 'principal' }, h('div', { class: 'titulo' }, x.titulo || x.nome, ' ', statusTexto(x.status), ent === 'equipe' && String(x.destaque) === 'true' ? h('span', { class: 'etiqueta ok', style: { marginLeft: '.4rem' } }, 'Destaque') : null, ent === 'conteudos' ? h('span', { class: 'etiqueta', style: { marginLeft: '.4rem' } }, x.tipo === 'faq' ? 'Dúvida' : 'Artigo') : null),
            h('div', { class: 'meta' }, x.resumo || x.funcao || (x.oab ? 'OAB ' + x.oab : '') || '')),
          h('div', { class: 'acoes-linha' },
            ent !== 'conteudos' ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', title: 'Subir', 'aria-label': 'Subir', disabled: i === 0, onclick: () => mover(i, -1) }, '▲') : null,
            ent !== 'conteudos' ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', title: 'Descer', 'aria-label': 'Descer', disabled: i === r.itens.length - 1, onclick: () => mover(i, 1) }, '▼') : null,
            h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => editar(x, area) }, 'Editar'),
            Painel.gestao() ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Apagar "' + (x.titulo || x.nome) + '" do site?', 'Apagar', true)) { try { await Painel.chamar('site_excluir', { entidade: ent, id: x.id }); render(area); } catch (e) { erro(e); } } } }, 'Apagar') : null)))) : h('p', { class: 'vazio' }, 'Nada cadastrado.'));
    };
  }

  function perguntasParaTexto(lista) {
    return (lista || []).map((p) => p.pergunta + (p.tipo === 'opcoes' && p.opcoes.length ? ' | ' + p.opcoes.join('; ') : p.tipo === 'data' ? ' | data' : '')).join('\n');
  }
  function textoParaPerguntas(t) {
    return String(t || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
      const [p, o] = l.split('|').map((x) => (x || '').trim());
      if (!o) return { pergunta: p, tipo: 'texto', opcoes: [] };
      if (o.toLowerCase() === 'data') return { pergunta: p, tipo: 'data', opcoes: [] };
      return { pergunta: p, tipo: 'opcoes', opcoes: o.split(';').map((x) => x.trim()).filter(Boolean) };
    });
  }

  function salvarComRevisor(acao, item, d, area) {
    const just = d.justificativa; delete d.justificativa;
    return Painel.chamar(acao, { item: item, justificativa: just }).then((r) => {
      const st = r.item && r.item.status;
      toast(st === 'aguardando' ? 'Enviado para aprovação de um advogado.' : st === 'publicado' ? 'Publicado no site.' : 'Salvo fora do ar.', 'ok');
      render(area);
    });
  }

  function editarArea(a, area) {
    let f;
    f = Painel.formulario({
      titulo: a ? 'Editar área' : 'Nova área', largo: true,
      valores: a ? Object.assign({}, a, { perguntas: perguntasParaTexto(a.perguntas), documentos: (a.documentos || []).join('\n'), status: a.status === 'oculto' ? 'oculto' : 'publicado' }) : { icone: 'balanca', status: 'publicado' },
      campos: [
        { nome: 'titulo', rotulo: 'Nome da área', obrigatorio: true },
        { nome: 'resumo', rotulo: 'Resumo (uma frase)', max: 300 },
        { nome: 'texto', rotulo: 'Texto completo', tipo: 'textarea', linhas: 5 },
        { nome: 'icone', rotulo: 'Ícone', tipo: 'select', opcoes: ICONES },
        { nome: 'perguntas', rotulo: 'Perguntas do primeiro atendimento (uma por linha)', tipo: 'textarea', linhas: 5, ajuda: 'Para dar opções, use | e separe com ; Exemplo: Qual o regime? | Simples; Presumido; Real. Para pedir uma data: Quando aconteceu? | data' },
        { nome: 'documentos', rotulo: 'Documentos úteis para a consulta (um por linha)', tipo: 'textarea', linhas: 3 },
        { nome: 'status', rotulo: 'Publicação', tipo: 'select', opcoes: STATUS_OPC }
      ].concat(campoJustificativa()),
      salvar: (d) => salvarComRevisor('areas_save', { id: a ? a.id : '', titulo: d.titulo, resumo: d.resumo, texto: d.texto, icone: d.icone, perguntas: textoParaPerguntas(d.perguntas), documentos: d.documentos.split('\n').map((x) => x.trim()).filter(Boolean), status: d.status }, d, area)
    });
    anexarRevisor(f, ['titulo', 'resumo', 'texto'], 'area');
  }

  function anexarRevisor(f, nomes, tipo) {
    const form = f.el.querySelector('form');
    const campos = nomes.map((n) => form.elements[n]).filter(Boolean);
    form.appendChild(Painel.revisorAoVivo(campos, tipo));
  }

  function editarMembro(x, area) {
    const titulos = (x && x.titulos ? x.titulos : []).map((t) => Object.assign({}, t));
    const caixa = h('div');
    const desenhar = () => trocar(caixa, titulos.map((t, i) => h('div', { class: 'bloco titulo-linha' },
      h('div', { class: 'grade-2' },
        campo('Título', h('input', { value: t.titulo || '', placeholder: 'Ex.: Mestre em Direito Tributário', oninput: (e) => { t.titulo = e.target.value; } })),
        campo('Instituição', h('input', { value: t.instituicao || '', oninput: (e) => { t.instituicao = e.target.value; } })),
        campo('Ano', h('input', { value: t.ano || '', inputmode: 'numeric', oninput: (e) => { t.ano = e.target.value; } })),
        campo(t.arquivo ? 'Comprovante anexado (troque se quiser)' : 'Comprovante (diploma ou certificado)', h('input', { type: 'file', accept: 'application/pdf,image/*', onchange: (e) => { t._arquivo = e.target.files[0] || null; } }))),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => { titulos.splice(i, 1); desenhar(); } }, 'Remover título'))),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => { titulos.push({ titulo: '', instituicao: '', ano: '' }); desenhar(); } }, '+ Título acadêmico'));
    desenhar();
    const f = Painel.formulario({
      titulo: x ? 'Editar ' + x.nome : 'Nova pessoa na equipe', largo: true,
      valores: x ? Object.assign({}, x, { status: x.status === 'oculto' ? 'oculto' : 'publicado', destaque: String(x.destaque) === 'true' }) : { status: 'publicado', funcao: 'Advogado' },
      campos: [
        { nome: 'nome', rotulo: 'Nome', obrigatorio: true },
        { nome: 'funcao', rotulo: 'Função', ajuda: 'Ex.: Advogado, Advogada, Sócio, Estagiária, Assistente.' },
        { nome: 'oab', rotulo: 'Inscrição na OAB', placeholder: 'OAB/CE 12.345', ajuda: 'Obrigatória para advogados.' },
        { nome: 'bio', rotulo: 'Apresentação', tipo: 'textarea', linhas: 4, ajuda: 'Resumo da atuação e da formação, em tom sóbrio. O Revisor aponta superlativos e promessas de resultado (Provimento 205/2021).' },
        { nome: 'foto', rotulo: x && x.foto ? 'Trocar foto' : 'Foto', tipo: 'arquivo', aceita: 'image/*' },
        { nome: 'status', rotulo: 'Publicação', tipo: 'select', opcoes: STATUS_OPC },
        { nome: 'destaque', rotulo: 'Mostrar em destaque no site, com foto e currículo (só uma pessoa por vez)', tipo: 'checkbox' }
      ].concat(campoJustificativa()),
      depois: h('div', null, h('h3', null, 'Títulos acadêmicos'), caixa),
      salvar: async (d) => {
        const item = { id: x ? x.id : '', nome: d.nome, funcao: d.funcao, oab: d.oab, bio: d.bio, status: d.status, destaque: !!d.destaque, titulos: [] };
        for (const t of titulos) {
          const o = { titulo: t.titulo, instituicao: t.instituicao, ano: t.ano };
          if (t._arquivo) o.dataUrl = await arquivoParaDataUrl(t._arquivo, 5); else if (t.arquivo) o.arquivo = t.arquivo;
          item.titulos.push(o);
        }
        if (d.foto) item.fotoDataUrl = await arquivoParaDataUrl(d.foto, 5);
        return salvarComRevisor('equipe_save', item, d, area);
      }
    });
    anexarRevisor(f, ['nome', 'funcao', 'bio'], 'equipe');
  }

  async function editarConteudo(c, area) {
    const areasLista = (await Painel.chamar('areas_list')).itens;
    const f = Painel.formulario({
      titulo: c ? 'Editar' : 'Novo artigo ou dúvida', largo: true,
      antes: h('p', { class: 'meta' }, 'Artigos informativos são permitidos pela OAB. Evite promessas de resultado, comparações com outros escritórios e chamadas para contratar.'),
      valores: c ? Object.assign({}, c, { status: c.status === 'oculto' ? 'oculto' : 'publicado' }) : { tipo: 'artigo', status: 'publicado' },
      campos: [
        { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: [{ valor: 'artigo', texto: 'Artigo' }, { valor: 'faq', texto: 'Pergunta frequente' }] },
        { nome: 'titulo', rotulo: 'Título ou pergunta', obrigatorio: true },
        { nome: 'resumo', rotulo: 'Resumo', max: 300 },
        { nome: 'corpo', rotulo: 'Texto ou resposta', tipo: 'textarea', linhas: 8 },
        { nome: 'areaId', rotulo: 'Área relacionada', tipo: 'select', opcoes: [{ valor: '', texto: 'Nenhuma' }].concat(areasLista.map((a) => ({ valor: a.id, texto: a.titulo }))) },
        { nome: 'status', rotulo: 'Publicação', tipo: 'select', opcoes: STATUS_OPC }
      ].concat(campoJustificativa()),
      salvar: (d) => salvarComRevisor('conteudos_save', { id: c ? c.id : '', tipo: d.tipo, titulo: d.titulo, resumo: d.resumo, corpo: d.corpo, areaId: d.areaId, status: d.status }, d, area)
    });
    anexarRevisor(f, ['titulo', 'resumo', 'corpo'], 'artigo');
  }

  // ---------------------------------------------------------------- aparência
  async function aparencia(corpo, area) {
    const r = await Painel.chamar('config_get');
    const a = r.config.aparencia;
    if (!Painel.gestao()) { trocar(corpo, h('h2', null, 'Aparência'), h('p', { class: 'vazio' }, 'Só advogados e administradores mudam a aparência.')); return; }
    const cores = [['corPrimaria', 'Cor principal'], ['corSecundaria', 'Cor secundária'], ['corDestaque', 'Cor de destaque'], ['corClara', 'Fundo claro']];
    const imagens = [['logo', 'Logo (fundo claro)'], ['logoClara', 'Logo (fundo escuro)'], ['brasao', 'Brasão (fundo claro)'], ['brasaoClaro', 'Brasão (fundo escuro)'], ['fotoCapa', 'Foto da capa (opcional)']];
    const ctl = {};
    const fontes = Tema.FONTES || ['Libre Baskerville', 'Source Sans 3'];
    trocar(corpo,
      h('h2', null, 'Aparência'),
      h('p', { class: 'meta' }, 'A logo e o brasão atuais foram recortados de prints, como versão provisória. Quando o escritório tiver o arquivo original (PNG com fundo transparente ou SVG), troque aqui.'),
      h('div', { class: 'grade-2' }, cores.map(([k, rot]) => campo(rot, (ctl[k] = h('input', { type: 'color', value: a[k] }))))),
      h('div', { class: 'grade-2' },
        campo('Fonte dos títulos', (ctl.fonteTitulos = selecao('fonteTitulos', fontes, a.fonteTitulos))),
        campo('Fonte do texto', (ctl.fonteTexto = selecao('fonteTexto', fontes, a.fonteTexto)))),
      h('div', { class: 'grade-2' }, imagens.map(([k, rot]) => h('div', { class: 'campo' },
        h('label', null, rot),
        a[k] ? h('img', { src: UI.linkSeguro(a[k]) || a[k], alt: '', style: { maxHeight: '60px', display: 'block', margin: '.3rem 0', background: /Clar/.test(k) ? 'var(--cor-primaria, #0D0C2E)' : 'transparent', padding: '4px' } }) : null,
        (ctl[k] = h('input', { type: 'file', accept: 'image/png,image/jpeg,image/webp' })),
        k !== 'fotoCapa' ? h('label', { class: 'check' }, (ctl[k + '_padrao'] = h('input', { type: 'checkbox' })), h('span', null, 'Voltar ao padrão')) : (a.fotoCapa ? h('label', { class: 'check' }, (ctl.fotoCapa_remover = h('input', { type: 'checkbox' })), h('span', null, 'Remover foto')) : null)))),
      h('button', { type: 'button', class: 'btn btn-primario', onclick: (ev) => ocupado(ev.currentTarget, async () => {
        try {
          const p = {};
          cores.forEach(([k]) => { p[k] = ctl[k].value; });
          p.fonteTitulos = ctl.fonteTitulos.value; p.fonteTexto = ctl.fonteTexto.value;
          for (const [k] of imagens) {
            if (ctl[k].files[0]) p[k + 'DataUrl'] = await arquivoParaDataUrl(ctl[k].files[0], 3);
            else if (ctl[k + '_padrao'] && ctl[k + '_padrao'].checked) p[k] = 'padrao';
            else if (ctl.fotoCapa_remover && k === 'fotoCapa' && ctl.fotoCapa_remover.checked) p[k] = '';
          }
          const x = await Painel.chamar('config_save', { aparencia: p });
          if (x.config && x.config.aparencia) Tema.aplicar(x.config.aparencia);
          toast('Aparência salva.', 'ok'); render(area);
        } catch (e) { erro(e); }
      }) }, 'Salvar aparência'));
  }

  // ---------------------------------------------------------------- aprovações
  async function aprovar(corpo, area) {
    const [cfg, ar, eq, co] = await Promise.all(['config_get', 'areas_list', 'equipe_list', 'conteudos_list'].map((a) => Painel.chamar(a)));
    const pend = [].concat(
      ar.itens.filter((x) => x.status === 'aguardando').map((x) => ({ ent: 'areas', x: x, nome: 'Área: ' + x.titulo })),
      eq.itens.filter((x) => x.status === 'aguardando').map((x) => ({ ent: 'equipe', x: x, nome: 'Equipe: ' + x.nome })),
      co.itens.filter((x) => x.status === 'aguardando').map((x) => ({ ent: 'conteudos', x: x, nome: (x.tipo === 'faq' ? 'Dúvida: ' : 'Artigo: ') + x.titulo })));
    const just = h('textarea', { rows: 2, placeholder: 'Só se o Revisor apontar impedimento' });
    const aprovarUm = async (acao, dados) => {
      try { await Painel.chamar(acao, Object.assign({ justificativa: just.value }, dados)); toast('Aprovado e publicado.', 'ok'); render(area); } catch (e) { Painel.mostrarRevisao(e); erro(e); }
    };
    trocar(corpo,
      h('h2', null, 'Aguardando aprovação'),
      h('p', { class: 'meta' }, 'O que a equipe escreve só vai ao ar quando um advogado aprova. Cada aprovação fica registrada no Dossiê com nome, OAB, data e o texto exato.'),
      !Painel.gestao() ? h('p', { class: 'aviso' }, 'Só advogados e administradores aprovam.') : null,
      !cfg.config.siteRascunho && !pend.length ? h('p', { class: 'vazio' }, 'Nada aguardando.') : null,
      cfg.config.siteRascunho ? h('div', { class: 'bloco' }, h('h3', null, 'Nova versão dos textos do site'),
        h('div', { class: 'rolagem' }, Object.keys(cfg.config.siteRascunho).filter((k) => cfg.config.siteRascunho[k] !== cfg.config.site[k]).map((k) => h('p', null, h('strong', null, k + ': '), cfg.config.siteRascunho[k]))),
        Painel.blocoAchados(Revisor.analisar(Object.values(cfg.config.siteRascunho).join('\n'), { tipo: 'site' })),
        Painel.gestao() ? h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => aprovarUm('site_aprovar', {}) }, 'Aprovar textos') : null) : null,
      pend.map((p) => h('div', { class: 'bloco' }, h('h3', null, p.nome),
        UI.paragrafos([p.x.resumo, p.x.texto || p.x.bio || p.x.corpo].filter(Boolean).join('\n\n')),
        Painel.blocoAchados(Revisor.analisar([p.x.titulo || p.x.nome, p.x.resumo, p.x.texto, p.x.bio, p.x.corpo, p.x.funcao].filter(Boolean).join('\n'), { tipo: p.ent })),
        Painel.gestao() ? h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => aprovarUm('site_aprovar_item', { entidade: p.ent, id: p.x.id }) }, 'Aprovar e publicar') : null)),
      (cfg.config.siteRascunho || pend.length) && Painel.gestao() ? campo('Justificativa do advogado (opcional)', just) : null);
  }

  // ---------------------------------------------------------------- dossiê
  async function dossie(corpo) {
    const r = await Painel.chamar('dossie_list', { limite: 200 });
    trocar(corpo,
      h('h2', null, 'Dossiê de conformidade'),
      h('p', { class: 'meta' }, 'Registro de tudo que foi publicado: quem aprovou, quando, o texto exato (com código de integridade), o que o Revisor apontou e os comprovantes. Serve de defesa em caso de questionamento no Tribunal de Ética.'),
      r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((d) => h('li', null,
        h('div', { class: 'principal' },
          h('div', { class: 'titulo' }, d.titulo + ' (versão ' + d.versao + ')', ' ', h('span', { class: 'etiqueta ' + (d.situacao === 'livre' ? 'ok' : d.situacao === 'bloqueado' ? 'perigo' : 'alerta') }, d.situacao === 'livre' ? 'Sem apontamentos' : d.situacao === 'bloqueado' ? 'Publicado com justificativa' : 'Com pontos de atenção')),
          h('div', { class: 'meta' }, [dataHoraBR(d.registradoEm), d.responsavelNome + (d.responsavelOab ? ' (' + d.responsavelOab + ')' : ''), 'código ' + String(d.hash || '').slice(0, 12)].join(' · ')),
          d.justificativa ? h('div', { class: 'meta' }, 'Justificativa: ' + d.justificativa) : null),
        h('div', { class: 'acoes-linha' },
          h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => verDossie(d) }, 'Ver'))))) : h('p', { class: 'vazio' }, 'Nada registrado ainda.'),
      r.itens.length ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => UI.baixarJSON(r.itens, 'dossie-oab.json') }, icone('baixar'), 'Baixar o dossiê completo') : null);
  }

  function verDossie(d) {
    const campos = d.campos || {};
    modal({ titulo: d.titulo, classe: 'largo', corpo: h('div', null,
      h('p', { class: 'meta' }, dataHoraBR(d.registradoEm) + ' · ' + d.responsavelNome + (d.responsavelOab ? ' · ' + d.responsavelOab : '') + ' · código ' + d.hash),
      h('h3', null, 'Texto publicado'),
      Object.keys(campos).map((k) => h('p', null, h('strong', null, k + ': '), typeof campos[k] === 'string' ? campos[k] : JSON.stringify(campos[k]))),
      h('h3', null, 'O que o Revisor apontou'), Painel.blocoAchados({ achados: d.achados || [] }),
      d.justificativa ? h('p', null, h('strong', null, 'Justificativa: '), d.justificativa) : null,
      (d.provas || []).length ? h('div', null, h('h3', null, 'Comprovantes'), d.provas.map((p) => h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { try { baixarBase64((await Painel.chamar('dossie_prova', { id: d.id, arquivo: p.arquivo })).arquivo); } catch (e) { erro(e); } } }, icone('baixar'), p.titulo || p.nome || 'Comprovante'))) : null) });
  }

  Painel.registrar({ id: 'site', nome: 'Site', ico: 'predio', render: render });
})();
