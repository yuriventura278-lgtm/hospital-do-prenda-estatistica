// ── ZELO — Autenticação partilhada (Firebase Authentication) ──
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  onAuthStateChanged, setPersistence, browserLocalPersistence, browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getDatabase, ref, get, set, update, remove, onValue, query, orderByChild, orderByKey, limitToLast
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyB72sUTmo7x1gOiNQfn112Na2MvX82kZ4E",
  authDomain: "hospital-do-prenda-1de35.firebaseapp.com",
  databaseURL: "https://hospital-do-prenda-1de35-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "hospital-do-prenda-1de35",
  storageBucket: "hospital-do-prenda-1de35.firebasestorage.app",
  messagingSenderId: "991683012968",
  appId: "1:991683012968:web:f86ae42cd1cbe8bc71cedd"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

const INACTIVITY_WARNING_MS = 58 * 60 * 1000; // 58 minutos — mostra aviso de expiração (2 minutos antes)
const INACTIVITY_LIMIT_MS = 60 * 60 * 1000; // 1 hora sem interação — só então a sessão é bloqueada (logout)
const MAX_SESSION_MS = 8 * 60 * 60 * 1000; // 8 horas — sessão máxima mesmo com atividade contínua (fim de turno)
const REVALIDATE_INTERVAL_MS = 10 * 60 * 1000; // 10 minutos — reconfirma em segundo plano que a conta continua activa (só ativo/role/permissoes, para poupar downloads)

// Numa ligação muito lenta ou instável, get() pode ficar pendente por muito
// tempo (o SDK do Firebase não desiste sozinho). Sem um limite aqui, uma
// sessão já existente podia ficar "a carregar dados" indefinidamente e só
// resolver (com sucesso ou falha) muitos segundos depois — já com o
// formulário de login visível por causa da rede de segurança do ecrã de
// login — trocando de repente todo o ecrã a meio de o utilizador escrever.
// Com um limite, a falha/sucesso acontece sempre dentro de um tempo previsível.
const FETCH_PERFIL_TIMEOUT_MS = 10000;

async function fetchUserProfile(uid) {
  try {
    return await fetchUserProfileOuFalhar(uid);
  } catch (e) {
    console.error('ZELO auth: falha ao ler perfil do utilizador (ou tempo excedido)', e);
    return null;
  }
}

// Variante que NÃO absorve falhas de rede/timeout num "null" — lança o erro
// para quem chama poder distinguir "conta confirmada como inexistente/
// desativada" de "não conseguimos confirmar nada agora". É a versão usada
// pela reconfirmação periódica em segundo plano (startInactivityWatch):
// tratar as duas situações da mesma forma terminava a sessão de um
// profissional a meio de escrever só porque a ligação teve uma falha
// momentânea ao reconfirmar — não porque a conta foi realmente desativada.
// Pedido ao perfil ainda a caminho: uma nova tentativa reaproveita-o (numa
// rede lenta, a resposta chega assim que o servidor responde, em vez de cada
// tentativa recomeçar o pedido do zero).
const _perfilACaminho = {};
async function fetchUserProfileOuFalhar(uid, prazoMs) {
  if (!_perfilACaminho[uid]) {
    _perfilACaminho[uid] = get(ref(db, 'users/' + uid));
    _perfilACaminho[uid].then(() => { delete _perfilACaminho[uid]; }, () => { delete _perfilACaminho[uid]; });
  }
  const snap = await Promise.race([
    _perfilACaminho[uid],
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), prazoMs || FETCH_PERFIL_TIMEOUT_MS))
  ]);
  return snap.exists() ? snap.val() : null;
}

// Reconfirmação leve: só os campos que decidem a sessão (sem nome, foto,
// email…) — cada página aberta faz isto de 10 em 10 minutos.
async function fetchEstadoSessaoOuFalhar(uid) {
  const ler = (c) => get(ref(db, 'users/' + uid + '/' + c)).then(s => s.exists() ? s.val() : null);
  const [ativo, role, permissoes] = await Promise.race([
    Promise.all([ler('ativo'), ler('role'), ler('permissoes')]),
    new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), FETCH_PERFIL_TIMEOUT_MS))
  ]);
  if (ativo === null && role === null) return null;
  return { ativo, role, permissoes };
}

