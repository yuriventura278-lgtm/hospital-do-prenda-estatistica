// ZELO — proteção de página com sessão Firebase real (verifica módulo + item específico)
import { auth, fetchUserProfileOuFalhar, prazoTentativa, onAuthStateChanged, hasModuleAccess, getModuleAccessLevel, startInactivityWatch, signOut, eMovimentoHospitalar, eControloPacientes } from './zelo_auth.js';
// Páginas do Serviço de Estatística que o administrador pode abrir a uma pessoa
// (igual a PAGINAS_POR_AUTORIZACAO em zelo_auth.js; repetido aqui para não
// depender de uma versão nova de zelo_auth.js ainda em cache).
var PAGINAS_POR_AUTORIZACAO = { 'sistemas_independentes|movimento_hospitalar_geral': 1, 'sistemas_independentes|dias_cama_doente': 1, 'sistemas_independentes|fluxograma_relatorio': 1, 'sistemas_independentes|dnh_boletim': 1, 'estatistica|internamento_diario': 1 };
function ePaginaPorAutorizacao(mod, item) { return !!PAGINAS_POR_AUTORIZACAO[mod + '|' + (item || '')]; }
// Só conta a caixa marcada pelo administrador (permissoes._paginas).
function autorizadaPeloAdmin(permissoes, mod, item) { var p = permissoes && permissoes._paginas; return !!(p && p[mod + '|' + (item || '')] === true); }
// Todas as pessoas mantêm as permissões que já tinham (as do módulo/página),
// salvo se o administrador desmarcou a caixa da página.
function herdadaDaFuncao(role, permissoes, mod, item) {
  var p = permissoes && permissoes._paginas; if (p && p[mod + '|' + (item || '')] === false) return false;
  return hasModuleAccess(role, permissoes || {}, mod, item);
}

var moduleKey = window.ZELO_MODULE || null;
var itemKey = window.ZELO_ITEM || null;
var embedded = window.self !== window.top;
var resolvido = false;
var stopInactivityWatch = null;

// Disponibiliza "Sair" (usado pelo menu flutuante, zelo_menu_flutuante.js)
// em QUALQUER página protegida por este ficheiro — antes, só as poucas
// páginas com o seu próprio ecrã de login completo (index.html, servicos.html,
// etc.) definiam window.zeloLogout, por isso a opção "Sair" do menu flutuante
// ficava escondida (a condição `typeof window.zeloLogout === 'function'`
// falhava) em todas as ~60 páginas de registo/procedimentos. Definida já aqui,
// de forma síncrona e incondicional (não à espera de onAuthStateChanged, que é
// assíncrono e podia só resolver depois do menu flutuante já ter decidido
// escondê-la) para garantir que está pronta a tempo.
window.zeloLogout = function () {
  if (stopInactivityWatch) { stopInactivityWatch(); stopInactivityWatch = null; }
  ['zeloRole', 'zeloNome', 'zeloEmail', 'zeloPermissoes', 'zeloFoto'].forEach(function (k) {
    try { sessionStorage.removeItem(k); } catch (e) {}
  });
  signOut(auth).catch(function () {}).then(function () {
    var alvo = embedded ? window.top : window;
    try { alvo.location.replace('index.html'); }
    catch (e) { window.location.replace('index.html'); }
  });
};

