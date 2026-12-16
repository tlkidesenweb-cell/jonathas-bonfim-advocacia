/*
 * Área do cliente > Meus casos: andamentos em linguagem simples, pedidos do escritório e mensagens de cada caso.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, paragrafos, campo, dataBR, dataHoraBR, toast, erro, ocupado, arquivoParaDataUrl } = UI;
  const { estado, chamar, desenhar } = AreaCliente;

  function telaCasos() {
    const d = estado.d;
    if (!d.casos.length) return h('p', { class: 'vazio' }, 'Nenhum caso cadastrado ainda.');
    return d.casos.map((k) => {
      const ands = d.andamentos.filter((a) => a.casoId === k.id).sort((a, b) => String(b.data).localeCompare(String(a.data)));
      const pends = d.pendencias.filter((p) => p.casoId === k.id && p.status !== 'Concluída');
      const msgs = d.mensagens.filter((m) => m.casoId === k.id).sort((a, b) => String(a.criadoEm).localeCompare(String(b.criadoEm)));
      return h('div', { class: 'bloco' },
        h('div', { class: 'bloco-topo' }, h('div', null, h('h3', null, k.titulo), h('div', { class: 'meta', style: { color: 'var(--suave)', fontSize: '.82rem' } },
          [k.numero ? 'Processo ' + k.numero : '', k.orgao, k.area].filter(Boolean).join(' · '))), h('span', { class: 'etiqueta' }, k.situacao)),
        k.proximaNoticia && k.situacao !== 'Encerrado' ? h('p', { class: 'meta', style: { fontSize: '.85rem' } }, 'Próxima atualização prevista até ' + dataBR(k.proximaNoticia) + ', mesmo sem novidade no processo.') : null,
        pends.length ? h('div', null, h('h4', null, 'Pedidos do escritório'), pends.map((p) => blocoPendencia(p, k))) : null,
        h('h4', null, 'Andamentos explicados'),
        ands.length ? h('div', { class: 'linha-tempo' }, ands.map((a) => h('div', { class: 'item' },
          h('div', { class: 'data' }, dataBR(a.data)), h('strong', null, a.titulo), paragrafos(a.explicacao),
          a.proximoPasso ? h('p', null, h('strong', null, 'Próximo passo: '), a.proximoPasso) : null,
          a.termo ? h('div', { class: 'termo' }, 'Termo do tribunal: ' + a.termo) : null)))
          : h('p', { class: 'vazio' }, 'Ainda não há andamentos.'),
        h('details', { open: msgs.length > 0 && msgs.length < 6 }, h('summary', null, 'Mensagens (' + msgs.length + ')'), blocoMensagens(k, msgs)));
    });
  }

  function blocoPendencia(p, k) {
    const coment = h('textarea', { rows: 2, maxlength: 1000, placeholder: 'Sua resposta ou comentário' }, p.comentarioCliente || '');
    const arquivo = h('input', { type: 'file', accept: '.pdf,.jpg,.jpeg,.png,.webp,.doc,.docx' });
    const enviar = h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: async () => {
      await ocupado(enviar, async () => {
        try {
          if (arquivo.files[0]) {
            const r = await chamar('client_upload', { casoId: k.id, pendenciaId: p.id, nome: arquivo.files[0].name, dataUrl: await arquivoParaDataUrl(arquivo.files[0], 8), comentario: coment.value });
            estado.d.documentos.push(r.item);
            p.status = 'Enviada pelo cliente'; p.comentarioCliente = coment.value;
          } else {
            const r = await chamar('client_pendencia', { id: p.id, comentario: coment.value });
            Object.assign(p, r.item);
          }
          toast('Enviado ao escritório.', 'ok'); desenhar();
        } catch (e) { erro(e); }
      });
    } }, 'Enviar');
    return h('div', { class: 'aviso ' + (p.status === 'Aberta' ? 'alerta' : '') },
      h('strong', null, p.descricao), p.prazo ? h('div', { class: 'meta' }, 'Prazo: ' + dataBR(p.prazo)) : null,
      p.status === 'Enviada pelo cliente' ? h('div', { class: 'meta' }, 'Você já respondeu. O escritório vai conferir.') : null,
      campo('Resposta', coment), campo('Anexar arquivo (opcional)', arquivo), enviar);
  }

  function blocoMensagens(k, msgs) {
    const texto = h('textarea', { rows: 3, maxlength: 3000, placeholder: 'Escreva sua mensagem sobre este caso' });
    const enviar = h('button', { type: 'button', class: 'btn btn-primario btn-pequeno', onclick: async () => {
      if (!texto.value.trim()) return;
      await ocupado(enviar, async () => {
        try { const r = await chamar('client_mensagem', { casoId: k.id, texto: texto.value }); estado.d.mensagens.push(r.item); toast('Mensagem enviada.', 'ok'); desenhar(); } catch (e) { erro(e); }
      });
    } }, 'Enviar mensagem');
    return h('div', null,
      h('ul', { class: 'lista' }, msgs.map((m) => h('li', null, h('div', { class: 'principal' },
        h('div', { class: 'meta' }, (m.autor === 'cliente' ? 'Você' : m.autorNome || 'Escritório') + ' · ' + dataHoraBR(m.criadoEm)), paragrafos(m.texto))))),
      texto, h('div', { style: { marginTop: '.5rem' } }, enviar));
  }

  AreaCliente.registrar('casos', telaCasos);
})();