async function isFirstAdminNeeded() {
  try {
    const snap = await get(ref(db, 'users'));
    return !snap.exists();
  } catch (e) {
    console.error('ZELO auth: falha ao verificar utilizadores existentes', e);
    return false;
  }
}

function removeInactivityModal() {
  const el = document.getElementById('zeloInactModal');
  if (el) el.remove();
}

/** Cria (se ainda não existir) e mostra o aviso de sessão prestes a expirar.
 *  onContinuar é chamado ao clicar em "Continuar sessão", para reiniciar a contagem. */
function showInactivityModal(onContinuar) {
  removeInactivityModal();
  const overlay = document.createElement('div');
  overlay.id = 'zeloInactModal';
  overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(13,27,62,.55);'
    + 'backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:20px;'
    + 'font-family:Inter,Arial,sans-serif;';
  overlay.innerHTML = `
    <div style="background:#fff;border-radius:16px;max-width:380px;width:100%;padding:28px 26px;box-shadow:0 20px 60px rgba(0,0,0,.35);text-align:center;">
      <div style="width:52px;height:52px;border-radius:50%;background:#FFFBEB;display:flex;align-items:center;justify-content:center;margin:0 auto 16px;">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#D97706" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
      </div>
      <div style="font-size:1.02rem;font-weight:800;color:#0F172A;margin-bottom:8px;">Sessão prestes a expirar</div>
      <p style="font-size:.85rem;color:#475569;line-height:1.55;margin:0 0 22px;">A sua sessão irá expirar em 2 minutos por inatividade. Deseja continuar?</p>
      <button type="button" id="zeloInactContinuar" style="width:100%;background:#1A56DB;color:#fff;border:none;border-radius:10px;padding:13px;font-size:.92rem;font-weight:700;cursor:pointer;font-family:inherit;">Continuar</button>
    </div>`;
  document.body.appendChild(overlay);
  document.getElementById('zeloInactContinuar').addEventListener('click', function () {
    removeInactivityModal();
    onContinuar();
  });
}

/** Instante em que a sessão actual começou, persistido em sessionStorage para
 *  sobreviver a um simples refresh da página (mas não a fechar o separador —
 *  fechar o separador já termina a sessão por si só). Só é gravado uma vez. */
function marcarInicioSessao() {
  try {
    if (!sessionStorage.getItem('zeloLoginAt')) {
      sessionStorage.setItem('zeloLoginAt', String(Date.now()));
    }
    return parseInt(sessionStorage.getItem('zeloLoginAt'), 10) || Date.now();
  } catch (e) {
    return Date.now();
  }
}

/** Vigia inactividade global (rato, teclado, scroll, toque). Aos 58 minutos mostra um
 *  aviso com opção de continuar; sem resposta, a 1 hora chama onTimeout (logout).
 *  Uma vez mostrado o aviso, só o botão "Continuar" reinicia a contagem — actividade
 *  geral na página por trás do aviso não o dispensa sozinha.
 *
 *  Também aplica dois limites adicionais recomendados para sistemas hospitalares:
 *  - Sessão máxima de 8h, mesmo com atividade contínua (fim de turno).
 *  - Reconfirmação periódica (a cada 2min) de que a conta continua activa — para o
 *    caso de um administrador desactivar o utilizador enquanto a sessão está aberta.
 *  - Ao voltar a ficar visível (ecrã bloqueado, separador em segundo plano,
 *    computador em suspensão), recalcula a inactividade pelo tempo real decorrido
 *    em vez de confiar apenas no temporizador, que pode atrasar-se nesses casos.
 *
 *  permissoesSnapshot/onPermissoesChange (opcionais, retrocompatíveis — chamadores
 *  antigos que só passam onTimeout/uid mantêm o comportamento de sempre): permitem
 *  detetar, na mesma reconfirmação a cada 2min, que o administrador alterou o papel
 *  ou as permissões do utilizador (não só que a conta foi desativada) e reagir sem
 *  esperar por um novo login — por exemplo recarregando a página para que o novo
 *  nível de acesso (bloqueado / só leitura / total) passe a ser aplicado de imediato. */