// IDs dos banners fixos que este ficheiro pode mostrar no topo da página
// (offline, modo só de leitura) — ambos position:fixed;top:0, com z-index
// muito alto para ficarem sempre visíveis. Sem mais nada, isso tapava por
// completo o cabeçalho da própria página (logo, título, menu do
// utilizador), que também costuma ser fixo no topo — a pessoa deixava de
// ver essa informação enquanto o aviso estivesse presente.
var ZELO_BANNER_TOPO_IDS = ['zelo-offline-banner', 'zelo-readonly-banner'];
function _zeloAlturaBannersTopo(){
  var total = 0;
  ZELO_BANNER_TOPO_IDS.forEach(function(id){
    var el = document.getElementById(id);
    if (el) total += el.getBoundingClientRect().height;
  });
  return total;
}
// Empurra para baixo qualquer cabeçalho fixo da própria página (detectado
// genericamente: position:fixed e colado ao topo, top<=1px) pela altura
// total dos banners acima — cada página tem a sua própria estrutura, por
// isso não depende de nenhuma classe/id específico. Guarda o "top"
// original em cada elemento (data-zelo-topo-original) para poder
// recalcular correctamente se um segundo banner aparecer/desaparecer
// depois (ex.: offline + só-leitura ao mesmo tempo).
function _zeloEmpurrarCabecalhoDaPagina(){
  requestAnimationFrame(function(){
    var altura = _zeloAlturaBannersTopo();
    var candidatos = document.querySelectorAll('body *');
    for (var i = 0; i < candidatos.length; i++){
      var el = candidatos[i];
      if (ZELO_BANNER_TOPO_IDS.indexOf(el.id) !== -1) continue;
      var jaTocado = el.dataset.zeloTopoOriginal !== undefined;
      var estilo = window.getComputedStyle(el);
      if (estilo.position !== 'fixed') continue;
      var topoAtual = parseFloat(estilo.top);
      if (!jaTocado && (isNaN(topoAtual) || topoAtual > 1)) continue; // não estava colado ao topo — não mexer
      if (!jaTocado) el.dataset.zeloTopoOriginal = estilo.top;
      var base = parseFloat(el.dataset.zeloTopoOriginal) || 0;
      el.style.top = (base + altura) + 'px';
    }
    // Convenção usada em index.html: a sidebar e o espaçamento do conteúdo
    // dependem desta variável para saberem quanto espaço o cabeçalho
    // ocupa — aumentá-la também os empurra para baixo, coerente com o
    // cabeçalho. Não existe noutras páginas, por isso não faz nada nelas.
    if (getComputedStyle(document.documentElement).getPropertyValue('--zelo-topbar-h')){
      if (document.documentElement.dataset.zeloTopbarHOriginal === undefined){
        document.documentElement.dataset.zeloTopbarHOriginal = getComputedStyle(document.documentElement).getPropertyValue('--zelo-topbar-h').trim();
      }
      var baseTopbarH = parseFloat(document.documentElement.dataset.zeloTopbarHOriginal) || 0;
      document.documentElement.style.setProperty('--zelo-topbar-h', (baseTopbarH + altura) + 'px');
    }
  });
}

