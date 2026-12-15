// ── ZELO — Service worker: o sistema abre e funciona sem internet ──
// • Guarda em cache as páginas, os scripts, os ícones, as bibliotecas externas
//   (PDF, gráficos, Excel) e o SDK do Firebase. Na 1.ª vez que o sistema abre
//   num computador, descarrega tudo em segundo plano, aos poucos (uma só vez);
//   depois só o que muda.
// • Scripts, estilos, imagens e letras do sistema: cópia guardada PRIMEIRO
//   (abre logo, mesmo com rede lenta) e atualizada em segundo plano. Cada
//   mudança de código leva uma versão nova no endereço (?v=…), que é sempre
//   descarregada; um script sem versão é atualizado na abertura seguinte.
// • Páginas: rede primeiro, mas no máximo 2 s; com rede lenta abre a cópia
//   guardada e, quando a versão nova chega, a página mostra um aviso para
//   atualizar («zelo-versao-nova») — nunca fica presa a carregar.
// • Bibliotecas externas e letras: cache primeiro, atualizada em fundo.
// • Nunca guarda pedidos de autenticação nem da base de dados do Firebase —
//   os dados vivem no aparelho (localStorage/IndexedDB) e a fila de
//   sincronização (zelo_sync.js) envia-os quando a rede voltar.
const VERSAO = 'v243';
// Nome fixo a partir de agora: com os scripts versionados (?v=…) e as páginas
// revalidadas em fundo, não é preciso apagar a cache inteira a cada versão
// (isso obrigava a descarregar tudo de novo numa rede lenta).
const SHELL_CACHE = 'zelo-shell-v255';
const SDK_CACHE = 'zelo-sdk-v3';
const NETWORK_TIMEOUT_MS = 3000;
const NAV_TIMEOUT_MS = 2500;
const PRECACHE = ["Anatomia_Patologica.html", "Centro_Hemodialise.html", "Dashboard.html", "Estatistica.html", "Estomatologia.html", "Hemoterapia.html", "Lavandaria_Esterilizacao.html", "Morgue.html", "Oftalmologia.html", "Otorrinolaringologia.html", "Supervisao_Hospital.html", "admin_setup.html", "admin_utilizadores.html", "banco_fisioterapia_v1-1-1.html", "fisioterapia.html", "zelo_fisio.js", "internamento_relatorio_diario.html", "zelo_int_diario.js", "zelo_morgue.js", "zelo_ficha.js", "zelo_sup_ficha.js", "zelo_lav_ficha.js", "zelo_sup_enf.js", "zelo_sec_registo.js", "zelo_sec_direccoes.js", "pequena_cirurgia.html", "zelo_pc_ficha.js", "zelo_calendario.js", "banco_urgencia.html", "bancos_index.html", "base_dados.html", "bloco_operatorio_ficha_operatoria.html", "bloco_operatorio_registo_diario.html", "cirurgia_geral_movimento.html", "consulta_externa_geral.html", "controlo_faltas_gepedema.html", "controlo_pacientes_cirurgia_geral.html", "controlo_pacientes_maxilo_facial.html", "controlo_pacientes_pequena_cirurgia.html", "zelo_cp_observacao.js", "zelo_cp_procedimentos.js", "zelo_cp_sinistralidade.js", "controlo_pacientes_medicina_interna.html", "controlo_pacientes_nefrologia.html", "controlo_pacientes_neurocirurgia.html", "controlo_pacientes_ortopedia.html", "controlo_pacientes_uci.html", "controlo_pacientes_uci_intensivo.html", "controlo_pacientes_uci_intermedio.html", "farmacia_central.html", "fluxograma_relatorio.html", "consumo_firebase.html", "recolha_dias_cama.html", "dias_cama_doente.html", "dnh_boletim.html", "arquivo_registos_antigos.html", "zelo_dnh.js", "banco_urgencia_movimento.html", "zelo_bu.js", "zelo_pbi.js", "zelo_diag.js", "zelo_diag_pesquisa.js", "zelo_bloco_estudo.js", "zelo_bloco_canceladas.js", "zelo_lab_origem.js", "zelo_estudo.js", "relatorio_hospital.html", "zelo_rh_modelo.js", "zelo_relatorio_hospital.js", "zelo_rh_importar.js", "zelo_mov_pdf_a.js", "zelo_folha_dias_cama.js", "zelo_dias_cama.js", "zelo_pdf_tardio.js", "zelo_proc_modelo.js", "zelo_proc_historico.js", "zelo_proc_quem.js", "zelo_proc_bloqueio.js", "fonts/inter-400.woff2", "fonts/inter-500.woff2", "fonts/inter-600.woff2", "fonts/inter-700.woff2", "fonts/inter-800.woff2", "fonts/jetbrains-mono-400.woff2", "fonts/jetbrains-mono-500.woff2", "fonts/jetbrains-mono-600.woff2", "fonts/jetbrains-mono-700.woff2", "lib/jspdf-2.5.2.min.js", "lib/jspdf-4.2.1.min.js", "lib/jspdf-autotable-3.8.4.min.js", "zelo_cid_carregar.js", "hemoterapia.html", "imagiologia_radiologia_geral.html", "index.html", "informacoes_zelo.html", "laboratorio_geral.html", "maxilo_facial_movimento.html", "medicina_homem_movimento.html", "medicina_interna_movimento.html", "medicina_mulher_movimento.html", "movimento_hospitalar_geral.html", "movimento_mensal.html", "nefrologia_movimento.html", "neurocirurgia_movimento.html", "ortopedia_movimento.html", "perfil.html", "procedimentos_enfermagem_banco_urgencia.html", "procedimentos_enfermagem_banco_trauma.html", "procedimentos_enfermagem_bloco_operatorio.html", "procedimentos_enfermagem_cirurgia_geral.html", "procedimentos_enfermagem_consulta_externa.html", "procedimentos_enfermagem_geral.html", "procedimentos_enfermagem_hospital_dia.html", "procedimentos_enfermagem_index.html", "procedimentos_enfermagem_maxilo_facial.html", "procedimentos_enfermagem_medicina_homem.html", "procedimentos_enfermagem_medicina_mulher.html", "procedimentos_enfermagem_nefrologia.html", "procedimentos_enfermagem_neurocirurgia.html", "procedimentos_enfermagem_ortopedia.html", "procedimentos_enfermagem_uci_cuidados_intermedios.html", "psicologia_atendimento.html", "registo_hiv.html", "registo_vih_hemoterapia.html", "registo_vih_laboratorio.html", "relatorios_anuais.html", "relatorios_anuais_dados.json", "reprografia.html", "secretaria_geral.html", "secretaria_relatorios_medicos.html", "urgencia_24h.html", "urgencia_modelos.js", "urgencia_pdf.js", "zelo_sec_relatorios.js", "servicos.html", "sistemas_independentes.html", "testagem_vih_estatistica.html", "uci_intensivo_movimento.html", "uci_intermedio_movimento.html", "uci_movimento.html", "zelo_assistente.js", "zelo_auditoria.js", "zelo_auth.js", "zelo_auto_backup.js", "zelo_bloco_layout.js", "zelo_bloco_v2.js", "zelo_cabecalho.js", "zelo_cid.js", "zelo_cid10.js", "zelo_cid_busca.js", "zelo_cp_fora.js", "zelo_cp_novo.js", "zelo_cp_saida.js", "zelo_cp_editar.js", "zelo_cp_camas.js", "zelo_sem_guardar_senha.js", "zelo_cp_layout.js", "zelo_sec_layout.js", "zelo_sec_acesso.js", "zelo_sec_painel.js", "zelo_cp_listas.js", "zelo_cp_nup.js", "zelo_cp_alergias.js", "zelo_cp_dados_pessoais.js", "zelo_cp_arquivo.js", "zelo_fecho_mes.js", "zelo_cp_processo.js", "zelo_cp_relatorio.js", "zelo_cp_uci.js", "zelo_espera.js", "zelo_feriados.js", "zelo_firebase_config.js", "zelo_graficos.js", "zelo_icones.js", "zelo_indexeddb.js", "zelo_armazem.js", "zelo_ls_seguro.js", "zelo_pptx_produtividade.js", "zelo_ce_escala.js", "zelo_ce_locais.js", "zelo_ce_painel.js", "zelo_ce_painel.css", "lib/pptxgen-3.12.0.bundle.js", "zelo_loading.js", "zelo_menu_flutuante.js", "zelo_menu_pagina.js", "zelo_merge.js", "zelo_mov_auto.js", "zelo_mov_v2.js", "zelo_mov_soma.js", "zelo_mov_limpeza.js", "zelo_movimento_grelha.js", "zelo_obrigatorios.js", "zelo_pagegate.js", "zelo_pagegate_watchdog.js", "zelo_pdf.js", "zelo_pdf_guardar.js", "jspdf.umd.min.js", "jspdf.plugin.autotable.min.js", "zelo_proc_layout.js", "zelo_proc_claro.js", "zelo_proc_pdf.js", "zelo_protecao_ecra.js", "zelo_relatorios.js", "zelo_save_feedback.js", "zelo_service_nav.js", "zelo_servicos_menu.js", "zelo_sync.js", "zelo_consumo.js", "zelo_medicao.js", "zelo_sync_banco.js", "zelo_sync_objeto.js", "zelo_sync_registos.js", "zelo_theme.js", "zelo_ultima_alteracao.js", "zelo_video_cp.js", "zelo_video_movimento.js", "zelo_video_setores.js", "zelo_vih.js", "zelo_vih_monitor.js", "chart.umd.min.js", "zelo_tokens.css", "zelo_vih.css", "icons/apple-touch-icon.png", "icons/favicon-16.png", "icons/favicon-32.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-192.png", "icons/icon-maskable-512.png", "icons/login_fundo_desfocado.jpg", "icons/login_equipa2.webp", "icons/logo.png", "icons/yuri_matias.jpg", "icons/zelo.ico", "manifest.json"];
const PRECACHE_EXTERNO = ["https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js", "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js", "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js", "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js", "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js", "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.31/jspdf.plugin.autotable.min.js", "https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js", "https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js", "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js", "https://unpkg.com/xlsx-js-style@1.2.0/dist/xlsx-js-style.min.js", "https://unpkg.com/xlsx@0.18.5/dist/xlsx.full.min.js", "https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/dist/xlsx-js-style.min.js"];