function startInactivityWatch(onTimeout, uid, permissoesSnapshot, onPermissoesChange) {
  let warnTimer, logoutTimer, avisoMostrado = false, lastActivityAt = Date.now();
  const loginAt = marcarInicioSessao();

  function limparTimers() { clearTimeout(warnTimer); clearTimeout(logoutTimer); }

  function agendar() {
    limparTimers();
    avisoMostrado = false;
    lastActivityAt = Date.now();
    removeInactivityModal();
    warnTimer = setTimeout(function () {
      avisoMostrado = true;
      showInactivityModal(agendar);
    }, INACTIVITY_WARNING_MS);
    logoutTimer = setTimeout(function () {
      removeInactivityModal();
      onTimeout();
    }, INACTIVITY_LIMIT_MS);
  }

  function reset(evt) {
    if (avisoMostrado) {
      // Escrever é uma interação inequívoca e deliberada — ao contrário de um
      // mousemove/scroll passageiro, nunca acontece sem o utilizador estar
      // mesmo a usar o sistema. Sem isto, quem continuava a escrever sem
      // reparar no aviso via a sessão terminar-se sozinha a meio da escrita,
      // em vez de só precisar de clicar em "Continuar".
      if (evt && evt.type === 'keydown') agendar();
      return;
    }
    agendar();
  }

  ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'].forEach(evt => {
    window.addEventListener(evt, reset, { passive: true });
  });

  const revalidateTimer = setInterval(async function () {
    if (Date.now() - loginAt >= MAX_SESSION_MS) {
      clearInterval(revalidateTimer);
      removeInactivityModal();
      onTimeout();
      return;
    }
    if (uid) {
      let perfil;
      try {
        perfil = await fetchEstadoSessaoOuFalhar(uid);
      } catch (e) {
        // Falha momentânea de rede/timeout ao reconfirmar em segundo plano —
        // NUNCA terminar a sessão só por isto (isso fechava o sistema a meio
        // de o utilizador escrever, sem a conta ter sido realmente desativada).
        // Tenta-se de novo no próximo ciclo, dentro de 10 minutos.
        console.warn('ZELO: falha temporária ao reconfirmar sessão, a tentar de novo no próximo ciclo', e);
        return;
      }
      if (!perfil || perfil.ativo === false) {
        clearInterval(revalidateTimer);
        removeInactivityModal();
        onTimeout();
        return;
      }
      if (permissoesSnapshot && onPermissoesChange) {
        const mudouPapel = (perfil.role || 'funcionario') !== (permissoesSnapshot.role || 'funcionario');
        const mudouPermissoes = JSON.stringify(perfil.permissoes || {}) !== JSON.stringify(permissoesSnapshot.permissoes || {});
        if (mudouPapel || mudouPermissoes) {
          clearInterval(revalidateTimer);
          removeInactivityModal();
          onPermissoesChange(perfil);
        }
      }
    }
  }, REVALIDATE_INTERVAL_MS);

  function aoFicarVisivel() {
    if (document.visibilityState !== 'visible') return;
    if (Date.now() - loginAt >= MAX_SESSION_MS) { removeInactivityModal(); onTimeout(); return; }
    const inactivoMs = Date.now() - lastActivityAt;
    if (inactivoMs >= INACTIVITY_LIMIT_MS) { removeInactivityModal(); onTimeout(); }
    else if (inactivoMs >= INACTIVITY_WARNING_MS && !avisoMostrado) { avisoMostrado = true; showInactivityModal(agendar); }
  }
  document.addEventListener('visibilitychange', aoFicarVisivel);

  agendar();
  return function stop() {
    limparTimers();
    clearInterval(revalidateTimer);
    document.removeEventListener('visibilitychange', aoFicarVisivel);
    removeInactivityModal();
    try { sessionStorage.removeItem('zeloLoginAt'); } catch (e) {}
  };
}