// Bloqueia a edição da página inteira quando o utilizador só tem permissão de leitura
// naquele módulo — evita ter de alterar cada página de banco/procedimento uma a uma.
function aplicarModoLeitura(){
  function bloquear(){
    var banner = document.createElement('div');
    banner.id = 'zelo-readonly-banner';
    banner.textContent = '🔒 Modo só de leitura — não é possível guardar alterações neste módulo.';
    // Se o aviso de "sem ligação" (mostrarAvisoOffline) já estiver visível no
    // topo, este banner ficava exactamente por cima dele (ambos fixos em
    // top:0) — o de leitura, com z-index maior, tapava por completo o de
    // offline. Empilha-o por baixo desse quando os dois coexistem.
    var avisoOffline = document.getElementById('zelo-offline-banner');
    var topo = avisoOffline ? avisoOffline.getBoundingClientRect().height : 0;
    banner.style.cssText = 'position:fixed;top:' + topo + 'px;left:0;right:0;z-index:999997;background:#92400E;color:#fff;text-align:center;font-family:Inter,Arial,sans-serif;font-size:.8rem;font-weight:700;padding:9px 12px;';
    document.body.insertBefore(banner, document.body.firstChild);
    _zeloEmpurrarCabecalhoDaPagina();
    // Sair (zeloLogout) nunca deve ficar bloqueado — ficar só de leitura num módulo
    // não pode impedir o utilizador de terminar a sessão.
    document.querySelectorAll('input, select, textarea, button').forEach(function(el){
      var onclick = el.getAttribute('onclick') || '';
      if (onclick.indexOf('zeloLogout') !== -1) return;
      el.disabled = true;
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bloquear);
  } else {
    bloquear();
  }
}

function aplicarAcesso(role, permissoes, uid, offline){
  resolvido = true;
  // Páginas do Serviço de Estatística: só administradores.
  // Excepção: páginas que o administrador abriu a esta pessoa em Permissões.
  var porAut = !!(moduleKey && itemKey && ePaginaPorAutorizacao(moduleKey, itemKey));
  var autorizadaCaixa = porAut && autorizadaPeloAdmin(permissoes, moduleKey, itemKey);
  var autorizada = autorizadaCaixa || (porAut && herdadaDaFuncao(role, permissoes, moduleKey, itemKey));
  if (window.ZELO_SO_ADMIN && role !== 'admin' && !autorizada) {
    showBlockedScreen(role, permissoes, true);
    return;
  }
  if (moduleKey && !hasModuleAccess(role, permissoes || {}, moduleKey, itemKey)) {
    showBlockedScreen(role, permissoes);
    return;
  }
  document.documentElement.style.visibility = 'visible';
  if (offline) mostrarAvisoOffline();
  if (moduleKey && !autorizadaCaixa && getModuleAccessLevel(role, permissoes || {}, moduleKey) === 'leitura') {
    aplicarModoLeitura();
  }
  // Só na sessão real desta página (não na embutida em iframe, que já depende da
  // página-mãe): vigia inatividade/sessão máxima/8h e, a cada 2min, reconfirma que a
  // conta continua activa — sem isto, estas ~50 páginas de registo (onde os
  // profissionais passam a maior parte do tempo) nunca tinham qualquer limite de
  // sessão, ao contrário do ecrã de login principal. Também reage caso o
  // administrador altere o papel/permissões enquanto a página está aberta,
  // recarregando para aplicar de imediato o novo nível de acesso.
  if (!embedded && uid && !stopInactivityWatch) {
    stopInactivityWatch = startInactivityWatch(async function(){
      try { await signOut(auth); } catch (e) {}
      window.location.replace('index.html');
    }, uid, { role: role, permissoes: permissoes || {} }, function(){
      window.location.reload();
    });
  }
  window.__zeloGatePronto = true; // para scripts que carregam depois do evento
  window.dispatchEvent(new CustomEvent('zelo-gate-ready', {
    detail: { role: role, permissoes: permissoes || {} }
  }));
}

// Quando esta página está embutida num iframe (ex: Dashboard.html dentro do index.html),
// a sessão do Firebase Auth por vezes não é detetada de imediato no contexto isolado do
// iframe — reencaminhar nesse caso mostrava um ecrã de login duplicado dentro do próprio
// painel. Em vez disso, esperamos que a página-mãe (já autenticada) confirme a sessão.
if (embedded) {
  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent || ev.origin !== window.location.origin) return;
    if (!ev.data || ev.data.type !== 'zelo-parent-auth' || resolvido) return;
    sessionStorage.setItem('zeloRole', ev.data.role || 'funcionario');
    sessionStorage.setItem('zeloNome', ev.data.nome || '');
    sessionStorage.setItem('zeloEmail', ev.data.email || '');
    sessionStorage.setItem('zeloPermissoes', JSON.stringify(ev.data.permissoes || {}));
    aplicarAcesso(ev.data.role || 'funcionario', ev.data.permissoes || {});
  });
  try { window.parent.postMessage({ type: 'zelo-child-ready' }, window.location.origin); } catch (e) {}
}

