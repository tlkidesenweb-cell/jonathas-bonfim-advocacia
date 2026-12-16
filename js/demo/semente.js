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
    r = A('cliente_save', { item: { nome: 'Construtora Exemplo Ltda', email: ACESSOS_DEMO.mensalista.email, telefone: '85988882222', documento: '', mensalista: true, valorMensal: '3000', diaVencimento: 10 } });
    const emp = r.item.id;
    const casoEmp = A('caso_save', { item: { clienteId: emp, titulo: 'Defesa em auto de infração (ICMS)', area: 'Tributário', numero: '', cadenciaDias: 15 } }).item.id;
    A('andamento_save', { item: { casoId: casoEmp, data: dia(-5), termo: 'Impugnação', titulo: 'Defesa apresentada', explicacao: 'Apresentamos a defesa administrativa dentro do prazo.', proximoPasso: 'Aguardar o julgamento em primeira instância.', visivel: true } });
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