async function logAuditEvent(uid, email, action, extra) {
  try {
    const key = Date.now() + '_' + Math.random().toString(36).slice(2, 8);
    const payload = {
      uid: uid || null,
      email: email || null,
      action,
      ts: Date.now(),
      dataHora: new Date().toISOString(),
      ...(extra || {})
    };
    await set(ref(db, 'audit_log/' + key), payload);
    if (uid) {
      set(ref(db, 'user_activity/' + uid + '/' + key), payload).catch(() => {});
    }
  } catch (e) {
    console.warn('ZELO auth: falha ao registar auditoria (não bloqueante)', e);
  }
}

async function touchLastAccess(uid) {
  // set() diretamente no campo (users/{uid}/ultimoAcesso), não update() no
  // nó do utilizador inteiro — ver nota igual em perfil.html: um update()
  // no nó pai é avaliado ao nível desse nó primeiro pelas regras da
  // Realtime Database, e não chega a considerar a regra mais específica de
  // "ultimoAcesso", dando sempre PERMISSION_DENIED (aqui engolido pelo
  // catch, por isso passava despercebido).
  try { await set(ref(db, 'users/' + uid + '/ultimoAcesso'), Date.now()); }
  catch (e) { /* não bloqueante */ }
}

const LOCKOUT_MAX = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutos

function emailKey(email) {
  return (email || '').trim().toLowerCase().replace(/[.#$/\[\]]/g, '_');
}

async function checkLoginLockout(email) {
  try {
    // Rede muito lenta: não ficar preso aqui antes de entrar (o Firebase
    // Authentication continua a travar tentativas em excesso sozinho).
    const snap = await Promise.race([
      get(ref(db, 'login_attempts/' + emailKey(email))),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 8000))
    ]);
    if (!snap.exists()) return { blocked: false };
    const data = snap.val();
    const dentroDaJanela = (Date.now() - (data.firstAttempt || 0)) < LOCKOUT_WINDOW_MS;
    if (dentroDaJanela && (data.count || 0) >= LOCKOUT_MAX) {
      const remainingMs = LOCKOUT_WINDOW_MS - (Date.now() - data.lastAttempt);
      return { blocked: true, remainingMinutes: Math.max(1, Math.ceil(remainingMs / 60000)) };
    }
    return { blocked: false };
  } catch (e) {
    console.warn('ZELO auth: falha ao verificar bloqueio de tentativas', e);
    return { blocked: false };
  }
}

async function registerFailedLogin(email) {
  try {
    const key = emailKey(email);
    const r = ref(db, 'login_attempts/' + key);
    const snap = await get(r);
    const now = Date.now();
    let count = 1, firstAttempt = now;
    if (snap.exists()) {
      const data = snap.val();
      if ((now - (data.firstAttempt || 0)) < LOCKOUT_WINDOW_MS) {
        count = (data.count || 0) + 1;
        firstAttempt = data.firstAttempt;
      }
    }
    await set(r, { count, firstAttempt, lastAttempt: now });
    return count;
  } catch (e) {
    console.warn('ZELO auth: falha ao registar tentativa falhada', e);
    return 0;
  }
}

