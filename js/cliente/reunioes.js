/*
 * Área do cliente > Reuniões: pedido e acompanhamento de reuniões com o escritório.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, campo, selecao, dataBR, toast, erro, confirmar, ocupado } = UI;
  const { estado, chamar, desenhar } = AreaCliente;

  function telaReunioes() {
    const d = estado.d;
    const form = h('form', null,
      campo('Assunto', h('textarea', { name: 'assunto', rows: 2, maxlength: 500, required: true })),
      h('div', { class: 'grade-2' },
        campo('Formato', selecao('formato', ['Vídeo', 'Presencial', 'Telefone'], 'Vídeo')),
        campo('Dias e horários que funcionam para você', h('input', { name: 'preferencia', maxlength: 300, placeholder: 'Ex.: terça ou quinta à tarde' }))),
      d.casos.length ? campo('Caso (opcional)', selecao('casoId', [{ valor: '', texto: 'Assunto geral' }].concat(d.casos.map((k) => ({ valor: k.id, texto: k.titulo }))), '')) : null,
      h('button', { type: 'submit', class: 'btn btn-primario btn-pequeno' }, 'Pedir reunião'));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = form.elements;
      await ocupado(form.querySelector('button'), async () => {
        try { const r = await chamar('client_reuniao', { assunto: f.assunto.value, formato: f.formato.value, preferencia: f.preferencia.value, casoId: f.casoId ? f.casoId.value : '' }); d.reunioes.push(r.item); toast('Pedido enviado. O escritório vai confirmar.', 'ok'); desenhar(); } catch (e) { erro(e); }
      });
    });
    const lista = d.reunioes.slice().sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
    return [
      h('div', { class: 'bloco' }, h('h3', null, 'Pedir uma reunião'), form),
      lista.length ? h('div', { class: 'bloco' }, h('h3', null, 'Seus pedidos'), h('ul', { class: 'lista' }, lista.map((r) => h('li', null,
        h('div', { class: 'principal' }, h('div', { class: 'titulo' }, r.assunto), h('div', { class: 'meta' }, r.formato + ' · pedido em ' + dataBR(String(r.criadoEm).slice(0, 10))),
          r.resposta ? h('p', { style: { fontSize: '.9rem' } }, h('strong', null, 'Escritório: '), r.resposta) : null),
        h('span', { class: 'etiqueta ' + (r.status === 'Confirmada' ? 'ok' : '') }, r.status))))) : null
    ];
  }

  AreaCliente.registrar('reunioes', telaReunioes);
})();
