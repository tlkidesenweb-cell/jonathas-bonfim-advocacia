/*
 * Painel > Hoje: o que precisa de atenção agora, num lugar só.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, trocar, dataBR, dataHoraBR, icone } = UI;

  function grupo(titulo, itens, linha, vazio) {
    if (!itens || !itens.length) return vazio ? h('div', { class: 'bloco' }, h('h3', null, titulo), h('p', { class: 'vazio' }, vazio)) : null;
    return h('div', { class: 'bloco' }, h('div', { class: 'bloco-topo' }, h('h3', null, titulo, ' ', h('span', { class: 'etiqueta alerta' }, itens.length))),
      h('ul', { class: 'lista' }, itens.map(linha)));
  }

  function li(titulo, meta, acao, textoAcao, etiqueta) {
    return h('li', null, h('div', { class: 'principal' }, h('div', { class: 'titulo' }, titulo, etiqueta || null), meta ? h('div', { class: 'meta' }, meta) : null),
      acao ? h('div', { class: 'acoes-linha' }, h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: acao }, textoAcao || 'Abrir')) : null);
  }

  Painel.registrar({
    id: 'hoje', nome: 'Hoje', ico: 'inicio',
    async render(area) {
      const r = await Painel.chamar('hoje');
      const contato = (id) => () => Painel.abrirContato && Painel.abrirContato(id);
      const caso = (id) => () => Painel.abrirCaso && Painel.abrirCaso(id);
      const ir = (sec) => () => Painel.abrir(sec);
      const urg = (x) => x.urgente ? h('span', { class: 'etiqueta perigo', style: { marginLeft: '.4rem' } }, 'Urgente') : null;
      Painel.contadores({ crm: r.atendimentosNovos.length + r.retornos.length, clientes: r.mensagensNaoLidas.length + r.pendenciasRecebidas.length + r.reunioesPedidas.length, mensalistas: r.demandasNovas.length + r.cobrancasVencidas.length, site: r.aguardandoAprovacao });
      const nada = !r.atendimentosNovos.length && !r.retornos.length && !r.conflitos.length && !r.casosAtrasados.length && !r.pendenciasRecebidas.length && !r.mensagensNaoLidas.length && !r.reunioesPedidas.length && !r.notasBaixas.length && !r.demandasNovas.length && !r.demandasAtrasadas.length && !r.cobrancasVencidas.length;
      trocar(area,
        h('div', { class: 'bloco-topo' }, h('h2', null, 'Hoje, ' + dataBR(r.hoje))),
        r.alertas.map((a) => h('p', { class: 'aviso alerta' }, icone('alerta'), ' ', a)),
        h('div', { class: 'numeros' },
          h('div', { class: 'numero' }, h('strong', null, r.atendimentosNovos.length), h('span', null, 'contatos novos')),
          h('div', { class: 'numero' }, h('strong', null, r.totais.casosAtivos), h('span', null, 'casos ativos')),
          h('div', { class: 'numero' }, h('strong', null, r.totais.clientes), h('span', null, 'clientes')),
          h('div', { class: 'numero' }, h('strong', null, r.totais.atendimentos90d), h('span', null, 'contatos em 90 dias'))),
        nada ? h('p', { class: 'aviso' }, 'Nada pendente agora. Bom trabalho.') : null,
        grupo('Conflito de interesses para conferir', r.conflitos, (a) => li(a.nome + ' (' + a.protocolo + ')', a.conflitos.map((c) => c.texto).join(' '), contato(a.id), 'Conferir')),
        grupo('Contatos novos', r.atendimentosNovos, (a) => li(a.nome, a.areaTitulo + ' · ' + dataHoraBR(a.criadoEm) + (a.semResposta24h ? ' · sem resposta há mais de 24h' : '') + (a.conflitos ? ' · possível conflito' : ''), contato(a.id), 'Atender', urg(a))),
        grupo('Retornos combinados para hoje ou atrasados', r.retornos, (a) => li(a.nome, a.status + ' · retorno em ' + dataBR(a.proximoRetorno) + (a.retornoNota ? ' · ' + a.retornoNota : ''), contato(a.id))),
        grupo('Casos com notícia atrasada ao cliente', r.casosAtrasados, (k) => li(k.titulo, k.clienteNome + ' · previsto para ' + dataBR(k.proximaNoticia), caso(k.id), 'Dar notícia')),
        grupo('Casos com notícia nos próximos 3 dias', r.casosEmBreve, (k) => li(k.titulo, k.clienteNome + ' · ' + dataBR(k.proximaNoticia), caso(k.id))),
        grupo('Documentos enviados por clientes', r.pendenciasRecebidas, (p) => li(p.descricao, 'Enviado em ' + dataHoraBR(p.respostaEm), caso(p.casoId), 'Ver')),
        grupo('Pendências do cliente vencidas', r.pendenciasVencidas, (p) => li(p.descricao, 'Prazo ' + dataBR(p.prazo), caso(p.casoId))),
        grupo('Mensagens de clientes', r.mensagensNaoLidas, (m) => li(m.clienteNome, m.texto, caso(m.casoId), 'Responder')),
        grupo('Pedidos de reunião', r.reunioesPedidas, (x) => li(x.clienteNome, x.assunto, ir('clientes'), 'Ver')),
        grupo('Clientes insatisfeitos (nota 1 ou 2)', r.notasBaixas, (t) => li(t.clienteNome + ' deu nota ' + t.nota, t.comentario, t.casoId ? caso(t.casoId) : ir('clientes'))),
        grupo('Propostas paradas ou com dúvidas', r.propostas, (p) => li(p.titulo || 'Proposta', p.clienteNome || '', ir('clientes'))),
        grupo('Demandas novas de mensalistas', r.demandasNovas, (d) => li(d.titulo, d.clienteNome, ir('mensalistas'), 'Ver', h('span', { class: 'etiqueta ' + UI.classePrioridade(d.prioridade), style: { marginLeft: '.4rem' } }, d.prioridade))),
        grupo('Demandas com prazo vencido', r.demandasAtrasadas, (d) => li(d.titulo, d.clienteNome, ir('mensalistas'))),
        grupo('Cobranças vencidas', r.cobrancasVencidas, (c) => li(c.clienteNome + ' · ' + UI.reais(c.valor), c.descricao + ' · venceu em ' + dataBR(c.vencimento), ir('mensalistas'))),
        r.aguardandoAprovacao ? h('div', { class: 'bloco' }, h('p', null, r.aguardandoAprovacao + ' alteração(ões) do site aguardando aprovação de um advogado. '), h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: ir('site') }, 'Revisar')) : null,
        r.origens.length ? h('div', { class: 'bloco' }, h('h3', null, 'De onde vieram os contatos (90 dias)'), h('div', { class: 'rolagem' }, h('table', { class: 'tabela' },
          h('thead', null, h('tr', null, h('th', null, 'Origem'), h('th', null, 'Contatos'), h('th', null, 'Contratados'))),
          h('tbody', null, r.origens.map((o) => h('tr', null, h('td', null, o.origem), h('td', null, o.atendimentos), h('td', null, o.clientes))))))) : null);
    }
  });
})();
