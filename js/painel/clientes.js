/*
 * Painel > Clientes: clientes, casos (com andamentos em linguagem simples), reuniões,
 * avaliações e propostas.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, trocar, dataBR, dataHoraBR, icone, campo, toast, erro, modal, confirmar, ocupado, arquivoParaDataUrl, baixarBase64, baixarJSON, selecao, hojeISO, somaDias, telefoneBR } = UI;
  const SITUACOES = ['Em andamento', 'Aguardando o cliente', 'Suspenso', 'Encerrado'];
  let sub = 'clientes';
  let clientesCache = [];

  const SUBS = [
    { id: 'clientes', nome: 'Clientes' }, { id: 'casos', nome: 'Casos' }, { id: 'reunioes', nome: 'Reuniões' },
    { id: 'avaliacoes', nome: 'Avaliações' }, { id: 'propostas', nome: 'Propostas' }
  ];

  async function render(area) {
    const nav = h('div', { class: 'ferramentas subabas' }, SUBS.map((s) => h('button', { type: 'button', class: 'btn btn-pequeno ' + (s.id === sub ? 'btn-escuro' : 'btn-claro'), onclick: () => { sub = s.id; render(area); } }, s.nome)));
    const corpo = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    trocar(area, nav, corpo);
    clientesCache = (await Painel.chamar('clientes_list')).itens;
    await ({ clientes: listaClientes, casos: listaCasos, reunioes: listaReunioes, avaliacoes: listaAvaliacoes, propostas: listaPropostas })[sub](corpo, area);
  }

  const opcoesClientes = () => clientesCache.map((c) => ({ valor: c.id, texto: c.nome }));

  // ---------------------------------------------------------------- clientes
  function listaClientes(corpo, area) {
    trocar(corpo,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Clientes'), Painel.gestao() ? h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editarCliente(null, area) }, '+ Novo cliente') : null),
      clientesCache.length ? h('ul', { class: 'lista' }, clientesCache.map((c) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, c.nome, c.mensalista ? h('span', { class: 'etiqueta ok', style: { marginLeft: '.4rem' } }, 'Mensalista') : null, c.ativo ? null : h('span', { class: 'etiqueta', style: { marginLeft: '.4rem' } }, 'Sem acesso')),
          h('div', { class: 'meta' }, [c.email, c.telefone ? telefoneBR(c.telefone) : '', (c.casos || 0) + ' caso(s)', c.ultimoAcesso ? 'último acesso ' + dataBR(c.ultimoAcesso) : 'nunca acessou'].filter(Boolean).join(' · '))),
        h('div', { class: 'acoes-linha' },
          h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => { sub = 'casos'; filtroCliente = c.id; render(area); } }, 'Casos'),
          Painel.gestao() ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => editarCliente(c, area) }, 'Editar') : null)))) : h('p', { class: 'vazio' }, 'Nenhum cliente ainda. Em Contatos, use "Virou cliente" ou cadastre aqui.'));
  }

  function editarCliente(c, area) {
    const extras = [];
    if (c) {
      extras.push({ texto: 'Nova senha', classe: 'btn-claro', onClick: async () => {
        if (!(await confirmar('Gerar uma senha provisória nova para ' + c.nome + '? A senha atual deixa de valer.', 'Gerar'))) return;
        try { const r = await Painel.chamar('cliente_nova_senha', { id: c.id }); Painel.mostrarSenhaCliente(c, r.senhaTemporaria); } catch (e) { erro(e); }
      } });
      extras.push({ texto: 'Baixar dados (LGPD)', classe: 'btn-claro', onClick: async () => {
        try { const r = await Painel.chamar('cliente_exportar', { id: c.id }); baixarJSON(r, 'dados-' + c.nome.replace(/\W+/g, '-').toLowerCase() + '.json'); } catch (e) { erro(e); }
      } });
      if (Painel.admin()) extras.push({ texto: 'Excluir', classe: 'btn-perigo', onClick: (fechar) => excluirCliente(c, fechar, area) });
    }
    Painel.formulario({
      titulo: c ? 'Editar cliente' : 'Novo cliente', largo: true, extras: extras,
      valores: c || { ativo: true, diaVencimento: 10 },
      antes: c ? null : h('p', { class: 'meta' }, 'Ao salvar, aparece uma senha provisória para o cliente entrar na área do cliente.'),
      campos: [
        { nome: 'nome', rotulo: 'Nome ou razão social', obrigatorio: true },
        { nome: 'email', rotulo: 'E-mail (é o login do cliente)', tipo: 'email', obrigatorio: true },
        { nome: 'telefone', rotulo: 'Telefone', tipo: 'tel' },
        { nome: 'documento', rotulo: 'CPF ou CNPJ' },
        { nome: 'mensalista', rotulo: 'Cliente mensalista (contrato mensal, com demandas e pagamentos no app)', tipo: 'checkbox' },
        { nome: 'valorMensal', rotulo: 'Valor mensal (R$)', inputmode: 'decimal', ajuda: 'Só para mensalistas. Aparece apenas para o cliente, nunca no site.' },
        { nome: 'diaVencimento', rotulo: 'Dia do vencimento', tipo: 'number', min: 1 },
        { nome: 'observacoes', rotulo: 'Anotações internas (o cliente não vê)', tipo: 'textarea', linhas: 3 },
        { nome: 'ativo', rotulo: 'Acesso à área do cliente liberado', tipo: 'checkbox' }
      ],
      salvar: async (d) => {
        d.id = c ? c.id : '';
        const r = await Painel.chamar('cliente_save', { item: d });
        if (r.senhaTemporaria) Painel.mostrarSenhaCliente(r.item, r.senhaTemporaria); else toast('Cliente salvo.', 'ok');
        render(area);
      }
    });
  }

  function excluirCliente(c, fechar, area) {
    const conf = h('input', { type: 'email', placeholder: c.email });
    modal({ titulo: 'Excluir ' + c.nome, corpo: h('div', null,
      h('p', { class: 'aviso perigo' }, 'Apaga o cliente, os casos, documentos, mensagens, demandas e cobranças dele. Não dá para desfazer. Antes, baixe os dados se precisar guardar.'),
      campo('Digite o e-mail do cliente para confirmar', conf)),
    acoes: [{ texto: 'Cancelar', classe: 'btn-claro' }, { texto: 'Excluir de vez', classe: 'btn-perigo', onClick: async (f2) => {
      try { await Painel.chamar('cliente_delete', { id: c.id, confirmacao: conf.value.trim().toLowerCase() }); f2(); fechar(); toast('Cliente excluído.', 'ok'); render(area); } catch (e) { erro(e); }
    } }] });
  }

  // ---------------------------------------------------------------- casos
  let filtroCliente = '';
  async function listaCasos(corpo, area) {
    const r = await Painel.chamar('casos_list', filtroCliente ? { clienteId: filtroCliente } : {});
    const sel = selecao('cliente', [{ valor: '', texto: 'Todos os clientes' }].concat(opcoesClientes()), filtroCliente, { onchange: (e) => { filtroCliente = e.target.value; render(area); } });
    trocar(corpo,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Casos'), h('div', { class: 'ferramentas' }, sel,
        clientesCache.length ? h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editarCaso(null, area) }, '+ Novo caso') : null)),
      h('p', { class: 'meta' }, 'Cada caso tem uma cadência de notícias: o painel avisa quando o cliente está há muito tempo sem novidade.'),
      r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((k) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, k.titulo, ' ', h('span', { class: 'etiqueta ' + (k.situacao === 'Encerrado' ? '' : 'ok') }, k.situacao), k.atrasado ? h('span', { class: 'etiqueta vencida', style: { marginLeft: '.4rem' } }, 'Cliente sem notícia') : null),
          h('div', { class: 'meta' }, [k.clienteNome, k.numero, k.proximaNoticia ? 'próxima notícia ' + dataBR(k.proximaNoticia) : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'acoes-linha' }, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => abrirCaso(k.id) }, 'Abrir'))))) : h('p', { class: 'vazio' }, 'Nenhum caso.'));
  }

  function editarCaso(k, area, depois) {
    Painel.formulario({
      titulo: k ? 'Editar caso' : 'Novo caso', largo: true,
      valores: k || { clienteId: filtroCliente || (clientesCache[0] || {}).id, situacao: 'Em andamento', cadenciaDias: 15 },
      campos: [
        { nome: 'clienteId', rotulo: 'Cliente', tipo: 'select', opcoes: opcoesClientes() },
        { nome: 'titulo', rotulo: 'Nome do caso (como o cliente vai ver)', obrigatorio: true },
        { nome: 'numero', rotulo: 'Número do processo', ajuda: 'Com o número, dá para importar andamentos do CNJ (DataJud) se estiver ligado.' },
        { nome: 'area', rotulo: 'Área' },
        { nome: 'orgao', rotulo: 'Vara, tribunal ou órgão' },
        { nome: 'parteContraria', rotulo: 'Parte contrária' },
        { nome: 'documentoParteContraria', rotulo: 'CPF ou CNPJ da parte contrária' },
        { nome: 'situacao', rotulo: 'Situação', tipo: 'select', opcoes: SITUACOES },
        { nome: 'cadenciaDias', rotulo: 'Dar notícia ao cliente a cada (dias)', tipo: 'number', min: 3 },
        { nome: 'proximaNoticia', rotulo: 'Próxima notícia em', tipo: 'date' },
        { nome: 'observacoesInternas', rotulo: 'Observações internas (o cliente não vê)', tipo: 'textarea', linhas: 3 }
      ],
      salvar: async (d) => {
        if (k) d.id = k.id;
        const r = await Painel.chamar('caso_save', { item: d });
        toast('Caso salvo.', 'ok');
        if (depois) depois(r.item); else if (area) render(area);
      }
    });
  }

  async function abrirCaso(id) {
    let r;
    try { r = await Painel.chamar('caso_get', { id: id }); } catch (e) { erro(e); return; }
    const k = r.caso;
    const reabrir = () => { m.fechar(); abrirCaso(id); };
    const avisar = () => h('input', { type: 'checkbox', checked: true });

    const andamentos = h('ul', { class: 'linha-tempo' }, r.andamentos.map((a) => h('li', { class: 'item' + (a.visivel ? '' : ' rascunho') },
      h('div', { class: 'data' }, dataBR(a.data) + (a.visivel ? '' : ' · rascunho, o cliente não vê') + (a.origem ? ' · ' + a.origem : '')),
      h('strong', null, a.titulo), h('div', null, a.explicacao), a.proximoPasso ? h('div', { class: 'meta' }, 'Próximo passo: ' + a.proximoPasso) : null,
      a.termo ? h('div', { class: 'termo' }, 'Termo técnico: ' + a.termo) : null,
      h('div', { class: 'ferramentas' },
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => editarAndamento(k, a, reabrir) }, a.visivel ? 'Editar' : 'Revisar e publicar'),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Apagar este andamento?', 'Apagar', true)) { try { await Painel.chamar('andamento_delete', { id: a.id }); reabrir(); } catch (e) { erro(e); } } } }, 'Apagar')))));

    const pendencias = h('ul', { class: 'lista' }, r.pendencias.map((p) => h('li', null,
      h('div', { class: 'principal' }, h('div', { class: 'titulo' }, p.descricao, ' ', h('span', { class: 'etiqueta ' + (p.status === 'Concluída' ? 'ok' : p.status === 'Enviada pelo cliente' ? 'alerta' : '') }, p.status)),
        h('div', { class: 'meta' }, (p.prazo ? 'Prazo ' + dataBR(p.prazo) : 'Sem prazo') + (p.comentarioCliente ? ' · Cliente: ' + p.comentarioCliente : ''))),
      h('div', { class: 'acoes-linha' },
        p.status !== 'Concluída' ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { try { await Painel.chamar('pendencia_save', { item: Object.assign({}, p, { status: 'Concluída' }) }); reabrir(); } catch (e) { erro(e); } } }, 'Concluir') : null,
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Apagar este pedido?', 'Apagar', true)) { try { await Painel.chamar('pendencia_delete', { id: p.id }); reabrir(); } catch (e) { erro(e); } } } }, 'Apagar')))));

    const docs = h('ul', { class: 'lista' }, r.documentos.map((d) => h('li', null,
      h('div', { class: 'principal' }, h('div', { class: 'titulo' }, d.nome), h('div', { class: 'meta' }, (d.origem === 'cliente' ? 'Enviado pelo cliente' : 'Enviado pelo escritório') + ' · ' + dataHoraBR(d.criadoEm))),
      h('div', { class: 'acoes-linha' }, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { try { baixarBase64((await Painel.chamar('documento_baixar', { id: d.id })).arquivo); } catch (e) { erro(e); } } }, icone('baixar'), 'Baixar')))));
    const arq = h('input', { type: 'file' });
    const avDoc = avisar();

    const msgs = h('div', { class: 'mensagens' }, r.mensagens.map((x) => h('div', { class: 'mensagem ' + (x.autor === 'cliente' ? 'do-cliente' : 'do-escritorio') },
      h('div', { class: 'meta' }, (x.autorNome || x.autor) + ' · ' + dataHoraBR(x.criadoEm)), h('div', null, x.texto))));
    const txt = h('textarea', { rows: 2, placeholder: 'Escreva para o cliente' });
    const avMsg = avisar();

    const notas = r.termometro.length ? h('p', { class: 'meta' }, 'Avaliações do cliente: ' + r.termometro.map((t) => t.nota + (t.comentario ? ' ("' + t.comentario + '")' : '')).join(' · ')) : null;

    const corpo = h('div', null,
      h('p', { class: 'meta' }, [r.cliente ? r.cliente.nome : '', k.numero, k.orgao, k.situacao, k.proximaNoticia ? 'próxima notícia ' + dataBR(k.proximaNoticia) : ''].filter(Boolean).join(' · ')),
      notas,
      h('div', { class: 'ferramentas' },
        h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editarAndamento(k, null, reabrir) }, '+ Andamento'),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => novaPendencia(k, reabrir) }, '+ Pedir algo ao cliente'),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => importar(k, ev.currentTarget, reabrir) }, 'Importar andamentos'),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => { m.fechar(); editarCaso(k, null, () => abrirCaso(id)); } }, 'Editar caso')),
      h('h3', null, 'Andamentos'), r.andamentos.length ? andamentos : h('p', { class: 'vazio' }, 'Nenhum andamento.'),
      h('h3', null, 'Pedidos ao cliente'), r.pendencias.length ? pendencias : h('p', { class: 'vazio' }, 'Nenhum pedido.'),
      h('h3', null, 'Documentos'), r.documentos.length ? docs : h('p', { class: 'vazio' }, 'Nenhum documento.'),
      h('div', { class: 'ferramentas' }, arq, h('label', { class: 'check' }, avDoc, h('span', null, 'Avisar o cliente por e-mail')),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
          const f = arq.files[0]; if (!f) { toast('Escolha um arquivo.', 'erro'); return; }
          try { await Painel.chamar('documento_upload', { casoId: k.id, nome: f.name, dataUrl: await arquivoParaDataUrl(f, 10), avisar: avDoc.checked }); toast('Documento enviado ao cliente.', 'ok'); reabrir(); } catch (e) { erro(e); }
        }) }, 'Enviar ao cliente')),
      h('h3', null, 'Mensagens'), r.mensagens.length ? msgs : h('p', { class: 'vazio' }, 'Nenhuma mensagem.'),
      txt, h('div', { class: 'ferramentas' }, h('label', { class: 'check' }, avMsg, h('span', null, 'Avisar o cliente por e-mail')),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
          if (!txt.value.trim()) return;
          try { await Painel.chamar('mensagem_enviar', { casoId: k.id, texto: txt.value, avisar: avMsg.checked }); reabrir(); } catch (e) { erro(e); }
        }) }, icone('mensagem'), 'Enviar')));
    const acoes = Painel.gestao() ? [{ texto: 'Excluir caso', classe: 'btn-perigo', onClick: async (fechar) => {
      if (!(await confirmar('Excluir o caso "' + k.titulo + '" com andamentos, documentos e mensagens? Não dá para desfazer.', 'Excluir', true))) return;
      try { await Painel.chamar('caso_delete', { id: k.id }); fechar(); toast('Caso excluído.', 'ok'); Painel.recarregar(); } catch (e) { erro(e); }
    } }] : [];
    const m = modal({ titulo: k.titulo, classe: 'largo', corpo: corpo, acoes: acoes, aoFechar: () => {} });
  }

  async function importar(k, botao, depois) {
    await ocupado(botao, async () => {
      try {
        const acao = k.astreaId ? 'astrea_importar' : 'datajud_importar';
        const r = await Painel.chamar(acao, { casoId: k.id });
        toast((r.importados || 0) + ' andamento(s) importado(s) como rascunho. Revise e publique os que o cliente deve ver.', 'ok');
        depois();
      } catch (e) { erro(e); }
    });
  }

  function editarAndamento(k, a, depois) {
    const termo = h('textarea', { rows: 3, placeholder: 'Cole aqui o texto do tribunal, se quiser' }, a ? a.termo || '' : '');
    const sugestao = h('div', { class: 'ferramentas' },
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => {
        const s = Tradutor.sugerir(termo.value);
        if (!s) { toast('Não reconheci esse termo. Escreva a explicação à mão ou use o Claude, se estiver ligado.', 'erro'); return; }
        preencher(s.titulo, s.texto, s.proximo);
      } }, 'Traduzir com o dicionário'),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
        try { const r = await Painel.chamar('ia_andamento', { termo: termo.value }); preencher(r.sugestao.titulo, r.sugestao.explicacao, r.sugestao.proximoPasso); toast('Sugestão do Claude. Confira antes de publicar.', 'ok'); } catch (e) { erro(e); }
      }) }, 'Sugerir com o Claude'));
    let form;
    function preencher(t, e, p) {
      const el = form.el.querySelector('form').elements;
      if (t) el.titulo.value = t; if (e) el.explicacao.value = e; if (p) el.proximoPasso.value = p;
    }
    form = Painel.formulario({
      titulo: a ? 'Andamento' : 'Novo andamento', largo: true,
      valores: Object.assign({ data: hojeISO(), visivel: true, avisar: true }, a || {}, a && !a.visivel ? { visivel: true } : {}),
      antes: h('div', null, campo('Texto técnico (opcional)', termo), sugestao),
      campos: [
        { nome: 'data', rotulo: 'Data', tipo: 'date' },
        { nome: 'titulo', rotulo: 'Título simples', obrigatorio: true, max: 160 },
        { nome: 'explicacao', rotulo: 'O que aconteceu, em linguagem simples', tipo: 'textarea', obrigatorio: true },
        { nome: 'proximoPasso', rotulo: 'O que vem agora', tipo: 'textarea', linhas: 2 },
        { nome: 'visivel', rotulo: 'Mostrar ao cliente', tipo: 'checkbox' },
        { nome: 'avisar', rotulo: 'Avisar o cliente por e-mail (sem detalhes, só que há novidade)', tipo: 'checkbox' }
      ],
      salvar: async (d) => {
        const avisarCli = d.avisar; delete d.avisar;
        d.termo = termo.value; d.casoId = k.id; if (a) d.id = a.id;
        await Painel.chamar('andamento_save', { item: d, avisar: avisarCli });
        toast('Andamento salvo.', 'ok'); depois();
      }
    });
  }

  function novaPendencia(k, depois) {
    Painel.formulario({
      titulo: 'Pedir algo ao cliente', valores: { prazo: somaDias(hojeISO(), 5), avisar: true },
      campos: [
        { nome: 'descricao', rotulo: 'O que o cliente precisa fazer ou enviar', tipo: 'textarea', obrigatorio: true },
        { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
        { nome: 'avisar', rotulo: 'Avisar o cliente por e-mail', tipo: 'checkbox' }
      ],
      salvar: async (d) => { const av = d.avisar; delete d.avisar; d.casoId = k.id; await Painel.chamar('pendencia_save', { item: d, avisar: av }); toast('Pedido enviado.', 'ok'); depois(); }
    });
  }

  // ---------------------------------------------------------------- reuniões
  async function listaReunioes(corpo, area) {
    const r = await Painel.chamar('reunioes_list');
    trocar(corpo, h('h2', null, 'Pedidos de reunião'),
      r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((x) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, x.clienteNome + ': ' + x.assunto, ' ', h('span', { class: 'etiqueta ' + (x.status === 'Pedida' ? 'alerta' : x.status === 'Confirmada' ? 'ok' : '') }, x.status)),
          h('div', { class: 'meta' }, [x.formato, x.preferencia ? 'prefere ' + x.preferencia : '', dataHoraBR(x.criadoEm), x.resposta ? 'resposta: ' + x.resposta : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'acoes-linha' }, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => responderReuniao(x, area) }, 'Responder'))))) : h('p', { class: 'vazio' }, 'Nenhum pedido.'));
  }

  function responderReuniao(x, area) {
    Painel.formulario({
      titulo: 'Reunião com ' + x.clienteNome, valores: { status: x.status === 'Pedida' ? 'Confirmada' : x.status, resposta: x.resposta, avisar: true },
      campos: [
        { nome: 'status', rotulo: 'Situação', tipo: 'select', opcoes: ['Pedida', 'Confirmada', 'Concluída', 'Cancelada'] },
        { nome: 'resposta', rotulo: 'Resposta ao cliente (data, hora, local ou link)', tipo: 'textarea', linhas: 3 },
        { nome: 'avisar', rotulo: 'Avisar o cliente por e-mail', tipo: 'checkbox' }
      ],
      salvar: async (d) => { await Painel.chamar('reuniao_update', Object.assign({ id: x.id }, d)); toast('Resposta salva.', 'ok'); render(area); }
    });
  }

  // ---------------------------------------------------------------- avaliações
  async function listaAvaliacoes(corpo, area) {
    const r = await Painel.chamar('termometro_list');
    trocar(corpo, h('h2', null, 'Termômetro do cliente'),
      h('p', { class: 'meta' }, 'Notas de 1 a 5 que os clientes dão na área do cliente. Notas 1 e 2 aparecem em Hoje até alguém tratar.'),
      r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((t) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, t.clienteNome + ': nota ' + t.nota, t.nota <= 2 && !t.tratado ? h('span', { class: 'etiqueta perigo', style: { marginLeft: '.4rem' } }, 'Tratar') : null),
          h('div', { class: 'meta' }, [t.comentario, dataHoraBR(t.criadoEm)].filter(Boolean).join(' · '))),
        h('div', { class: 'acoes-linha' },
          t.casoId ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => abrirCaso(t.casoId) }, 'Caso') : null,
          !t.tratado ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { try { await Painel.chamar('termometro_tratar', { id: t.id }); render(area); } catch (e) { erro(e); } } }, 'Marcar como tratado') : null)))) : h('p', { class: 'vazio' }, 'Nenhuma avaliação ainda.'));
  }

  // ---------------------------------------------------------------- propostas
  async function listaPropostas(corpo, area) {
    const r = await Painel.chamar('propostas_list');
    trocar(corpo,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Propostas de honorários'), Painel.gestao() && clientesCache.length ? h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editarProposta(null, area) }, '+ Nova proposta') : null),
      h('p', { class: 'meta' }, 'A proposta fica só na área do cliente, nunca no site. O cliente vê quando abriu e responde por lá.'),
      r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((p) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, p.titulo + ' · ' + p.clienteNome, ' ', h('span', { class: 'etiqueta ' + ({ Aceita: 'ok', Recusada: 'perigo', 'Com dúvidas': 'alerta' }[p.status] || '') }, p.status)),
          h('div', { class: 'meta' }, [p.enviadaEm ? 'enviada ' + dataBR(p.enviadaEm) : '', p.abertaEm ? 'aberta ' + dataHoraBR(p.abertaEm) : (p.enviadaEm ? 'ainda não aberta' : ''), p.comentario ? 'cliente: ' + p.comentario : ''].filter(Boolean).join(' · '))),
        Painel.gestao() ? h('div', { class: 'acoes-linha' },
          h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => editarProposta(p, area) }, p.status === 'Rascunho' ? 'Editar' : 'Nova versão'),
          p.status === 'Rascunho' ? h('button', { type: 'button', class: 'btn btn-escuro btn-pequeno', onclick: async () => { if (await confirmar('Enviar a proposta "' + p.titulo + '" para ' + p.clienteNome + '? Ela aparece na área do cliente.', 'Enviar')) { try { await Painel.chamar('proposta_enviar', { id: p.id, avisar: true }); toast('Proposta enviada.', 'ok'); render(area); } catch (e) { erro(e); } } } }, 'Enviar') : null,
          h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Apagar a proposta?', 'Apagar', true)) { try { await Painel.chamar('proposta_delete', { id: p.id }); render(area); } catch (e) { erro(e); } } } }, 'Apagar')) : null))) : h('p', { class: 'vazio' }, 'Nenhuma proposta.'));
  }

  function editarProposta(p, area) {
    const linhas = (v) => Array.isArray(v) ? v.join('\n') : (v || '');
    const novaVersao = p && p.status !== 'Rascunho';
    Painel.formulario({
      titulo: p ? (novaVersao ? 'Nova versão da proposta' : 'Editar proposta') : 'Nova proposta', largo: true,
      valores: p ? Object.assign({}, p, { etapas: linhas(p.etapas), inclui: linhas(p.inclui), naoInclui: linhas(p.naoInclui) }) : { clienteId: (clientesCache[0] || {}).id, validade: somaDias(hojeISO(), 15) },
      campos: [
        { nome: 'clienteId', rotulo: 'Cliente', tipo: 'select', opcoes: opcoesClientes() },
        { nome: 'titulo', rotulo: 'Título', obrigatorio: true },
        { nome: 'escopo', rotulo: 'O que será feito', tipo: 'textarea' },
        { nome: 'etapas', rotulo: 'Etapas (uma por linha)', tipo: 'textarea' },
        { nome: 'inclui', rotulo: 'O que está incluído (um por linha)', tipo: 'textarea', linhas: 3 },
        { nome: 'naoInclui', rotulo: 'O que não está incluído (um por linha)', tipo: 'textarea', linhas: 3 },
        { nome: 'honorarios', rotulo: 'Honorários', tipo: 'textarea', linhas: 2, ajuda: 'Respeite a tabela de honorários da OAB da sua seccional.' },
        { nome: 'condicoes', rotulo: 'Forma de pagamento e condições', tipo: 'textarea', linhas: 2 },
        { nome: 'validade', rotulo: 'Válida até', tipo: 'date' }
      ],
      salvar: async (d) => {
        if (p && !novaVersao) d.id = p.id;
        await Painel.chamar('proposta_save', { item: d });
        toast('Proposta salva como rascunho.', 'ok'); render(area);
      }
    });
  }

  Painel.abrirCaso = abrirCaso;
  Painel.registrar({ id: 'clientes', nome: 'Clientes', ico: 'pessoas', render: render });
})();
