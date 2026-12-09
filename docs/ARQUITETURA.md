# Arquitetura

## Visão geral

Site estático, 100% client-side. JavaScript "puro" (sem framework, sem build),
dividido em arquivos carregados por `<script>` comuns no fim do `index.html`.
Como são scripts clássicos, todas as funções e `const`/`let` de nível superior
ficam no **escopo global compartilhado** — um módulo enxerga o outro sem `import`.

Dependências — todas copiadas para o repositório, nenhuma de CDN
(ver [SEGURANCA.md](SEGURANCA.md)):

| Dependência | Onde | Uso |
|---|---|---|
| `xlsx-js-style@1.2.0` (fork do SheetJS, Apache-2.0) | `assets/vendor/xlsx-js-style/` | Ler XLSX/XLS/CSV e escrever o `.xlsx` com estilos |
| DM Sans e DM Mono (SIL OFL 1.1) | `assets/fonts/` | Tipografia da identidade visual |

A página declara uma Content-Security-Policy e não usa eventos embutidos no
HTML: as ações ficam em `ui/acoes.js` (`data-acao`).

## Fluxo de dados

```
 ESCALA_EMBUTIDA (dados/escala-sobreaviso.js) ─┐
 Planilhas enviadas ──► handleEscalaFiles() ───┴─► SCHEDULE_DAILY (enviadas em localStorage)
                                                     │
 Semana de referência ──► applyScheduleForWeek() ◄───┘
         │                         └──► grade de sobreaviso (tela)
         │                              + inputs ocultos sitre_<time>_<dia>
 Arquivo de GMs
   │
   ├─ .xml  → decodeTextBuffer() → parseGmsXml() ─┐
   └─ .xlsx/.xls/.csv → lerPlanilha() → processWorkbook()┤
                                                     ▼
                                 processRows(raw, nomeArquivo)    [processamento.js]
   1. buildResolver(headers)      – acha cada campo canônico (aliases)
   2. valida campos obrigatórios  – n_mudanca, assunto
   3. setWeekReference()          – mês/ano esperados
   4. detectDateSwap()            – o arquivo tem mês/dia invertidos?
   5. lê a escala (SITRE_ESCALA / SITRE_TRANSFER) dos inputs ocultos
   6. para cada linha:
        ├─ pula canceladas; filtra semana (se ligado)
        ├─ normaliza em `mid` (campos canônicos); consolida tooltip_img_N → categoria
        ├─ computePreAprovacao(mid)            → observações técnicas
        ├─ validarSolicitante, observacaoDia   → observações extras
        ├─ computeResponsavelDetalhado(mid)    → times + motivos
        ├─ computeDuracao, fmtDate             → colunas formatadas
        ├─ enrichExecutor(login)               → "Time: Nome" (planilha de responsáveis)
        └─ "Possui múltiplos responsáveis"
   7. ordena por número da GM
   8. atualiza métricas, gráfico, chips, "por que", tabela
                                                     ▼
                                     processedRows (estado global)
                                                     ▼
              downloadResult() (.xlsx) · downloadWord() (.doc) · generateEmailPreview()
```

## Módulos (ordem de carregamento)

A ordem no `index.html` importa apenas para código que **executa ao carregar**
(listeners, `buildSitreInputs()`, `initTheme`). Funções só são chamadas depois,
então referências entre arquivos funcionam em qualquer sentido.