self.addEventListener('install', () => { self.skipWaiting(); });

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => n !== SHELL_CACHE && n !== SDK_CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
      .then(() => { preCarregar(); })
  );
});

// Descarrega aos poucos (2 de cada vez) o que ainda não está em cache.
let aPreCarregar = false;
async function preCarregar() {
  if (aPreCarregar) return; aPreCarregar = true;
  try {
    const shell = await caches.open(SHELL_CACHE), sdk = await caches.open(SDK_CACHE);
    const tarefas = PRECACHE.map((f) => [shell, new URL(f, self.registration.scope).href])
      .concat(PRECACHE_EXTERNO.map((u) => [sdk, u]));
    let i = 0;
    async function trabalhador() {
      while (i < tarefas.length) {
        const [cache, url] = tarefas[i++];
        try {
          if (await cache.match(url, { ignoreSearch: true })) continue;
          const res = await fetch(url, { cache: 'no-cache' });
          if (res.ok || res.type === 'opaque') await cache.put(url, res);
        } catch (e) { /* sem rede: tenta noutra altura */ }
      }
    }
    await Promise.all([trabalhador(), trabalhador()]);
  } finally { aPreCarregar = false; }
}
self.addEventListener('message', (e) => { if (e.data === 'zelo-precarregar') preCarregar(); });

