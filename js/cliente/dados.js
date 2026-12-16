/*
 * Área do cliente > Meus dados: dados de cadastro, troca de senha e cópia dos dados (LGPD).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
(() => {
  const { h, icone, campo, toast, erro, ocupado, baixarJSON, telefoneBR, reais } = UI;
  const { estado, chamar, guardarToken } = AreaCliente;

  function telaDados() {
    const c = estado.d.cliente || {};
    const form = h('form', null,
      campo('Senha atual', h('input', { type: 'password', name: 'atual', required: true, autocomplete: 'current-password' })),
      campo('Nova senha', h('input', { type: 'password', name: 'nova', required: true, minlength: 8, autocomplete: 'new-password' }), 'Pelo menos 8 caracteres, com letras e números.'),
      h('button', { type: 'submit', class: 'btn btn-primario btn-pequeno' }, 'Trocar senha'));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      await ocupado(form.querySelector('button'), async () => {
        try { const r = await chamar('client_senha', { atual: form.elements.atual.value, nova: form.elements.nova.value }); guardarToken(r.token); form.reset(); toast('Senha trocada.', 'ok'); } catch (e) { erro(e); }
      });
    });
    return [
      h('div', { class: 'bloco' }, h('h3', null, 'Seus dados'),
        h('p', null, h('strong', null, c.nome)), h('p', { class: 'meta' }, [c.email, telefoneBR(c.telefone)].filter(Boolean).join(' · ')),
        c.mensalista ? h('p', { class: 'meta' }, 'Plano mensal' + (c.valorMensal ? ': ' + reais(c.valorMensal) : '') + (c.diaVencimento ? ', vencimento todo dia ' + c.diaVencimento : '') + '.') : null,
        h('p', { class: 'meta', style: { fontSize: '.85rem' } }, 'Para corrigir algum dado, fale com o escritório.')),
      h('div', { class: 'bloco' }, h('h3', null, 'Trocar senha'), form),
      h('div', { class: 'bloco' }, h('h3', null, 'Cópia dos seus dados (LGPD)'),
        h('p', { class: 'meta' }, 'Baixe uma cópia de tudo o que o escritório guarda sobre você nesta área. Para pedir correção ou exclusão, fale com o escritório.'),
        h('button', { type: 'button', class: 'btn btn-claro btn-pequeno', onclick: (ev) => ocupado(ev.currentTarget, async () => {
          try { const r = await chamar('client_meus_dados'); baixarJSON(r, 'meus-dados.json'); } catch (e) { erro(e); }
        }) }, icone('baixar'), 'Baixar meus dados'))
    ];
  }

  AreaCliente.registrar('dados', telaDados);
})();
