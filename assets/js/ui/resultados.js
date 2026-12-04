// Telas de resultado: "por que cada time", gráfico de barras,
// chips de filtro e tabela de prévia.

// ═══════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// ORIGEM DA CLASSIFICAÇÃO
// Agrega, por time, de qual sinal veio a atribuição. Sem isso a
// coluna Responsável é uma caixa-preta: o analista não consegue
// julgar se a classificação merece confiança.
// ═══════════════════════════════════════════════════════════
const SINAL_LABELS = [
  [/^processo /,                       'processos envolvidos'],
  [/^sistema |^tipo |^campo Sistemas/, 'campo Sistemas'],
  [/^agrupamento /,                    'agrupamento'],
  [/^categoria /,                      'categoria'],
  [/^texto menciona/,                  'texto da GM'],
  [/^regra especial/,                  'regra especial do comitê'],
];

function classificarSinal(motivo) {
  for (const [re, label] of SINAL_LABELS) if (re.test(motivo)) return label;
  return 'outros';
}

function renderWhy(rows) {
  const agg = new Map();   // time -> { total, sinais: Map(rotulo -> n) }
  rows.forEach(r => (r['_respFontes'] || []).forEach(f => {
    if (!agg.has(f.time)) agg.set(f.time, { total:0, sinais:new Map() });
    const a = agg.get(f.time);
    a.total++;
    new Set(f.motivos.map(classificarSinal)).forEach(sig =>
      a.sinais.set(sig, (a.sinais.get(sig) || 0) + 1));
  }));

  const el      = document.getElementById('whyList');
  const section = document.getElementById('whySection');
  if (!el || !section) return;
  if (agg.size === 0) { section.classList.remove('show'); return; }

  el.innerHTML = [...agg.entries()]
    .sort((a, b) => b[1].total - a[1].total)
    .map(([time, a]) => {
      const cor = TEAM_COLORS[time] || 'var(--outline)';
      const sinais = [...a.sinais.entries()].sort((x, y) => y[1] - x[1])
        .map(([lbl, n]) => '<b>' + esc(lbl) + '</b> (' + n + ')').join(' · ');
      return '<div class="why-row">'
        + '<span class="why-team"><span class="sched-dot" style="background:' + cor + '"></span>' + esc(time) + '</span>'
        + '<span class="why-motivos">' + sinais + '</span>'
        + '<span class="why-count">' + a.total + (a.total === 1 ? ' GM' : ' GMs') + '</span>'
        + '</div>';
    }).join('');
  section.classList.add('show');
}

// CHART (horizontal bars)
// ═══════════════════════════════════════════════════════════════════
function renderChart(teamDist) {
  const sorted = Object.entries(teamDist).sort((a,b)=>b[1]-a[1]);
  const max    = sorted[0]?.[1] || 1;
  const html   = sorted.map(([team, cnt]) => {
    const pct   = Math.round((cnt/max)*100);
    const color = TEAM_COLORS[team] || '#64748b';
    return `<div class="bar-row">
      <div class="bar-label">${esc(team)}</div>
      <div class="bar-track">
        <div class="bar-fill" style="width:${pct}%;background:${color}">${cnt}</div>
      </div>
      <div class="bar-count">${cnt}</div>
    </div>`;
  }).join('');
  document.getElementById('chartBars').innerHTML = html;
  document.getElementById('chartSection').classList.add('show');
}

// ═══════════════════════════════════════════════════════════════════
// PREVIEW TABLE
// ═══════════════════════════════════════════════════════════════════
function pillPA(row) {
  const text = String(row['Observações Técnicas']||'').trim();
  if (!text) return `<td><span class="pill pill-amber">—</span></td>`;
  // Tópicos em formato bullet — quebra de linha preservada via white-space:pre-line.
  return `<td title="${esc(text)}"><div class="obs-cell">${esc(text)}</div></td>`;
}

