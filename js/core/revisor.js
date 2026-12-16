/* Revisor Ético: confere textos de publicidade contra o Provimento 205/2021 do CFOAB
 * e o Código de Ética e Disciplina da OAB (arts. 39 a 47).
 * O mesmo arquivo roda no navegador (painel) e no servidor (Apps Script), então a regra é uma só.
 * A ferramenta ajuda a cumprir; a decisão final e a responsabilidade são do advogado (Prov. 205, art. 1º, §1º).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
var Revisor = (function () {
  var BLOQUEIO = 'bloqueio';
  var ATENCAO = 'atencao';

  // Cada regra procura no texto sem acentos e em minúsculas. "excecao" é testada ao redor do trecho.
  var REGRAS = [
    {
      id: 'promessa', nivel: BLOQUEIO, titulo: 'Promessa de resultado',
      base: 'Prov. 205/2021, art. 6º',
      re: /\b(garantimos|garantido|garantida|garantia de (resultado|sucesso|vitoria|exito|ganho)|causa ganha|vitoria (certa|garantida)|100 ?%|sucesso (garantido|certo|absoluto)|resultado (garantido|certo|assegurado)|(voce|vc) (vai|ira) (ganhar|receber)|ganhe (sua|a|o) (acao|causa|indenizacao|processo)|receba (sua|a|ate) indenizac\w*|sem (nenhum )?risco|asseguramos (o|a) (resultado|vitoria|ganho))/g,
      explicacao: 'A publicidade não pode prometer resultado nem passar a ideia de causa ganha.',
      sugestao: 'Descreva o serviço e o que o cliente pode esperar do atendimento, sem falar em resultado.'
    },
    {
      id: 'honorarios', nivel: BLOQUEIO, titulo: 'Honorários, preço, desconto ou gratuidade',
      base: 'Prov. 205/2021, art. 3º, I, e anexo',
      re: /\b(gratis|gratuit[ao]s?|sem custo|custo zero|de graca|desconto|promoc(ao|oes|ional)|parcelamos|parcele|parcelad[ao]|a partir de r\$|r\$ ?\d|honorarios (acessiveis|baratos|a partir|reduzidos|baixos|justos)|preco(s)? (justo|baixo|acessivel|imbativel|especial)|so paga (se|quando) ganhar|so cobra(mos)? (se|quando) ganhar|pague (so|somente|apenas) (se|quando|no final)|sem honorarios)/g,
      excecao: /(justica gratuita|gratuidade d[ae] justica|judiciaria gratuita|defensoria|inss|sus\b|cartorio|para o (empregado|trabalhador|consumidor|segurado)|por lei|e gratuito por lei)/,
      explicacao: 'Falar em valores, formas de pagamento, gratuidade ou descontos para atrair cliente é vedado.',
      sugestao: 'Retire a menção a valor ou gratuidade. Honorários são tratados só com quem pediu proposta.'
    },
    {
      id: 'engrandecimento', nivel: BLOQUEIO, titulo: 'Autoengrandecimento',
      base: 'Prov. 205/2021, art. 3º, IV; CED, art. 39',
      re: /\b(melhor(es)? (escritorio|advogad\w*|banca|equipe|atendimento|servico)|(o|os|a|as) melhor(es)? (do|da|de) (brasil|ceara|fortaleza|nordeste|regiao|cidade|estado|pais|mercado)|numero (1|um)\b|n[o°º] ?1\b|lider(es)? (em|no|na|de mercado|absolut\w*)|referencia (em|no|na|nacional|regional)|mais (experiente|renomad\w*|premiad\w*|respeitad\w*|conceituad\w*|reconhecid\w*)|imbativel|incomparavel|sem igual|inigualavel|excelencia (comprovada|reconhecida)|maior(es)? escritorio\w*|os maiores)/g,
      explicacao: 'Expressões que exaltam o escritório ou o advogado não são permitidas.',
      sugestao: 'Troque por informação objetiva e verificável: áreas, formação, forma de atendimento.'
    },
    {
      id: 'comparacao', nivel: BLOQUEIO, titulo: 'Comparação com colegas',
      base: 'Prov. 205/2021, art. 3º, IV; CED, art. 43',
      re: /\b((melhor|mais \w+) (do )?que (outros|os demais|qualquer|a concorrencia)|diferente de outros (escritorios|advogados)|ao contrario de outros (escritorios|advogados)|concorrent\w*)/g,
      explicacao: 'A publicidade não pode se comparar com outros advogados ou escritórios.',
      sugestao: 'Fale só do próprio trabalho, sem referência a colegas.'
    },
    {
      id: 'captacao', nivel: BLOQUEIO, titulo: 'Chamada para contratar ou linguagem de venda',
      base: 'Prov. 205/2021, arts. 3º e 4º; CED, art. 39',
      re: /\b(ligue (ja|agora)|contrate (ja|agora|hoje|nossos|o escritorio|um advogado agora)|nao perca (tempo|essa|esta|seu direito|seus direitos)|ultimas vagas|vagas limitadas|aproveite|chame (ja|agora) no whats\w*|fale (ja|agora) com|clique (aqui )?e (garanta|contrate|receba)|oferta|imperdivel|so hoje|tempo limitado|corra)/g,
      explicacao: 'A publicidade é informativa. Chamadas de venda configuram captação de clientela.',
      sugestao: 'Use convites neutros, como "Fale conosco" ou "Iniciar atendimento".'
    },
    {
      id: 'resultado', nivel: BLOQUEIO, titulo: 'Caso concreto ou resultado obtido',
      base: 'Prov. 205/2021, arts. 4º e 6º',
      re: /\b(ganhamos|vencemos|conseguimos (a|uma|o|que|reverter|anular|liberar|recuperar)|obtivemos (a|uma|o) (vitoria|sentenca|decisao|liminar|indenizacao|acordo)|sentenca favoravel|nosso cliente (recebeu|ganhou|conseguiu|obteve)|cliente (recebeu|ganhou|conseguiu|obteve)|indenizacao de r\$|recuperamos|ja conseguimos|casos ganhos|causas ganhas|acoes ganhas|\d+ ?(mil )?(casos|processos|acoes|causas) (ganh|vencid))/g,
      explicacao: 'Não é permitido divulgar resultados obtidos nem usar caso concreto para oferecer serviço.',
      sugestao: 'Explique o direito em tese, sem citar casos do escritório.'
    },
    {
      id: 'clientes', nivel: BLOQUEIO, titulo: 'Lista ou nome de clientes',
      base: 'CED, art. 42, IV; sigilo (CED, arts. 35 e 36)',
      re: /\b(nossos clientes (sao|incluem)|clientes como|entre nossos clientes|carteira de clientes (inclui|conta)|atendemos (empresas como|a empresa|o banco|grandes empresas como|marcas como))/g,
      explicacao: 'Divulgar lista de clientes ou de demandas é vedado.',
      sugestao: 'Retire nomes de clientes. Descreva os setores atendidos de forma genérica, se necessário.'
    },
    {
      id: 'simbolos', nivel: BLOQUEIO, titulo: 'Símbolo ou aval da OAB',
      base: 'Prov. 205/2021, art. 5º, §2º',
      re: /\b(selo (oficial )?da oab|logo(tipo|marca)? da oab|brasao da (oab|republica)|aprovado pela oab|certificado pela oab|recomendado pela oab|credenciado (pela|na) oab|indicado pela oab)/g,
      explicacao: 'É vedado usar símbolos oficiais da OAB ou sugerir aval da Ordem.',
      sugestao: 'Informe apenas o número de inscrição na OAB.'
    },
    {
      id: 'mercantil', nivel: BLOQUEIO, titulo: 'Mercantilização',
      base: 'CED, art. 39; Prov. 205/2021, art. 4º',
      re: /\b(pacote(s)? (de servicos|juridico\w*|completo)|combo|plano (basico|premium|gold|ouro|prata|vip)|cashback|brinde(s)?|sorteio|cupom)/g,
      explicacao: 'A advocacia não pode ser oferecida como mercadoria.',
      sugestao: 'Descreva o serviço sem formato de oferta comercial.'
    },
    {
      id: 'litigar', nivel: BLOQUEIO, titulo: 'Incentivo a processar',
      base: 'CED, art. 41',
      re: /\b(processe (ja|agora|seu|sua|o|a)|entre (ja|agora) na justica|voce pode estar perdendo dinheiro|seu dinheiro de volta|nao deixe barato|va a forra|voce tem direito a receber)/g,
      explicacao: 'O conteúdo não pode estimular o leitor a entrar na Justiça.',
      sugestao: 'Explique o direito de forma neutra e diga que cada caso precisa ser analisado.'
    },
    {
      id: 'sigilo', nivel: BLOQUEIO, titulo: 'Dado de processo ou de pessoa',
      base: 'CED, arts. 35 e 36; LGPD',
      re: /(\b\d{7}-?\d{2}\.?\d{4}\.?\d\.?\d{2}\.?\d{4}\b|\b\d{3}\.\d{3}\.\d{3}-\d{2}\b|\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b)/g,
      explicacao: 'Número de processo, CPF ou CNPJ em conteúdo público pode expor cliente e quebrar o sigilo.',
      sugestao: 'Retire o número. Conteúdo público fala do direito em tese.'
    },
    {
      id: 'ostentacao', nivel: BLOQUEIO, titulo: 'Ostentação',
      base: 'Prov. 205/2021, art. 6º, parágrafo único',
      re: /\b(ferrari|porsche|lamborghini|carro importado|iate|jatinho|hotel de luxo|resort de luxo|mansao|vida de luxo)/g,
      explicacao: 'É vedado ostentar bens, viagens ou consumo.',
      sugestao: 'Retire a referência.'
    },
    {
      id: 'especialista', nivel: ATENCAO, titulo: 'Especialidade',
      base: 'Prov. 205/2021, art. 3º, III',
      re: /\b(especialist\w*|especializad\w*|especialidade\w*)/g,
      explicacao: 'Só se pode anunciar especialidade com título certificado ou notória especialização.',
      sugestao: 'Confirme o título e anexe o certificado no cadastro do advogado (dossiê).'
    },
    {
      id: 'superlativo', nivel: ATENCAO, titulo: 'Palavra de exaltação',
      base: 'Prov. 205/2021, art. 3º, IV',
      re: /\b(o melhor|a melhor|os melhores|as melhores|unico no|unica no|exclusiv\w*|top|elite|renomad\w*|premiad\w*|famos[ao]s?|de sucesso|consagrad\w*|altamente qualificad\w*)\b/g,
      explicacao: 'Confira se a palavra exalta o escritório. Em frase neutra ela pode ser aceitável.',
      sugestao: 'Prefira termos objetivos.'
    },
    {
      id: 'estrutura', nivel: ATENCAO, titulo: 'Estrutura física do escritório',
      base: 'Prov. 205/2021, art. 6º',
      re: /\b(amplo escritorio|escritorio amplo|estrutura (moderna|completa|de ponta|robusta)|instalacoes (modernas|amplas|luxuosas|sofisticadas)|salas? de reuni(ao|oes) (ampla|moderna)s?|estacionamento proprio)/g,
      explicacao: 'Em publicidade ativa (anúncio, post impulsionado) não se informa o tamanho ou a estrutura do escritório.',
      sugestao: 'No site, prefira só o endereço e o horário.'
    },
    {
      id: 'medo', nivel: ATENCAO, titulo: 'Urgência ou medo',
      base: 'CED, arts. 39 e 41',
      re: /\b(antes que seja tarde|prazo acabando|perca seus direitos|voce pode perder tudo|nao espere mais)/g,
      explicacao: 'Linguagem de urgência ou medo tende a ser lida como captação.',
      sugestao: 'Informe o prazo legal de forma neutra, quando for o caso.'
    },
    {
      id: 'depoimento', nivel: ATENCAO, titulo: 'Depoimento de cliente',
      base: 'Prov. 205/2021, arts. 3º e 6º',
      re: /\b(depoimentos?|o que (nossos )?clientes dizem|clientes satisfeitos|avaliac(ao|oes) de clientes)/g,
      explicacao: 'Depoimento publicado pelo escritório costuma ser visto como autopromoção ou resultado.',
      sugestao: 'Deixe as avaliações no perfil do Google, escritas pelo próprio cliente.'
    },
    {
      id: 'numeros', nivel: ATENCAO, titulo: 'Números do escritório',
      base: 'Prov. 205/2021, art. 1º, §2º',
      re: /\b(mais de \d+|\d+ ?(mil )?(clientes|casos|processos|acoes) (atendid|resolvid|patrocinad))/g,
      explicacao: 'Todo número divulgado precisa ser comprovável se a OAB pedir.',
      sugestao: 'Anexe a prova no dossiê ou retire o número.'
    },
    {
      id: 'outra_atividade', nivel: ATENCAO, titulo: 'Outra atividade junto com a advocacia',
      base: 'Prov. 205/2021, art. 8º; CED, art. 40, IV',
      re: /\b(contabilidade|escritorio contabil|imobiliaria|corretagem|despachante|corretora de seguros|assessoria contabil)\b/g,
      explicacao: 'A advocacia não pode ser divulgada junto com outra atividade (exceto magistério).',
      sugestao: 'Se o texto só explica um tema, tudo bem. Se oferece os dois serviços, separe.'
    }
  ];

  // Regras que só valem para artigos e perguntas frequentes (conteúdo publicado na mídia).
  var REGRAS_ARTIGO = [
    {
      id: 'contato_artigo', nivel: ATENCAO, titulo: 'Telefone ou endereço em artigo',
      base: 'CED, art. 40, V',
      re: /(\(?\b\d{2}\)?\s?9?\d{4}[-\s]?\d{4}\b|whats\w*|rua [a-z]|avenida [a-z]|av\. [a-z])/g,
      explicacao: 'Em artigos e colunas não se informa telefone nem endereço. E-mail e site são permitidos.',
      sugestao: 'Retire o telefone ou endereço do texto do artigo.'
    }
  ];

  function normalizar(texto) {
    // Remove acentos caractere a caractere, para o trecho achado apontar a mesma posição no original.
    var s = String(texto || '');
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var c = s.charAt(i);
      var n = c.normalize ? c.normalize('NFD').replace(/[̀-ͯ]/g, '') : c;
      out += (n.length === 1 ? n : c).toLowerCase();
    }
    return out;
  }

  function analisar(texto, opcoes) {
    var tipo = (opcoes && opcoes.tipo) || '';
    var original = String(texto || '');
    var norm = normalizar(original);
    var regras = REGRAS.concat(tipo === 'artigo' || tipo === 'faq' ? REGRAS_ARTIGO : []);
    var achados = [];
    regras.forEach(function (r) {
      var re = new RegExp(r.re.source, 'g');
      var m;
      var vistos = 0;
      while ((m = re.exec(norm)) !== null && vistos < 5) {
        if (m[0] === '') { re.lastIndex++; continue; }
        var ini = m.index;
        var fim = ini + m[0].length;
        if (r.excecao) {
          var janela = norm.slice(Math.max(0, ini - 30), Math.min(norm.length, fim + 30));
          if (r.excecao.test(janela)) continue;
        }
        vistos++;
        achados.push({
          regra: r.id, nivel: r.nivel, titulo: r.titulo, base: r.base,
          explicacao: r.explicacao, sugestao: r.sugestao,
          trecho: original.slice(ini, fim), inicio: ini, fim: fim
        });
      }
    });
    achados.sort(function (a, b) { return a.inicio - b.inicio; });
    var bloqueios = achados.filter(function (a) { return a.nivel === BLOQUEIO; }).length;
    return {
      achados: achados,
      bloqueios: bloqueios,
      atencoes: achados.length - bloqueios,
      situacao: bloqueios ? 'bloqueado' : (achados.length ? 'atencao' : 'livre')
    };
  }

  // Junta vários campos de um cadastro num texto só, guardando de qual campo veio cada achado.
  function analisarCampos(campos, opcoes) {
    var todos = [];
    Object.keys(campos || {}).forEach(function (nome) {
      var r = analisar(campos[nome], opcoes);
      r.achados.forEach(function (a) { a.campo = nome; todos.push(a); });
    });
    var bloqueios = todos.filter(function (a) { return a.nivel === BLOQUEIO; }).length;
    return {
      achados: todos, bloqueios: bloqueios, atencoes: todos.length - bloqueios,
      situacao: bloqueios ? 'bloqueado' : (todos.length ? 'atencao' : 'livre')
    };
  }

  function listarRegras() {
    return REGRAS.concat(REGRAS_ARTIGO).map(function (r) {
      return { id: r.id, nivel: r.nivel, titulo: r.titulo, base: r.base, explicacao: r.explicacao };
    });
  }

  return { analisar: analisar, analisarCampos: analisarCampos, listarRegras: listarRegras, normalizar: normalizar, BLOQUEIO: BLOQUEIO, ATENCAO: ATENCAO };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = Revisor;