// Lê o perfil com até 2 tentativas antes de desistir — uma leitura lenta
// (rede instável, ou uma página pesada como o Bloco Operatório a competir
// pelo processador enquanto o Firebase responde) nunca deve ser tratada
// como "conta inexistente"; só uma leitura que TERMINE com sucesso e
// confirme perfil ausente/inactivo é motivo para reencaminhar ao login.
// ── Acesso sem internet (perfil em cache) ──
// Sem isto, qualquer falha de rede ao confirmar as permissões (mesmo já
// tendo entrado antes neste aparelho) bloqueava a página inteira atrás do
// ecrã "Não foi possível confirmar a sessão" — o utilizador ficava sem
// conseguir sequer ABRIR a página, mesmo offline-first sendo o resto do
// sistema (dados locais, fila de sincronização). Guarda-se aqui, em
// localStorage (sobrevive a fechar o browser, ao contrário do
// sessionStorage), o último perfil confirmado com sucesso; se uma leitura
// nova falhar por causa da rede, usa-se este perfil para deixar entrar na
// mesma — mostrando um aviso — em vez de bloquear. Não há prazo de validade:
// o objetivo aqui é nunca impedir o acesso, e assim que a rede voltar (na
// reconfirmação periódica de startInactivityWatch, a cada 2min) o perfil
// mais recente é lido e o cache actualizado sozinho.
function _chaveCachePerfil(uid){ return 'zeloPerfilCache_' + uid; }
function _guardarPerfilCache(uid, perfil){
  try { localStorage.setItem(_chaveCachePerfil(uid), JSON.stringify({ perfil: perfil, ts: Date.now() })); }
  catch (e) {}
}
function _lerPerfilCache(uid){
  try {
    var raw = localStorage.getItem(_chaveCachePerfil(uid));
    if (!raw) return null;
    var obj = JSON.parse(raw);
    return (obj && obj.perfil) ? obj.perfil : null;
  } catch (e) { return null; }
}
function mostrarAvisoOffline(){
  if (document.getElementById('zelo-offline-banner')) return;
  var banner = document.createElement('div');
  banner.id = 'zelo-offline-banner';
  banner.textContent = '📴 Estás offline neste momento, quando tiver internet, irá restaurar a sincronização automaticamente.';
  banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:999996;background:#334155;color:#fff;text-align:center;font-family:Inter,Arial,sans-serif;font-size:.76rem;font-weight:600;padding:8px 12px;';
  document.body.insertBefore(banner, document.body.firstChild);
  _zeloEmpurrarCabecalhoDaPagina();
}
// Assim que a ligação voltar, tira o aviso sozinho — sem isto, ficava
// visível (e a tapar o cabeçalho) até a pessoa actualizar a página à mão,
// mesmo já estando tudo a sincronizar normalmente em segundo plano.
window.addEventListener('online', function(){
  var banner = document.getElementById('zelo-offline-banner');
  if (!banner) return;
  banner.remove();
  _zeloEmpurrarCabecalhoDaPagina(); // recalcula (e restaura) a posição do cabeçalho
});

