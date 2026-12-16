/*
 * Site público: textos, áreas, equipe, conteúdos, Instagram, contato e o primeiro atendimento.
 * O site público nunca mostra valores, formas de pagamento nem promessas (Provimento 205/2021 da OAB).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { $, h, trocar, paragrafos, icone, campo, selecao, linkWhatsApp, telefoneBR, linkSeguro, dataBR, modal, erro, ocupado, arquivoParaDataUrl, toast } = UI;
  let dados = null;

  // Origem da visita (para o relatório de origem dos contatos). Fica só na sessão do navegador.
  function origemDaVisita() {
    const p = new URLSearchParams(location.search);
    const guardada = JSON.parse(sessionStorage.getItem('origemVisita') || 'null');
    if (guardada) return guardada;
    let ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) { ref = ''; }
    if (ref === location.hostname) ref = '';
    const o = { fonte: p.get('utm_source') || '', meio: p.get('utm_medium') || '', campanha: p.get('utm_campaign') || '', referencia: ref };
    sessionStorage.setItem('origemVisita', JSON.stringify(o));
    return o;
  }
  origemDaVisita();

  // ---------------------------------------------------------------- menu
  const botaoMenu = $('#menu-botao');
  botaoMenu.appendChild(icone('menu'));
  botaoMenu.addEventListener('click', () => {
    const aberto = $('#menu').classList.toggle('aberto');
    botaoMenu.setAttribute('aria-expanded', aberto ? 'true' : 'false');
  });
  $('#menu').addEventListener('click', (e) => { if (e.target.tagName === 'A') $('#menu').classList.remove('aberto'); });

  // ---------------------------------------------------------------- carregar
  async function carregar() {
    UI.faixaDemo();
    try {
      dados = await Api.get('public');
    } catch (e) {
      erro(e);
      return;
    }
    Tema.aplicar(dados.aparencia);
    montarTextos();
    montarAreas();
    montarTitular();
    montarEquipe();
    montarConteudos();
    montarInstagram();
    montarContato();
    montarRodape();
    Wizard.iniciar();
    UI.registrarApp();
    montarNoticias(); // por último e sem esperar: as notícias vêm de fora e não podem atrasar o resto da página
  }

  function montarTextos() {
    const e = dados.escritorio, s = dados.site;
    document.querySelectorAll('[data-campo]').forEach((el) => { if (e[el.dataset.campo]) el.textContent = e[el.dataset.campo]; });
    document.title = (e.nomeCurto || e.nome) + ' | ' + (e.subtitulo || 'Advocacia');
    $('#hero-titulo').textContent = s.heroTitulo || '';
    $('#hero-destaque').textContent = s.heroDestaque || '';
    $('#hero-texto').textContent = s.heroTexto || '';
    $('#sobre-titulo').textContent = s.sobreTitulo || 'Sobre o escritório';
    trocar($('#sobre-texto'), paragrafos(s.sobreTexto));
    $('#portal-titulo').textContent = s.portalTitulo || 'Área do cliente';
    $('#portal-texto').textContent = s.portalTexto || '';
    $('#atendimento-titulo').textContent = s.atendimentoTitulo || 'Primeiro atendimento';
    $('#atendimento-texto').textContent = s.atendimentoTexto || '';
    $('#aviso-informativo').textContent = s.avisoInformativo || '';
  }

  function montarAreas() {
    trocar($('#lista-areas'), dados.areas.map((a) => h('button', { type: 'button', class: 'card card-area', onclick: () => abrirArea(a) },
      icone(a.icone || 'balanca'), h('h3', null, a.titulo), h('p', null, a.resumo), h('span', { class: 'meta', style: { color: 'var(--destaque)', fontWeight: 600, fontSize: '.85rem' } }, 'Saiba mais'))));
  }

  function abrirArea(a) {
    modal({
      titulo: a.titulo,
      corpo: h('div', null, paragrafos(a.texto),
        a.documentos.length ? h('div', null, h('h3', { style: { fontSize: '1.15rem' } }, 'Documentos que costumam ajudar'), h('ul', null, a.documentos.map((d) => h('li', null, d)))) : null,
        h('p', { class: 'aviso' }, dados.site.avisoInformativo)),
      acoes: [{ texto: 'Iniciar primeiro atendimento', classe: 'btn-primario', onClick: (f) => { f(); Wizard.iniciar(a.id); location.hash = '#atendimento'; } }]
    });
  }

  /** Bloco do advogado titular: só aparece quando alguém da equipe está marcado como destaque no painel. */
  function montarTitular() {
    const p = dados.equipe.filter((e) => e.destaque)[0];
    const secao = $('#titular');
    if (!p || !secao) return;
    trocar($('#titular-foto'), p.foto ? h('img', { src: p.foto, alt: 'Foto de ' + p.nome, loading: 'lazy' }) : h('span', { class: 'titular-inicial', 'aria-hidden': 'true' }, p.nome.charAt(0)));
    $('#titular-funcao').textContent = p.funcao || 'Advogado responsável';
    $('#titular-nome').textContent = p.nome;
    $('#titular-oab').textContent = p.oab || '';
    $('#titular-bio').textContent = p.bio || '';
    trocar($('#titular-formacao'), p.titulos.length ? [
      h('h3', null, 'Formação'),
      h('ul', { class: 'titular-titulos' }, p.titulos.map((t) => h('li', null, h('strong', null, t.titulo), t.instituicao ? h('span', null, t.instituicao) : null)))
    ] : []);
    secao.hidden = false;
  }

  function montarEquipe() {
    const pessoas = dados.equipe.filter((e) => !e.destaque); // o titular já tem o bloco próprio
    if (!pessoas.length) return;
    $('#equipe-secao').hidden = false;
    trocar($('#lista-equipe'), pessoas.map((p) => h('div', { class: 'card' },
      p.foto ? h('img', { class: 'foto', src: p.foto, alt: 'Foto de ' + p.nome, loading: 'lazy' }) : null,
      h('h3', null, p.nome), p.oab ? h('div', { class: 'oab' }, p.oab) : null, h('p', { class: 'meta', style: { color: 'var(--suave)' } }, p.funcao),
      p.bio ? h('p', { style: { fontSize: '.92rem' } }, p.bio) : null,
      p.titulos.length ? h('ul', { style: { fontSize: '.85rem', color: 'var(--suave)' } }, p.titulos.map((t) => h('li', null, t.titulo + (t.instituicao ? ' (' + t.instituicao + ')' : '')))) : null)));
  }

  function montarConteudos() {
    const artigos = dados.conteudos.filter((c) => c.tipo !== 'faq');
    const faqs = dados.conteudos.filter((c) => c.tipo === 'faq');
    trocar($('#lista-artigos'), artigos.map(cartaoConteudo));
    trocar($('#lista-faq'), faqs.length ? [h('h3', null, 'Perguntas frequentes'), faqs.map((c) => h('details', null, h('summary', null, c.titulo), h('div', { style: { marginTop: '.6rem' } }, paragrafos(c.corpo))))] : []);
  }

  /** Perfil do escritório no Instagram, a partir do @ cadastrado em Dados do escritório. */
  function perfilInstagram() {
    const perfil = String(dados.escritorio.instagram || '').trim().replace(/^@/, '');
    return perfil ? 'https://www.instagram.com/' + encodeURIComponent(perfil) + '/' : '';
  }

  /**
   * Cartão de um artigo. Leva ao post do Instagram sobre o assunto; sem post cadastrado, ao perfil do escritório.
   * Sem Instagram nenhum, abre o texto do artigo numa janela, como antes.
   */
  function cartaoConteudo(c) {
    const destino = (/^https:\/\/www\.instagram\.com\//.test(c.instagramUrl || '') && c.instagramUrl) || perfilInstagram();
    const miolo = [h('span', { class: 'data' }, c.publicadoEm ? dataBR(c.publicadoEm) : 'Artigo'), h('h3', null, c.titulo), h('p', null, c.resumo)];
    if (!destino) return h('button', { type: 'button', class: 'card card-area artigo-card', onclick: () => abrirArtigo(c) }, ...miolo);
    return h('a', { class: 'card card-area artigo-card', href: destino, target: '_blank', rel: 'noopener noreferrer',
      'aria-label': c.titulo + (c.instagramUrl ? ' (abre o post no Instagram)' : ' (abre o Instagram do escritório)') },
      ...miolo, h('span', { class: 'artigo-insta' }, icone('instagram'), c.instagramUrl ? 'Ver no Instagram' : 'Ver mais no Instagram'));
  }

  function abrirArtigo(c) {
    modal({ titulo: c.titulo, classe: 'largo', corpo: h('div', null, h('p', { class: 'meta' }, c.publicadoEm ? 'Publicado em ' + dataBR(c.publicadoEm) : ''), paragrafos(c.corpo), h('p', { class: 'aviso' }, dados.site.avisoInformativo)) });
  }

  function montarInstagram() {
    if (!dados.instagram || !dados.instagram.length) return;
    $('#instagram-secao').hidden = false;
    trocar($('#lista-instagram'), dados.instagram.map((p) => {
      // Na demonstração as artes vêm como imagem embutida (data:image), geradas pelo simulador do Instagram.
      const link = linkSeguro(p.link || p.permalink), img = linkSeguro(p.imagem) || (/^data:image\/(png|jpeg|webp|svg\+xml);/.test(String(p.imagem)) ? p.imagem : '');
      if (!link || !img) return null;
      return h('a', { href: link, target: '_blank', rel: 'noopener', title: (p.legenda || '').slice(0, 120) }, h('img', { src: img, alt: (p.legenda || 'Publicação no Instagram').slice(0, 120), loading: 'lazy' }));
    }));
  }

  // ---------------------------------------------------------------- notícias e informativos (carrossel)
  const INTERVALO_CARROSSEL = 3000;

  /** Busca as notícias no servidor e monta o carrossel. Se não houver notícias, a seção continua escondida. */
  async function montarNoticias() {
    let itens = [];
    try { itens = ((await Api.get('noticias')) || {}).itens || []; } catch (e) { return; }
    const cartoes = itens.map((n) => {
      const link = linkSeguro(n.link);
      if (!link || !n.titulo) return null;
      return h('a', { class: 'noticia', href: link, target: '_blank', rel: 'noopener noreferrer', 'aria-label': n.titulo + ' (' + n.fonte + ', abre o site de origem em nova aba)' },
        h('span', { class: 'noticia-topo' }, h('span', { class: 'etiqueta' }, n.tipo || 'Notícia'), h('span', null, [n.fonte, dataBR(n.data)].filter(Boolean).join(' · '))),
        h('strong', null, n.titulo),
        h('span', { class: 'noticia-ler' }, 'Ler no site oficial', icone('seta')));
    }).filter(Boolean);
    if (!cartoes.length) return;
    trocar($('#lista-noticias'), cartoes);
    $('#noticias').hidden = false;
    $('#menu-noticias').hidden = false;
    iniciarCarrossel($('#carrossel-noticias'));
  }

  /**
   * Carrossel com rolagem nativa (scroll-snap): funciona com o dedo, o mouse e o teclado.
   * Avança um cartão a cada 3 segundos e volta ao início no fim, também para quem pede menos movimento
   * no sistema (aí sem a animação de deslizar). Para enquanto o mouse está em cima, enquanto a pessoa
   * navega pelo teclado dentro dele e por alguns segundos depois de um toque ou de um clique nas setas.
   */
  function iniciarCarrossel(raiz) {
    const trilho = raiz.querySelector('.carrossel-trilho');
    const anterior = raiz.querySelector('.anterior'), proxima = raiz.querySelector('.proxima');
    anterior.appendChild(icone('seta', 'ico-voltar')); proxima.appendChild(icone('seta'));
    const cartoes = () => Array.from(trilho.children);
    const ESPERA_DEPOIS_DE_MEXER = 6000;
    const DURACAO_DESLIZE = 900; // milissegundos de cada passagem de cartão

    // Posição de cada cartão dentro do trilho; o destino é sempre o início exato de um cartão (ponto de encaixe).
    const inicio = (c) => c.offsetLeft - trilho.firstElementChild.offsetLeft;
    const atual = () => {
      const lista = cartoes(), x = trilho.scrollLeft;
      let melhor = 0;
      lista.forEach((c, n) => { if (Math.abs(inicio(c) - x) < Math.abs(inicio(lista[melhor]) - x)) melhor = n; });
      return melhor;
    };
    const noFim = () => trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 4;
    const ir = (n) => {
      const lista = cartoes();
      if (!lista.length) return;
      const destino = n < 0 ? lista.length - 1 : n >= lista.length ? 0 : n;
      deslizar(inicio(lista[destino]));
    };
    // Deslize próprio (e não o "smooth" do navegador), para a passagem ter sempre a mesma duração e suavidade,
    // inclusive em aparelhos com as animações do sistema desligadas. O encaixe é desligado durante o movimento.
    let animacao = null;
    const deslizar = (alvo) => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(animacao);
      const de = trilho.scrollLeft, distancia = alvo - de, t0 = performance.now();
      if (Math.abs(distancia) < 1) return;
      if (typeof requestAnimationFrame !== 'function') { trilho.scrollLeft = alvo; return; }
      trilho.style.scrollSnapType = 'none'; trilho.style.scrollBehavior = 'auto';
      const suave = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
      const quadro = (agora) => {
        const t = Math.min(1, (agora - t0) / DURACAO_DESLIZE);
        trilho.scrollLeft = de + distancia * suave(t);
        if (t < 1) animacao = requestAnimationFrame(quadro);
        else { trilho.style.scrollSnapType = ''; trilho.style.scrollBehavior = ''; }
      };
      animacao = requestAnimationFrame(quadro);
    };
    const mover = (sentido) => {
      if (sentido > 0 && noFim()) ir(0);
      else if (sentido < 0 && trilho.scrollLeft <= 4) ir(cartoes().length - 1);
      else ir(atual() + sentido);
    };

    // Avanço automático com um único relógio, reiniciado a cada interação.
    let relogio = null, mouseEmCima = false, tecladoDentro = false;
    const agendar = (espera) => {
      clearTimeout(relogio);
      relogio = setTimeout(passar, espera || INTERVALO_CARROSSEL);
    };
    function passar() {
      const pode = !mouseEmCima && !tecladoDentro && !document.hidden && trilho.scrollWidth > trilho.clientWidth + 4;
      if (pode) mover(1);
      agendar();
    }
    const mexeu = () => agendar(ESPERA_DEPOIS_DE_MEXER);

    anterior.addEventListener('click', () => { mover(-1); mexeu(); });
    proxima.addEventListener('click', () => { mover(1); mexeu(); });
    trilho.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); mexeu(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); mexeu(); }
    });
    // Só o mouse de verdade pausa por estar em cima. No celular o toque gera "mouse" falso, que ficaria pausado para sempre.
    raiz.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mouseEmCima = true; });
    raiz.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { mouseEmCima = false; agendar(); } });
    // Se a pessoa toca no meio de uma passagem, o deslize para na hora e o encaixe volta, para o dedo mandar.
    const pararDeslize = () => { if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(animacao); trilho.style.scrollSnapType = ''; trilho.style.scrollBehavior = ''; };
    raiz.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { pararDeslize(); mexeu(); } });
    trilho.addEventListener('touchmove', mexeu, { passive: true });
    trilho.addEventListener('wheel', mexeu, { passive: true });
    // Foco só pausa quando veio do teclado (Tab). Depois de clicar numa seta ou num cartão, o foco fica ali e não deve travar o carrossel.
    const peloTeclado = (el) => { try { return el.matches(':focus-visible'); } catch (e) { return false; } };
    raiz.addEventListener('focusin', (e) => { tecladoDentro = peloTeclado(e.target); });
    raiz.addEventListener('focusout', (e) => { if (!raiz.contains(e.relatedTarget)) { tecladoDentro = false; agendar(); } });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) agendar(); });

    raiz.dataset.carrossel = 'ativo';
    agendar();
  }

  function montarContato() {
    const e = dados.escritorio;
    const itens = [];
    const item = (ico, titulo, texto, href, novaAba) => h(href ? 'a' : 'div', { class: 'contato-item', href: href || null, target: novaAba ? '_blank' : null, rel: novaAba ? 'noopener' : null },
      icone(ico), h('div', null, h('strong', null, titulo), h('span', null, texto)));
    // Os três caminhos do Linktree do escritório: agendamento, e-mail e local.
    itens.push(item('agenda', 'Agendar consulta', linkSeguro(e.agendamentoUrl) ? 'Escolha o melhor horário' : 'Comece pelo primeiro atendimento', linkSeguro(e.agendamentoUrl) || '#atendimento', !!linkSeguro(e.agendamentoUrl)));
    if (e.email) itens.push(item('email', 'E-mail', e.email, 'mailto:' + e.email));
    if (e.endereco || e.cidade) itens.push(item('local', 'Local', [e.endereco, e.cidade].filter(Boolean).join(', '), linkSeguro(e.mapaUrl), true));
    if (e.whatsapp) itens.push(item('whatsapp', 'WhatsApp', telefoneBR(e.whatsapp), linkWhatsApp(e.whatsapp, e.whatsappMensagem), true));
    if (e.telefone) itens.push(item('telefone', 'Telefone', telefoneBR(e.telefone), 'tel:+55' + String(e.telefone).replace(/\D/g, '')));
    if (e.horario) itens.push(item('relogio', 'Horário', e.horario));
    if (e.instagram) itens.push(item('instagram', 'Instagram', '@' + String(e.instagram).replace(/^@/, ''), 'https://www.instagram.com/' + encodeURIComponent(String(e.instagram).replace(/^@/, '')) + '/', true));
    if (linkSeguro(e.linkedin)) itens.push(item('linkedin', 'LinkedIn', 'Perfil profissional', e.linkedin, true));
    trocar($('#lista-contato'), itens);
    if (e.whatsapp && !$('.flutuante-whats')) {
      document.body.appendChild(h('a', { class: 'flutuante-whats', href: linkWhatsApp(e.whatsapp, e.whatsappMensagem), target: '_blank', rel: 'noopener', 'aria-label': 'Conversar pelo WhatsApp' }, icone('whatsapp')));
    }
    // Botão flutuante do Instagram, no mesmo padrão do WhatsApp, logo acima dele.
    const perfil = String(e.instagram || '').trim().replace(/^@/, '');
    if (perfil && !$('.flutuante-insta')) {
      document.body.appendChild(h('a', { class: 'flutuante-insta' + (e.whatsapp ? '' : ' sozinho'), href: 'https://www.instagram.com/' + encodeURIComponent(perfil) + '/', target: '_blank', rel: 'noopener', 'aria-label': 'Ver o Instagram do escritório' }, icone('instagram')));
    }
  }

  function montarRodape() {
    const e = dados.escritorio;
    const linhas = [h('strong', { style: { color: '#fff' } }, e.nome)];
    if (e.registroOab) linhas.push(h('span', null, (e.tipo === 'sociedade' ? 'Sociedade de advogados registrada na ' : 'Inscrição: ') + e.registroOab));
    if (e.cnpj) linhas.push(h('span', null, 'CNPJ ' + e.cnpj));
    if (e.endereco) linhas.push(h('span', null, [e.endereco, e.cidade].filter(Boolean).join(', ')));
    linhas.push(h('span', null, dados.site.avisoInformativo));
    trocar($('#rodape-linhas'), linhas);
  }

  // ---------------------------------------------------------------- primeiro atendimento
  const Wizard = (() => {
    let passo = 0, estado = null;
    const raiz = () => $('#wizard');

    function iniciar(areaId) {
      estado = { areaId: areaId || '', respostas: {}, relato: '', parteContraria: '', documentoParteContraria: '', urgente: false, anexos: [] };
      passo = areaId ? 1 : 0;
      desenhar();
    }
    const area = () => dados.areas.filter((a) => a.id === estado.areaId)[0] || null;
    const barra = () => h('div', { class: 'wizard-passos', 'aria-hidden': 'true' }, [0, 1, 2, 3].map((i) => h('span', { class: i <= passo ? 'feito' : '' })));
    const acoes = (voltar, avancar, textoAvancar) => h('div', { class: 'wizard-acoes' },
      voltar ? h('button', { type: 'button', class: 'btn btn-claro', onclick: voltar }, 'Voltar') : h('span'),
      h('button', { type: 'submit', class: 'btn btn-primario' }, textoAvancar || 'Continuar'));

    function desenhar() {
      const r = raiz();
      if (passo === 0) {
        trocar(r, barra(), h('h3', null, 'Qual é o assunto?'),
          h('div', { class: 'opcoes' }, dados.areas.concat([{ id: '', titulo: 'Outro assunto', icone: 'documento' }]).map((a) =>
            h('button', { type: 'button', class: 'opcao', onclick: () => { estado.areaId = a.id; passo = 1; desenhar(); } }, icone(a.icone || 'balanca'), a.titulo))));
        return;
      }
      if (passo === 1) {
        const a = area();
        const perguntas = a ? a.perguntas : [];
        if (!perguntas.length) { passo = 2; desenhar(); return; }
        const form = h('form', null, barra(), h('h3', null, a.titulo), h('p', { class: 'meta', style: { color: 'var(--suave)' } }, 'Responda o que souber. Nada aqui é obrigatório.'),
          perguntas.map((p, i) => {
            const nome = 'p' + i, atual = estado.respostas[p.pergunta] || '';
            let ctrl;
            if (p.tipo === 'opcoes') ctrl = selecao(nome, [{ valor: '', texto: 'Escolha' }].concat((p.opcoes || []).map((o) => ({ valor: o, texto: o }))), atual);
            else if (p.tipo === 'data') ctrl = h('input', { type: 'date', name: nome, value: atual });
            else ctrl = h('input', { type: 'text', name: nome, value: atual, maxlength: 300 });
            return campo(p.pergunta, ctrl);
          }),
          acoes(() => { passo = 0; desenhar(); }));
        form.addEventListener('submit', (ev) => {
          ev.preventDefault();
          perguntas.forEach((p, i) => { estado.respostas[p.pergunta] = form.elements['p' + i].value; });
          passo = 2; desenhar();
        });
        trocar(r, form);
        return;
      }
      if (passo === 2) {
        const form = h('form', null, barra(), h('h3', null, 'Conte a situação'),
          campo('O que aconteceu e o que você precisa?', h('textarea', { name: 'relato', maxlength: 4000, required: true, value: estado.relato }), 'Evite enviar dados de saúde ou de outras pessoas que não sejam necessários.'),
          h('div', { class: 'grade-2' },
            campo('Nome da outra parte, se houver', h('input', { name: 'parteContraria', maxlength: 160, value: estado.parteContraria }), 'Usado só para o escritório verificar conflito de interesses.'),
            campo('CPF ou CNPJ da outra parte (opcional)', h('input', { name: 'documentoParteContraria', inputmode: 'numeric', maxlength: 18, value: estado.documentoParteContraria }))),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'urgente', checked: estado.urgente }), h('span', null, 'Há prazo correndo ou algo urgente nos próximos dias')),
          acoes(() => { passo = area() && area().perguntas.length ? 1 : 0; desenhar(); }));
        form.addEventListener('submit', (ev) => {
          ev.preventDefault();
          Object.assign(estado, { relato: form.elements.relato.value.trim(), parteContraria: form.elements.parteContraria.value.trim(), documentoParteContraria: form.elements.documentoParteContraria.value.trim(), urgente: form.elements.urgente.checked });
          if (estado.relato.length < 10) { toast('Conte um pouco mais sobre a situação.', 'erro'); return; }
          passo = 3; desenhar();
        });
        trocar(r, form);
        return;
      }
      if (passo === 3) {
        const a = area();
        const arquivos = h('input', { type: 'file', name: 'anexos', multiple: true, accept: '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx' });
        const form = h('form', null, barra(), h('h3', null, 'Como falamos com você?'),
          h('div', { class: 'grade-2' },
            campo('Seu nome', h('input', { name: 'nome', required: true, maxlength: 120, autocomplete: 'name' })),
            campo('E-mail', h('input', { name: 'email', type: 'email', maxlength: 160, autocomplete: 'email' })),
            campo('Telefone ou WhatsApp', h('input', { name: 'telefone', type: 'tel', maxlength: 20, autocomplete: 'tel', placeholder: '(85) 90000-0000' })),
            campo('Como conheceu o escritório?', selecao('origemDeclarada', [{ valor: '', texto: 'Prefiro não dizer' }].concat((dados.origens || []).map((o) => ({ valor: o, texto: o })))))),
          a && a.documentos.length ? h('p', { class: 'aviso' }, 'Se tiver em mãos, pode anexar: ' + a.documentos.join('; ') + '.') : null,
          campo('Anexos (até 3 arquivos, opcional)', arquivos),
          h('input', { type: 'text', name: 'website', tabindex: '-1', autocomplete: 'off', class: 'sr', 'aria-hidden': 'true' }),
          h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'consentimento', required: true }),
            h('span', null, 'Concordo que o escritório use estes dados só para analisar e responder este pedido, conforme a ', h('a', { href: 'privacidade.html', target: '_blank' }, 'política de privacidade'), '.')),
          h('p', { class: 'meta', style: { color: 'var(--suave)', fontSize: '.82rem' } }, 'Este envio não cria contrato e não substitui a consulta com o advogado.'),
          acoes(() => { passo = 2; desenhar(); }, null, 'Enviar'));
        form.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          const f = form.elements;
          if (!f.email.value.trim() && !f.telefone.value.trim()) { toast('Informe e-mail ou telefone.', 'erro'); return; }
          const lista = Array.from(arquivos.files || []).slice(0, 3);
          await ocupado(form.querySelector('button[type=submit]'), async () => {
            try {
              const anexos = [];
              for (const arq of lista) anexos.push({ nome: arq.name, dataUrl: await arquivoParaDataUrl(arq, 5) });
              const resp = await Api.post('atendimento', { data: {
                nome: f.nome.value.trim(), email: f.email.value.trim(), telefone: f.telefone.value.trim(), areaId: estado.areaId,
                respostas: Object.keys(estado.respostas).filter((k) => estado.respostas[k]).map((k) => ({ pergunta: k, resposta: estado.respostas[k] })),
                relato: estado.relato, parteContraria: estado.parteContraria, documentoParteContraria: estado.documentoParteContraria, urgente: estado.urgente,
                origem: origemDaVisita(), origemDeclarada: f.origemDeclarada.value, consentimento: f.consentimento.checked, anexos: anexos, website: f.website.value
              } });
              passo = 4;
              trocar(raiz(), h('div', null, h('span', { class: 'sobretitulo' }, 'Pedido recebido'), h('div', { class: 'protocolo' }, resp.protocolo),
                h('p', null, resp.mensagem), h('p', { class: 'meta', style: { color: 'var(--suave)' } }, 'Guarde o número do protocolo.'),
                h('button', { type: 'button', class: 'btn btn-claro', onclick: () => iniciar() }, 'Fazer outro pedido')));
            } catch (e) { erro(e); }
          });
        });
        trocar(r, form);
      }
    }
    return { iniciar };
  })();

  carregar();
})();
