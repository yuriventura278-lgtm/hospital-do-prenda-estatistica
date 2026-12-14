// ── ZELO — Diagnósticos escritos sempre da mesma forma ──
// Em todas as páginas com diagnósticos:
//   • Maiúsculas/minúsculas, espaços e acentos: guarda-se sempre a forma normal
//     ("MALARIA", "malária " → "Malária").
//   • Abreviaturas por extenso ("HTA" → "Hipertensão arterial",
//     "DM2" → "Diabetes mellitus tipo 2", "AVC" → "Acidente vascular cerebral").
//   • Erros de escrita corrigidos ("pneumunia" → "Pneumonia",
//     "insuficiencia renal cronica" → "Insuficiência renal crónica").
//   • Sem duplicação: ZeloDiag.chave() é igual para todas as formas do mesmo
//     diagnóstico; ZeloDiag.unificar() junta contagens repetidas.
// Vocabulário: lista dos diagnósticos mais comuns no hospital (grafia de
// Angola) + catálogo CID-10 completo (zelo_cid10.js, quando carregado) +
// opções da própria página.
// Liga-se sozinho aos campos de diagnóstico: ao sair do campo (change) o
// valor é corrigido antes de a página o guardar.
(function () {
  'use strict';
  if (window.ZeloDiag) return;

  // ── Diagnósticos comuns (forma oficial usada no hospital) ──
  var COMUNS = [
    'Malária', 'Malária grave', 'Malária cerebral', 'Malária não complicada', 'Febre tifóide', 'Cólera', 'Sarampo', 'Tétano', 'Raiva', 'Meningite', 'Meningite bacteriana', 'Sépsis', 'Choque séptico',
    'Tuberculose', 'Tuberculose pulmonar', 'Tuberculose extrapulmonar', 'Infecção por VIH', 'SIDA', 'Hepatite B', 'Hepatite C', 'Hepatite viral', 'Sífilis', 'Infecção sexualmente transmissível',
    'Hipertensão arterial', 'Crise hipertensiva', 'Emergência hipertensiva', 'Cardiopatia hipertensiva', 'Insuficiência cardíaca', 'Insuficiência cardíaca congestiva', 'Enfarte agudo do miocárdio', 'Angina de peito', 'Fibrilhação auricular', 'Edema agudo do pulmão', 'Cardiomiopatia dilatada', 'Valvulopatia', 'Pericardite',
    'Acidente vascular cerebral', 'Acidente vascular cerebral isquémico', 'Acidente vascular cerebral hemorrágico', 'Acidente isquémico transitório', 'Epilepsia', 'Estado de mal epiléptico', 'Convulsões', 'Convulsão febril', 'Cefaleia', 'Enxaqueca', 'Neuropatia periférica', 'Hidrocefalia', 'Traumatismo cranioencefálico', 'Traumatismo vertebro-medular', 'Doença de Parkinson', 'Demência',
    'Diabetes mellitus', 'Diabetes mellitus tipo 1', 'Diabetes mellitus tipo 2', 'Diabetes gestacional', 'Cetoacidose diabética', 'Estado hiperglicémico hiperosmolar', 'Hipoglicemia', 'Pé diabético', 'Hipotiroidismo', 'Hipertiroidismo', 'Bócio', 'Obesidade', 'Desnutrição', 'Desnutrição aguda grave', 'Desidratação', 'Dislipidemia', 'Gota',
    'Pneumonia', 'Broncopneumonia', 'Pneumonia adquirida na comunidade', 'Bronquiolite', 'Bronquite aguda', 'Asma brônquica', 'Crise asmática', 'Doença pulmonar obstrutiva crónica', 'Derrame pleural', 'Pneumotórax', 'Tromboembolismo pulmonar', 'Insuficiência respiratória aguda', 'Síndrome de dificuldade respiratória aguda', 'Infecção respiratória aguda', 'Amigdalite', 'Faringite', 'Sinusite', 'Otite média', 'Rinite alérgica', 'COVID-19', 'Gripe',
    'Gastroenterite aguda', 'Doença diarreica aguda', 'Diarreia', 'Disenteria', 'Gastrite', 'Gastrite aguda', 'Doença ulcerosa péptica', 'Úlcera péptica', 'Doença do refluxo gastroesofágico', 'Dispepsia', 'Hemorragia digestiva alta', 'Hemorragia digestiva baixa', 'Abdómen agudo', 'Apendicite aguda', 'Peritonite', 'Oclusão intestinal', 'Hérnia inguinal', 'Hérnia umbilical', 'Hérnia estrangulada', 'Colecistite aguda', 'Litíase biliar', 'Pancreatite aguda', 'Cirrose hepática', 'Abcesso hepático', 'Hemorroidas', 'Parasitose intestinal', 'Obstipação',
    'Insuficiência renal aguda', 'Insuficiência renal crónica', 'Doença renal crónica', 'Lesão renal aguda', 'Síndrome nefrótico', 'Glomerulonefrite', 'Infecção do trato urinário', 'Pielonefrite', 'Litíase renal', 'Cólica renal', 'Retenção urinária', 'Hiperplasia benigna da próstata',
    'Anemia', 'Anemia grave', 'Anemia falciforme', 'Crise vaso-oclusiva', 'Anemia ferropénica', 'Trombocitopenia', 'Leucemia', 'Linfoma',
    'Cancro da mama', 'Cancro do colo do útero', 'Cancro da próstata', 'Cancro do fígado', 'Cancro do estômago', 'Sarcoma de Kaposi', 'Tumor cerebral',
    'Politraumatismo', 'Traumatismo', 'Fractura', 'Fractura do fémur', 'Fractura da tíbia', 'Fractura do rádio', 'Fractura do úmero', 'Fractura exposta', 'Luxação', 'Entorse', 'Ferida', 'Ferida por arma branca', 'Ferida por arma de fogo', 'Queimadura', 'Mordedura de cão', 'Mordedura de cobra', 'Intoxicação', 'Intoxicação alimentar', 'Intoxicação por organofosforados', 'Afogamento',
    'Osteomielite', 'Artrite séptica', 'Artrite reumatóide', 'Artrose', 'Lombalgia', 'Lúpus eritematoso sistémico', 'Celulite', 'Abcesso', 'Piomiosite', 'Erisipela', 'Escabiose', 'Dermatite', 'Micose', 'Úlcera de pressão',
    'Pré-eclâmpsia', 'Eclâmpsia', 'Aborto', 'Ameaça de aborto', 'Gravidez ectópica', 'Hemorragia pós-parto', 'Doença inflamatória pélvica', 'Mioma uterino', 'Quisto do ovário',
    'Conjuntivite', 'Catarata', 'Glaucoma', 'Icterícia', 'Icterícia neonatal', 'Prematuridade', 'Asfixia perinatal', 'Sépsis neonatal',
    'Depressão', 'Ansiedade', 'Perturbação de ansiedade', 'Psicose', 'Esquizofrenia', 'Perturbação bipolar', 'Dependência de álcool', 'Abuso de substâncias', 'Insónia',
    'Febre', 'Síndrome febril', 'Dor abdominal', 'Dor torácica', 'Choque', 'Choque hipovolémico', 'Paragem cardiorrespiratória', 'Coma'
  ];
  // ── Abreviaturas → por extenso. 2 letras só contam se escritas em maiúsculas. ──
  var ABREV = {
    'hta': 'Hipertensão arterial', 'avc': 'Acidente vascular cerebral', 'avci': 'Acidente vascular cerebral isquémico', 'avch': 'Acidente vascular cerebral hemorrágico', 'ait': 'Acidente isquémico transitório',
    'dm': 'Diabetes mellitus', 'dm1': 'Diabetes mellitus tipo 1', 'dm2': 'Diabetes mellitus tipo 2', 'dmi': 'Diabetes mellitus tipo 1', 'dmii': 'Diabetes mellitus tipo 2', 'dmid': 'Diabetes mellitus tipo 1', 'dmnid': 'Diabetes mellitus tipo 2',
    'tb': 'Tuberculose', 'tbp': 'Tuberculose pulmonar', 'tp': 'Tuberculose pulmonar', 'vih': 'Infecção por VIH', 'hiv': 'Infecção por VIH', 'sida': 'SIDA', 'aids': 'SIDA',
    'icc': 'Insuficiência cardíaca congestiva', 'irc': 'Insuficiência renal crónica', 'drc': 'Doença renal crónica', 'ira': 'Insuficiência renal aguda', 'lra': 'Lesão renal aguda', 'irpa': 'Insuficiência respiratória aguda', 'sdra': 'Síndrome de dificuldade respiratória aguda',
    'itu': 'Infecção do trato urinário', 'ivu': 'Infecção do trato urinário', 'gea': 'Gastroenterite aguda', 'dda': 'Doença diarreica aguda', 'pnm': 'Pneumonia', 'pac': 'Pneumonia adquirida na comunidade', 'bcp': 'Broncopneumonia', 'bpn': 'Broncopneumonia', 'ira s': 'Infecção respiratória aguda',
    'dpoc': 'Doença pulmonar obstrutiva crónica', 'eap': 'Edema agudo do pulmão', 'tce': 'Traumatismo cranioencefálico', 'tvm': 'Traumatismo vertebro-medular', 'tep': 'Tromboembolismo pulmonar', 'tvp': 'Trombose venosa profunda',
    'iam': 'Enfarte agudo do miocárdio', 'eam': 'Enfarte agudo do miocárdio', 'fa': 'Fibrilhação auricular', 'cad': 'Cetoacidose diabética', 'ehh': 'Estado hiperglicémico hiperosmolar',
    'hda': 'Hemorragia digestiva alta', 'hdb': 'Hemorragia digestiva baixa', 'dup': 'Doença ulcerosa péptica', 'drge': 'Doença do refluxo gastroesofágico', 'les': 'Lúpus eritematoso sistémico', 'ar': 'Artrite reumatóide',
    'its': 'Infecção sexualmente transmissível', 'ist': 'Infecção sexualmente transmissível', 'dip': 'Doença inflamatória pélvica', 'hbp': 'Hiperplasia benigna da próstata', 'hpb': 'Hiperplasia benigna da próstata',
    'ca': 'Cancro', 'fx': 'Fractura', 'pcr': 'Paragem cardiorrespiratória', 'ptx': 'Pneumotórax', 'ira resp': 'Infecção respiratória aguda', 'pol trauma': 'Politraumatismo', 'politrauma': 'Politraumatismo',
    'faf': 'Ferida por arma de fogo', 'fab': 'Ferida por arma branca', 'dnm': 'Desnutrição', 'dag': 'Desnutrição aguda grave', 'mag': 'Desnutrição aguda grave', 'svo': 'Crise vaso-oclusiva', 'cvo': 'Crise vaso-oclusiva', 'af': 'Anemia falciforme'
  };
  // Sinónimos e formas populares → forma oficial.
  var SINONIMOS = {
    'paludismo': 'Malária', 'malaria': 'Malária', 'tensao alta': 'Hipertensão arterial', 'hipertensao': 'Hipertensão arterial', 'diabetes': 'Diabetes mellitus', 'diabete': 'Diabetes mellitus',
    'drepanocitose': 'Anemia falciforme', 'covid 19': 'COVID-19', 'covid19': 'COVID-19', 'tuberculose pulmonar bacilifera': 'Tuberculose pulmonar', 'infarto agudo do miocardio': 'Enfarte agudo do miocárdio', 'derrame cerebral': 'Acidente vascular cerebral',
    'trombose cerebral': 'Acidente vascular cerebral isquémico', 'febre tifoide': 'Febre tifóide', 'tifoide': 'Febre tifóide', 'gastro enterite': 'Gastroenterite aguda', 'gastroenterite': 'Gastroenterite aguda',
    'sepsis': 'Sépsis', 'sepse': 'Sépsis', 'septicemia': 'Sépsis', 'politraumatizado': 'Politraumatismo', 'infeccao urinaria': 'Infecção do trato urinário', 'infeccao do tracto urinario': 'Infecção do trato urinário',
    'abdomen agudo': 'Abdómen agudo', 'anemia severa': 'Anemia grave', 'malaria severa': 'Malária grave', 'hiv sida': 'Infecção por VIH', 'vih sida': 'Infecção por VIH', 'asma': 'Asma brônquica'
  };
  var MAIUSC = { vih: 'VIH', sida: 'SIDA', hiv: 'VIH', 'covid-19': 'COVID-19', covid: 'COVID-19', hpv: 'HPV', cid: 'CID', hellp: 'HELLP', rh: 'Rh', abo: 'ABO' };
  var ROMANOS = /^(i|ii|iii|iv|v|vi|vii|viii|ix|x)$/i;
  var LIGA = { de: 1, do: 1, da: 1, dos: 1, das: 1, e: 1, em: 1, por: 1, com: 1, sem: 1, a: 1, o: 1, na: 1, no: 1, nas: 1, nos: 1, ao: 1, aos: 1, para: 1 };

  function semAcentos(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  // Chave para comparar: sem acentos nem maiúsculas, e com as duas grafias iguais
  // (antes/depois do Acordo Ortográfico: fractura = fratura, infecção = infeção).
  // Memória dos resultados (as funções são puras): com um ano de registos o mesmo
  // diagnóstico era normalizado milhares de vezes a cada leitura — muito lento em PCs fracos.
  var memoChave = new Map();
  function chaveTexto(t) {
    var s = String(t == null ? '' : t), m = memoChave.get(s);
    if (m !== undefined) return m;
    if (memoChave.size > 20000) memoChave.clear();
    m = chaveTextoCalc(s); memoChave.set(s, m); return m;
  }
  function chaveTextoCalc(t) {
    return semAcentos(t).toLowerCase().replace(/(\w)-(?=\w)/g, '$1')
      .replace(/fractur/g, 'fratur').replace(/infecc/g, 'infec').replace(/afecc/g, 'afec').replace(/\btracto/g, 'trato').replace(/\bdirect/g, 'diret').replace(/\bactiv/g, 'ativ')
      .replace(/[^a-z0-9]+/g, ' ').trim();
  }
  function limparEspacos(t) { return String(t == null ? '' : t).replace(/[ \s]+/g, ' ').replace(/\s+([,.;:)])/g, '$1').replace(/^[\s,.;:\-–—]+|[\s,;:\-–—]+$/g, '').replace(/\.+$/, '').trim(); }
  // CID-10 do DATASUS (Brasil) → grafia de Angola.
  function grafiaAngola(t) {
    return String(t).replace(/fratur/gi, function (m) { return m[0] + 'ractur'; }).replace(/ô(?=[mn])/g, 'ó').replace(/ê(?=[mn])/g, 'é')
      .replace(/éia\b/g, 'eia').replace(/ü/g, 'u').replace(/Ü/g, 'U').replace(/\bInfarto\b/g, 'Enfarte').replace(/\binfarto\b/g, 'enfarte').replace(/\bSepse\b/g, 'Sépsis').replace(/\bsepse\b/g, 'sépsis');
  }
  // Distância de edição (com letras trocadas de lugar a contar como 1 erro).
  function lev(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    var pp = null, prev = [], cur, i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i]; var menor = i;
      for (j = 1; j <= b.length; j++) {
        var v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        if (pp && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, pp[j - 2] + 1);
        cur[j] = v; if (v < menor) menor = v;
      }
      if (menor > max) return max + 1;
      pp = prev; prev = cur;
    }
    return prev[b.length];
  }

  // ── Vocabulário: frases (chave → forma oficial) e palavras (chave → forma com acentos) ──
  var frases = {}, palavras = {}, freq = {}, cidPronto = false;
  function juntarFrase(f, prioridade) {
    var k = chaveTexto(f); if (!k) return;
    if (!frases[k] || prioridade > frases[k].p) frases[k] = { t: f, p: prioridade };
    f.split(/[^A-Za-zÀ-ÿ0-9-]+/).forEach(function (w) {
      if (w.length < 3 || /\d/.test(w)) return;
      var kw = chaveTexto(w), lw = w.toLowerCase();
      freq[kw] = (freq[kw] || 0) + (prioridade >= 2 ? 50 : 1);
      if (!palavras[kw] || prioridade > palavras[kw].p) palavras[kw] = { t: lw, p: prioridade };
    });
  }
  COMUNS.forEach(function (f) { juntarFrase(f, 3); });
  Object.keys(SINONIMOS).forEach(function (k) { if (!frases[k]) frases[k] = { t: SINONIMOS[k], p: 4 }; });
  function prepararCID() {
    if (cidPronto || !window.ZeloCID || !window.ZeloCID.lista) return;
    cidPronto = true;
    window.ZeloCID.lista().forEach(function (r) { juntarFrase(grafiaAngola(r[1]), 1); });
  }

  // Palavra mal escrita → palavra do vocabulário mais próxima (só palavras com 5+ letras).
  function corrigirPalavra(w) {
    var k = chaveTexto(w);
    if (!k || palavras[k] || k.length < 5 || /\d/.test(k)) return palavras[k] ? palavras[k].t : null;
    var max = k.length >= 11 ? 2 : 1, melhor = null, mf = -1, md = max + 1;
    // Só corrige para palavras dos diagnósticos comuns (o CID-10 serve para repor acentos):
    // evita trocar palavras certas por outras parecidas (discal → distal).
    Object.keys(palavras).forEach(function (c) {
      if (palavras[c].p < 3) return;
      if (c[0] !== k[0] && c[1] !== k[1]) return;
      if (Math.abs(c.length - k.length) > max) return;
      if (c.indexOf(k) === 0 || k.indexOf(c) === 0) return; // não troca por plural/derivado
      var d = lev(k, c, max);
      if (d <= max && (d < md || (d === md && (freq[c] || 0) > mf))) { md = d; mf = freq[c] || 0; melhor = c; }
    });
    return melhor ? palavras[melhor].t : null;
  }

  function capitalizar(t, original) {
    var orig = {}; String(original || '').split(/\s+/).forEach(function (w) { if (w.length >= 2 && w === w.toUpperCase() && /[A-Z]/.test(w)) orig[chaveTexto(w)] = w; });
    var ws = t.split(' ');
    return ws.map(function (w, i) {
      var k = chaveTexto(w), ant = i ? chaveTexto(ws[i - 1]) : '';
      if (MAIUSC[k]) return MAIUSC[k];
      if (ROMANOS.test(w) && i && /^(grau|tipo|estadio|estadio|classe|fase|nivel)$/.test(ant)) return w.toUpperCase();
      if (/^[a-z]$/i.test(w) && i && !LIGA[k]) return w.toUpperCase();          // Hepatite B, Vitamina D
      if (/\d/.test(w) && /[a-z]/i.test(w)) return w.toUpperCase();              // B12, H1N1
      if (orig[k] && !palavras[k] && !LIGA[k] && k.length <= 6) return orig[k];  // siglas que não são abreviaturas conhecidas (ex.: HELLP)
      var l = w.toLowerCase();
      return i === 0 ? l.charAt(0).toUpperCase() + l.slice(1) : l;
    }).join(' ');
  }

  // Expande abreviaturas palavra a palavra.
  function expandir(t) {
    var ws = t.split(' '), out = [], mudou = false;
    for (var i = 0; i < ws.length; i++) {
      var w = ws[i], k = chaveTexto(w).replace(/ /g, ''), dois = i + 1 < ws.length ? chaveTexto(w + ' ' + ws[i + 1]) : null;
      if (dois && ABREV[dois]) { out.push(ABREV[dois]); i++; mudou = true; continue; }
      // "DM tipo 2", "DM 2"
      if (k === 'dm' && ws[i + 1] && /^(tipo)$/i.test(ws[i + 1]) && ws[i + 2]) { var tp = ws[i + 2].replace(/^ii$/i, '2').replace(/^i$/i, '1'); out.push('Diabetes mellitus tipo ' + tp); i += 2; mudou = true; continue; }
      if (k === 'dm' && ws[i + 1] && /^(1|2|i|ii)$/i.test(ws[i + 1])) { out.push('Diabetes mellitus tipo ' + ws[i + 1].replace(/^ii$/i, '2').replace(/^i$/i, '1')); i++; mudou = true; continue; }
      var curta = k.length <= 2, qualquer = { fx: 1, dm: 1, tb: 1 };
      if (ABREV[k] && (!curta || w === w.toUpperCase() || qualquer[k])) { out.push(ABREV[k]); mudou = true; continue; }
      out.push(w);
    }
    var r = out.join(' ');
    // "Cancro da mama" fica com minúscula a meio; "Fractura do fémur" idem.
    return { t: mudou ? r.replace(/(.)\b(Cancro|Fractura|Diabetes|Hipertensão|Acidente|Infecção|Insuficiência|Doença)\b/g, function (m, a, b) { return a + b.toLowerCase(); }) : r, mudou: mudou };
  }

  // Um diagnóstico.
  function normalizarUm(texto, extras) {
    var orig = limparEspacos(texto); if (!orig) return '';
    // Código CID-10 escrito junto com o nome ("B54 - Malária", "B54 Malária",
    // "Malária (B54)", "Malária - B54"): fica só o nome — senão o mesmo
    // diagnóstico aparecia repetido nos relatórios.
    var COD = '[A-Za-z][0-9]{2}(?:\\.[0-9A-Za-z]{1,2})?';
    var mA = orig.match(new RegExp('^\\(?(' + COD + ')\\)?\\s*(?:[-–—:·.,]\\s*|\\s+)(.*[A-Za-zÀ-ÿ].*)$'));
    var mB = !mA && orig.match(new RegExp('^(.*[A-Za-zÀ-ÿ].*?)\\s*(?:[-–—:,]\\s*|\\s+)?[\\(\\[]?(' + COD + ')[\\)\\]]?$'));
    if (mA && /[0-9]/.test(mA[1])) orig = limparEspacos(mA[2]);
    else if (mB && /[0-9]/.test(mB[2]) && /\s|[\(\[\-–—:,]/.test(orig.slice(mB[1].length))) orig = limparEspacos(mB[1]);
    prepararCID();
    var local = {}; (extras || []).forEach(function (x) { var k = chaveTexto(x); if (k && !local[k]) local[k] = limparEspacos(x); });
    function procurar(t) {
      var k = chaveTexto(t); if (!k) return null;
      if (frases[k] && frases[k].p >= 3) return frases[k].t;                // comuns e sinónimos
      if (local[k]) return local[k];                                         // lista da página
      if (frases[k]) return frases[k].t;                                     // CID-10
      if (window.ZeloCID && window.ZeloCID.porNome) { var c = window.ZeloCID.porNome(t); if (c) return grafiaAngola(c[1]); }
      return null;
    }
    // Código CID-10 escrito sozinho ("B54", "k35.8") → nome.
    var cod = orig.toUpperCase().replace(/\s+/g, '');
    if (/^[A-Z][0-9]{2}(\.[0-9A-Z]{1,2})?$/.test(cod) && window.ZeloCID) { var pc = window.ZeloCID.porCodigo(cod); if (pc) return grafiaAngola(pc[1]); }
    var ex = expandir(orig);
    var achou = procurar(ex.t); if (achou) return achou;
    if (!ex.mudou) { achou = procurar(orig); if (achou) return achou; }
    // Corrige palavra a palavra e volta a procurar.
    var corr = ex.t.split(' ').map(function (w) {
      if (/^[A-Z0-9]{2,}$/.test(w) || LIGA[chaveTexto(w)]) return w;
      var c = corrigirPalavra(w); return c || w;
    }).join(' ');
    achou = procurar(corr); if (achou) return achou;
    return capitalizar(corr, orig);
  }
  // Pode ter vários diagnósticos no mesmo campo ("HTA + DM2", um por linha, separados por ";").
  // Memória de normalizar() sem lista da página; limpa quando o vocabulário muda (CID-10 carregado).
  var memoNorm = new Map(), memoEstado = '';
  function normalizar(texto, extras) {
    if (extras && extras.length) return normalizarCalc(texto, extras);
    prepararCID();
    var C = window.ZeloCID, estado = (cidPronto ? 1 : 0) + '|' + (C ? 1 : 0) + (C && C.porNome ? 1 : 0) + (C && C.porCodigo ? 1 : 0);
    if (estado !== memoEstado || memoNorm.size > 20000) { memoNorm.clear(); memoEstado = estado; }
    var s0 = String(texto == null ? '' : texto), m = memoNorm.get(s0);
    if (m !== undefined) return m;
    m = normalizarCalc(s0, extras); memoNorm.set(s0, m); return m;
  }
  function normalizarCalc(texto, extras) {
    var s = String(texto == null ? '' : texto);
    if (!s.trim()) return '';
    var sep = /\n/.test(s) ? '\n' : /;/.test(s) ? '; ' : /\s\+\s|\s\+|\+\s/.test(s) ? ' + ' : null;
    if (!sep) return normalizarUm(s, extras);
    var vistos = {}, out = [];
    s.split(/\s*(?:\n|;|\s\+\s|\s\+|\+\s)\s*/).forEach(function (p) { var n = normalizarUm(p, extras); var k = chaveTexto(n); if (n && !vistos[k]) { vistos[k] = 1; out.push(n); } });
    return out.join(sep);
  }
  function chave(texto, extras) { return chaveTexto(normalizar(texto, extras)); }
  // { nome: quantidade } com nomes repetidos (maiúsculas, abreviaturas, erros) → uma linha por diagnóstico.
  function unificar(obj, extras) {
    var out = {}, formas = {};
    Object.keys(obj || {}).forEach(function (nome) {
      var n = normalizar(nome, extras) || nome, k = chaveTexto(n);
      if (!formas[k]) formas[k] = n;
      out[formas[k]] = (out[formas[k]] || 0) + (Number(obj[nome]) || 0);
    });
    return out;
  }
  function unicos(lista, extras) {
    var vistos = {}, out = [];
    (lista || []).forEach(function (x) { var n = normalizar(x, extras); var k = chaveTexto(n); if (n && !vistos[k]) { vistos[k] = 1; out.push(n); } });
    return out;
  }

  // ── Ligação automática aos campos de diagnóstico ──
  var SELETORES = '[data-diag], [data-cid-busca="nome"], [data-zcb-modo="nome"], #fDiagnostico, #eDiagnostico, #fDiagnosticoFinal, #eDiagnosticoFinal, [list="b2-dl-diag"], [list="diagnosticosList"], [list="diagnosticosListEdit"], [list="cpDiagFinalList"], [id^="c-diag-"], [id^="ob-causa-"], #a-diag, [id$="diag-dman"]';
  function eCampoDiag(el) {
    if (!el || !el.matches || el.dataset.diag === 'nao') return false;
    if (!/^(INPUT|TEXTAREA)$/.test(el.tagName) || (el.tagName === 'INPUT' && !/^(text|search|)$/i.test(el.type || ''))) return false;
    if (el.matches(SELETORES)) return true;
    var id = (el.id || '') + ' ' + (el.name || '') + ' ' + (el.getAttribute('list') || '');
    return /diagn|patolog/i.test(id) && !/busca|procur|filtro|pesq|(^|[-_])q($|[-_])/i.test(id + ' ' + (el.className || ''));
  }
  function opcoesDaPagina(el) {
    var id = el.getAttribute('list') || el.dataset.zcbLista, dl = id && document.getElementById(id);
    return dl ? Array.prototype.map.call(dl.options, function (o) { return o.value; }) : [];
  }
  var aviso = null;
  function avisar(el, de, para) {
    try {
      if (!aviso) { aviso = document.createElement('div'); aviso.style.cssText = 'position:fixed;z-index:2147483646;max-width:360px;background:#0F172A;color:#fff;font:500 12.5px Inter,Segoe UI,Arial,sans-serif;padding:7px 11px;border-radius:9px;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none;transition:opacity .2s'; document.body.appendChild(aviso); }
      var r = el.getBoundingClientRect();
      aviso.innerHTML = '';
      var b = document.createElement('b'); b.textContent = 'Diagnóstico corrigido: '; aviso.appendChild(b);
      aviso.appendChild(document.createTextNode(para.length > 140 ? para.slice(0, 140) + '…' : para));
      aviso.style.left = Math.max(8, Math.min(r.left, window.innerWidth - 370)) + 'px';
      aviso.style.top = (r.bottom + 6 + 40 > window.innerHeight ? r.top - 40 : r.bottom + 6) + 'px';
      aviso.style.opacity = '1'; clearTimeout(aviso._t); aviso._t = setTimeout(function () { aviso.style.opacity = '0'; }, 2600);
    } catch (e) {}
  }
  function corrigirCampo(el) {
    var v = el.value; if (!v || !v.trim()) return false;
    var n = normalizar(v, opcoesDaPagina(el));
    if (!n || n === v) return false;
    el.value = n;
    avisar(el, v, n);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  // Antes de a página ler o valor: a correcção corre primeiro (fase de captura).
  document.addEventListener('change', function (e) { if (eCampoDiag(e.target)) corrigirCampo(e.target); }, true);
  // Enter num campo de diagnóstico (muitas páginas adicionam com Enter).
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && eCampoDiag(e.target) && e.target.tagName === 'INPUT') corrigirCampo(e.target); }, true);
  // Botões de guardar/adicionar: corrige os campos de diagnóstico abertos antes do clique.
  document.addEventListener('mousedown', function (e) {
    var b = e.target.closest && e.target.closest('button, [role=button], input[type=submit]'); if (!b) return;
    var a = document.activeElement; if (eCampoDiag(a)) corrigirCampo(a);
  }, true);
  // O catálogo completo chega depois: carrega-o ao tocar num campo de diagnóstico.
  document.addEventListener('focusin', function (e) { if (eCampoDiag(e.target) && !window.ZeloCID && window.ZeloCIDCarregar) window.ZeloCIDCarregar(); });

  window.ZeloDiag = { normalizar: normalizar, chave: chave, unificar: unificar, unicos: unicos, chaveTexto: chaveTexto, eCampo: eCampoDiag, corrigirCampo: corrigirCampo, COMUNS: COMUNS, ABREV: ABREV };
})();
