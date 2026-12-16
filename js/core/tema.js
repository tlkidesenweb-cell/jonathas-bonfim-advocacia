/*
 * Aplica as cores e fontes escolhidas no painel (Aparência).
 * Os direitos são da Antero Consultoria e Registro de Marcas.
 */
window.Tema = (() => {
  const FONTES = ['Cormorant Garamond', 'Playfair Display', 'Libre Baskerville', 'Lora', 'EB Garamond', 'Montserrat', 'Inter', 'Lato', 'Open Sans', 'Raleway', 'Source Sans 3'];
  // Fontes que as páginas já carregam no <link> do HTML; só outras escolhas no painel geram um pedido a mais.
  const PADRAO = { titulos: 'Libre Baskerville', texto: 'Source Sans 3' };
  // O Google Fonts recusa o pedido inteiro se um peso não existe; estas famílias não têm 500 e 600.
  const PESOS = { 'Libre Baskerville': '0,400;0,700;1,400', Lato: '0,400;0,700;1,400' };
  const cor = (c, padrao) => (/^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : padrao);
  function carregarFontes(lista) {
    const usadas = lista.filter((f) => FONTES.indexOf(f) !== -1 && f !== PADRAO.titulos && f !== PADRAO.texto);
    if (!usadas.length || document.getElementById('fontes-tema')) return;
    const fam = usadas.map((f) => 'family=' + f.replace(/ /g, '+') + ':ital,wght@' + (PESOS[f] || '0,400;0,500;0,600;0,700;1,400')).join('&');
    const l = document.createElement('link');
    l.id = 'fontes-tema'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?' + fam + '&display=swap';
    document.head.appendChild(l);
  }
  function aplicar(ap) {
    ap = ap || {};
    const r = document.documentElement.style;
    r.setProperty('--primaria', cor(ap.corPrimaria, '#0D0C2E'));
    r.setProperty('--secundaria', cor(ap.corSecundaria, '#011548'));
    r.setProperty('--destaque', cor(ap.corDestaque, '#005A65'));
    r.setProperty('--clara', cor(ap.corClara, '#F3F4F7'));
    const ft = FONTES.indexOf(ap.fonteTitulos) !== -1 ? ap.fonteTitulos : PADRAO.titulos;
    const fx = FONTES.indexOf(ap.fonteTexto) !== -1 ? ap.fonteTexto : PADRAO.texto;
    r.setProperty('--fonte-titulos', "'" + ft + "', Georgia, serif");
    r.setProperty('--fonte-texto', "'" + fx + "', system-ui, sans-serif");
    carregarFontes([ft, fx]);
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', cor(ap.corPrimaria, '#0D0C2E'));
  }
  return { aplicar, FONTES };
})();
