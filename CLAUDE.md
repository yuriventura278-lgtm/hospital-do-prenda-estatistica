# ZELO — Sistema Estatístico do Hospital do Prenda

Instruções permanentes para quem trabalha neste projeto (incluindo o Claude Code).
Escrever sempre em **português de Angola/Portugal**. O utilizador prefere ver
propostas de design **em imagem antes de implementar**.

---

## 🛡️ PROTOCOLO PERMANENTE — PRESERVAÇÃO, SEGURANÇA E OPTIMIZAÇÃO DO PROJETO

Trabalha sempre sobre o projeto existente. O objetivo é melhorar o desempenho, a
velocidade, a eficiência, a segurança e a experiência do utilizador, sem destruir,
apagar, comprometer ou perder qualquer trabalho anteriormente desenvolvido.

### 1. Preservação do projeto
- Não apagar ficheiros, pastas, componentes, páginas, funcionalidades ou códigos existentes.
- Não reconstruir o projeto do zero.
- Não substituir ficheiros completos quando uma alteração pontual for suficiente.
- Não alterar o design, layout, cores, tipografia, menus ou identidade visual sem autorização.
- Não remover funcionalidades que já estejam implementadas.
- Não alterar rotas, APIs, autenticação, permissões ou configurações sem necessidade comprovada.
- Preservar toda a estrutura e lógica existente.

### 2. Proteção dos dados
- Não apagar, limpar, reinicializar ou sobrescrever dados existentes.
- Não eliminar utilizadores, registos, históricos, documentos, configurações ou conteúdos.
- Não executar operações de reset, DROP, TRUNCATE ou DELETE em massa.
- Não alterar a estrutura da base de dados sem autorização prévia.
- Não comprometer dados de produção durante testes.
- Preservar os dados existentes e garantir que as novas funcionalidades são compatíveis com eles.
- **Nenhuma página pode ocultar dados já guardados**: os dias passados têm de aparecer,
  sempre corretos, quando pedidos. Nos procedimentos, nenhum dado pode sumir nem ficar oculto.

### 3. Análise antes de qualquer alteração
- Analisar a estrutura atual do projeto e identificar os ficheiros relacionados.
- Verificar as dependências entre componentes.
- Identificar a causa real do problema antes de o corrigir.
- Avaliar os riscos e escolher a solução mais segura, simples e menos invasiva.
- Não alterar nada sem compreender o impacto da alteração.

### 4. Optimização e desempenho
Prioridades: menos tempo de carregamento e de processamento; bom desempenho em
telemóveis; menos consumo de internet; redes lentas e instáveis; JavaScript, CSS e
imagens optimizados; carregamento progressivo e lazy loading; cache inteligente e
segura; menos consultas ao servidor; processos redundantes eliminados (sem remover
funcionalidades); boa gestão de erros de rede; interface nunca bloqueada; responsivo
sem mudar o design.

### 5. Alterações cirúrgicas
- Modificar só os ficheiros necessários; manter intacto o código não relacionado.
- Sem refatorações globais desnecessárias nem bibliotecas pesadas sem necessidade.
- Não mexer em vários módulos ao mesmo tempo se o problema se resolve isoladamente.
- Não substituir uma funcionalidade por outra sem garantir todas as capacidades anteriores.
- Alteração estrutural necessária → explicar primeiro e aguardar autorização.

### 6. Backup e controlo de versões
- Antes de modificar: verificar o estado do Git, confirmar alterações não guardadas e
  criar um ponto de recuperação (ex.: `git tag recuperacao-<tarefa>`).
- Trabalhar no ramo de trabalho, nunca diretamente no ramo publicado.
- Manter a versão estável intacta; não sobrescrever alterações anteriores.
- **Não fazer merge, publicação (deploy) nem operações irreversíveis sem autorização
  expressa do utilizador.** O fluxo é: testar → commit e push no ramo de trabalho →
  abrir o PR → aguardar «pode publicar» → só então fazer o merge.

