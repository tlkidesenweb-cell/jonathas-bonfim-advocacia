/*
 * Área do cliente > Demandas (mensalistas): pedidos do cliente mensalista, com lista de prioridades que ele mesmo ordena.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, paragrafos, campo, selecao, dataBR, dataHoraBR, hojeISO, toast, erro, modal, classePrioridade } = UI;
  const { estado, chamar, desenhar } = AreaCliente;

  function telaDemandas() {
    const d = estado.d;
    const abertas = d.demandas.filter((x) => x.status !== 'Concluída');
    const concluidas = d.demandas.filter((x) => x.status === 'Concluída');
    const mover = (i, delta) => {
      const j = i + delta;
      if (j < 0 || j >= abertas.length) return;
      const lista = abertas.slice();
      const [x] = lista.splice(i, 1); lista.splice(j, 0, x);
      salvarOrdem(lista.map((y) => y.id), {});
    };
    return [
      h('div', { class: 'bloco' },
        h('div', { class: 'bloco-topo' }, h('h3', null, 'Suas demandas em aberto'), h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: novaDemanda }, '+ Nova demanda')),
        h('p', { class: 'meta', style: { fontSize: '.85rem' } }, 'A lista segue a prioridade (Alta, Média, Baixa). Para mudar a prioridade, use o seletor ao lado. Entre demandas da mesma prioridade, use as setas para dizer o que vem primeiro.'),
        abertas.length ? h('ul', { class: 'lista' }, abertas.map((x, i) => h('li', { class: 'demanda' },
          h('div', { class: 'ordem' },
            h('button', { type: 'button', 'aria-label': 'Subir', title: 'Subir', disabled: !(i > 0 && abertas[i - 1].prioridade === x.prioridade), onclick: () => mover(i, -1) }, '▲'),
            h('button', { type: 'button', 'aria-label': 'Descer', title: 'Descer', disabled: !(i < abertas.length - 1 && abertas[i + 1].prioridade === x.prioridade), onclick: () => mover(i, 1) }, '▼')),
          h('div', { class: 'principal' },
            h('div', { class: 'titulo' }, (i + 1) + '. ' + x.titulo),
            h('div', { class: 'meta' }, [x.status, x.prazo ? 'até ' + dataBR(x.prazo) : '', 'aberta em ' + dataBR(String(x.criadoEm).slice(0, 10))].filter(Boolean).join(' · ')),
            x.resposta ? h('p', { style: { fontSize: '.9rem', margin: '.3rem 0' } }, h('strong', null, 'Escritório: '), x.resposta) : null,
            h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', style: { marginTop: '.4rem' }, onclick: () => verDemanda(x) }, 'Ver e comentar')),
          h('div', null, selecao('prio', ['Alta', 'Média', 'Baixa'], x.prioridade, { 'aria-label': 'Prioridade', onchange: (ev) => { const p = {}; p[x.id] = ev.target.value; salvarOrdem(abertas.map((y) => y.id), p); } }),
            x.status === 'Aguardando você' ? h('div', null, h('span', { class: 'etiqueta alerta' }, 'Aguardando você')) : null))))
          : h('p', { class: 'vazio' }, 'Nenhuma demanda em aberto.')),
      concluidas.length ? h('div', { class: 'bloco' }, h('h3', null, 'Concluídas'), h('ul', { class: 'lista' }, concluidas.slice(0, 30).map((x) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, x.titulo), h('div', { class: 'meta' }, 'Concluída em ' + dataBR(String(x.concluidaEm || x.atualizadoEm).slice(0, 10)))),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => verDemanda(x) }, 'Ver'))))) : null
    ];
  }

  async function salvarOrdem(ids, prioridades) {
    try {
      const r = await chamar('client_demandas_ordenar', { ids: ids, prioridades: prioridades });
      estado.d.demandas = r.itens; desenhar();
    } catch (e) { erro(e); }
  }

  function novaDemanda() {
    const casos = estado.d.casos.filter((k) => k.situacao !== 'Encerrado');
    const form = h('form', null,
      campo('O que você precisa?', h('input', { name: 'titulo', required: true, maxlength: 140, placeholder: 'Ex.: revisar contrato com fornecedor' })),
      campo('Detalhes', h('textarea', { name: 'descricao', rows: 4, maxlength: 4000 })),
      h('div', { class: 'grade-2' },
        campo('Prioridade', selecao('prioridade', ['Alta', 'Média', 'Baixa'], 'Média')),
        campo('Precisa até (opcional)', h('input', { type: 'date', name: 'prazo', min: hojeISO() }))),
      casos.length ? campo('Ligada a um caso (opcional)', selecao('casoId', [{ valor: '', texto: 'Nenhum' }].concat(casos.map((k) => ({ valor: k.id, texto: k.titulo }))), '')) : null);
    const m = modal({ titulo: 'Nova demanda', corpo: form, acoes: [
      { texto: 'Cancelar', classe: 'btn-claro' },
      { texto: 'Enviar ao escritório', classe: 'btn-primario', onClick: async (fechar) => {
        if (!form.reportValidity()) return;
        const f = form.elements;
        try {
          const r = await chamar('client_demanda_nova', { item: { titulo: f.titulo.value, descricao: f.descricao.value, prioridade: f.prioridade.value, prazo: f.prazo.value, casoId: f.casoId ? f.casoId.value : '' } });
          estado.d.demandas.push(r.item);
          const r2 = await chamar('client_demandas_ordenar', { ids: [] });
          estado.d.demandas = r2.itens;
          fechar(); toast('Demanda enviada. O escritório foi avisado.', 'ok'); desenhar();
        } catch (e) { erro(e); }
      } }] });
    return m;
  }

  function verDemanda(x) {
    const texto = h('textarea', { rows: 3, maxlength: 2000, placeholder: 'Escreva um comentário ou envie uma informação' });
    const historico = h('ul', { class: 'lista' }, (x.historico || []).slice().reverse().map((it) => h('li', null, h('div', { class: 'principal' },
      h('div', { class: 'meta' }, (it.autor === 'cliente' ? 'Você' : (it.autorNome || 'Escritório')) + ' · ' + dataHoraBR(it.em)), h('div', null, it.texto)))));
    modal({ titulo: x.titulo, classe: 'largo', corpo: h('div', null,
      h('p', null, h('span', { class: 'etiqueta ' + classePrioridade(x.prioridade) }, x.prioridade), ' ', h('span', { class: 'etiqueta' }, x.status), x.prazo ? ' Prazo: ' + dataBR(x.prazo) : ''),
      x.descricao ? paragrafos(x.descricao) : null,
      x.resposta ? h('div', { class: 'aviso' }, h('strong', null, 'Resposta do escritório: '), x.resposta) : null,
      h('h4', null, 'Histórico'), historico,
      x.status !== 'Concluída' ? texto : null),
    acoes: x.status === 'Concluída' ? [] : [{ texto: 'Enviar comentário', classe: 'btn-primario', onClick: async (fechar) => {
      if (!texto.value.trim()) return;
      try {
        const r = await chamar('client_demanda_comentar', { id: x.id, texto: texto.value });
        Object.assign(x, r.item); fechar(); toast('Comentário enviado.', 'ok'); desenhar();
      } catch (e) { erro(e); }
    } }] });
  }

  AreaCliente.registrar('demandas', telaDemandas);
})();
