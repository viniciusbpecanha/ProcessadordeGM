// Ciclo semanal de GMs (a "semana de referência").
//
// O Comitê de Gestão de Mudanças se reúne às terças, 09:30. As GMs
// aprovadas podem ser executadas a partir do fim da reunião até a terça
// seguinte, antes do expediente (07:00). Então o ciclo padrão é:
//
//     terça 09:30  →  terça seguinte 07:00
//
// Ao abrir a página, o ciclo que contém hoje é preenchido sozinho
// (domingo 29/11/2026 → terça 24/11 a terça 01/12). Dá para:
//   • navegar: ◀ ciclo anterior · ciclo atual · próximo ciclo ▶;
//   • mudar só uma semana: editar a data de início (ex.: reunião adiada
//     para quarta) — o fim passa a ser o próximo início de ciclo padrão;
//     horários também podem ser editados;
//   • mudar o padrão: dia da reunião e horários, guardados neste navegador.

const CICLO_PADRAO = { dia: 2, horaIni: '09:30', horaFim: '07:00' };   // 2 = terça
const CICLO_STORAGE_KEY = 'gms-ciclo';
const _DIAS_SEMANA = ['domingo','segunda','terça','quarta','quinta','sexta','sábado'];

function cicloConfig() {
  try {
    const c = JSON.parse(localStorage.getItem(CICLO_STORAGE_KEY) || 'null');
    if (c && c.dia >= 0 && c.dia <= 6 && /^\d{2}:\d{2}$/.test(c.horaIni) && /^\d{2}:\d{2}$/.test(c.horaFim)) return c;
  } catch (e) { /* armazenamento indisponível */ }
  return Object.assign({}, CICLO_PADRAO);
}

function _salvarCicloConfig(c) {
  try { localStorage.setItem(CICLO_STORAGE_KEY, JSON.stringify(c)); } catch (e) { /* idem */ }
}

const _isoLocal = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const _dataLocal = iso => { const p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const _somaDias = (iso, n) => { const d = _dataLocal(iso); d.setDate(d.getDate() + n); return _isoLocal(d); };

/**
 * Ciclo que contém o instante `agora`: começa no dia da reunião mais
 * recente (o próprio dia, se for o dia da reunião) e termina no mesmo
 * dia da semana seguinte.
 */
function cicloDe(agora, cfg) {
  cfg = cfg || cicloConfig();
  const hoje = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
  const volta = (hoje.getDay() - cfg.dia + 7) % 7;
  const ini = _isoLocal(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - volta));
  return { ini, fim: _somaDias(ini, 7), horaIni: cfg.horaIni, horaFim: cfg.horaFim };
}

/**
 * Para uma semana especial que começa em outro dia: o fim é o próximo
 * início de ciclo padrão com pelo menos 4 dias de distância
 * (reunião na quarta → termina na terça seguinte; na segunda → na terça
 * da outra semana).
 */
function fimParaInicio(iniIso, cfg) {
  cfg = cfg || cicloConfig();
  for (let n = 4; n <= 10; n++) {
    const iso = _somaDias(iniIso, n);
    if (_dataLocal(iso).getDay() === cfg.dia) return iso;
  }
  return _somaDias(iniIso, 7);
}

const _el = id => document.getElementById(id);
const _isoValido = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || '') && !isNaN(_dataLocal(iso).getTime());

/** Valores atuais do ciclo na tela. */
function cicloAtualNaTela() {
  return {
    ini: _el('semanaIni')?.value || '', fim: _el('semanaFim')?.value || '',
    horaIni: _el('horaIni')?.value || CICLO_PADRAO.horaIni,
    horaFim: _el('horaFim')?.value || CICLO_PADRAO.horaFim,
  };
}

