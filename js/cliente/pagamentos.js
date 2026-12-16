/*
 * Área do cliente > Pagamentos (mensalistas): boletos, Pix e cartão. Só aparece dentro da área do cliente, nunca no site público (Prov. 205/2021).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, icone, dataBR, dataHoraBR, erro, modal, ocupado, baixarBase64, linkSeguro, reais, copiar } = UI;
  const { estado, chamar } = AreaCliente;

  function telaPagamentos() {
    const c = estado.cobrancas || { itens: [] };
    const abertas = c.itens.filter((x) => x.aberta), pagas = c.itens.filter((x) => x.paga);
    const total = abertas.reduce((s, x) => s + x.valor, 0);
    const linha = (x) => h('li', { class: 'cobranca' },
      h('div', { class: 'principal' },
        h('div', { class: 'titulo' }, x.descricao || 'Mensalidade'),
        h('div', { class: 'meta' }, 'Vencimento ' + dataBR(x.vencimento) + (x.pagoEm ? ' · pago em ' + dataBR(String(x.pagoEm).slice(0, 10)) : '')),
        h('span', { class: 'etiqueta ' + (x.paga ? 'paga' : x.status === 'OVERDUE' ? 'vencida' : 'alerta') }, x.statusTexto)),
      h('div', { class: 'valor' }, reais(x.valor)),
      h('div', { class: 'acoes-linha', style: { display: 'flex', gap: '.4rem', flexWrap: 'wrap' } }, acoesCobranca(x)));
    return [
      h('div', { class: 'numeros' },
        h('div', { class: 'numero' }, h('strong', null, abertas.length), h('span', null, 'em aberto')),
        h('div', { class: 'numero' }, h('strong', null, reais(total)), h('span', null, 'a pagar'))),
      h('div', { class: 'bloco' }, h('h3', null, 'Para pagar'),
        abertas.length ? h('ul', { class: 'lista' }, abertas.map(linha)) : h('p', { class: 'vazio' }, 'Nada em aberto. Obrigado!'),
        abertas.some((x) => x.origem === 'asaas') ? h('p', { class: 'meta', style: { fontSize: '.82rem', marginTop: '.6rem' } }, 'O botão Pagar abre a página segura do Asaas, onde você escolhe boleto, Pix ou cartão de crédito.') : null),
      pagas.length ? h('div', { class: 'bloco' }, h('h3', null, 'Pagas'), h('ul', { class: 'lista' }, pagas.slice(0, 24).map(linha))) : null,
      h('p', { class: 'meta', style: { fontSize: '.82rem' } }, 'Dúvida sobre um valor? Abra uma demanda ou mande mensagem ao escritório.')
    ];
  }

  function acoesCobranca(x) {
    const b = [];
    if (x.aberta && linkSeguro(x.pagarUrl)) b.push(h('a', { class: 'btn btn-primario btn-pequeno', href: x.pagarUrl, target: '_blank', rel: 'noopener' }, 'Pagar'));
    if (x.aberta && x.temPix) b.push(h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => verPix(x, ev.currentTarget) }, 'Pix'));
    if (x.aberta && linkSeguro(x.boletoUrl)) b.push(h('a', { class: 'btn btn-claro btn-pequeno', href: x.boletoUrl, target: '_blank', rel: 'noopener' }, icone('baixar'), 'Boleto'));
    if (x.temBoletoArquivo) b.push(h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => {
      try { const r = await chamar('client_boleto_arquivo', { id: x.id }); baixarBase64(r.arquivo); } catch (e) { erro(e); }
    }) }, icone('baixar'), 'Boleto'));
    if (x.aberta && x.temLinha) b.push(h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => {
      try {
        const r = await chamar('client_boleto_linha', { id: x.id });
        modal({ titulo: 'Linha digitável do boleto', corpo: h('div', null, h('p', null, 'Copie e cole no app do seu banco, na opção pagar boleto.'), h('div', { class: 'codigo-copia' }, r.linhaDigitavel)),
          acoes: [{ texto: 'Copiar', classe: 'btn-primario', onClick: (f) => { copiar(r.linhaDigitavel.replace(/\D/g, '')); f(); } }] });
      } catch (e) { erro(e); }
    }) }, 'Código do boleto'));
    if (x.paga && linkSeguro(x.comprovanteUrl)) b.push(h('a', { class: 'btn btn-claro btn-pequeno', href: x.comprovanteUrl, target: '_blank', rel: 'noopener' }, 'Comprovante'));
    return b;
  }

  function verPix(x, botao) {
    ocupado(botao, async () => {
      try {
        const r = await chamar('client_pix', { id: x.id });
        modal({ titulo: 'Pagar com Pix', corpo: h('div', { style: { textAlign: 'center' } },
          r.imagem && /^data:image\/png;base64,/.test(r.imagem) ? h('img', { src: r.imagem, alt: 'QR Code do Pix', width: 220, height: 220, style: { margin: '0 auto 1rem' } }) : null,
          h('p', null, 'Abra o app do seu banco, escolha Pix copia e cola e cole o código abaixo. Valor: ' + reais(x.valor) + '.'),
          h('div', { class: 'codigo-copia', style: { textAlign: 'left' } }, r.copiaECola),
          r.expiraEm ? h('p', { class: 'meta' }, 'Válido até ' + dataHoraBR(r.expiraEm)) : null),
        acoes: [{ texto: 'Copiar código Pix', classe: 'btn-primario', onClick: () => copiar(r.copiaECola) }] });
      } catch (e) { erro(e); }
    });
  }

  AreaCliente.registrar('pagamentos', telaPagamentos);
})();
