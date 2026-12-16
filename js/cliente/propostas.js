/*
 * Área do cliente > Propostas: propostas de honorários enviadas individualmente pelo escritório.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, paragrafos, dataBR, toast, erro, modal, confirmar } = UI;
  const { estado, chamar, desenhar } = AreaCliente;

  function telaPropostas() {
    return h('div', { class: 'bloco' }, h('h3', null, 'Propostas do escritório'), h('ul', { class: 'lista' }, estado.d.propostas.map((p) => h('li', null,
      h('div', { class: 'principal' }, h('div', { class: 'titulo' }, p.titulo), h('div', { class: 'meta' }, 'Enviada em ' + dataBR(String(p.enviadaEm).slice(0, 10)) + (p.validade ? ' · válida até ' + dataBR(p.validade) : ''))),
      h('span', { class: 'etiqueta ' + (p.status === 'Aceita' ? 'ok' : p.status === 'Enviada' ? 'alerta' : '') }, p.status === 'Enviada' ? 'Aguardando sua resposta' : p.status),
      h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => abrirProposta(p) }, 'Abrir')))));
  }

  async function abrirProposta(p0) {
    let p;
    try { p = (await chamar('client_proposta_abrir', { id: p0.id })).item; } catch (e) { erro(e); return; }
    const lista = (titulo, itens) => (itens && itens.length ? h('div', null, h('h4', null, titulo), h('ul', null, itens.map((x) => h('li', null, x)))) : null);
    const coment = h('textarea', { rows: 3, maxlength: 2000, placeholder: 'Comentário ou dúvida (opcional)' });
    const respondida = p.status === 'Aceita' || p.status === 'Recusada';
    const responder = (resposta) => async (fechar) => {
      if (resposta === 'Recusada' && !(await confirmar('Confirma que não quer seguir com esta proposta?', 'Confirmar'))) return;
      try { const r = await chamar('client_proposta_responder', { id: p.id, resposta: resposta, comentario: coment.value }); Object.assign(p0, r.item); fechar(); toast('Resposta enviada ao escritório.', 'ok'); desenhar(); } catch (e) { erro(e); }
    };
    modal({ titulo: p.titulo, classe: 'largo', corpo: h('div', null,
      h('h4', null, 'O que será feito'), paragrafos(p.escopo), lista('Etapas', p.etapas), lista('Inclui', p.inclui), lista('Não inclui', p.naoInclui),
      p.honorarios ? h('div', null, h('h4', null, 'Honorários'), paragrafos(p.honorarios)) : null,
      p.condicoes ? h('div', null, h('h4', null, 'Condições'), paragrafos(p.condicoes)) : null,
      p.validade ? h('p', { class: 'meta' }, 'Válida até ' + dataBR(p.validade)) : null,
      h('p', { class: 'aviso' }, 'Responder aqui não substitui o contrato escrito, que o escritório envia em seguida para assinatura.'),
      respondida ? h('p', null, 'Você respondeu: ' + p.status + '.') : coment),
    acoes: respondida ? [] : [
      { texto: 'Tenho dúvidas', classe: 'btn-claro', onClick: responder('Com dúvidas') },
      { texto: 'Não quero seguir', classe: 'btn-claro', onClick: responder('Recusada') },
      { texto: 'Quero seguir', classe: 'btn-primario', onClick: responder('Aceita') }] });
  }

  AreaCliente.registrar('propostas', telaPropostas);
})();