function showSlowConnectionScreen(semRecarregar){
  document.documentElement.style.visibility = 'visible';
  if (document.getElementById('zelo-gate-slow')) return null;
  if (semRecarregar && window.ZeloEspera && window.ZeloEspera.mensagem){
    // A ler o perfil com a rede lenta: mostra o estado e continua a tentar
    // sozinho na mesma página (fecha-se quando o perfil chegar).
    var marcaL = document.createElement('span'); marcaL.id = 'zelo-gate-slow'; marcaL.hidden = true; document.body.appendChild(marcaL);
    var ml = window.ZeloEspera.mensagem({
      icone: 'aviso',
      titulo: navigator.onLine ? 'Ligação lenta' : 'Sem internet',
      texto: 'A confirmar a sua conta. A sua sessão e os seus dados continuam intactos — a página abre sozinha assim que a resposta chegar.',
      detalhe: 'A tentar de novo…',
      fechavel: false,
      botoes: [{ texto: 'Voltar ao Início', href: 'index.html' }]
    });
    return { detalhe: ml.detalhe, fechar: function () { try { ml.fechar(); } catch (e) {} marcaL.remove(); } };
  }
  if (window.ZeloEspera && window.ZeloEspera.mensagem){
    var marca = document.createElement('span'); marca.id = 'zelo-gate-slow'; marca.hidden = true; document.body.appendChild(marca);
    var m = window.ZeloEspera.mensagem({
      icone: 'aviso',
      titulo: navigator.onLine ? 'Não foi possível confirmar a sessão' : 'Sem internet',
      texto: navigator.onLine ? 'A ligação à internet está lenta ou instável — a sua conta e os seus dados de acesso continuam intactos.' : 'Estás offline neste momento, quando tiver internet, irá restaurar a sincronização automaticamente.',
      detalhe: 'Nova tentativa automática em 15 s',
      fechavel: false,
      botoes: [
        { texto: 'Tentar novamente', principal: true, manter: true, acao: function(){ window.location.reload(); } },
        { texto: 'Voltar ao Início', href: 'index.html' }
      ]
    });
    var seg2 = 15;
    setInterval(function(){
      if (!navigator.onLine){ seg2 = 15; m.detalhe('À espera da internet — a página continua sozinha quando a ligação voltar.'); return; }
      seg2--; m.detalhe('Nova tentativa automática em ' + Math.max(0, seg2) + ' s');
      if (seg2 <= 0) window.location.reload();
    }, 1000);
    window.addEventListener('online', function(){ setTimeout(function(){ window.location.reload(); }, 800); });
    return;
  }
  var overlay = document.createElement('div');
  overlay.id = 'zelo-gate-slow';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#0D1B3E;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Inter,Arial,sans-serif;';
  overlay.innerHTML =
    '<div style="max-width:420px;width:100%;background:#fff;border-radius:16px;padding:32px 28px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.35);">' +
      '<div style="width:56px;height:56px;border-radius:50%;background:#FFFBEB;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">' +
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 9v4M12 17h.01M10.29 3.86l-8.18 14.18A2 2 0 0 0 3.82 21h16.36a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/></svg>' +
      '</div>' +
      '<div style="font-size:1.05rem;font-weight:700;color:#0D1B3E;margin-bottom:8px;">' + (navigator.onLine ? 'Não foi possível confirmar a sessão' : 'Sem internet') + '</div>' +
      '<div style="font-size:.88rem;color:#475569;line-height:1.5;margin-bottom:10px;">' + (navigator.onLine ? 'A ligação à internet está lenta ou instável — a sua conta e os seus dados de acesso continuam intactos.' : 'Estás offline neste momento, quando tiver internet, irá restaurar a sincronização automaticamente.') + '</div>' +
      '<div id="zelo-gate-auto" style="font-size:.78rem;color:#64748B;margin-bottom:18px;">Nova tentativa automática em 15 s</div>' +
      '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">' +
        '<button id="zelo-gate-retry" style="padding:11px 22px;border-radius:10px;background:#0D1B3E;color:#fff;border:none;font-weight:600;font-size:.86rem;cursor:pointer;">Tentar novamente</button>' +
        '<a href="index.html" style="display:inline-block;padding:11px 22px;border-radius:10px;background:#F1F5F9;color:#0D1B3E;text-decoration:none;font-weight:600;font-size:.86rem;">Voltar ao Início</a>' +
      '</div>' +
    '</div>';
  document.body.appendChild(overlay);
  document.getElementById('zelo-gate-retry').addEventListener('click', function(){ window.location.reload(); });
  // Tenta de novo sozinho: assim que a internet volta, ou a cada 15 s se
  // houver rede — a pessoa não precisa de recarregar à mão.
  var seg = 15;
  var aviso = document.getElementById('zelo-gate-auto');
  setInterval(function(){
    if (!navigator.onLine){ seg = 15; if (aviso) aviso.textContent = 'À espera da internet — a página continua sozinha quando a ligação voltar.'; return; }
    seg--;
    if (aviso) aviso.textContent = 'Nova tentativa automática em ' + Math.max(0, seg) + ' s';
    if (seg <= 0) window.location.reload();
  }, 1000);
  window.addEventListener('online', function(){ setTimeout(function(){ window.location.reload(); }, 800); });
}

