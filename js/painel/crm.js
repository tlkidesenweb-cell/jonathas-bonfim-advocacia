/*
 * Painel > Contatos (CRM da fase antes do contrato).
 * Só organiza quem procurou o escritório: não há envio em massa nem abordagem de quem não pediu
 * (Código de Ética da OAB, arts. 39 a 47; Provimento 205/2021).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, trocar, dataBR, dataHoraBR, icone, campo, toast, erro, modal, confirmar, ocupado, linkWhatsApp, telefoneBR, arquivoParaDataUrl, baixarBase64, selecao, hojeISO } = UI;
  const ETAPAS = ['Contato novo', 'Consulta marcada', 'Proposta enviada', 'Contratado', 'Não contratado'];
  const TIPOS = ['Conversa', 'Ligação', 'Reunião', 'E-mail', 'WhatsApp', 'Anotação'];
  const CANAIS = ['Telefone', 'WhatsApp', 'E-mail', 'Presencial', 'Indicação', 'Outro'];
  const ORIGENS = ['', 'Google', 'Google Maps', 'Instagram', 'Indicação', 'Inteligência artificial (ChatGPT, Gemini etc.)', 'LinkedIn', 'Outro'];
  let filtro = 'abertos';
  let areasCache = null;

  async function areas() {
    if (!areasCache) areasCache = (await Painel.chamar('areas_list')).itens;
    return areasCache;
  }

  function cartao(a) {
    return h('button', { type: 'button', class: 'cartao-funil', onclick: () => abrirContato(a.id) },
      h('strong', null, a.nome), a.urgente ? h('span', { class: 'etiqueta perigo' }, 'Urgente') : null,
      (a.conflitos || []).length ? h('span', { class: 'etiqueta alerta' }, 'Conflito?') : null,
      h('div', { class: 'meta' }, a.areaTitulo || ''),
      h('div', { class: 'meta' }, dataBR(a.criadoEm) + (a.origemDeclarada ? ' · ' + a.origemDeclarada : '')),
      a.proximoRetorno ? h('div', { class: 'meta' + (a.proximoRetorno <= hojeISO() ? ' atrasado' : '') }, 'Retorno: ' + dataBR(a.proximoRetorno)) : null);
  }

  async function render(area) {
    const r = await Painel.chamar('atendimentos_list', filtro === 'abertos' ? { abertos: true } : {});
    const itens = r.itens;
    const colunas = filtro === 'abertos' ? ETAPAS.slice(0, 3) : ETAPAS;
    trocar(area,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Contatos'),
        h('div', { class: 'ferramentas' },
          selecao('filtro', [{ valor: 'abertos', texto: 'Em andamento' }, { valor: 'todos', texto: 'Todos, inclusive encerrados' }], filtro, { onchange: (e) => { filtro = e.target.value; render(area); } }),
          h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => relatorio() }, icone('grafico'), 'Relatório'),
          h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => novoContato(area) }, '+ Novo contato'))),
      h('p', { class: 'meta' }, 'Aqui ficam só as pessoas que procuraram o escritório, pelo site ou por outro canal. Pela OAB, nada de disparo em massa nem abordagem de quem não pediu.'),
      itens.length ? h('div', { class: 'funil' }, colunas.map((et) => {
        const doEt = itens.filter((a) => a.status === et);
        return h('section', { class: 'coluna-funil' }, h('h3', null, et, ' ', h('span', { class: 'contador' }, doEt.length)),
          doEt.length ? doEt.map(cartao) : h('p', { class: 'vazio' }, 'Ninguém aqui.'));
      })) : h('p', { class: 'vazio' }, 'Nenhum contato ainda. Os pedidos do site aparecem aqui sozinhos.'));
  }

  async function novoContato(area) {
    const lista = await areas();
    const contato = h('input', { type: 'checkbox', name: 'procurou' });
    Painel.formulario({
      titulo: 'Novo contato', largo: true,
      antes: h('label', { class: 'check aviso' }, contato, h('span', null, 'Confirmo que esta pessoa procurou o escritório (ligou, mandou mensagem, foi indicada e pediu contato, ou veio pessoalmente).')),
      campos: [
        { nome: 'nome', rotulo: 'Nome', obrigatorio: true, max: 120 },
        { nome: 'telefone', rotulo: 'Telefone ou WhatsApp', tipo: 'tel' },
        { nome: 'email', rotulo: 'E-mail', tipo: 'email' },
        { nome: 'canal', rotulo: 'Por onde chegou', tipo: 'select', opcoes: CANAIS },
        { nome: 'origemDeclarada', rotulo: 'Como conheceu o escritório', tipo: 'select', opcoes: ORIGENS.map((o) => ({ valor: o, texto: o || 'Não informado' })) },
        { nome: 'areaId', rotulo: 'Assunto', tipo: 'select', opcoes: [{ valor: '', texto: 'Outro assunto' }].concat(lista.map((a) => ({ valor: a.id, texto: a.titulo }))) },
        { nome: 'relato', rotulo: 'Resumo do que a pessoa precisa', tipo: 'textarea' },
        { nome: 'parteContraria', rotulo: 'Parte contrária (para checar conflito)' },
        { nome: 'documentoParteContraria', rotulo: 'CPF ou CNPJ da parte contrária', ajuda: 'Opcional.' },
        { nome: 'urgente', rotulo: 'É urgente', tipo: 'checkbox' },
        { nome: 'proximoRetorno', rotulo: 'Data para retornar', tipo: 'date' },
        { nome: 'retornoNota', rotulo: 'O que combinar no retorno' }
      ],
      salvar: async (d) => {
        if (!contato.checked) { toast('Marque a confirmação de que a pessoa procurou o escritório.', 'erro'); return false; }
        d.procurouEscritorio = true;
        const r = await Painel.chamar('crm_novo', { item: d });
        toast((r.item && (r.item.conflitos || []).length) ? 'Contato salvo. Atenção: possível conflito de interesses.' : 'Contato salvo.', 'ok');
        render(area);
      }
    });
  }

  async function abrirContato(id) {
    const r = await Painel.chamar('atendimentos_list', {});
    const a = r.itens.filter((x) => x.id === id)[0];
    if (!a) { toast('Contato não encontrado.', 'erro'); return; }
    const etapa = selecao('status', ETAPAS, a.status);
    const motivo = h('input', { name: 'motivoPerda', value: a.motivoPerda || '', placeholder: 'Ex.: achou caro, resolveu sozinho, foi a outro escritório' });
    const campoMotivo = campo('Motivo de não ter contratado', motivo);
    campoMotivo.hidden = a.status !== 'Não contratado';
    etapa.addEventListener('change', () => { campoMotivo.hidden = etapa.value !== 'Não contratado'; });
    const retorno = h('input', { type: 'date', value: a.proximoRetorno || '' });
    const retornoNota = h('input', { value: a.retornoNota || '', maxlength: 300 });
    const notas = h('textarea', { rows: 3 }, a.notas || '');
    const tipo = selecao('tipo', TIPOS, 'Conversa');
    const texto = h('textarea', { rows: 2, placeholder: 'O que foi conversado ou combinado' });
    const contatoLinks = h('div', { class: 'ferramentas' },
      a.telefone ? h('a', { class: 'btn btn-claro btn-pequeno', href: linkWhatsApp(a.telefone, 'Olá, ' + a.nome.split(' ')[0] + '. Aqui é do escritório, retornando o seu contato.'), target: '_blank', rel: 'noopener' }, icone('whatsapp'), 'WhatsApp') : null,
      a.telefone ? h('a', { class: 'btn btn-claro btn-pequeno', href: 'tel:' + a.telefone }, icone('telefone'), telefoneBR(a.telefone)) : null,
      a.email ? h('a', { class: 'btn btn-claro btn-pequeno', href: 'mailto:' + a.email }, icone('email'), a.email) : null);
    const historico = h('ul', { class: 'linha-tempo' }, (a.historico || []).slice().reverse().map((x) => h('li', { class: 'item' },
      h('div', { class: 'data' }, dataHoraBR(x.em) + ' · ' + x.tipo + (x.autorNome ? ' · ' + x.autorNome : '')), h('div', null, x.texto))));
    const anexos = h('ul', { class: 'lista' }, (a.anexos || []).map((x) => h('li', null, h('div', { class: 'principal' }, x.nome),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { try { baixarBase64((await Painel.chamar('atendimento_anexo', { id: a.id, arquivo: x.arquivo })).arquivo); } catch (e) { erro(e); } } }, icone('baixar'), 'Baixar'))));
    const inputAnexo = h('input', { type: 'file' });
    const corpo = h('div', null,
      h('p', { class: 'meta' }, a.protocolo + ' · ' + dataHoraBR(a.criadoEm) + ' · ' + (a.canal || 'Site') + (a.origemDeclarada ? ' · conheceu por ' + a.origemDeclarada : '') + (a.origemFonte ? ' · veio de ' + a.origemFonte : '')),
      (a.conflitos || []).map((c) => h('p', { class: 'aviso alerta' }, icone('alerta'), ' ', c.texto)),
      contatoLinks,
      h('h3', null, a.areaTitulo || 'Assunto'),
      (a.respostas || []).length ? h('dl', null, a.respostas.map((x) => [h('dt', null, x.pergunta), h('dd', null, x.resposta)])) : null,
      a.relato ? UI.paragrafos(a.relato) : null,
      a.parteContraria ? h('p', null, h('strong', null, 'Parte contrária: '), a.parteContraria) : null,
      h('div', { class: 'grade-2' }, campo('Etapa', etapa), campoMotivo, campo('Retornar em', retorno), campo('Para quê', retornoNota)),
      campo('Notas internas', notas),
      h('div', { class: 'ferramentas' }, h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
        try {
          await Painel.chamar('atendimento_update', { id: a.id, status: etapa.value, motivoPerda: motivo.value, proximoRetorno: retorno.value, retornoNota: retornoNota.value, notas: notas.value });
          toast('Salvo.', 'ok'); m.fechar(); Painel.recarregar();
        } catch (e) { erro(e); }
      }) }, 'Salvar etapa e retorno')),
      h('h3', null, 'Registrar conversa'),
      h('div', { class: 'grade-2' }, campo('Tipo', tipo), campo('O que houve', texto)),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
        if (!texto.value.trim()) { toast('Escreva o que houve.', 'erro'); return; }
        try { await Painel.chamar('crm_registrar', { id: a.id, tipo: tipo.value, texto: texto.value, proximoRetorno: retorno.value, retornoNota: retornoNota.value }); toast('Registrado.', 'ok'); m.fechar(); abrirContato(a.id); } catch (e) { erro(e); }
      }) }, 'Registrar'),
      h('h3', null, 'Histórico'), (a.historico || []).length ? historico : h('p', { class: 'vazio' }, 'Nada registrado ainda.'),
      h('h3', null, 'Documentos'), anexos,
      h('div', { class: 'ferramentas' }, inputAnexo, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async (ev) => ocupado(ev.currentTarget, async () => {
        const f = inputAnexo.files[0]; if (!f) { toast('Escolha um arquivo.', 'erro'); return; }
        try { const dataUrl = await arquivoParaDataUrl(f, 8); await Painel.chamar('crm_documento', { id: a.id, nome: f.name, dataUrl: dataUrl }); toast('Documento anexado.', 'ok'); m.fechar(); abrirContato(a.id); } catch (e) { erro(e); }
      }) }, icone('clipe'), 'Anexar')));
    const acoes = [];
    if (Painel.gestao() && !a.clienteId) acoes.push({ texto: 'Virou cliente', classe: 'btn-escuro', onClick: (fechar) => { fechar(); converter(a); } });
    if (Painel.gestao()) acoes.push({ texto: 'Excluir', classe: 'btn-perigo', onClick: async (fechar) => {
      if (!(await confirmar('Excluir o contato de ' + a.nome + ' e os anexos? Não dá para desfazer.', 'Excluir', true))) return;
      try { await Painel.chamar('atendimento_delete', { id: a.id }); fechar(); toast('Excluído.', 'ok'); Painel.recarregar(); } catch (e) { erro(e); }
    } });
    const m = modal({ titulo: a.nome, classe: 'largo', corpo: corpo, acoes: acoes });
  }

  function converter(a) {
    Painel.formulario({
      titulo: 'Cadastrar ' + a.nome + ' como cliente',
      antes: h('p', null, 'O cliente ganha acesso à área do cliente com uma senha provisória, que aparece só uma vez. Entregue pessoalmente ou pelo canal de sempre.'),
      valores: { email: a.email || '', criarCaso: true, tituloCaso: a.areaTitulo, marcarContratado: true },
      campos: [
        { nome: 'email', rotulo: 'E-mail do cliente (é o login)', tipo: 'email', obrigatorio: true },
        { nome: 'marcarContratado', rotulo: 'Marcar como contratado no funil', tipo: 'checkbox' },
        { nome: 'criarCaso', rotulo: 'Abrir um caso', tipo: 'checkbox' },
        { nome: 'tituloCaso', rotulo: 'Nome do caso' }
      ],
      botao: 'Cadastrar cliente',
      salvar: async (d) => {
        const r = await Painel.chamar('atendimento_converter', Object.assign({ id: a.id }, d));
        mostrarSenha(r.cliente, r.senhaTemporaria);
        Painel.recarregar();
      }
    });
  }

  function mostrarSenha(cliente, senha) {
    if (!senha) { toast('Cliente salvo.', 'ok'); return; }
    const url = new URL('cliente.html', location.href).href;
    modal({ titulo: 'Acesso de ' + cliente.nome, corpo: h('div', null,
      h('p', null, 'Anote agora. Esta senha não aparece de novo.'),
      h('div', { class: 'codigo-copia' }, h('div', null, 'Endereço: ', url), h('div', null, 'E-mail: ', cliente.email), h('div', null, 'Senha provisória: ', h('strong', null, senha))),
      h('p', { class: 'meta' }, 'No primeiro acesso, peça que a pessoa troque a senha em Meus dados.'),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => UI.copiar('Área do cliente: ' + url + '\nE-mail: ' + cliente.email + '\nSenha provisória: ' + senha) }, 'Copiar')) });
  }

  async function relatorio() {
    const corpo = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    const per = selecao('dias', [{ valor: 30, texto: 'Últimos 30 dias' }, { valor: 90, texto: 'Últimos 90 dias' }, { valor: 365, texto: 'Últimos 12 meses' }], 90);
    modal({ titulo: 'Relatório de contatos', classe: 'largo', corpo: h('div', null, campo('Período', per), corpo) });
    const carregar = async () => {
      try {
        const r = await Painel.chamar('crm_relatorio', { dias: Number(per.value) });
        trocar(corpo,
          h('div', { class: 'numeros' },
            h('div', { class: 'numero' }, h('strong', null, r.total), h('span', null, 'contatos')),
            h('div', { class: 'numero' }, h('strong', null, ((r.funil || []).filter((f) => f.etapa === 'Contratado')[0] || {}).total || 0), h('span', null, 'contratados')),
            h('div', { class: 'numero' }, h('strong', null, r.respostaMedianaHoras === null || r.respostaMedianaHoras === undefined ? 'sem dados' : r.respostaMedianaHoras + 'h'), h('span', null, 'tempo típico de resposta'))),
          h('div', { class: 'funil-linha meta' }, (r.funil || []).map((f) => f.etapa + ': ' + f.total).join(' · ')),
          h('h3', null, 'Por origem'),
          h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
            h('thead', null, h('tr', null, ['Origem', 'Contatos', 'Consultas', 'Propostas', 'Contratados', 'Conversão'].map((t) => h('th', null, t)))),
            h('tbody', null, (r.origens || []).map((o) => h('tr', null, h('td', null, o.origem), h('td', null, o.contatos), h('td', null, o.consultas), h('td', null, o.propostas), h('td', null, o.contratados), h('td', null, (o.conversao || 0) + '%')))))),
          (r.motivos || []).length ? h('div', null, h('h3', null, 'Por que não contrataram'), h('ul', null, r.motivos.map((x) => h('li', null, x.motivo + ': ' + x.total)))) : null);
      } catch (e) { erro(e); }
    };
    per.addEventListener('change', carregar);
    carregar();
  }

  Painel.abrirContato = abrirContato;
  Painel.mostrarSenhaCliente = mostrarSenha;
  Painel.registrar({ id: 'crm', nome: 'Contatos', ico: 'funil', render: render });
})();