async function clearLoginAttempts(email) {
  try { await remove(ref(db, 'login_attempts/' + emailKey(email))); }
  catch (e) { /* não bloqueante */ }
}

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Verifica acesso a um módulo (ou a um item específico dentro dele).
// Acesso por omissão de cada perfil aos módulos, usado apenas quando o
// utilizador não tem uma permissão explícita configurada (em Permissões, no
// admin_utilizadores.html) para esse módulo — uma permissão explícita
// continua sempre a ganhar a este valor por omissão.
// Módulos existentes: estatistica, informacoes_zelo, movimento_mensal,
// procedimentos_enfermagem, servicos, sistemas_independentes.
// sistemas_independentes ("Sistemas Locais") passou a ser só para admin — o
// admin bypassa sempre esta tabela (ver hasModuleAccess), por isso o valor
// aqui é false para todos os outros perfis, sem exceção. tdt e
// tecnico_farmacia, que só usavam Sistemas Locais (não tinham "servicos"),
// passam a ter acesso a "servicos" em vez disso, já que as ferramentas que
// usavam (Laboratório, Imagiologia, Farmácia) foram promovidas para lá.
const ROLE_DEFAULT_PERMISSOES = {
  direcao:          { estatistica:'leitura', servicos:'leitura', procedimentos_enfermagem:'leitura', movimento_mensal:'leitura', sistemas_independentes:false, informacoes_zelo:true },
  supervisor:       { estatistica:'leitura', servicos:'leitura', procedimentos_enfermagem:'leitura', movimento_mensal:'leitura', sistemas_independentes:false, informacoes_zelo:true },
  chefe_servico:    { estatistica:'leitura', servicos:true, procedimentos_enfermagem:true, movimento_mensal:true, sistemas_independentes:false, informacoes_zelo:true },
  enfermeiro_chefe: { estatistica:'leitura', servicos:true, procedimentos_enfermagem:true, movimento_mensal:true, sistemas_independentes:false, informacoes_zelo:true },
  medico:           { estatistica:false, servicos:true, procedimentos_enfermagem:'leitura', movimento_mensal:false, sistemas_independentes:false, informacoes_zelo:true },
  enfermeiro:       { estatistica:false, servicos:true, procedimentos_enfermagem:true, movimento_mensal:false, sistemas_independentes:false, informacoes_zelo:true },
  tdt:              { estatistica:false, servicos:true, procedimentos_enfermagem:false, movimento_mensal:false, sistemas_independentes:false, informacoes_zelo:true },
  secretario:       { estatistica:false, servicos:'leitura', procedimentos_enfermagem:false, movimento_mensal:true, sistemas_independentes:false, informacoes_zelo:true },
  tecnico_farmacia: { estatistica:false, servicos:true, procedimentos_enfermagem:false, movimento_mensal:false, sistemas_independentes:false, informacoes_zelo:true },
  psicologo:        { estatistica:false, servicos:true, procedimentos_enfermagem:false, movimento_mensal:false, sistemas_independentes:false, informacoes_zelo:true },
  funcionario:      { estatistica:true, servicos:true, procedimentos_enfermagem:true, movimento_mensal:true, sistemas_independentes:false, informacoes_zelo:true },
};

function roleDefaultPermForModule(role, mod) {
  const tabela = ROLE_DEFAULT_PERMISSOES[role] || ROLE_DEFAULT_PERMISSOES.funcionario;
  return tabela[mod];
}