function ehExterno(url) {
  return (url.hostname === 'www.gstatic.com' && url.pathname.includes('/firebasejs/')) ||
    /(^|\.)cdnjs\.cloudflare\.com$|(^|\.)cdn\.jsdelivr\.net$|(^|\.)unpkg\.com$|^fonts\.googleapis\.com$|^fonts\.gstatic\.com$/.test(url.hostname);
}
function ehPedidoDeDadosFirebase(url) {
  return /firebaseio\.com$|firebasedatabase\.app$|identitytoolkit|securetoken|firebaseinstallations/.test(url.hostname) ||
    (/googleapis\.com$/.test(url.hostname) && url.hostname !== 'fonts.googleapis.com');
}
function comLimiteDeTempo(promessa, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promessa.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (ehPedidoDeDadosFirebase(url)) return;

  // Bibliotecas externas e letras: cache primeiro, atualiza em fundo.
  if (ehExterno(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(SDK_CACHE);
      const cached = await cache.match(req);
      const rede = fetch(req).then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; });
      if (cached) { rede.catch(() => {}); return cached; }
      return rede;
    })());
    return;
  }

  // Ficheiros do sistema (não páginas): cópia guardada primeiro, atualizada em fundo.
  if (url.origin === self.location.origin && req.mode !== 'navigate' && !/\.html?$/i.test(url.pathname) && !/\/$/.test(url.pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const exata = await cache.match(req);
      const rede = fetch(req, { cache: 'no-cache' }).then((res) => {
        if (res.ok) { cache.put(req, res.clone()); if (url.search) cache.put(url.origin + url.pathname, res.clone()); }
        return res;
      });
      if (exata) { rede.catch(() => {}); return exata; }
      // Versão nova (?v=…) ainda sem cópia: espera a rede (até 3 s) e, se não
      // chegar, usa a versão anterior guardada — nunca deixa a página parada.
      const anterior = url.search ? await cache.match(url.origin + url.pathname) : null;
      if (!anterior) return rede;
      try { return await comLimiteDeTempo(rede, NETWORK_TIMEOUT_MS); }
      catch (e) { rede.catch(() => {}); return anterior; }
    })());
    return;
  }

  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      const cached = await cache.match(req) || await cache.match(req, { ignoreSearch: true });
      // Pede sempre ao servidor a versão mais recente (passa por cima da cache
      // HTTP de ~10 min do GitHub Pages; o servidor responde 304 se não mudou).
      // Páginas: o limite de tempo conta até a página chegar INTEIRA (numa rede
      // lenta a resposta começa depressa mas o resto demora muito a chegar).
      const pedidoDeRede = fetch(req, { cache: 'no-cache' }).then(async (res) => {
        if (!res.ok) return res;
        const corpo = await res.arrayBuffer();
        const inteira = new Response(corpo, { status: res.status, statusText: res.statusText, headers: res.headers });
        cache.put(req, inteira.clone()); if (url.search) cache.put(url.origin + url.pathname, inteira.clone());
        return inteira;
      });
      // Navegação imediata: a página já guardada neste computador abre logo;
      // a versão do servidor chega em segundo plano e, se for diferente, a
      // página é avisada (como antes). Sem cópia guardada, vem da rede.
      if (cached && req.mode === 'navigate') {
        const antigaTxt = cached.clone().text().catch(() => '');
        pedidoDeRede.then(async (res) => {
          const antiga = await antigaTxt, nova = await res.clone().text().catch(() => antiga);
          if (res.ok && nova !== antiga) {
            const cl = await self.clients.matchAll({ type: 'window' });
            cl.forEach((c) => { try { c.postMessage({ tipo: 'zelo-versao-nova', url: req.url }); } catch (x) {} });
          }
        }).catch(() => {});
        return cached;
      }
      // Páginas: espera mais em rede lenta (3G) antes de mostrar a cópia guardada.
      const limite = req.mode === 'navigate' ? NAV_TIMEOUT_MS : NETWORK_TIMEOUT_MS;
      try {
        return await comLimiteDeTempo(pedidoDeRede, limite);
      } catch (e) {
        if (cached && req.mode === 'navigate') {
          // Mostrou a cópia antiga: quando a nova chegar, avisa a página.
          const antiga = await cached.clone().text().catch(() => '');
          pedidoDeRede.then(async (res) => {
            const nova = await res.clone().text().catch(() => antiga);
            if (res.ok && nova !== antiga) {
              const cl = await self.clients.matchAll({ type: 'window' });
              cl.forEach((c) => { try { c.postMessage({ tipo: 'zelo-versao-nova', url: req.url }); } catch (x) {} });
            }
          }).catch(() => {});
        } else pedidoDeRede.catch(() => {});
        if (cached) return cached;
        try { return await pedidoDeRede; }
        catch (e2) {
          // Página ainda nunca aberta neste computador e sem internet.
          if (req.mode === 'navigate') {
            const inicio = await cache.match('index.html', { ignoreSearch: true });
            return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ZELO — sem internet</title>' +
              '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0D1B3E;font-family:Inter,Arial,sans-serif;color:#fff;text-align:center;padding:20px">' +
              '<div><h2>Sem internet</h2><p style="color:#CBD5E1;max-width:420px">Esta página ainda não foi guardada neste computador. As páginas já abertas antes funcionam sem internet.</p>' +
              (inicio ? '<a href="index.html" style="color:#7DD3FC;font-weight:700">Voltar ao Início</a>' : '') + '</div></body>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
          }
          throw e2;
        }
      }
    })());
  }
});