| # | Arquivo | Responsabilidade | Principais símbolos |
|---|---|---|---|
| — | `versao.js` | Número da versão exibido no topo e na ata | `APP_VERSAO`, `APP_VERSAO_DATA` |
| 0 | `util/texto.js` | Busca por palavra inteira e leitura do campo Responsável | `contemTermo`, `timeDoSegmento`, `timesDoResponsavel` |
| 1 | `config/colunas.js` | Colunas de saída e mapeamento de cabeçalhos | `FINAL_COLS`, `COLUMN_ALIASES`, `REQUIRED_FIELDS`, `DATE_KEYS`, `normKey`, `buildResolver` |
| 2b | `motores/regras-especiais.js` | Regras de responsável exclusivo do comitê (TELECOM, TNSNAMES, logins exclusivos, Citrix) | `regraExclusiva`, `RESP_EXCLUSIVOS_LOGINS` |
| 2 | `motores/responsaveis.js` | Classificação de times | `TEAM_ORDER`, `TEAM_COLORS`, `parseSistemas`, `sistemasViaSitre` (Transferência Automática), `PROCESSO_TEAMS`, `AGRUPAMENTO_RULES`, `CATEGORIA_RULES`, `respFrom*`, `computeResponsavelDetalhado`, `computeResponsavel` |
| 3 | `motores/observacoes-tecnicas.js` | Alertas por GM | `HIGH_RISK_SYSTEMS`, `CRITICAL_SYSTEMS`, `computePreAprovacao` |
| 4 | `motores/datas.js` | Datas | `setWeekReference`, `detectDateSwap`, `_resolveDayMonth`, `parseDateFixed`, `dateToStr`, `fmtDate`, `dentroDaSemana`, `computeDuracao` |
| 5 | `motores/escala-execucao.js` | Dias permitidos por sistema | `ESCALA`, `DIAS_PT`, `validarEscala` |
| 6 | `ui/formatadores.js` | HTML de pílulas e escape | `isCancelled`, `pillFor`, `pillResp`, `esc` |
| 7 | `dados/feriados.js` | Feriados fixos, móveis e pontes da empresa | `FERIADOS_FIXOS`, `FERIADOS_MOVEIS`, `PONTES_EMPRESA` |
| 10 | `dados/escala-sobreaviso.js` | Escala embutida, **gerada** por `ferramentas/gerar_escala_embutida.py` | `ESCALA_EMBUTIDA`, `ESCALA_EMBUTIDA_FONTES` |
| 8 | `motores/calendario.js` | Feriados por ano (Páscoa calculada), feriado/fim de semana | `domingoDePascoa`, `feriadosDoAno`, `feriadosDoDia`, `isFeriado`, `feriadosLocaisDoDia`, `observacaoDia`, `rotuloAbrangencia` |
| 8c | `motores/escala-aplicacao.js` | Escala do time de Aplicação por tipo de GM e dia de execução (ex.: Sensedia) | `ESCALA_APLICACAO`, `escalaAplicacao`, `aplicarNomeAplicacao` |
| 9 | `motores/solicitante.js` | Login do solicitante | `SOLICITANTE_INVALIDOS`, `validarSolicitante` |
| 10b | `ui/ciclo.js` | Ciclo de GMs (terça 09:30 → terça 07:00): detecção pela data de hoje, navegação, semana especial, padrão | `cicloDe`, `fimParaInicio`, `definirCiclo`, `moverCiclo`, `ordemDiasDoCiclo`, `textoPeriodoCiclo` |
| 11 | `sobreaviso.js` | Grade da escala e resumo lateral | `SCHEDULE_DAILY`, `SITRE_ESCALA`, `SITRE_TRANSFER`, `applyScheduleForWeek`, `renderSobreavisoResumo`, `buildSitreInputs`, `toggleSitreTeam`, `getSitreAtivos` |
| 12 | `processamento.js` | Pipeline | `processedRows`, `_lastRaw`, `_activeFilter`, `processWorkbook`, `processRows` |
| 13b | `ui/avisos.js` | Quadro de avisos | `renderAvisos`, `feriadosNoPeriodo` |
| 13 | `ui/resultados.js` | Telas de resultado | `renderWhy`, `renderChart`, `renderFilterBar`, `setFilter`, `renderTable` |
| 14 | `exportacao/planilha.js` | `.xlsx` | `XLS_C`, `xlsHdr`, `xlsCell`, `montarAbaSobreaviso`, `downloadResult` |
| 14b | `exportacao/grafico-xlsx.js` | Gráfico nativo do Excel acrescentado ao `.xlsx` pronto (abre o zip com `XLSX.CFB` e grava `xl/charts`, `xl/drawings`, ligações e tipos) | `xlsxComGraficoDeBarras` |
| 15 | `exportacao/ata-word.js` | `.doc` | `downloadWord` |
| 16 | `ui/app.js` | Status/reset | `showStatus`, `showError`, `resetApp`, `reprocessar`, `onFiltroSemanaChange` |
| 17 | `entrada/planilha-responsaveis.js` | Login → nome/time | `RESPONSAVEIS_MAP`, `lookupResponsavel`, `enrichExecutor`, `handleRespFile` |
| 17b | `entrada/planilha-escala.js` | Planilhas da escala de sobreaviso (oficiais de Aplicações e Infra, ou simples) | `lerPlanilhaEscala`, `_detectarFormato`, `_escalaDosTurnos`, `montarEscala`, `handleEscalaFiles`, `ativarEscala`, `removerEscala`, `restaurarEscalaSalva` |
| 18 | `entrada/leitura-arquivo.js` | Leitura de arquivos | `decodeTextBuffer`, `lerPlanilha` (corrige codificação de CSV), `parseGmsXml`, `handleFile` |
| 19 | `exportacao/email.js` | E-mail semanal | `EMAIL_SECTIONS`, `DEFAULT_SOB_INFRA`, `toggleEmailPanel`, `generateEmailPreview`, `downloadEmailTxt`, `copyEmail` |
| 19b | `exportacao/email-pos-reuniao.js` | E-mail de programação pós-reunião a partir da planilha revisada: rascunho `.eml` com anexo ou cópia formatada | `lerPlanilhaRevisada`, `montarEmailPosReuniao`, `montarEml`, `handleRevisadaFile`, `baixarEmlPosReuniao`, `copiarEmailPosReuniao` |
| 20 | `ui/tema.js` | Tema e app bar | `toggleTheme`, `syncThemeButton`, `initTheme` |
| 21 | `ui/acoes.js` | Liga botões e campos às funções (`data-acao`), sem eventos no HTML | `ACOES_CLIQUE` |