// permissoes[mod] pode ser: ausente (usa a omissão do perfil, ver acima)/
// true/'editar'/'leitura' = módulo acessível; false = módulo todo bloqueado;
// objeto {itemSlug: false, ..., _nivel?: 'leitura'} = bloqueio item a item
// (ausência no objeto = permitido), com nível opcional (por omissão 'editar').
// Páginas com acesso por função (o administrador pode abrir ou fechar a
// página a qualquer pessoa em Permissões — fica em permissoes._paginas
// ['modulo|item'] = true/false, que ganha sempre a esta regra):
//   • Movimento Hospitalar (enfermarias, UCI e resumo mensal): chefes de
//     serviço, enfermeiros-chefes e administradores. O Movimento do Banco de
//     Urgência fica de fora (segue a permissão normal).
//   • Controlo de Pacientes: enfermeiros, chefes de serviço, enfermeiros-
//     chefes, secretários e administradores.
const ROLES_MOVIMENTO = ['admin', 'chefe_servico', 'enfermeiro_chefe'];
const ROLES_CONTROLO_PACIENTES = ['admin', 'chefe_servico', 'enfermeiro_chefe', 'enfermeiro', 'secretario'];
const ROLES_CP_SEMPRE = ['enfermeiro', 'enfermeiro_chefe'];
// Páginas do Serviço de Estatística que o administrador pode abrir a uma
// pessoa em Permissões (caixa da página → permissoes._paginas['modulo|item']).
// Sem caixa própria vale a permissão que a pessoa já tinha (módulo/página).
const PAGINAS_POR_AUTORIZACAO = {
  'sistemas_independentes|movimento_hospitalar_geral': 1, 'sistemas_independentes|dias_cama_doente': 1,
  'sistemas_independentes|fluxograma_relatorio': 1, 'sistemas_independentes|dnh_boletim': 1,
  'estatistica|internamento_diario': 1
};
function ePaginaPorAutorizacao(mod, itemSlug) { return !!PAGINAS_POR_AUTORIZACAO[mod + '|' + (itemSlug || '')]; }
function eMovimentoHospitalar(mod, itemSlug) {
  return mod === 'movimento_mensal' && itemSlug !== 'banco_urgencia';
}
function eControloPacientes(mod, itemSlug) {
  return mod === 'sistemas_independentes' && /^controlo_pacientes_/.test(itemSlug || '');
}
function papeisDaPagina(mod, itemSlug) {
  if (ePaginaPorAutorizacao(mod, itemSlug)) return ['admin'];
  if (eMovimentoHospitalar(mod, itemSlug)) return ROLES_MOVIMENTO;
  if (eControloPacientes(mod, itemSlug)) return ROLES_CONTROLO_PACIENTES;
  return null;
}
function hasModuleAccess(role, permissoes, mod, itemSlug) {
  if (role === 'admin') return true;
  const papeis = papeisDaPagina(mod, itemSlug);
  // Controlo de Pacientes: TODOS os enfermeiros (e chefes de enfermagem) têm
  // acesso, em todos os serviços — a pedido do utilizador; nenhuma caixa
  // desmarcada em Permissões lhes tira o acesso.
  if (eControloPacientes(mod, itemSlug) && ROLES_CP_SEMPRE.indexOf(role) !== -1) return true;
  if (papeis) {
    let explicito = permissoes && permissoes._paginas ? permissoes._paginas[mod + '|' + (itemSlug || '')] : undefined;
    // Movimentos juntos (Medicina Interna; UCI / Cuidados Intermédios): valem
    // as permissões dadas antes às páginas antigas que foram juntas.
    const JUNTOS = { medicina_interna: ['medicina_homem', 'medicina_mulher'], uci: ['uci_intensivo', 'uci_intermedio'],
      controlo_pacientes_uci: ['controlo_pacientes_uci_intensivo', 'controlo_pacientes_uci_intermedio'] };
    if (explicito === undefined && JUNTOS[itemSlug] && permissoes && permissoes._paginas) {
      const v = JUNTOS[itemSlug].map(x => permissoes._paginas[mod + '|' + x]);
      if (v.some(x => x === true)) explicito = true; else if (v.every(x => x === false)) explicito = false;
    }
    // Partes (Medicina Homem/Mulher; UCI; Cuidados Intermédios): sem permissão
    // própria, seguem a dada à página junta.
    if (explicito === undefined && permissoes && permissoes._paginas) {
      const mae = Object.keys(JUNTOS).filter(k => JUNTOS[k].indexOf(itemSlug) >= 0)[0];
      if (mae) explicito = permissoes._paginas[mod + '|' + mae];
    }
    if (explicito === true || explicito === false) return explicito;
    // Sem caixa própria, todas as pessoas mantêm as permissões que já tinham
    // nestas páginas (as do módulo/página, como antes).
    if (ePaginaPorAutorizacao(mod, itemSlug)) return acessoPorModulo(role, permissoes, mod, itemSlug);
    return papeis.indexOf(role) !== -1;
  }
  return acessoPorModulo(role, permissoes, mod, itemSlug);
}
function acessoPorModulo(role, permissoes, mod, itemSlug) {
  let modPerm = permissoes ? permissoes[mod] : undefined;
  if (modPerm === undefined) modPerm = roleDefaultPermForModule(role, mod);
  if (modPerm === false) return false;
  if (modPerm === true || modPerm === undefined || modPerm === null || modPerm === 'editar' || modPerm === 'leitura') return true;
  if (typeof modPerm === 'object') {
    if (!itemSlug) return true;
    // Registos de VIH: sem permissão própria, seguem a página-mãe do serviço.
    const HERDA = { registo_vih_laboratorio: 'laboratorio_geral', registo_vih_hemoterapia: 'hemoterapia',
      // Procedimentos — Banco de Trauma: sem caixa própria, segue o Banco de Urgência.
      banco_trauma: 'banco_urgencia' };
    if (modPerm[itemSlug] === undefined && HERDA[itemSlug]) return modPerm[HERDA[itemSlug]] !== false;
    return modPerm[itemSlug] !== false;
  }
  return true;
}