### 7. Testes obrigatórios (depois de cada alteração)
Erros de sintaxe e de consola; páginas e componentes afetados; navegação e links;
formulários e botões; autenticação e permissões quando aplicável; dados existentes
continuam acessíveis; nenhuma funcionalidade anterior deixou de funcionar; versão
telemóvel e computador; desempenho com internet lenta quando possível.
Se um teste falhar, corrigir antes de dar a tarefa por concluída; se não for possível
corrigir com segurança, desfazer a alteração problemática e informar.

### 8. Internet lenta e processamento
Carregar só os dados necessários; paginação em grandes volumes; evitar pedidos
repetidos; cache segura; recursos optimizados; não bloquear a interface; carregamento
progressivo; mensagens de erro amigáveis e possibilidade de tentar de novo; preservar
o que o utilizador escreveu se a rede falhar; modo de internet fraca/offline parcial
quando a arquitetura o permitir.

### 9. Relatório final obrigatório
No fim de cada intervenção, informar:
1. O problema identificado.
2. A causa do problema.
3. Os ficheiros analisados.
4. Os ficheiros modificados.
5. O que foi alterado.
6. O que foi optimizado.
7. Os testes realizados.
8. Os resultados dos testes.
9. Se todas as funcionalidades anteriores foram preservadas.
10. Se existe algum risco, limitação ou melhoria pendente.

Nunca afirmar que um teste foi feito se não foi executado.

### 10. Regra de autorização
Se a tarefa exigir apagar ou substituir ficheiros, eliminar ou alterar dados, alterar
estruturas da base de dados, reconstruir módulos, modificar o design, remover
funcionalidades, alterar autenticação/permissões/configurações críticas ou executar
operações irreversíveis: **PARAR e pedir autorização antes de executar.**

### Princípio fundamental
**OPTIMIZAR, NÃO DESTRUIR. MELHORAR, NÃO RECONSTRUIR. CORRIGIR, NÃO APAGAR.
PRESERVAR, NÃO COMPROMETER.** A segurança e a preservação do projeto têm prioridade
sobre a velocidade de implementação. Nunca sacrificar funcionalidades ou dados
existentes para obter uma melhoria de desempenho sem autorização expressa.

---

## Notas técnicas do projeto

- **Arquitetura:** páginas HTML/JS estáticas (GitHub Pages), Firebase Realtime Database
  para sincronização entre computadores, IndexedDB/localStorage para guardar no
  computador (`zelo_armazem.js`, `zelo_indexeddb.js`), junção campo a campo
  (`zeloJuntarCampos` em `zelo_sync.js`).
- **Service worker (`sw.js`):** a cada alteração, subir `VERSAO` e `SHELL_CACHE`;
  ficheiros novos entram em `PRECACHE`. Os scripts são carregados com `?v=N` —
  subir a versão em todas as páginas que os usam quando o ficheiro muda.
- **Módulos comuns importantes:** `zelo_espera.js` (carregado em todas as páginas;
  carrega também `zelo_graficos.js` e `zelo_pbi.js`), `zelo_pdf.js` (modelo de PDF),
  `zelo_cabecalho.js`, `zelo_pagegate.js` (acesso). Os Procedimentos de Enfermagem
  partilham o código em `zelo_proc_modelo.js` (texto com zonas `@@Sn@@` preenchidas
  por cada página) e as camadas `zelo_proc_layout.js`, `zelo_proc_claro.js`,
  `zelo_proc_bloqueio.js`, `zelo_proc_historico.js`, `zelo_proc_pdf.js`.
- **Design:** paleta «Claro Clínico» (azul `#0B5CAD`, letra Inter / Plus Jakarta Sans);
  gráficos no estilo Power BI (`zelo_graficos.js`, `zelo_pbi.js`).
- **Testes:** Playwright (Chromium pré-instalado) com um Firebase simulado; verificar
  também o tema escuro e o telemóvel.
