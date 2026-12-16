/*
 * Área do cliente > Documentos: documentos enviados pelo escritório e pelo cliente.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, icone, campo, selecao, dataBR, toast, erro, ocupado, arquivoParaDataUrl, baixarBase64 } = UI;
  const { estado, chamar, desenhar } = AreaCliente;

  function telaDocumentos() {
    const d = estado.d;
    const casos = d.casos;
    const nomeCaso = (id) => (casos.filter((k) => k.id === id)[0] || {}).titulo || '';
    const arquivo = h('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx' });
    const caso = selecao('caso', casos.map((k) => ({ valor: k.id, texto: k.titulo })), casos[0] ? casos[0].id : '');
    const enviar = h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: async () => {
      if (!arquivo.files[0]) { toast('Escolha um arquivo.', 'erro'); return; }
      await ocupado(enviar, async () => {
        try { const r = await chamar('client_upload', { casoId: caso.value, nome: arquivo.files[0].name, dataUrl: await arquivoParaDataUrl(arquivo.files[0], 8) }); d.documentos.push(r.item); toast('Documento enviado.', 'ok'); desenhar(); } catch (e) { erro(e); }
      });
    } }, 'Enviar documento');
    const docs = d.documentos.slice().sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
    return [
      casos.length ? h('div', { class: 'bloco' }, h('h3', null, 'Enviar documento ao escritório'), h('div', { class: 'grade-2' }, campo('Caso', caso), campo('Arquivo (até 8 MB)', arquivo)), enviar) : null,
      h('div', { class: 'bloco' }, h('h3', null, 'Documentos'),
        docs.length ? h('ul', { class: 'lista' }, docs.map((x) => h('li', null,
          h('div', { class: 'principal' }, h('div', { class: 'titulo' }, x.nome), h('div', { class: 'meta' }, (x.origem === 'cliente' ? 'Enviado por você' : 'Enviado pelo escritório') + ' · ' + nomeCaso(x.casoId) + ' · ' + dataBR(String(x.criadoEm).slice(0, 10)))),
          h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => {
            try { const r = await chamar('client_documento', { id: x.id }); baixarBase64(r.arquivo); } catch (e) { erro(e); }
          }) }, icone('baixar'), 'Baixar'))))
          : h('p', { class: 'vazio' }, 'Nenhum documento ainda.'))
    ];
  }

  AreaCliente.registrar('documentos', telaDocumentos);
})();