// Devolve o nível de acesso ('editar' ou 'leitura') a um módulo já autorizado.
// Administradores têm sempre nível 'editar'.
function getModuleAccessLevel(role, permissoes, mod) {
  if (role === 'admin') return 'editar';
  let modPerm = permissoes ? permissoes[mod] : undefined;
  if (modPerm === undefined) modPerm = roleDefaultPermForModule(role, mod);
  if (modPerm === 'leitura') return 'leitura';
  if (modPerm && typeof modPerm === 'object' && modPerm._nivel === 'leitura') return 'leitura';
  return 'editar';
}

// ── Perfil guardado neste aparelho (o mesmo que zelo_pagegate.js usa) ──
// Permite entrar com a rede muito lenta: o último perfil confirmado vale até
// a confirmação em segundo plano chegar.
function chavePerfilCache(uid) { return 'zeloPerfilCache_' + uid; }
function guardarPerfilCache(uid, perfil) { try { localStorage.setItem(chavePerfilCache(uid), JSON.stringify({ perfil: perfil, ts: Date.now() })); } catch (e) {} }
function lerPerfilCache(uid) { try { const o = JSON.parse(localStorage.getItem(chavePerfilCache(uid)) || 'null'); return o && o.perfil ? o.perfil : null; } catch (e) { return null; } }
// Prazos crescentes para ler o perfil numa rede lenta: 10 s, 20 s, 30 s, 45 s, 60 s…
function prazoTentativa(i) { return [10000, 20000, 30000, 45000][i] || 60000; }

export {
  app, auth, db, ref, get, set, update, remove, onValue, query, orderByChild, orderByKey, limitToLast,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  onAuthStateChanged, setPersistence, browserLocalPersistence, browserSessionPersistence,
  fetchUserProfile, fetchUserProfileOuFalhar, guardarPerfilCache, lerPerfilCache, prazoTentativa, isFirstAdminNeeded, startInactivityWatch, logAuditEvent,
  checkLoginLockout, registerFailedLogin, clearLoginAttempts, touchLastAccess, escapeHtml,
  hasModuleAccess, getModuleAccessLevel, ROLE_DEFAULT_PERMISSOES, eMovimentoHospitalar,
  eControloPacientes, papeisDaPagina, ROLES_MOVIMENTO, ROLES_CONTROLO_PACIENTES, ePaginaPorAutorizacao
};

window.ZeloAuth = {
  app, auth, db, ref, get, set, update, remove, onValue, query, orderByChild, orderByKey, limitToLast,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail,
  onAuthStateChanged, setPersistence, browserLocalPersistence, browserSessionPersistence,
  fetchUserProfile, fetchUserProfileOuFalhar, isFirstAdminNeeded, startInactivityWatch, logAuditEvent,
  checkLoginLockout, registerFailedLogin, clearLoginAttempts, touchLastAccess, escapeHtml,
  hasModuleAccess, getModuleAccessLevel, ROLE_DEFAULT_PERMISSOES, eMovimentoHospitalar,
  eControloPacientes, papeisDaPagina
};