function showBlockedScreen(role, permissoes, soAdmin){
  window.__zeloAcessoBloqueado = true;
  document.documentElement.style.visibility = 'visible';
  if (window.ZeloEspera && window.ZeloEspera.mensagem && eMovimentoHospitalar(moduleKey, itemKey) && !soAdmin){
    window.ZeloEspera.mensagem({
      icone: 'admin',
      etiqueta: 'Acesso restrito',
      titulo: 'Movimento Hospitalar',
      texto: 'O acesso ao Movimento Hospitalar é só para chefes de serviço, chefes de enfermagem e administradores.',
      fechavel: false,
      botoes: [{ texto: 'Voltar ao Início', principal: true, href: 'index.html' }]
    });
    return;
  }
  if (window.ZeloEspera && window.ZeloEspera.mensagem && eControloPacientes(moduleKey, itemKey) && !soAdmin){
    window.ZeloEspera.mensagem({
      icone: 'admin',
      etiqueta: 'Acesso restrito',
      titulo: 'Controlo de Pacientes',
      texto: 'O Controlo de Pacientes é só para enfermeiros, chefes de serviço, chefes de enfermagem, secretários e administradores.',
      fechavel: false,
      botoes: [{ texto: 'Voltar ao Início', principal: true, href: 'index.html' }]
    });
    return;
  }
  if (window.ZeloEspera && window.ZeloEspera.mensagem){
    console.warn('[ZELO] Acesso bloqueado — módulo:', moduleKey, '· item:', itemKey, '· papel:', role, '· permissões:', permissoes);
    window.ZeloEspera.mensagem({
      icone: soAdmin ? 'admin' : 'info',
      titulo: soAdmin ? 'Acesso só para administradores' : 'Sem permissão de acesso',
      texto: (soAdmin ? 'Esta página faz parte do Serviço de Estatística, que é só para administradores.' : 'Não tem permissão para aceder a esta página.') + ' Contacte um dos administradores do ZELO.',
      fechavel: false,
      botoes: [{ texto: 'Voltar ao Início', principal: true, href: 'index.html' }]
    });
    return;
  }
  // Diagnóstico temporário (visível só neste ecrã de bloqueio, não afeta o
  // resto da app): mostra exatamente o que foi lido do perfil, para se
  // conseguir confirmar rapidamente se o problema é o papel gravado na
  // conta ou as permissões do módulo, sem precisar de abrir a consola.
  console.warn('[ZELO] Acesso bloqueado — módulo:', moduleKey, '· item:', itemKey, '· papel:', role, '· permissões:', permissoes);
  var overlay = document.createElement('div');
  overlay.style.cssText = 'position:fixed;inset:0;z-index:999999;background:#0D1B3E;display:flex;align-items:center;justify-content:center;padding:24px;font-family:Inter,Arial,sans-serif;';
  overlay.innerHTML =
    '<div style="max-width:420px;width:100%;background:#fff;border-radius:16px;padding:32px 28px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.35);">' +
      '<div style="width:56px;height:56px;border-radius:50%;background:#EFF6FF;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">' +
        '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1A56DB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>' +
      '</div>' +
      '<div style="font-size:1.05rem;font-weight:700;color:#0D1B3E;margin-bottom:8px;">Sem permissão de acesso</div>' +
      '<div style="font-size:.88rem;color:#475569;line-height:1.5;margin-bottom:22px;">' + (soAdmin ? 'Esta página faz parte do Serviço de Estatística, que é só para administradores.' : 'Não tem permissão para aceder a esta página.') + '<br>Contacte um dos administradores do ZELO.' + '</div>' +
      '<div style="font-size:.68rem;color:#94A3B8;line-height:1.5;margin-bottom:18px;padding:8px 10px;background:#F8FAFC;border-radius:8px;">Papel detetado: <strong>' + (role || '—') + '</strong> · Módulo: <strong>' + (moduleKey || '—') + '</strong>' + (itemKey ? (' · Item: <strong>' + itemKey + '</strong>') : '') + '</div>' +
      '<a href="index.html" style="display:inline-block;padding:11px 22px;border-radius:10px;background:#0D1B3E;color:#fff;text-decoration:none;font-weight:600;font-size:.86rem;">Voltar ao Início</a>' +
    '</div>';
  document.body.appendChild(overlay);
}