/** Preenche a tela com um ciclo e avisa os demais módulos (escala, avisos). */
function definirCiclo(c, notificar) {
  if (_el('semanaIni')) _el('semanaIni').value = c.ini;
  if (_el('semanaFim')) _el('semanaFim').value = c.fim;
  if (_el('horaIni'))   _el('horaIni').value   = c.horaIni;
  if (_el('horaFim'))   _el('horaFim').value   = c.horaFim;
  atualizarResumoCiclo();
  if (notificar !== false) {
    _el('semanaIni')?.dispatchEvent(new Event('change', { bubbles: true }));
    if (typeof _lastRaw !== 'undefined' && _lastRaw && typeof reprocessar === 'function') reprocessar();
  }
}

const _MES_CURTO = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const _SEM_CURTO = ['dom','seg','ter','qua','qui','sex','sáb'];

/** Resumo visual do ciclo: datas grandes, progresso e etiquetas. */
function atualizarResumoCiclo() {
  const el = _el('cicloResumo');
  const c = cicloAtualNaTela(), cfg = cicloConfig();
  if (!_isoValido(c.ini) || !_isoValido(c.fim)) {
    if (el) el.innerHTML = '<span class="ciclo-tag especial">data inválida</span> Confira o início e o fim em "Ajustar ciclo".';
    return;
  }
  if (!el) return;

  const padrao = cicloDe(_dataLocal(c.ini), cfg);
  const especial = c.ini !== padrao.ini || c.fim !== padrao.fim ||
                   c.horaIni !== cfg.horaIni || c.horaFim !== cfg.horaFim;
  const atual = cicloDe(new Date(), cfg);
  const ehAtual = c.ini === atual.ini && c.fim === atual.fim;

  const bloco = (iso, h) => { const d = _dataLocal(iso);
    return '<div class="cd"><span class="cd-num">' + iso.slice(8, 10) + '</span>' +
      '<span class="cd-mes">' + _MES_CURTO[d.getMonth()] + '</span>' +
      '<span class="cd-sem">' + _SEM_CURTO[d.getDay()] + ' · ' + esc(h) + '</span></div>'; };

  // Progresso do ciclo em relação a agora
  const hm = h => h.split(':').map(Number);
  const [hi, mi] = hm(c.horaIni), [hf, mf] = hm(c.horaFim);
  const t0 = _dataLocal(c.ini); t0.setHours(hi, mi, 0, 0);
  const t1 = _dataLocal(c.fim); t1.setHours(hf, mf, 0, 0);
  const agora = Date.now();
  const pct = Math.max(0, Math.min(100, (agora - t0) / (t1 - t0) * 100));
  const dias = ms => Math.ceil(ms / 86400000);
  let txtEsq, txtDir;
  if (agora < t0) { txtEsq = 'ainda não começou'; txtDir = 'começa em ' + dias(t0 - agora) + (dias(t0 - agora) === 1 ? ' dia' : ' dias'); }
  else if (agora >= t1) { txtEsq = 'ciclo encerrado'; txtDir = ''; }
  else {
    const dia = Math.floor((agora - t0) / 86400000) + 1, total = Math.round((t1 - t0) / 86400000);
    const resta = t1 - agora;
    txtEsq = 'dia ' + Math.min(dia, total) + ' de ' + total;
    txtDir = resta < 86400000 ? 'termina em ' + Math.ceil(resta / 3600000) + ' h' : 'faltam ' + dias(resta) + ' dias';
  }

  el.innerHTML =
    '<div class="ciclo-datas">' + bloco(c.ini, c.horaIni) + '<span class="cd-seta" aria-hidden="true">→</span>' + bloco(c.fim, c.horaFim) + '</div>' +
    '<div class="ciclo-prog" aria-label="Progresso do ciclo"><div class="ciclo-prog-barra"><span style="width:' + pct.toFixed(1) + '%"></span></div>' +
    '<div class="ciclo-prog-txt"><span>' + txtEsq + '</span><span>' + txtDir + '</span></div></div>' +
    ((ehAtual || especial) ? '<div class="ciclo-tags">' +
      (ehAtual ? '<span class="ciclo-tag atual">ciclo atual</span>' : '') +
      (especial ? '<span class="ciclo-tag especial">semana especial</span>' : '') + '</div>' : '');
  const sel = _el('cicloDia');
  if (sel && +sel.value !== cfg.dia) sel.value = String(cfg.dia);
}

