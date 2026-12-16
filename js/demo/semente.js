/*
 * Dados de exemplo do modo demonstração. Só rodam no navegador, quando o site ainda não tem servidor configurado.
 * Nomes, telefones e endereços abaixo são fictícios.
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(function (raiz) {
  const ACESSOS_DEMO = {
    escritorio: { email: 'demo@escritorio.com.br', senha: 'demo12345' },
    cliente: { email: 'cliente@demo.com.br', senha: 'cliente12345' },
    mensalista: { email: 'empresa@demo.com.br', senha: 'empresa12345' }
  };

  // Codifica em base64 no navegador (btoa) e nos testes (Buffer do Node).
  function base64(texto) {
    if (typeof raiz.btoa === 'function') return raiz.btoa(unescape(encodeURIComponent(texto)));
    return Buffer.from(texto, 'utf8').toString('base64');
  }

  /** Retrato genérico (silhueta) para o destaque do advogado titular. Na versão real, o escritório envia a foto. */
  function retratoGenerico() {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720">' +
      '<defs><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E4E7EE"/><stop offset="1" stop-color="#C9CFDB"/></linearGradient></defs>' +
      '<rect width="600" height="720" fill="url(#f)"/>' +
      '<circle cx="300" cy="270" r="120" fill="#8D96AA"/>' +
      '<path d="M90 720c0-140 94-230 210-230s210 90 210 230z" fill="#0D0C2E"/>' +
      '<path d="M262 500l38 70 38-70z" fill="#fff"/><path d="M292 520h16l10 120h-36z" fill="#005A65"/>' +
      '<text x="300" y="60" text-anchor="middle" font-size="26" font-family="Arial, sans-serif" fill="#5B6478">Foto de exemplo</text></svg>';
    return 'data:image/svg+xml;base64,' + base64(svg);
  }

  /** PDF de uma página, só para servir de comprovante de exemplo de um título. */
  function comprovanteGenerico(titulo) {
    const texto = 'Comprovante de exemplo da demonstracao: ' + titulo.normalize('NFD').replace(/[^\x20-\x7e]/g, '');
    const conteudo = 'BT /F1 14 Tf 50 750 Td (' + texto.replace(/[()\\]/g, '') + ') Tj ET';
    const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      '<< /Length ' + conteudo.length + ' >>\nstream\n' + conteudo + '\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    let pdf = '%PDF-1.4\n';
    const pos = objs.map((o, i) => { const p = pdf.length; pdf += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; return p; });
    const xref = pdf.length;
    pdf += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + pos.map((p) => String(p).padStart(10, '0') + ' 00000 n \n').join('') +
      'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    return 'data:application/pdf;base64,' + base64(pdf);
  }

  function semearDemo(srv) {
    const post = (b) => {
      const r = JSON.parse(srv.doPost({ postData: { contents: JSON.stringify(b) } }).getContent());
      if (!r.ok) throw new Error('Semente: ' + b.action + ': ' + r.error);
      return r;
    };
    const hoje = srv.hojeISO_();
    const dia = (n) => srv.somaDias_(hoje, n);

    srv.prepararPlanilha();
    srv.criarUsuario_({ nome: 'Dr. Jonathas Bonfim (demonstração)', email: ACESSOS_DEMO.escritorio.email, oab: 'OAB/CE 00.000', papel: 'admin', senha: ACESSOS_DEMO.escritorio.senha });
    const esc = srv.getConfig_().escritorio;
    srv.setConfig_('escritorio', Object.assign({}, esc, {
      registroOab: 'OAB/CE 00.000 (exemplo)', email: 'contato@exemplo.com.br', emailNotificacao: 'avisos@exemplo.com.br',
      telefone: '8532000000', whatsapp: '85999990000', endereco: 'Av. de Exemplo, 1000, sala 100, Aldeota', agendamentoUrl: '',
      mapaUrl: 'https://www.google.com/maps/search/?api=1&query=Aldeota+Fortaleza'
    }));
    srv.clearPublicCache_();

    const adm = post({ action: 'login', email: ACESSOS_DEMO.escritorio.email, password: ACESSOS_DEMO.escritorio.senha }).token;
    const A = (action, b) => post(Object.assign({ action: action, token: adm }, b || {}));
    const areas = A('areas_list').itens;
    A('equipe_list').itens.filter((e) => !e.oab && /advogad/i.test(e.funcao)).forEach((e) => A('equipe_save', { item: Object.assign({}, e, { oab: 'OAB/CE 00.000 (exemplo)' }) }));

    // Destaque do advogado titular: foto, resumo e títulos comprovados (texto e foto genéricos de exemplo).
    const titular = A('equipe_list').itens.filter((e) => String(e.destaque) === 'true')[0];
    if (titular) {
      const titulos = [
        { titulo: 'Graduação em Direito (exemplo)', instituicao: 'Universidade de exemplo', ano: '2008' },
        { titulo: 'Pós-graduação em Direito Tributário (exemplo)', instituicao: 'Instituição de ensino de exemplo', ano: '2012' }
      ].map((t) => Object.assign(t, { dataUrl: comprovanteGenerico(t.titulo) }));
      A('equipe_save', { item: Object.assign({}, titular, {
        bio: 'Atua em direito empresarial, tributário e planejamento patrimonial, acompanhando empresas e famílias em contratos, defesas administrativas e organização de patrimônio. Texto de exemplo da demonstração: o escritório escreve o próprio resumo no painel.',
        titulos: titulos, fotoDataUrl: retratoGenerico(), destaque: true, status: 'publicado'
      }) });
    }
    A('equipe_save', { item: { nome: 'Ana Ribeiro (exemplo)', funcao: 'Advogada', oab: 'OAB/CE 00.001 (exemplo)', bio: 'Atua no contencioso cível e no acompanhamento de processos dos clientes mensalistas.', status: 'publicado', titulos: [] } });

    // CRM: contatos que procuraram o escritório, em várias etapas do funil
    post({ action: 'atendimento', data: { nome: 'Ricardo Alves Pinto', email: 'ricardo@exemplo.com', telefone: '85988880001', areaId: areas[1].id, relato: 'Recebi um auto de infração do estado e quero entender as opções de defesa.', consentimento: true, origemDeclarada: 'Instagram', urgente: true } });
    post({ action: 'atendimento', data: { nome: 'Fernanda Lima', email: 'fernanda@exemplo.com', telefone: '85988880002', areaId: areas[2].id, relato: 'Quero organizar os imóveis da família para facilitar a sucessão.', consentimento: true, origemDeclarada: 'Google' } });
    let lead = A('crm_novo', { item: { nome: 'Paulo Henrique Costa', telefone: '85988880003', canal: 'Indicação', origemDeclarada: 'Indicação', procurouEscritorio: true, relato: 'Sócio quer sair da empresa.', proximoRetorno: hoje, retornoNota: 'Confirmar data da consulta' } }).item;
    A('crm_registrar', { id: lead.id, tipo: 'Ligação', texto: 'Conversamos por telefone. Ele vai mandar o contrato social.' });
    A('atendimento_update', { id: lead.id, status: 'Consulta marcada' });
    lead = A('crm_novo', { item: { nome: 'Mercado Bom Preço Ltda', email: 'adm@exemplo.com', canal: 'E-mail', origemDeclarada: 'Google Maps', procurouEscritorio: true, relato: 'Revisão de contratos com fornecedores.' } }).item;
    A('atendimento_update', { id: lead.id, status: 'Proposta enviada', proximoRetorno: dia(2), retornoNota: 'Perguntar se ficou alguma dúvida' });
    lead = A('crm_novo', { item: { nome: 'Juliana Rocha', telefone: '85988880005', canal: 'WhatsApp', origemDeclarada: 'Instagram', procurouEscritorio: true } }).item;
    A('atendimento_update', { id: lead.id, status: 'Não contratado', motivoPerda: 'Preço' });

    // Cliente com processo (área do cliente comum)
    let r = A('cliente_save', { item: { nome: 'Maria Souza (exemplo)', email: ACESSOS_DEMO.cliente.email, telefone: '85988881111', documento: '' } });
    const maria = r.item.id;
    srv.clearPublicCache_();
    const casoMaria = A('caso_save', { item: { clienteId: maria, titulo: 'Alteração do contrato social', area: 'Empresarial', numero: '', cadenciaDias: 15 } }).item.id;
    A('andamento_save', { item: { casoId: casoMaria, data: dia(-10), termo: 'Protocolo', titulo: 'Pedido entregue na Junta Comercial', explicacao: 'Entregamos a alteração do contrato social para registro.', proximoPasso: 'Aguardar a análise da Junta.', visivel: true } });
    A('andamento_save', { item: { casoId: casoMaria, data: dia(-2), termo: 'Exigência', titulo: 'A Junta pediu um ajuste', explicacao: 'A Junta pediu a assinatura de todos os sócios na nova versão.', proximoPasso: 'Colher as assinaturas e reenviar.', visivel: true } });
    A('pendencia_save', { item: { casoId: casoMaria, descricao: 'Enviar cópia do RG de todos os sócios', prazo: dia(3) } });
    A('mensagem_enviar', { casoId: casoMaria, texto: 'Olá, Maria. A Junta pediu um ajuste simples. Explicamos tudo no andamento.' });
    const prop = A('proposta_save', { item: { clienteId: maria, titulo: 'Holding patrimonial', escopo: 'Estudo e montagem de holding para os imóveis da família.', etapas: 'Diagnóstico\nMinutas\nRegistro', inclui: 'Reuniões de alinhamento\nMinutas dos documentos', naoInclui: 'Taxas e emolumentos de cartório', honorarios: 'Conforme contrato de honorários', validade: dia(15) } }).item;
    A('proposta_enviar', { id: prop.id });
    let t = post({ action: 'client_login', email: ACESSOS_DEMO.cliente.email, password: r.senhaTemporaria }).token;
    post({ action: 'client_senha', token: t, atual: r.senhaTemporaria, nova: ACESSOS_DEMO.cliente.senha });

    // Cliente mensalista: demandas com prioridade e cobranças
    r = A('cliente_save', { item: { nome: 'Construtora Exemplo Ltda', email: ACESSOS_DEMO.mensalista.email, telefone: '85988882222', documento: '11.222.333/0001-81', mensalista: true, valorMensal: '3000', diaVencimento: 10 } });
    const emp = r.item.id;
    const casoEmp = A('caso_save', { item: { clienteId: emp, titulo: 'Defesa em auto de infração (ICMS)', area: 'Tributário', numero: '', cadenciaDias: 15 } }).item.id;
    A('andamento_save', { item: { casoId: casoEmp, data: dia(-5), termo: 'Impugnação', titulo: 'Defesa apresentada', explicacao: 'Apresentamos a defesa administrativa dentro do prazo.', proximoPasso: 'Aguardar o julgamento em primeira instância.', visivel: true } });
    // Processo judicial com número no padrão CNJ: serve para testar a importação de andamentos (DataJud e Astrea simulados).
    const casoCobranca = A('caso_save', { item: { clienteId: emp, titulo: 'Ação de cobrança contra a Comercial Alfa', area: 'Cível', numero: '0201234-56.2025.8.06.0001', cadenciaDias: 15 } }).item.id;
    A('andamento_save', { item: { casoId: casoCobranca, data: dia(-30), termo: 'Distribuído por sorteio', titulo: 'Ação apresentada à Justiça', explicacao: 'Entramos com a ação de cobrança. Ela foi enviada para uma das varas cíveis de Fortaleza.', proximoPasso: 'Aguardar o juiz mandar avisar a outra parte.', visivel: true } });
    t = post({ action: 'client_login', email: ACESSOS_DEMO.mensalista.email, password: r.senhaTemporaria }).token;
    t = post({ action: 'client_senha', token: t, atual: r.senhaTemporaria, nova: ACESSOS_DEMO.mensalista.senha }).token;
    const C = (action, b) => post(Object.assign({ action: action, token: t }, b || {}));
    C('client_demanda_nova', { item: { titulo: 'Revisar contrato com a nova fornecedora de concreto', descricao: 'Precisamos assinar até sexta.', prioridade: 'Alta', prazo: dia(3) } });
    C('client_demanda_nova', { item: { titulo: 'Notificar inquilino da sala 2 sobre atraso', prioridade: 'Média' } });
    const d3 = C('client_demanda_nova', { item: { titulo: 'Parecer sobre banco de horas da equipe de obra', prioridade: 'Baixa' } }).item;
    const d4 = C('client_demanda_nova', { item: { titulo: 'Consulta sobre distrato de unidade', prioridade: 'Média', casoId: '' } }).item;
    A('demanda_save', { item: { id: d3.id, status: 'Em andamento', resposta: 'Já estamos analisando as convenções coletivas.' } });
    A('demanda_save', { item: { id: d4.id, status: 'Concluída', resposta: 'Parecer enviado em Documentos.' } });
    const PIX = '00020126360014br.gov.bcb.pix0114+5585999990000520400005303986540530005802BR5925ESCRITORIO DE EXEMPLO6009FORTALEZA62070503***6304ABCD';
    let cb = A('cobranca_manual_salvar', { item: { clienteId: emp, tipo: 'mensal', valor: '3000', vencimento: dia(-25), descricao: 'Honorários mensais (mês passado)', pixCopiaECola: PIX } }).item;
    A('cobranca_manual_baixa', { id: cb.id, pagoEm: dia(-24) });
    A('cobranca_manual_salvar', { item: { clienteId: emp, tipo: 'mensal', valor: '3000', vencimento: dia(5), descricao: 'Honorários mensais (este mês)', pixCopiaECola: PIX, linhaDigitavel: '00190.00009 01149.718601 68524.522114 6 75860000300000' } });
  }

  raiz.semearDemo = semearDemo;
  raiz.ACESSOS_DEMO = ACESSOS_DEMO;
  if (typeof module !== 'undefined' && module.exports) module.exports = { semearDemo: semearDemo, ACESSOS_DEMO: ACESSOS_DEMO };
})(typeof window !== 'undefined' ? window : globalThis);
