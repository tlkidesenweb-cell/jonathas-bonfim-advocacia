/*
 * Modo demonstração: páginas simuladas dos serviços de fora.
 *
 * Na instalação real, alguns botões levam a páginas de outros sites: a página de pagamento e o boleto do Asaas,
 * a autorização da Aurum (Astrea) e o WhatsApp. Na demonstração, esses links abrem aqui mesmo uma versão simulada,
 * para o escritório ver o caminho completo sem conta, sem chave e sem cobrança de verdade.
 *
 * Só é carregado pelo modo demonstração (js/core/api.js). Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(function () {
  'use strict';

  const ROTAS = [
    { padrao: /^https:\/\/(?:sandbox|www)\.asaas\.com\/i\/([A-Za-z0-9]+)/, abrir: (m) => paginaPagamento(m[1]) },
    { padrao: /^https:\/\/(?:sandbox|www)\.asaas\.com\/b\/pdf\/([A-Za-z0-9]+)/, abrir: (m) => paginaBoleto(m[1]) },
    { padrao: /^https:\/\/app\.astrea\.net\.br\//, abrir: () => paginaAurum() },
    { padrao: /^https:\/\/(?:wa\.me\/(\d+)|api\.whatsapp\.com\/send\?phone=(\d+))/, abrir: (m, url) => previaWhatsApp(m[1] || m[2], url) }
  ];
  const NUMERO_FICTICIO = '5585999990000';

  const simulador = () => window.SimuladorDemo;
  const aviso = (texto) => UI.h('p', { class: 'aviso-demo' }, texto);
  const linhaDado = (rotulo, valor) => UI.h('div', { class: 'demo-dado' }, UI.h('span', null, rotulo), UI.h('strong', null, valor));

  async function nomeDoEscritorio() {
    try { return (await Api.get('public')).escritorio.nome || 'Escritório'; } catch (e) { return 'Escritório'; }
  }

  function depoisDoPagamento() {
    const noPainel = /painel\.html$/.test(window.location.pathname);
    UI.toast(noPainel ? 'Pagamento simulado. Clique em "Sincronizar" para o painel buscar a baixa no Asaas.' : 'Pagamento simulado. A cobrança aparece como paga.', 'ok');
    if (!noPainel) setTimeout(() => window.location.reload(), 1200);
  }

  // ------------------------------------------------------------------ Asaas: página de pagamento

  async function paginaPagamento(codigo) {
    const { h, reais, dataBR, copiar, modal } = UI;
    const p = simulador() && simulador().cobranca(codigo);
    if (!p) { UI.toast('Cobrança não encontrada na simulação.', 'erro'); return; }
    const escritorio = await nomeDoEscritorio();
    const conteudo = h('div');
    const cabeca = [
      aviso('Simulação da página do Asaas. Na instalação real, esta página é do próprio Asaas e o cliente paga lá. Nada é cobrado aqui.'),
      h('div', { class: 'demo-dados' },
        linhaDado('Recebedor', escritorio), linhaDado('Pagador', p.clienteNome || 'Cliente'), linhaDado('Descrição', p.description || 'Honorários'),
        linhaDado('Valor', reais(p.value)), linhaDado('Vencimento', dataBR(p.dueDate)), linhaDado('Fatura', 'nº ' + p.invoiceNumber))
    ];
    let janela;
    const pagar = (forma) => { if (simulador().pagar(codigo, forma)) { janela.fechar(); depoisDoPagamento(); } };

    if (p.paga) {
      UI.trocar(conteudo, cabeca, h('div', { class: 'demo-recibo' },
        h('strong', null, 'Pagamento confirmado'),
        h('p', null, 'Pago em ' + dataBR(p.paymentDate) + ' por ' + ({ PIX: 'Pix', BOLETO: 'boleto', CREDIT_CARD: 'cartão de crédito' }[p.billingType] || 'Pix') + '.')));
    } else {
      const area = h('div', { class: 'demo-forma' });
      const formas = {
        pix: () => [
          h('img', { src: p.qr, alt: 'QR Code do Pix (ilustração)', width: 200, height: 200, class: 'demo-qr' }),
          h('p', { class: 'meta' }, 'QR Code ilustrativo: não é lido pelo app do banco.'),
          h('div', { class: 'codigo-copia' }, p.pix),
          h('div', { class: 'ferramentas' },
            h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => copiar(p.pix) }, 'Copiar código Pix'),
            h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => pagar('pix') }, 'Simular Pix pago'))
        ],
        boleto: () => [
          h('p', null, 'Linha digitável:'),
          h('div', { class: 'codigo-copia' }, p.linhaDigitavel),
          h('div', { class: 'ferramentas' },
            h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: () => paginaBoleto(codigo) }, 'Ver boleto'),
            h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => pagar('boleto') }, 'Simular boleto compensado'))
        ],
        cartao: () => [
          h('p', null, 'Na página real do Asaas, o cliente digita os dados do cartão ali mesmo. O aplicativo do escritório nunca vê nem guarda o cartão.'),
          h('p', { class: 'meta' }, 'Na demonstração não pedimos dados de cartão.'),
          h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: () => pagar('cartao') }, 'Simular cartão aprovado')
        ]
      };
      const abas = h('div', { class: 'ferramentas subabas' });
      const mostrar = (id) => {
        UI.trocar(abas, [['pix', 'Pix'], ['boleto', 'Boleto'], ['cartao', 'Cartão de crédito']].map(([k, nome]) =>
          h('button', { type: 'button', class: 'btn btn-pequeno ' + (k === id ? 'btn-escuro' : 'btn-claro'), onclick: () => mostrar(k) }, nome)));
        UI.trocar(area, formas[id]());
      };
      mostrar('pix');
      UI.trocar(conteudo, cabeca, h('h3', null, 'Como você quer pagar?'), abas, area);
    }
    janela = modal({ titulo: 'Asaas · pagamento (simulação)', classe: 'largo', corpo: conteudo });
  }

  // ------------------------------------------------------------------ Asaas: boleto

  /** Código de barras ilustrativo (barras finas e grossas a partir dos números). */
  function barras(numeros) {
    const partes = [];
    let x = 0;
    String(numeros).split('').forEach((d) => {
      const n = Number(d);
      [1 + (n % 3), 1, 1 + (n % 2), 2].forEach((largura, i) => { if (i % 2 === 0) partes.push('<rect x="' + x + '" y="0" width="' + largura + '" height="50"/>'); x += largura; });
    });
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + x + '" height="50" viewBox="0 0 ' + x + ' 50" preserveAspectRatio="none">' + partes.join('') + '</svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  async function paginaBoleto(codigo) {
    const { h, reais, dataBR, copiar, modal } = UI;
    const p = simulador() && simulador().cobranca(codigo);
    if (!p) { UI.toast('Cobrança não encontrada na simulação.', 'erro'); return; }
    const escritorio = await nomeDoEscritorio();
    modal({ titulo: 'Boleto (simulação)', classe: 'largo', corpo: h('div', null,
      aviso('Boleto de exemplo, sem valor. Banco 000 não existe: nenhum banco aceita este código.'),
      h('div', { class: 'demo-boleto' },
        h('div', { class: 'demo-boleto-topo' }, h('strong', null, '000-0'), h('span', null, p.linhaDigitavel)),
        h('div', { class: 'demo-dados' },
          linhaDado('Beneficiário', escritorio), linhaDado('Pagador', p.clienteNome || 'Cliente'), linhaDado('Vencimento', dataBR(p.dueDate)),
          linhaDado('Valor do documento', reais(p.value)), linhaDado('Nosso número', p.invoiceNumber), linhaDado('Descrição', p.description || 'Honorários')),
        h('img', { src: barras(p.linhaDigitavel.replace(/\D/g, '')), alt: 'Código de barras ilustrativo', class: 'demo-barras' }))),
    acoes: [{ texto: 'Copiar linha digitável', classe: 'btn-primario', onClick: () => copiar(p.linhaDigitavel.replace(/\D/g, '')) }] });
  }

  // ------------------------------------------------------------------ Astrea: autorização na Aurum

  function paginaAurum() {
    const { h, modal } = UI;
    modal({ titulo: 'Aurum · conectar aplicativo (simulação)', corpo: h('div', null,
      aviso('Simulação da página da Aurum. Na instalação real, você entra com a conta do Astrea do escritório, digita o código que o painel mostrou e autoriza.'),
      h('p', null, 'O aplicativo do escritório pede permissão para ler processos, agenda e andamentos. Ele não altera nada no Astrea.')),
    acoes: [{ texto: 'Entrar e autorizar', classe: 'btn-primario', onClick: (fechar) => {
      simulador().autorizarAstrea();
      fechar();
      UI.toast('Autorizado. O painel termina a conexão em alguns segundos.', 'ok');
    } }] });
  }

  // ------------------------------------------------------------------ WhatsApp

  function previaWhatsApp(numero, url) {
    const { h, modal, telefoneBR } = UI;
    let texto = '';
    try { texto = new URL(url).searchParams.get('text') || ''; } catch (e) { /* sem mensagem */ }
    const ficticio = numero === NUMERO_FICTICIO;
    modal({ titulo: 'WhatsApp (simulação)', corpo: h('div', null,
      aviso(ficticio ? 'O número da demonstração é fictício. Com o número do escritório preenchido, este botão abre o WhatsApp direto na conversa.' : 'Na demonstração mostramos antes o que vai abrir.'),
      h('div', { class: 'demo-dados' }, linhaDado('Conversa com', telefoneBR(numero.replace(/^55/, '')) || numero)),
      texto ? h('div', { class: 'demo-whats' }, texto) : null,
      h('p', { class: 'meta' }, 'A mensagem só vai quando a pessoa aperta enviar no WhatsApp dela.')),
    acoes: ficticio ? [] : [{ texto: 'Abrir no WhatsApp', classe: 'btn-primario', onClick: (fechar) => { window.open(url, '_blank', 'noopener'); fechar(); } }] });
  }

  // ------------------------------------------------------------------ interceptação dos links

  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    const url = a.href;
    for (const rota of ROTAS) {
      const m = rota.padrao.exec(url);
      if (m) { ev.preventDefault(); rota.abrir(m, url); return; }
    }
  }, true);
})();
