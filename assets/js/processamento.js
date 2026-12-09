// Processador principal: transforma as linhas cruas do arquivo nas
// linhas finais (processedRows) e atualiza métricas e telas.

// ═══════════════════════════════════════════════════════════════════
// STATE
// ═══════════════════════════════════════════════════════════════════
let processedRows = [], fileName = '';
let _lastRaw = null;        // linhas cruas guardadas para reprocessamento
let _activeFilter = null;   // filtro de responsável ativo na tabela

// ═══════════════════════════════════════════════════════════════════
// MAIN PROCESSOR
// ═══════════════════════════════════════════════════════════════════
function processWorkbook(wb, name) {
  const ws  = wb.Sheets[wb.SheetNames[0]];
  const raw = XLSX.utils.sheet_to_json(ws, { defval:'', raw:true, cellDates:true });
  processRows(raw, name);
}

/**
 * Ponto único de processamento: recebe as linhas já normalizadas em
 * objetos { coluna: valor }, venham elas de planilha ou de XML.
 */
function processRows(raw, name) {
  _lastRaw = raw;
  _activeFilter = null;
  fileName = name;
  clearError();

  // Um arquivo recusado não pode deixar os dados do anterior em memória:
  // a exportação passaria a gerar a planilha errada em silêncio.
  const abortar = msg => { processedRows = []; _lastRaw = null; showError(msg); hideStatus(); };

  if (!raw || raw.length === 0) { abortar('Arquivo vazio ou sem registros.'); return; }

  // ── Lê semana de referência e define correção de mês ──────────
  // Cabeçalhos: varre algumas linhas porque colunas totalmente vazias
  // podem não aparecer na primeira.
  const headers = [...new Set(raw.slice(0, 50).flatMap(r => Object.keys(r)))];
  const { keyMap, resolve } = buildResolver(headers);

  // ── Layout reconhecido? ────────────────────────────────────────
  const faltando = REQUIRED_FIELDS.filter(f => !resolve(f));
  if (faltando.length) {
    const LABEL = { n_mudanca:'Número da GM', assunto:'Assunto' };
    abortar(
      'Layout não reconhecido — não foi possível localizar: ' +
      faltando.map(f => '"' + (LABEL[f] || f) + '"').join(', ') + '. ' +
      'Campos encontrados no arquivo: ' + headers.slice(0, 12).join(', ') +
      (headers.length > 12 ? ' …' : '') + '.'
    );
    return;
  }

  const iniRefEl = document.getElementById('semanaIni');
  const fimRefEl = document.getElementById('semanaFim');
  setWeekReference(
    iniRefEl ? iniRefEl.value : '',
    fimRefEl ? fimRefEl.value : ''
  );

  // Mostra confirmação do mês detectado
  const weekDetEl = document.getElementById('weekDetected');
  if (weekDetEl) {
    if (_refMonth > 0) {
      const MESES = ['','Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                     'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
      weekDetEl.style.display = 'block';
      weekDetEl.textContent = '✅ Mês de referência: ' + MESES[_refMonth] + '/' + _refYear
        + ' — datas com mês diferente serão corrigidas automaticamente.';
    } else {
      weekDetEl.style.display = 'none';
    }
  }

  // ── Detecta se esta exportação traz mês/dia invertidos ────────
  const DATE_FIELDS = ['data_solicitacao','previsao_implantacao_inicio','previsao_implantacao_fim'];
  const dateKeys = DATE_FIELDS.map(resolve).filter(Boolean);
  const swapInfo = detectDateSwap(raw, dateKeys);

  // ── Aplica escala automática pela data de início antes de ler os inputs ──
  applyScheduleForWeek(iniRefEl ? iniRefEl.value : '');

  // ── Read SITRE from UI — nome por dia + toggle de Transferência por time ──
  ['app','ctx','m365','inf'].forEach(team => {
    SITRE_ESCALA[team]   = {};
    const tog = document.getElementById('sitre_tog_' + team);
    SITRE_TRANSFER[team] = tog ? tog.classList.contains('active') : false;
    [0,1,2,3,4,5,6].forEach(d => {
      const inp  = document.getElementById('sitre_' + team + '_' + d);
      const nome = inp ? inp.value.trim() : '';
      if (nome && nome !== '—') {
        SITRE_ESCALA[team][d] = { nome };
      }
    });
  });

  const SOURCE_FIELDS = ['sistemas','agrupamento','descricao','n_mudanca','assunto','solicitante',
    'responsavel_tecnico','contato_responsavel_tecnico','data_solicitacao',
    'previsao_implantacao_inicio','previsao_implantacao_fim','situacao','categoria','demandas',
    'duracao_prevista','prioridade','responsavel_por_execucao',
    'processos_envolvidos'];

  // Filtro por semana — rede de segurança para arquivos que trazem
  // mais do que a semana corrente. Desligado por padrão: o arquivo
  // costuma já vir filtrado, e descartar em silêncio é pior que exibir.
  const semIni = iniRefEl ? iniRefEl.value : '';
  const semFim = fimRefEl ? fimRefEl.value : '';
  const filtroEl      = document.getElementById('filtroSemana');
  const filtrarSemana = !!(filtroEl && filtroEl.checked) && !!semIni && !!semFim;

  let cancelled = 0, foraSemana = 0;
  const rows = [];

  for (const rr of raw) {
    const sitKey = resolve('situacao');
    const sit    = sitKey ? String(rr[sitKey]||'') : '';
    if (isCancelled(sit)) { cancelled++; continue; }

    // Normalised source row
    const mid = {};
    SOURCE_FIELDS.forEach(k => {
      const rk = resolve(k); mid[k] = rk ? rr[rk] : '';
      // Quebras de linha do Windows (\r\r\n no SIGMD) viravam "_x000D_" no Excel
      if (typeof mid[k] === 'string') mid[k] = mid[k].replace(/\r+\n?/g, '\n');
    });

    // Grade de GMs: a categoria vem espalhada em tooltip_img_1..10
    // (um ícone por categoria). Consolida em "Cat1 + Cat2".
    if (!String(mid['categoria'] || '').trim()) {
      const cats = [];
      for (let n = 1; n <= 10; n++) {
        const tk = keyMap[normKey('tooltip_img_' + n)];
        if (!tk) continue;
        const cv = String(rr[tk] || '').trim();
        if (cv && cv.toLowerCase() !== 'nan' && !cats.includes(cv)) cats.push(cv);
      }
      if (cats.length) mid['categoria'] = cats.join(' + ');
    }

    // Sem coluna de descrição, o assunto é a única fonte textual
    // disponível para o motor de responsáveis.
    if (!String(mid['descricao'] || '').trim()) mid['_textoFallback'] = mid['assunto'];

    // Data de início: define a janela e também o recorte da semana
    const iniDateObj = parseDateFixed(mid['previsao_implantacao_inicio']);
    if (!dentroDaSemana(iniDateObj, semIni, semFim,
          document.getElementById('horaIni')?.value, document.getElementById('horaFim')?.value)) {
      foraSemana++;
      if (filtrarSemana) continue;
    }

    // Pre-compute approval — needs mid fully populated first
    const preAprov = computePreAprovacao(mid);

    // Solicitante validation
    const solicitanteCheck = validarSolicitante(mid['solicitante']);

    // Day observation (weekend / feriado)
    const diaObs = observacaoDia(iniDateObj);

    // Observações extras (formato em tópicos — sucintas, sem veredicto)
    const extraObs = [];
    if (diaObs) {
      // diaObs vem com emoji ("🗓️ Final de Semana" etc.) — convertemos em tópico curto.
      if (/feriado.*final de semana|final de semana.*feriado/i.test(diaObs)) extraObs.push('Janela em feriado e final de semana');
      else if (/feriado/i.test(diaObs)) extraObs.push('Janela em feriado nacional');
      else if (/final de semana/i.test(diaObs)) extraObs.push('Janela em final de semana');
    }
    // Feriados estaduais, municipais e pontes da empresa (Cataguases, João
    // Pessoa, Campo Grande, MG/PB/MS). A GM não informa onde será executada,
    // então o tópico cita o local do feriado para o analista avaliar.
    for (const f of feriadosLocaisDoDia(iniDateObj)) {
      extraObs.push(f.tipo === 'ponte'
        ? 'Janela em dia ponte da empresa: ' + f.nome + (f.detalhe ? ' (' + f.detalhe + ')' : '')
        : 'Janela em feriado ' + f.abrangencia + ' — ' + rotuloAbrangencia(f) + ': ' + f.nome);
    }
    if (!solicitanteCheck.ok) {
      extraObs.push(solicitanteCheck.msg.replace(/^[^\w(]+/, '').trim() || solicitanteCheck.msg);
    }

    let obsText = preAprov.text;

    const entry = {};
    for (const col of FINAL_COLS) {
      if (col.hidden) continue;
      let val;
      if      (col.src === '_responsavel') {
        // SITRE será aplicado depois do enriquecimento (usa o Responsável final).
        const det = computeResponsavelDetalhado(mid);
        entry['_respFontes'] = det.fontes;
        val = det.texto;
      }
      else if (col.src === '_duracao')        val = computeDuracao(mid['previsao_implantacao_inicio'], mid['previsao_implantacao_fim']);
      else if (col.src === '_pre_aprovacao')  { val = obsText; entry['_pa_meta'] = preAprov; }
      else                                    val = mid[col.src] ?? '';

      if (col.src === 'n_mudanca') {
        val = String(val).trim().replace(/^gm[\s:.\-]*/i,'').trim();
        // Guardado como número para a planilha ordenar de verdade —
        // como texto, "1000" vinha antes de "999".
        const n = Number(val);
        entry['_numGM'] = (val !== '' && Number.isFinite(n)) ? n : null;
      }
      if (['data_solicitacao','previsao_implantacao_inicio','previsao_implantacao_fim'].includes(col.src)) {
        // A data real acompanha a versão formatada: a planilha precisa
        // dela para filtrar e ordenar por data, não por texto.
        entry[DATE_KEYS[col.src]] = parseDateFixed(val);
        val = fmtDate(val);
      }

      entry[col.out] = (val === null || val === undefined) ? '' : val;
    }
    // Store day obs for Word export
    entry['_diaObs'] = diaObs;
    // — Login de referência da GM: coluna responsavel_tecnico —
    // É ele que aparece na coluna Resp. Técnico, dá o "Área: Nome" da
    // coluna Responsável, decide as regras exclusivas e define o time na
    // aba Responsabilidades. O responsável por execução só entra se a
    // coluna responsavel_tecnico vier vazia; o solicitante não é usado.
    const loginRT = String(mid['responsavel_tecnico'] || '').trim() || String(mid['responsavel_por_execucao'] || '').trim();
    {
      const infoRT = loginRT ? lookupResponsavel(loginRT) : null;
      entry['_loginRespTecnico'] = loginRT;
      entry['_timeRespTecnico']  = infoRT && infoRT.time ? infoRT.time.trim() : '';
      entry['_nomeRespTecnico']  = infoRT && infoRT.nome ? infoRT.nome.trim() : '';
    }
    // — Enriquecimento via planilha de Responsáveis —
    // Mantém o login na coluna "Resp. Técnico" e adiciona Nome + Time na coluna "Responsável".
    {
      const _execLogin = loginRT;
      const _enr = enrichExecutor(_execLogin);
      entry['_executorLogin'] = _execLogin;
      entry['_executorFound'] = _enr.found;
      entry['_executorInfo']  = _enr.info;
      if (_enr.found && _enr.info) {
        const _time   = (_enr.info.time || '').trim();
        const _nome   = (_enr.info.nome || '').trim();
        const _entryR = _time ? (_time + ': ' + _nome) : _nome;
        const _curResp = String(entry['Responsável']||'').trim();
        if (!_curResp || _curResp === '—') {
          entry['Responsável'] = _entryR;
        } else {
          // Quebra em segmentos por " + " e remove menções duplicadas do mesmo time
          const _parts = _curResp.split(/\s*\+\s*/).map(s => s.trim()).filter(Boolean);
          const _tLow  = _time.toLowerCase();
          const _filtered = _time ? _parts.filter(p => {
            // mantém entradas que já estão no formato "Time: Nome" (têm ':')
            if (p.indexOf(':') !== -1) return true;
            const pLow = p.toLowerCase();
            // remove segmento que é apenas o nome do time (substring em qualquer direção)
            if (_tLow && (_tLow.indexOf(pLow) !== -1 || pLow.indexOf(_tLow) !== -1)) return false;
            return true;
          }) : _parts.slice();
          if (!_filtered.some(p => p.toLowerCase() === _entryR.toLowerCase())) {
            _filtered.push(_entryR);
          }
          entry['Responsável'] = _filtered.join(' + ');
        }
      }
    }
    // A Transferência é automática (SITRE): vem do motor de responsáveis
    // como "Transferência Automática", sem nome de analista.
    // — Regras de responsável exclusivo (motores/regras-especiais.js) —
    // Substituem a classificação: TELECOM, TNSNAMES, logins exclusivos e
    // resp. técnico do time Citrix ficam com uma só pessoa ou time.
    {
      const excl = regraExclusiva({
        login: loginRT, info: loginRT ? lookupResponsavel(loginRT) : null,
        assunto: mid['assunto'], categoria: mid['categoria'],
      });
      if (excl) {
        entry['Responsável']  = excl.texto;
        entry['_respFontes']  = [{ time: excl.time, motivos: [excl.motivo] }];
        entry['_regraEspecial'] = excl.motivo;
      }
    }
    // — Escala do time de Aplicação por tipo de GM e dia (motores/escala-aplicacao.js) —
    // Ex.: GMs de Sensedia ganham o analista do dia da execução. Não vale
    // quando uma regra exclusiva do comitê já decidiu o responsável.
    if (!entry['_regraEspecial']) {
      const loginSol = String(mid['solicitante'] || '').trim();
      const esc = escalaAplicacao({
        campos: { assunto: mid['assunto'], descricao: mid['descricao'], sistemas: mid['sistemas'],
                  agrupamento: mid['agrupamento'], processos_envolvidos: mid['processos_envolvidos'] },
        data: iniDateObj,
        abertaPor: [loginRT, loginSol].filter(Boolean).map(l => lookupResponsavel(l)),
      });
      if (esc) {
        entry['_escalaAplicacao'] = esc.motivo;
        if (esc.nome) {
          entry['Responsável'] = aplicarNomeAplicacao(entry['Responsável'], esc.nome);
          const fontes = entry['_respFontes'] || [];
          const fApp = fontes.find(f => f.time === 'Aplicação');
          if (fApp) fApp.motivos.push(esc.motivo); else fontes.push({ time: 'Aplicação', motivos: [esc.motivo] });
          entry['_respFontes'] = fontes;
        }
        extraObs.push(esc.motivo);
      }
    }
    // — Observação final: múltiplos responsáveis (depende da coluna Responsável final) —
    {
      const respFinal = String(entry['Responsável']||'').trim();
      // Conta times distintos: "Aplicação + Aplicação: Maria" é um time só.
      // A Transferência Automática não conta: é automática, sem pessoa a alocar.
      if (timesDoResponsavel(respFinal).filter(t => t !== 'Transferência Automática').length > 1) {
        extraObs.push('Possui múltiplos responsáveis');
      }
      if (extraObs.length > 0) {
        obsText = (obsText ? obsText + '\n' : '') + extraObs.map(o => '• ' + o).join('\n');
        entry['Observações Técnicas'] = obsText;
        if (preAprov) preAprov.count = (preAprov.count || 0) + extraObs.length;
      }
    }
    rows.push(entry);
  }

  // Ordem crescente por número da GM. Numéricas primeiro; as raras que
  // não são número vão para o fim, em ordem alfabética.
  rows.sort((a, b) => {
    const na = a['_numGM'], nb = b['_numGM'];
    if (na !== null && nb !== null) return na - nb;
    if (na !== null) return -1;
    if (nb !== null) return 1;
    return String(a['Número GM']).localeCompare(String(b['Número GM']), 'pt-BR');
  });

  processedRows = rows;

  // ── Stats ──
  const noResp        = rows.filter(r => r['Responsável']==='—').length;
  const comObs        = rows.filter(r => (r['_pa_meta']?.count || 0) > 0).length;
  const semObs        = rows.length - comObs;

  // Aviso: GMs fora da janela. Sempre contadas, mesmo com o filtro
  // desligado — é justamente o caso que o usuário precisa enxergar.
  const warn = document.getElementById('weekWarn');
  if (warn) {
    if (foraSemana > 0 && semIni && semFim) {
      const plural = foraSemana === 1 ? 'GM está' : 'GMs estão';
      warn.innerHTML = filtrarSemana
        ? '<span>🗂️</span><span class="grow"><b>' + foraSemana + ' ' + plural +
          '</b> fora da semana de referência e ' + (foraSemana === 1 ? 'foi descartada' : 'foram descartadas') + '.</span>'
        : '<span>⚠️</span><span class="grow"><b>' + foraSemana + ' ' + plural +
          '</b> fora da semana de referência, mas ' + (foraSemana === 1 ? 'foi mantida' : 'foram mantidas') +
          '. Ligue o filtro acima para descartar.</span>';
      warn.classList.add('show');
    } else {
      warn.classList.remove('show');
      warn.innerHTML = '';
    }
  }

  document.getElementById('cTotal').textContent   = rows.length + cancelled + (filtrarSemana ? foraSemana : 0);
  document.getElementById('cExport').textContent  = rows.length;
  document.getElementById('cCancel').textContent  = cancelled;
  document.getElementById('cNoResp').textContent  = noResp;
  document.getElementById('statsGrid').classList.add('show');

  // ── Observações Técnicas — banner informativo (sem veredicto) ──
  const paBanner = document.getElementById('paBanner');
  if (paBanner) {
    paBanner.innerHTML =
      '<div class="section-label">Observações técnicas</div>' +
      '<div class="resp-grid">' +
      '<span class="resp-tag">📝 Com observações <span class="cnt">' + comObs + '</span></span>' +
      '<span class="resp-tag">— Sem observações <span class="cnt">' + semObs + '</span></span>' +
      '</div>';
    paBanner.classList.add('show');
  }

  // ── Responsibility distribution ──
  const comboDist = {};
  const teamDist  = {};
  rows.forEach(r => {
    const v = r['Responsável'];
    comboDist[v] = (comboDist[v]||0) + 1;
    timesDoResponsavel(v).forEach(t => { teamDist[t] = (teamDist[t]||0)+1; });
  });

  renderChart(teamDist);

  const sorted = Object.entries(comboDist).sort((a,b)=>b[1]-a[1]);
  document.getElementById('respGrid').innerHTML = sorted.map(([k,c]) =>
    `<span class="resp-tag">${esc(k)} <span class="cnt">${c}</span></span>`).join('');
  document.getElementById('respSection').classList.add('show');

  if (typeof renderAvisos === 'function') renderAvisos(rows);
  renderWhy(rows);
  renderTable(rows);
  showStatus(
    `${rows.length} GMs processadas · ${cancelled} canceladas excluídas`
    + (filtrarSemana && foraSemana ? ` · ${foraSemana} fora da semana` : ''), true);
  document.getElementById('actions').classList.add('show');
}