// Confirmação da conta em segundo plano (quando se entrou com o perfil guardado).
function _confirmarEmFundo(uid, antigo) {
  (async function () {
    for (var i = 0; ; i++) {
      if (!navigator.onLine) await new Promise(function (r) { window.addEventListener('online', r, { once: true }); });
      try {
        var p = await fetchUserProfileOuFalhar(uid, prazoTentativa(i));
        if (!p || p.ativo === false) {
          try { await signOut(auth); } catch (e) {}
          if (embedded) window.top.location.href = 'index.html'; else window.location.replace('index.html');
          return;
        }
        _guardarPerfilCache(uid, p);
        var mudou = (p.role || '') !== (antigo.role || '') || JSON.stringify(p.permissoes || {}) !== JSON.stringify(antigo.permissoes || {});
        if (mudou) window.location.reload();
        return;
      } catch (e) { await new Promise(function (r) { setTimeout(r, 15000); }); }
    }
  })();
}

onAuthStateChanged(auth, async function (user) {
  if (entradaImediata) {
    var ei = entradaImediata; entradaImediata = null;
    if (!user) { if (embedded) { setTimeout(function () { window.top.location.href = 'index.html'; }, 4000); return; } window.location.replace('index.html'); return; }
    if (user.uid !== ei.uid) {
      // Outra conta entrou neste computador: passa a ser esta a «última conta» ANTES
      // de recarregar. Antes não se atualizava e a página recarregava sem parar
      // (entrava sempre com a conta anterior, via que era outra e recarregava).
      try { localStorage.setItem('zeloUltimoUid', user.uid); } catch (e) {}
      var jaRec = null; try { jaRec = sessionStorage.getItem('zeloRecarregouConta'); } catch (e) {}
      if (jaRec !== user.uid) { try { sessionStorage.setItem('zeloRecarregouConta', user.uid); } catch (e) {} window.location.reload(); return; }
      // Já recarregou uma vez para esta conta: não recarrega em ciclo — confirma o
      // perfil desta conta (e só recarrega se o acesso for diferente).
    }
    _confirmarEmFundo(user.uid, ei.perfil);
    return;
  }
  if (resolvido) return;
  if (!user) {
    if (embedded) {
      // Dá tempo à página-mãe para responder com 'zelo-parent-auth' antes de desistir.
      setTimeout(function () { if (!resolvido) window.top.location.href = 'index.html'; }, 4000);
      return;
    }
    window.location.replace('index.html');
    return;
  }
  var perfil;
  var offline = false;
  // Perfil já guardado neste aparelho: entra LOGO com ele (rede lenta ou sem
  // internet não impedem de abrir a página) e confirma a conta em segundo
  // plano — se a conta foi desativada, a sessão termina; se o papel ou as
  // permissões mudaram, a página recarrega com os novos.
  var cacheJa = _lerPerfilCache(user.uid);
  if (cacheJa) {
    perfil = cacheJa; offline = !navigator.onLine;
    _confirmarEmFundo(user.uid, cacheJa);
  } else {
    // Primeira vez neste aparelho: tenta com prazos cada vez maiores, SEM
    // recarregar a página (recarregar numa rede lenta recomeçava tudo).
    var aviso = null;
    for (var i = 0; ; i++) {
      try { perfil = await fetchUserProfileOuFalhar(user.uid, prazoTentativa(i)); break; }
      catch (e) {
        if (resolvido) return;
        console.warn('ZELO: ligação lenta ao ler o perfil (tentativa ' + (i + 1) + ')', e);
        if (!aviso) aviso = showSlowConnectionScreen(true);
        if (aviso && aviso.detalhe) aviso.detalhe(navigator.onLine ? 'Ligação lenta — a tentar de novo (tentativa ' + (i + 2) + '). Não feche a página.' : 'À espera da internet — a página continua sozinha quando a ligação voltar.');
        if (!navigator.onLine) await new Promise(function (r) { window.addEventListener('online', r, { once: true }); });
      }
    }
    if (aviso && aviso.fechar) aviso.fechar();
  }
  if (resolvido) return;
  if (!perfil || perfil.ativo === false) {
    if (embedded) { window.top.location.href = 'index.html'; return; }
    window.location.replace('index.html');
    return;
  }
  entrar(user, perfil, offline);
});

