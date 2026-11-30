// Estado geral da interface: status, erros, reset e reprocessamento.

function showStatus(msg, done=false) {
  const bar = document.getElementById('statusBar');
  bar.classList.add('show');
  bar.classList.toggle('done', !!done);
  document.getElementById('statusText').textContent = msg;
}
function hideStatus()  { document.getElementById('statusBar').classList.remove('show'); }
function showError(m)  { const e=document.getElementById('errorBox'); e.textContent='⚠️ '+m; e.classList.add('show'); }
function clearError()  { document.getElementById('errorBox').classList.remove('show'); }

function resetApp() {
  processedRows=[]; fileName=''; _lastRaw=null; _activeFilter=null;
  ['statsGrid','chartSection','respSection','whySection','previewSection','actions','emailPanel']
    .forEach(id=>document.getElementById(id).classList.remove('show'));
  document.getElementById('fileInput').value='';
  clearError(); hideStatus();
  const warn = document.getElementById('weekWarn');
  if (warn) { warn.classList.remove('show'); warn.innerHTML = ''; }
}

/** O switch da semana só reprocessa se já houver um arquivo carregado. */
function onFiltroSemanaChange() {
  if (_lastRaw) reprocessar();
}

function reprocessar() {
  if (!_lastRaw) { showStatus('⚠️ Nenhum arquivo carregado ainda.', false); return; }
  const btn = document.getElementById('btnReprocess');
  btn.classList.add('btn-reprocessing');
  setTimeout(() => btn.classList.remove('btn-reprocessing'), 1100);
  processRows(_lastRaw, fileName);
}
