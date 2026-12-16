/*
 * Painel > Mensalistas: demandas com prioridade e cobranças (Asaas ou manual).
 * Valores e formas de pagamento só aparecem aqui e na área do cliente, nunca no site
 * (Código de Ética da OAB, art. 42; Provimento 205/2021).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, trocar, dataBR, dataHoraBR, icone, campo, toast, erro, modal, confirmar, ocupado, arquivoParaDataUrl, baixarBase64, selecao, hojeISO, somaDias } = UI;
  const PRIORIDADES = ['Alta', 'Média', 'Baixa'];
  const STATUS = ['Nova', 'Em andamento', 'Aguardando você', 'Concluída'];
  let sub = 'demandas';
  let filtroCliente = '';
  let mostrarConcluidas = false;
  let mensalistas = [];

  async function render(area) {
    const subs = [{ id: 'demandas', nome: 'Demandas' }].concat(Painel.gestao() ? [{ id: 'cobrancas', nome: 'Cobranças' }] : []);
    const nav = h('div', { class: 'ferramentas subabas' }, subs.map((s) => h('button', { type: 'button', class: 'btn btn-pequeno ' + (s.id === sub ? 'btn-escuro' : 'btn-claro'), onclick: () => { sub = s.id; render(area); } }, s.nome)));
    const corpo = h('div', null, h('p', { class: 'vazio' }, 'Carregando…'));
    trocar(area, nav, corpo);
    mensalistas = (await Painel.chamar('clientes_list')).itens.filter((c) => c.mensalista);
    if (sub === 'cobrancas' && Painel.gestao()) await cobrancas(corpo, area); else await demandas(corpo, area);
  }

  const seletorCliente = (area, todos) => selecao('cliente', [{ valor: '', texto: todos || 'Todos os mensalistas' }].concat(mensalistas.map((c) => ({ valor: c.id, texto: c.nome }))), filtroCliente, { onchange: (e) => { filtroCliente = e.target.value; render(area); } });

  // ---------------------------------------------------------------- demandas
  async function demandas(corpo, area) {
    if (!mensalistas.length) {
      trocar(corpo, h('h2', null, 'Demandas'), h('p', { class: 'vazio' }, 'Nenhum cliente mensalista. Em Clientes, edite o cliente e marque "Cliente mensalista".'));
      return;
    }
    const r = await Painel.chamar('demandas_list', { clienteId: filtroCliente, abertas: !mostrarConcluidas });
    const ver = h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: mostrarConcluidas, onchange: (e) => { mostrarConcluidas = e.target.checked; render(area); } }), h('span', null, 'Mostrar concluídas'));
    const colunas = mostrarConcluidas ? STATUS : STATUS.slice(0, 3);
    trocar(corpo,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Demandas'), h('div', { class: 'ferramentas' }, seletorCliente(area), ver,
        h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => editar(null, area) }, '+ Nova demanda'))),
      h('p', { class: 'meta' }, 'O cliente cria e prioriza as demandas na área dele. A ordem que ele escolheu vale dentro de cada prioridade.'),
      h('div', { class: 'funil' }, colunas.map((st) => {
        const itens = r.itens.filter((d) => d.status === st);
        return h('section', { class: 'coluna-funil' }, h('h3', null, st, ' ', h('span', { class: 'contador' }, itens.length)),
          itens.length ? itens.map((d) => h('button', { type: 'button', class: 'cartao-funil demanda', onclick: () => editar(d, area) },
            h('span', { class: 'etiqueta ' + UI.classePrioridade(d.prioridade) }, d.prioridade),
            h('strong', null, d.titulo),
            h('div', { class: 'meta' }, d.clienteNome),
            d.prazo ? h('div', { class: 'meta' + (d.prazo < hojeISO() && d.status !== 'Concluída' ? ' atrasado' : '') }, 'Prazo ' + dataBR(d.prazo)) : null,
            d.origem === 'cliente' ? h('div', { class: 'meta' }, 'Pedida pelo cliente') : null)) : h('p', { class: 'vazio' }, 'Nada aqui.'));
      })));
  }

  function editar(d, area) {
    const hist = d && (d.historico || []).length ? h('div', null, h('h3', null, 'Histórico'), h('ul', { class: 'linha-tempo' }, d.historico.slice().reverse().map((x) => h('li', { class: 'item' },
      h('div', { class: 'data' }, dataHoraBR(x.em) + ' · ' + (x.autor === 'cliente' ? 'Cliente' : 'Escritório')), h('div', null, x.texto))))) : null;
    const extras = d && Painel.gestao() ? [{ texto: 'Apagar', classe: 'btn-perigo', onClick: async (fechar) => {
      if (!(await confirmar('Apagar a demanda "' + d.titulo + '"?', 'Apagar', true))) return;
      try { await Painel.chamar('demanda_delete', { id: d.id }); fechar(); render(area); } catch (e) { erro(e); }
    } }] : [];
    Painel.formulario({
      titulo: d ? d.titulo : 'Nova demanda', largo: true, extras: extras,
      valores: d ? Object.assign({}, d, { resposta: '', avisar: true }) : { clienteId: filtroCliente || (mensalistas[0] || {}).id, prioridade: 'Média', status: 'Em andamento', avisar: true },
      antes: d && d.descricao ? h('div', { class: 'bloco' }, UI.paragrafos(d.descricao)) : null,
      depois: hist,
      campos: (d ? [] : [
        { nome: 'clienteId', rotulo: 'Cliente', tipo: 'select', opcoes: mensalistas.map((c) => ({ valor: c.id, texto: c.nome })) },
        { nome: 'titulo', rotulo: 'Título', obrigatorio: true },
        { nome: 'descricao', rotulo: 'Descrição', tipo: 'textarea' }
      ]).concat([
        { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'select', opcoes: PRIORIDADES },
        { nome: 'status', rotulo: 'Situação', tipo: 'select', opcoes: STATUS },
        { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
        { nome: 'resposta', rotulo: d ? 'Escrever ao cliente sobre esta demanda' : 'Mensagem ao cliente (opcional)', tipo: 'textarea', linhas: 3 },
        { nome: 'avisar', rotulo: 'Avisar o cliente por e-mail', tipo: 'checkbox' }
      ]),
      salvar: async (x) => {
        const av = x.avisar; delete x.avisar;
        if (d) x.id = d.id;
        await Painel.chamar('demanda_save', { item: x, avisar: av });
        toast('Demanda salva.', 'ok'); render(area);
      }
    });
  }

  // ---------------------------------------------------------------- cobranças
  async function cobrancas(corpo, area) {
    const r = await Painel.chamar('cobrancas_list', { clienteId: filtroCliente });
    const clienteSel = mensalistas.filter((c) => c.id === filtroCliente)[0];
    const avisoAsaas = r.asaasLigado
      ? (r.ativo ? h('p', { class: 'aviso' }, 'Asaas ligado: o cliente paga por boleto, Pix ou cartão na página do Asaas, e a baixa é automática ao sincronizar.') : h('p', { class: 'aviso alerta' }, 'Os pagamentos pelo Asaas estão ligados, mas falta colar a chave em Integrações.'))
      : h('p', { class: 'aviso' }, 'O Asaas está desligado. Você pode cobrar de forma manual com o boleto ou o Pix do seu banco (Cora, C6 ou outro) e dar baixa aqui quando o dinheiro cair.');
    trocar(corpo,
      h('div', { class: 'bloco-topo' }, h('h2', null, 'Cobranças'), h('div', { class: 'ferramentas' }, seletorCliente(area),
        h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => novaManual(area) }, '+ Cobrança manual'),
        r.ativo ? h('button', { type: 'button', class: 'btn btn-escuro btn-pequeno', onclick: () => novaAsaas(area) }, '+ Cobrança no Asaas') : null,
        r.ativo ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => { try { const s = await Painel.chamar('cobrancas_sincronizar', { clienteId: filtroCliente }); toast('Sincronizado com o Asaas' + (s.atualizadas !== undefined ? ': ' + s.atualizadas + ' atualizada(s).' : '.'), 'ok'); render(area); } catch (e) { erro(e); } }) }, 'Sincronizar') : null)),
      avisoAsaas,
      h('div', { class: 'numeros' },
        h('div', { class: 'numero' }, h('strong', null, UI.reais(r.totais.aReceber)), h('span', null, 'a receber')),
        h('div', { class: 'numero' }, h('strong', null, UI.reais(r.totais.vencido)), h('span', null, 'vencido')),
        h('div', { class: 'numero' }, h('strong', null, UI.reais(r.totais.recebido)), h('span', null, 'recebido'))),
      r.ativo && clienteSel ? h('div', { class: 'bloco' }, h('h3', null, 'Mensalidade automática de ' + clienteSel.nome),
        clienteSel.assinaturaId
          ? h('div', { class: 'ferramentas' }, h('span', null, 'Ativa no Asaas.'), h('button', { type: 'button', class: 'btn btn-perigo btn-pequeno', onclick: async () => { if (await confirmar('Cancelar a mensalidade automática de ' + clienteSel.nome + ' no Asaas? As próximas cobranças deixam de ser geradas.', 'Cancelar mensalidade', true)) { try { await Painel.chamar('assinatura_cancelar', { clienteId: clienteSel.id }); toast('Mensalidade cancelada.', 'ok'); render(area); } catch (e) { erro(e); } } } }, 'Cancelar'))
          : h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => novaAssinatura(clienteSel, area) }, 'Criar mensalidade automática')) : null,
      r.itens.length ? h('ul', { class: 'lista' }, r.itens.map((c) => h('li', { class: 'cobranca' },
        h('div', { class: 'principal' },
          h('div', { class: 'titulo' }, h('span', { class: 'valor' }, UI.reais(c.valor)), ' · ', c.clienteNome, ' ', h('span', { class: 'etiqueta ' + (c.paga ? 'paga' : c.status === 'OVERDUE' ? 'vencida' : '') }, c.statusTexto)),
          h('div', { class: 'meta' }, [c.descricao, 'vence ' + dataBR(c.vencimento), c.pagoEm ? 'pago em ' + dataBR(c.pagoEm) : '', c.origem === 'manual' ? 'manual' : 'Asaas', c.tipo === 'mensal' ? 'mensalidade' : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'acoes-linha' },
          c.origem === 'manual' && c.temBoletoArquivo ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { try { baixarBase64((await Painel.chamar('cobranca_boleto_baixar', { id: c.id })).arquivo); } catch (e) { erro(e); } } }, icone('baixar'), 'Boleto') : null,
          c.pagarUrl ? h('a', { class: 'btn btn-claro btn-pequeno', href: UI.linkSeguro(c.pagarUrl), target: '_blank', rel: 'noopener' }, 'Ver no Asaas') : null,
          c.origem === 'manual' && !c.paga && c.aberta ? h('button', { type: 'button', class: 'btn btn-escuro btn-pequeno', onclick: () => darBaixa(c, area) }, 'Recebi') : null,
          c.origem === 'manual' && c.paga ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Desfazer a baixa desta cobrança?', 'Desfazer')) { try { await Painel.chamar('cobranca_manual_baixa', { id: c.id, desfazer: true }); render(area); } catch (e) { erro(e); } } } }, 'Desfazer baixa') : null,
          c.aberta ? h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: async () => { if (await confirmar('Cancelar a cobrança de ' + UI.reais(c.valor) + ' de ' + c.clienteNome + '?' + (c.origem === 'manual' ? ' O boleto do banco continua valendo até você cancelar lá também.' : ' Ela é cancelada também no Asaas.'), 'Cancelar cobrança', true)) { try { await Painel.chamar('cobranca_cancelar', { id: c.id }); toast('Cobrança cancelada.', 'ok'); render(area); } catch (e) { erro(e); } } } }, 'Cancelar') : null)))) : h('p', { class: 'vazio' }, 'Nenhuma cobrança.'));
  }

  function proximoVencimento(c) {
    const dia = Math.min(28, Math.max(1, Number(c && c.diaVencimento) || 10));
    const hoje = hojeISO();
    let d = hoje.slice(0, 8) + String(dia).padStart(2, '0');
    if (d <= hoje) { const x = new Date(hoje.slice(0, 8) + '15T12:00:00Z'); x.setUTCMonth(x.getUTCMonth() + 1); d = x.toISOString().slice(0, 8) + String(dia).padStart(2, '0'); }
    return d;
  }

  function novaManual(area) {
    const c0 = mensalistas.filter((c) => c.id === filtroCliente)[0] || mensalistas[0];
    Painel.formulario({
      titulo: 'Nova cobrança manual', largo: true,
      antes: h('p', { class: 'meta' }, 'Gere o boleto ou o Pix no app do seu banco e traga para cá. O cliente vê e baixa na área dele. Preencha pelo menos um dos três: PDF do boleto, linha digitável ou Pix copia e cola.'),
      valores: { clienteId: c0 && c0.id, tipo: 'mensal', descricao: 'Honorários mensais', valor: c0 && c0.valorMensal ? String(c0.valorMensal).replace('.', ',') : '', vencimento: proximoVencimento(c0), avisar: true },
      campos: [
        { nome: 'clienteId', rotulo: 'Cliente', tipo: 'select', opcoes: mensalistas.map((c) => ({ valor: c.id, texto: c.nome })) },
        { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: [{ valor: 'mensal', texto: 'Mensalidade' }, { valor: 'avulsa', texto: 'Avulsa' }] },
        { nome: 'descricao', rotulo: 'Descrição' },
        { nome: 'valor', rotulo: 'Valor (R$)', obrigatorio: true, inputmode: 'decimal' },
        { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'date', obrigatorio: true },
        { nome: 'boleto', rotulo: 'PDF do boleto', tipo: 'arquivo', aceita: 'application/pdf' },
        { nome: 'linhaDigitavel', rotulo: 'Linha digitável do boleto' },
        { nome: 'pixCopiaECola', rotulo: 'Pix copia e cola', tipo: 'textarea', linhas: 2 },
        { nome: 'avisar', rotulo: 'Avisar o cliente por e-mail', tipo: 'checkbox' }
      ],
      salvar: async (d) => {
        const av = d.avisar; delete d.avisar;
        if (d.boleto) d.boleto = { nome: d.boleto.name, dataUrl: await arquivoParaDataUrl(d.boleto, 5) }; else delete d.boleto;
        await Painel.chamar('cobranca_manual_salvar', { item: d, avisar: av });
        toast('Cobrança criada.', 'ok'); render(area);
      }
    });
  }

  function darBaixa(c, area) {
    Painel.formulario({
      titulo: 'Dar baixa: ' + UI.reais(c.valor) + ' de ' + c.clienteNome, valores: { pagoEm: hojeISO() },
      campos: [{ nome: 'pagoEm', rotulo: 'Data em que o dinheiro caiu', tipo: 'date', obrigatorio: true }],
      botao: 'Confirmar recebimento',
      salvar: async (d) => { await Painel.chamar('cobranca_manual_baixa', { id: c.id, pagoEm: d.pagoEm }); toast('Baixa registrada.', 'ok'); render(area); }
    });
  }

  function novaAsaas(area) {
    const c0 = mensalistas.filter((c) => c.id === filtroCliente)[0] || mensalistas[0];
    Painel.formulario({
      titulo: 'Nova cobrança no Asaas',
      antes: h('p', { class: 'meta' }, 'O Asaas cria uma página de pagamento onde o cliente escolhe boleto, Pix ou cartão. O Asaas cobra as tarifas dele da sua conta.'),
      valores: { clienteId: c0 && c0.id, valor: c0 && c0.valorMensal ? String(c0.valorMensal).replace('.', ',') : '', vencimento: somaDias(hojeISO(), 5), descricao: 'Honorários advocatícios', avisar: true },
      campos: [
        { nome: 'clienteId', rotulo: 'Cliente', tipo: 'select', opcoes: mensalistas.map((c) => ({ valor: c.id, texto: c.nome })) },
        { nome: 'descricao', rotulo: 'Descrição' },
        { nome: 'valor', rotulo: 'Valor (R$)', obrigatorio: true, inputmode: 'decimal' },
        { nome: 'vencimento', rotulo: 'Vencimento', tipo: 'date', obrigatorio: true },
        { nome: 'avisar', rotulo: 'Avisar o cliente por e-mail', tipo: 'checkbox' }
      ],
      botao: 'Criar no Asaas',
      salvar: async (d) => { await Painel.chamar('cobranca_criar', d); toast('Cobrança criada no Asaas.', 'ok'); render(area); }
    });
  }

  function novaAssinatura(c, area) {
    Painel.formulario({
      titulo: 'Mensalidade automática de ' + c.nome,
      antes: h('p', { class: 'meta' }, 'O Asaas gera uma cobrança por mês, sozinho, até você cancelar.'),
      valores: { valor: c.valorMensal ? String(c.valorMensal).replace('.', ',') : '', primeiroVencimento: proximoVencimento(c), descricao: 'Honorários mensais' },
      campos: [
        { nome: 'descricao', rotulo: 'Descrição' },
        { nome: 'valor', rotulo: 'Valor por mês (R$)', obrigatorio: true, inputmode: 'decimal' },
        { nome: 'primeiroVencimento', rotulo: 'Primeiro vencimento', tipo: 'date', obrigatorio: true }
      ],
      botao: 'Criar mensalidade',
      salvar: async (d) => { await Painel.chamar('assinatura_criar', Object.assign({ clienteId: c.id }, d)); toast('Mensalidade criada no Asaas.', 'ok'); render(area); }
    });
  }

  Painel.registrar({ id: 'mensalistas', nome: 'Mensalistas', ico: 'grafico', render: render });
})();