/** Rótulos dos dias ('Seg'…'Dom') na ordem do ciclo, a partir do dia de início. */
function ordemDiasDoCiclo() {
  const ROT = ['Dom','Seg','Ter','Qua','Qui','Sex','Sab'];
  const ini = cicloAtualNaTela().ini;
  const d0 = ini ? _dataLocal(ini).getDay() : 1;
  return Array.from({ length: 7 }, (_, i) => ROT[(d0 + i) % 7]);
}

/** "24/11 09:30 até 01/12 07:00", para o e-mail. */
function textoPeriodoCiclo() {
  const c = cicloAtualNaTela();
  if (!c.ini || !c.fim) return '';
  const br = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
  return br(c.ini) + ' ' + c.horaIni + ' até ' + br(c.fim) + ' ' + c.horaFim;
}

/** Desloca o ciclo exibido em n semanas. */
function moverCiclo(n) {
  const c = cicloAtualNaTela();
  const base = c.ini ? _dataLocal(c.ini) : new Date();
  base.setDate(base.getDate() + 7 * n);
  definirCiclo(cicloDe(base));
}

function irParaCicloAtual() { definirCiclo(cicloDe(new Date())); }

function salvarPadraoDaTela() {
  const hi = _el('cicloHoraIni')?.value, hf = _el('cicloHoraFim')?.value;
  mudarPadraoCiclo({
    dia: +(_el('cicloDia')?.value ?? CICLO_PADRAO.dia),
    horaIni: /^\d{2}:\d{2}$/.test(hi) ? hi : CICLO_PADRAO.horaIni,
    horaFim: /^\d{2}:\d{2}$/.test(hf) ? hf : CICLO_PADRAO.horaFim,
  });
}

function restaurarPadraoCiclo() {
  try { localStorage.removeItem(CICLO_STORAGE_KEY); } catch (e) { /* idem */ }
  if (_el('cicloDia'))     _el('cicloDia').value     = String(CICLO_PADRAO.dia);
  if (_el('cicloHoraIni')) _el('cicloHoraIni').value = CICLO_PADRAO.horaIni;
  if (_el('cicloHoraFim')) _el('cicloHoraFim').value = CICLO_PADRAO.horaFim;
  definirCiclo(cicloDe(new Date(), CICLO_PADRAO));
}

/** Novo padrão (dia da reunião e horários), guardado neste navegador. */
function mudarPadraoCiclo(campos) {
  const cfg = Object.assign(cicloConfig(), campos);
  _salvarCicloConfig(cfg);
  definirCiclo(cicloDe(new Date(), cfg));
}

// ── Inicialização: roda ANTES dos módulos que leem a semana (escala,
//    avisos, processamento), para que todos já vejam o ciclo correto.
(function iniciarCiclo() {
  const sel = _el('cicloDia'), cfg = cicloConfig();
  if (sel) { sel.innerHTML = _DIAS_SEMANA.map((d, i) => '<option value="' + i + '">' + d + '</option>').join(''); sel.value = String(cfg.dia); }
  if (_el('cicloHoraIni')) _el('cicloHoraIni').value = cfg.horaIni;
  if (_el('cicloHoraFim')) _el('cicloHoraFim').value = cfg.horaFim;
  definirCiclo(cicloDe(new Date(), cfg), false);
})();

document.addEventListener('DOMContentLoaded', () => {
  // Editar o início à mão = semana especial: o fim vai para o próximo início padrão.
  // (Só para edições feitas pela pessoa; mudanças por código não disparam isso.)
  _el('semanaIni')?.addEventListener('change', ev => {
    if (ev.isTrusted && _isoValido(_el('semanaIni').value)) _el('semanaFim').value = fimParaInicio(_el('semanaIni').value);
    atualizarResumoCiclo();
  });
  ['semanaFim', 'horaIni', 'horaFim'].forEach(id => _el(id)?.addEventListener('change', () => {
    atualizarResumoCiclo();
    if (id !== 'semanaFim' && typeof _lastRaw !== 'undefined' && _lastRaw) reprocessar();
  }));
});