// Entra na página com o perfil (comum ao caminho normal e à entrada imediata).
function entrar(user, perfil, offline){
  try { localStorage.setItem('zeloUltimoUid', user.uid); } catch (e) {}
  if (!offline) _guardarPerfilCache(user.uid, perfil);
  sessionStorage.setItem('zeloRole', perfil.role || 'funcionario');
  sessionStorage.setItem('zeloNome', perfil.nome || user.email);
  sessionStorage.setItem('zeloEmail', user.email || '');
  sessionStorage.setItem('zeloPermissoes', JSON.stringify(perfil.permissoes || {}));
  // Ver nota igual em index.html (completarLogin): sem o "else remove", um
  // utilizador sem foto própria herdava a foto que tivesse ficado guardada
  // neste aparelho da sessão anterior.
  if (perfil.foto) sessionStorage.setItem('zeloFoto', perfil.foto);
  else sessionStorage.removeItem('zeloFoto');
  // Disparado sempre, mesmo quando o acesso ao módulo é bloqueado (ver
  // showBlockedScreen) — ao contrário de 'zelo-gate-ready' (só quando o
  // acesso é concedido), este é o sinal certo para quem só precisa de saber
  // "a identidade da sessão já está disponível na sessionStorage" (ex.: o
  // chip de avatar+Sair do menu flutuante, que deve aparecer com o nome/
  // foto certos mesmo no ecrã de "sem permissão").
  window.dispatchEvent(new CustomEvent('zelo-identity-ready', {
    detail: { role: perfil.role || 'funcionario', nome: perfil.nome || user.email, email: user.email || '' }
  }));
  aplicarAcesso(perfil.role || 'funcionario', perfil.permissoes || {}, user.uid, offline);
}

// ── Entrada imediata (rede lenta) ──
// Quem já entrou nesta sessão do navegador (sessionStorage com o papel) e tem
// o perfil guardado neste computador vê a página LOGO — não fica à espera de
// o Firebase confirmar o login pela internet (numa rede lenta isso demorava
// muito ou não terminava). A confirmação continua em segundo plano: sem sessão
// válida volta ao ecrã de entrada; outra conta recarrega a página.
var entradaImediata = null;
(function(){
  try {
    var uid = localStorage.getItem('zeloUltimoUid');
    if (!uid || !sessionStorage.getItem('zeloRole') || !sessionStorage.getItem('zeloEmail')) return;
    var p = _lerPerfilCache(uid);
    if (!p || p.ativo === false) return;
    // O perfil guardado é de outra pessoa (outra conta entrou neste computador): não entra com ele.
    var emailSessao = String(sessionStorage.getItem('zeloEmail') || '').toLowerCase();
    if (p.email && emailSessao && String(p.email).toLowerCase() !== emailSessao) return;
    entradaImediata = { uid: uid, perfil: p };
    entrar({ uid: uid, email: sessionStorage.getItem('zeloEmail') }, p, !navigator.onLine);
  } catch (e) { entradaImediata = null; }
})();

window.ZeloShowBlocked = showBlockedScreen;
