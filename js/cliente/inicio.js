/*
 * Área do cliente > Início: resumo dos casos, o que o escritório pediu, próximos passos e o termômetro do atendimento.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, icone, dataBR, toast, erro, ocupado, linkWhatsApp, telefoneBR } = UI;
  const { estado, chamar, desenhar } = AreaCliente;

  function telaInicio() {
    const d = estado.d, c = d.cliente || {};
    const ativos = d.casos.filter((k) => k.situacao !== 'Encerrado');
    const pend = d.pendencias.filter((p) => p.status === 'Aberta');
    const numeros = [h('div', { class: 'numero' }, h('strong', null, ativos.length), h('span', null, 'casos em andamento')),
      h('div', { class: 'numero' }, h('strong', null, pend.length), h('span', null, 'pedidos do escritório para você'))];
    if (c.mensalista) {
      numeros.push(h('div', { class: 'numero' }, h('strong', null, d.demandas.filter((x) => x.status !== 'Concluída').length), h('span', null, 'demandas abertas')));
      if (estado.cobrancas) numeros.push(h('div', { class: 'numero' }, h('strong', null, estado.cobrancas.itens.filter((x) => x.aberta).length), h('span', null, 'pagamentos em aberto')));
    }
    const ultimos = d.andamentos.slice().sort((a, b) => String(b.data).localeCompare(String(a.data))).slice(0, 3);
    const tituloCaso = (id) => (d.casos.filter((k) => k.id === id)[0] || {}).titulo || '';
    const termometro = d.casos.filter((k) => k.pedirTermometro);
    const e = d.escritorio || {};
    return [
      h('h2', null, 'Olá, ' + String(c.nome || '').split(' ')[0]),
      h('div', { class: 'numeros' }, numeros),
      pend.length ? h('div', { class: 'bloco' }, h('h3', null, 'O escritório precisa de você'),
        h('ul', { class: 'lista' }, pend.map((p) => h('li', null, h('div', { class: 'principal' }, h('div', { class: 'titulo' }, p.descricao), h('div', { class: 'meta' }, tituloCaso(p.casoId) + (p.prazo ? ' · até ' + dataBR(p.prazo) : ''))),
          h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => { estado.aba = 'casos'; desenhar(); } }, 'Responder'))))) : null,
      h('div', { class: 'bloco' }, h('h3', null, 'Últimas novidades'),
        ultimos.length ? h('div', { class: 'linha-tempo' }, ultimos.map((a) => h('div', { class: 'item' }, h('div', { class: 'data' }, dataBR(a.data) + ' · ' + tituloCaso(a.casoId)), h('strong', null, a.titulo), h('p', null, a.explicacao))))
          : h('p', { class: 'vazio' }, 'Ainda não há novidades registradas.')),
      termometro.map((k) => blocoTermometro(k)),
      h('div', { class: 'bloco' }, h('h3', null, 'Falar com o escritório'),
        h('p', { class: 'meta' }, 'Para assuntos do caso, use as mensagens dentro de cada caso. Assim tudo fica registrado.'),
        h('div', { class: 'acoes-linha', style: { display: 'flex', gap: '.5rem', flexWrap: 'wrap' } },
          e.whatsapp ? h('a', { class: 'btn btn-claro btn-pequeno', href: linkWhatsApp(e.whatsapp, 'Olá, sou cliente do escritório.'), target: '_blank', rel: 'noopener' }, icone('whatsapp'), 'WhatsApp') : null,
          e.telefone ? h('a', { class: 'btn btn-claro btn-pequeno', href: 'tel:+55' + String(e.telefone).replace(/\D/g, '') }, icone('telefone'), telefoneBR(e.telefone)) : null,
          e.email ? h('a', { class: 'btn btn-claro btn-pequeno', href: 'mailto:' + e.email }, icone('email'), e.email) : null),
        e.horario ? h('p', { class: 'meta', style: { marginTop: '.6rem' } }, 'Horário: ' + e.horario) : null)
    ];
  }

  function blocoTermometro(k) {
    let nota = 0;
    const botoes = [1, 2, 3, 4, 5].map((n) => h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => { nota = n; botoes.forEach((b) => b.classList.remove('btn-escuro')); ev.currentTarget.classList.add('btn-escuro'); } }, String(n)));
    const coment = h('textarea', { maxlength: 1000, placeholder: 'Quer contar algo? (opcional)', rows: 2 });
    const enviar = h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: async () => {
      if (!nota) { toast('Escolha uma nota de 1 a 5.', 'erro'); return; }
      await ocupado(enviar, async () => {
        try { await chamar('client_termometro', { casoId: k.id, nota: nota, comentario: coment.value }); toast('Obrigado pela resposta.', 'ok'); k.pedirTermometro = false; desenhar(); } catch (e) { erro(e); }
      });
    } }, 'Enviar');
    return h('div', { class: 'bloco' }, h('h3', null, 'Como está o atendimento no caso "' + k.titulo + '"?'),
      h('p', { class: 'meta' }, '1 é muito ruim e 5 é ótimo. Só o escritório vê sua resposta.'),
      h('div', { style: { display: 'flex', gap: '.4rem', margin: '.5rem 0' } }, botoes), coment, h('div', { style: { marginTop: '.5rem' } }, enviar));
  }

  AreaCliente.registrar('inicio', telaInicio);
})();
