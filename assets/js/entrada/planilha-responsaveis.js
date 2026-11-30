// Planilha auxiliar de responsáveis (Login → Nome Completo + Time).

// ═══════════════════════════════════════════════════════════════════
// RESPONSÁVEIS (planilha auxiliar Login → Nome Completo + Time)
// ═══════════════════════════════════════════════════════════════════
let RESPONSAVEIS_MAP = {};   // { LOGIN_UPPER: { nome, time } }
let RESPONSAVEIS_FILE = '';

function _normLogin(v) {
  return String(v||'').trim().toUpperCase();
}

function lookupResponsavel(login) {
  const k = _normLogin(login);
  if (!k) return null;
  return RESPONSAVEIS_MAP[k] || null;
}

// Retorna texto enriquecido para exibição/exportação. Mantém valor original
// quando não encontrado.
function enrichExecutor(login) {
  const orig = String(login||'').trim();
  if (!orig) return { text: orig, found: false, info: null };
  const info = lookupResponsavel(orig);
  if (!info) return { text: orig, found: false, info: null, original: orig };
  const parts = [info.nome];
  if (info.time) parts.push('[' + info.time + ']');
  return { text: parts.join(' '), found: true, info, original: orig };
}

function handleRespFile(file) {
  const grande = excedeLimite(file, 'planilha');
  if (grande) { showError(grande); return; }
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const wb = lerPlanilha(e.target.result, file.name);
      const ws = wb.Sheets[wb.SheetNames[0]];
      const raw = XLSX.utils.sheet_to_json(ws, { defval:'', raw:true });
      const km = {};
      if (raw.length) Object.keys(raw[0]).forEach(k => { km[normKey(k)] = k; });
      const kLogin = km['login'] || km['usuario'] || km['user'] || km['matricula'];
      const kNome  = km['nome_completo'] || km['nome'] || km['nomecompleto'];
      const kTime  = km['time'] || km['equipe'] || km['area'] || km['squad'];
      if (!kLogin || !kNome) {
        showError('Planilha de responsáveis precisa das colunas "Login" e "Nome Completo" (e opcionalmente "Time").');
        return;
      }
      const map = {};
      let count = 0;
      for (const r of raw) {
        const login = _normLogin(r[kLogin]);
        const nome  = String(r[kNome]||'').trim();
        const time  = kTime ? String(r[kTime]||'').trim() : '';
        if (!login || !nome) continue;
        map[login] = { nome, time };
        count++;
      }
      RESPONSAVEIS_MAP = map;
      RESPONSAVEIS_FILE = file.name;
      const el = document.getElementById('respFileStatus');
      if (el) el.innerHTML = '✅ <b>' + count + '</b> responsáveis carregados de <i>' + esc(file.name) + '</i>. ' +
        (processedRows.length ? '<a href="#" data-acao="reprocessar" style="color:var(--primary);">Reprocessar GMs ↻</a>' : 'Carregue as GMs para aplicar.');
      // Re-render preview if already processed
      if (processedRows.length && _lastRaw) {
        reprocessar();
      }
    } catch(err) {
      showError('Erro ao ler planilha de responsáveis: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

document.addEventListener('DOMContentLoaded', () => {
  const fi = document.getElementById('fileInputResp');
  if (fi) fi.addEventListener('change', e => { if (e.target.files[0]) handleRespFile(e.target.files[0]); });
  const dzr = document.getElementById('dropzoneResp');
  if (dzr) {
    dzr.addEventListener('click', e => {
      if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT')
        document.getElementById('fileInputResp').click();
    });
    dzr.addEventListener('dragover',  e => { e.preventDefault(); dzr.classList.add('drag-over'); });
    dzr.addEventListener('dragleave', () => dzr.classList.remove('drag-over'));
    dzr.addEventListener('drop',      e => {
      e.preventDefault(); dzr.classList.remove('drag-over');
      if (e.dataTransfer.files[0]) handleRespFile(e.dataTransfer.files[0]);
    });
  }
});