function renderFilterBar(rows) {
  const bar = document.getElementById('filterBar');
  if (!bar) return;

  // Collect unique individual teams from Responsável
  const teamSet = new Set();
  rows.forEach(r => {
    // "Time: Nome" vira o próprio time ("Transferência: Fulano" → "Transferência")
    timesDoResponsavel(r['Responsável']).forEach(t => teamSet.add(t));
  });

  const teams = [...teamSet].sort();
  let html = '';
  teams.forEach(t => {
    const on    = _activeFilter === t;
    const color = TEAM_COLORS[t] || 'var(--outline)';
    // Chip M3: ponto da cor do time, trocado por um check quando ativo
    const marca = on
      ? '<span aria-hidden="true">✓</span>'
      : `<span style="width:9px;height:9px;border-radius:50%;background:${color};display:inline-block;"></span>`;
    // O time vai em data-team, não em onclick: nomes com aspas ou
    // acentos quebravam o atributo e o filtro nunca disparava.
    html += `<button class="filter-chip${on?' active':''}" aria-pressed="${on}" data-team="${esc(t)}">${marca} ${esc(t)}</button>`;
  });
  if (_activeFilter) {
    html += `<button class="filter-chip clear-chip" data-clear="1">✕ Limpar</button>`;
  }
  bar.innerHTML = html;
  if (!bar.dataset.bound) {
    bar.dataset.bound = '1';
    bar.addEventListener('click', ev => {
      const chip = ev.target.closest('.filter-chip');
      if (!chip) return;
      setFilter(chip.dataset.clear ? null : chip.dataset.team);
    });
  }
}

function setFilter(team) {
  _activeFilter = team;
  renderFilterBar(processedRows);
  renderTable(processedRows);
}

function renderTable(rows) {
  const allCols = FINAL_COLS.filter(c => !c.hidden).map(c => c.out);
  const LIMIT   = 20;

  // Apply active filter
  const visible = _activeFilter
    ? rows.filter(r => timesDoResponsavel(r['Responsável']).includes(_activeFilter))
    : rows;

  // Badge shows filtered count / total
  const badgeText = _activeFilter
    ? `${visible.length} de ${rows.length} registros`
    : `${rows.length} registros`;
  document.getElementById('badgeCount').textContent = badgeText;

  document.getElementById('tableBody').innerHTML =
    visible.slice(0, LIMIT).map(row => {
      const diaObs = row['_diaObs'] || '';
      let rowClass = '';
      if (diaObs.includes('Feriado') && diaObs.includes('Final')) rowClass = 'row-fds-feriado';
      else if (diaObs.includes('Feriado')) rowClass = 'row-feriado';
      else if (diaObs.includes('Final de Semana')) rowClass = 'row-fds';

      const trOpen = rowClass ? `<tr class="${rowClass}">` : '<tr>';

      return trOpen + allCols.map(col => {
        const v = row[col] ?? '';
        if (col==='Situação')       return `<td>${pillFor(v)}</td>`;
        if (col==='Responsável') {
          const motivos = (row['_respFontes']||[])
            .map(f => f.time + ': ' + f.motivos.join(', ')).join(' \n');
          return `<td title="${esc(motivos)}">${pillResp(v)}</td>`;
        }
        if (col==='Resp. Técnico') {
          const found = row['_executorFound'];
          const orig  = String(v || '') || row['_executorLogin'] || '';
          if (found) {
            const info = row['_executorInfo'] || {};
            const tip = esc((info.nome||'') + (info.time?(' · '+info.time):''));
            return `<td title="${tip}"><span class="mono">${esc(orig)}</span></td>`;
          } else if (orig && Object.keys(RESPONSAVEIS_MAP).length) {
            // O aviso só faz sentido quando há uma lista para conferir contra
            const tip = esc('Login não encontrado na planilha de responsáveis');
            return `<td title="${tip}"><span class="mono" style="color:var(--warning);font-weight:600;">⚠ ${esc(orig)}</span></td>`;
          }
          return `<td><span class="mono">${esc(String(v))}</span></td>`;
        }
        if (col==='Observações Técnicas') return pillPA(row);
        if (col==='Prev. Início' && diaObs) {
          // Inject a small badge next to the date
          let badgeCls = 'dia-badge-fds', badgeTxt = '🗓️ FDS';
          if (diaObs.includes('Feriado') && diaObs.includes('Final')) { badgeCls='dia-badge-ambos'; badgeTxt='⚠️ Fer+FDS'; }
          else if (diaObs.includes('Feriado')) { badgeCls='dia-badge-feriado'; badgeTxt='📅 Feriado'; }
          const s = String(v);
          return `<td title="${esc(s)}"><div style="display:flex;flex-direction:column;gap:3px;">${esc(s.length>55?s.slice(0,55)+'…':s)}<span class="dia-badge ${badgeCls}">${badgeTxt}</span></div></td>`;
        }
        const s = String(v);
        return `<td title="${esc(s)}">${esc(s.length>55?s.slice(0,55)+'…':s)}</td>`;
      }).join('') + '</tr>';
    }).join('')
    + (visible.length > LIMIT
      ? `<tr class="more-row"><td colspan="${allCols.length}">… e mais ${visible.length-LIMIT} registros na planilha exportada</td></tr>`
      : '');

  renderFilterBar(rows);
  document.getElementById('previewSection').classList.add('show');
}