## Layout da página

`index.html` tem duas colunas (`.layout`): `main.col-main` (cartão de envio,
status, resultados, e-mail) e `aside.col-side` (cartões Ciclo, Avisos e
Sobreaviso, fixos ao rolar). A grade completa da escala (`#scheduleInfo`) fica
na janela `#dlgEscala` (`<dialog>`), aberta por `data-acao="abrir-escala"`.
O resumo lateral do sobreaviso é montado por `renderSobreavisoResumo()` em
`sobreaviso.js`; o resumo visual do ciclo, por `atualizarResumoCiclo()` em
`ui/ciclo.js`.

## Estado global

| Variável | Onde | Conteúdo |
|---|---|---|
| `processedRows` | processamento.js | Linhas finais (objetos com as colunas de saída + campos internos `_…`) |
| `_lastRaw` / `fileName` | processamento.js | Linhas cruas e nome do arquivo, para **Reprocessar** |
| `_activeFilter` | processamento.js | Time selecionado nos chips da prévia |
| `_refMonth`, `_refYear`, `_swapDetected` | datas.js | Contexto da correção de datas |
| `SCHEDULE_DAILY` | sobreaviso.js | Escala diária carregada da planilha (vazia até o envio) |
| `SITRE_ESCALA`, `SITRE_TRANSFER` | sobreaviso.js | Escala da semana por time/dia e time da Transferência |
| `RESPONSAVEIS_MAP` | planilha-responsaveis.js | `{ LOGIN: { nome, time } }` |
| `sobRowsData` | email.js | Turnos de Infra digitados no painel de e-mail |

### Campos internos de cada linha processada

| Campo | Significado |
|---|---|
| `_numGM` | Número da GM como `number` (ou `null`), usado para ordenar e exportar |
| `_dtSolicitacao`, `_dtInicio`, `_dtFim` | Datas reais (`Date` em UTC) para exportar como data no Excel |
| `_respFontes` | `[{ time, motivos[] }]` — origem da classificação |
| `_pa_meta` | Observações: `{ count, text }` |
| `_diaObs` | Rótulo de feriado/fim de semana |
| `_executorLogin`, `_executorFound`, `_executorInfo` | Resultado da busca na planilha de responsáveis |

## Escala de sobreaviso — por que existem inputs ocultos

A versão antiga tinha uma grade editável (4 times × 7 dias + botões de
Transferência). A interface atual mostra apenas uma grade de leitura, mas o
pipeline continua lendo os **inputs ocultos** `sitre_<time>_<dia>` e os botões
`sitre_tog_<time>` criados por `buildSitreInputs()` dentro de `.sitre-scales`.
`applyScheduleForWeek()` preenche esses inputs a partir de `SCHEDULE_DAILY`, e
`processRows()` os lê de volta. Se for simplificar, dá para ler direto de
`SCHEDULE_DAILY`, mas é preciso ajustar `processRows`, `getSitreAtivos` e as
exportações juntos.

## Dados da empresa

- A escala de sobreaviso fica embutida no site, com **apenas nome e um
  sobrenome** e sem telefones. A regra é aplicada por `nomeCurto()`
  (`util/texto.js`) e pelo seu espelho no script gerador; vale também para
  planilhas enviadas pela tela e para escalas salvas por versões anteriores.
- Planilhas enviadas pela tela ficam no `localStorage` (chave
  `gms-escala-sobreaviso`) e valem sobre a embutida nos dias e campos que
  trazem; o link **descartar** volta à escala do site.
- A planilha de responsáveis não é versionada; é enviada a cada uso.

## Fusos horários

Todas as datas são tratadas em **UTC** (`getUTC*` / `Date.UTC`) para que o
horário exibido seja exatamente o do arquivo, sem conversão de fuso do navegador.
