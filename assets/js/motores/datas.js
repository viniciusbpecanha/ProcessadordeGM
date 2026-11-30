// Motor de datas: leitura de datas do SIGMD, correção de mês/dia
// invertidos, semana de referência e cálculo de duração.

// ═══════════════════════════════════════════════════════════════════
// DURATION  (returns "Xh YYm" or "—")
// ═══════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════════════
// DATE ENGINE
// O sistema SIGMD exporta datas com mês e dia invertidos (MM/DD em
// vez de DD/MM). A correção é feita aqui, na raiz, para que tanto
// a formatação exibida quanto o cálculo de duração sejam corretos.
// ═══════════════════════════════════════════════════════════════════

/**
 * Lê qualquer valor de data vindo do xlsx e devolve um objeto Date
 * já com dia e mês CORRIGIDOS (troca mês↔dia conforme exportação SIGMD).
 *
 * Formatos aceitos:
 *  - number  → serial do Excel (ex: 45972.833...)
 *  - string  → "YYYY-MM-DD HH:MM" ou "YYYY-MM-DDTHH:MM"
 *  - Date    → passado direto
 */
/**
 * ENGINE DE DATAS — Correção por Semana de Referência
 *
 * O usuário informa as datas de início e fim da semana de GMs.
 * Isso define o MÊS esperado. Se a data extraída da planilha
 * tiver mês diferente do esperado (mês trocado com dia), o sistema
 * inverte automaticamente para corrigir.
 *
 * Exemplo: semana de referência = 07/04/2026 a 11/04/2026
 *   Planilha retorna 2026-09-04 (mês=09, dia=04)
 *   Mês esperado = 04 (abril) → mês=09 ≠ 04 → swap → mês=04, dia=09 ✓
 *
 * Se nenhuma semana de referência for informada, usa heurística
 * de dias úteis como fallback.
 */

// Mês e ano esperados (definidos pela semana de referência)
let _refMonth = 0;  // 1-12, 0 = não definido
let _refYear  = 0;

function setWeekReference(iniStr, fimStr) {
  // iniStr e fimStr no formato "YYYY-MM-DD" (do input type=date)
  if (!iniStr) { _refMonth = 0; _refYear = 0; return; }
  const m = iniStr.match(/^(\d{4})-(\d{2})/);
  if (m) { _refYear = parseInt(m[1]); _refMonth = parseInt(m[2]); }
}

// ── Detecção automática de inversão mês/dia ──────────────────────
// Nem toda exportação do SIGMD vem com mês e dia trocados: a grade de
// GMs (colunas dthslc / dthpvs_ipl) traz seriais corretos.
//
// Discriminador: quando uma exportação está SEMPRE invertida, o valor
// gravado no lugar do dia nunca pode passar de 12 — caso contrário o
// próprio serial seria inválido. Logo, se várias linhas trazem dia > 12,
// o arquivo comprovadamente NÃO está invertido.
//
//   false = comprovadamente sem inversão
//   null  = indeterminado → mantém o comportamento legado (inverte)
let _swapDetected = null;

/** Extrai [slotMes, slotDia] de um valor de data, sem corrigir nada. */
function _rawDateSlots(v) {
  if (v === '' || v === null || v === undefined) return null;
  if (typeof v === 'number') {
    if (!isFinite(v) || v <= 0) return null;
    const d = new Date(Math.round((v - 25569) * 86400 * 1000));
    if (isNaN(d.getTime())) return null;
    return [d.getUTCMonth() + 1, d.getUTCDate()];
  }
  if (v instanceof Date || (typeof v === 'object' && typeof v.getMonth === 'function')) {
    if (isNaN(v.getTime())) return null;
    return [v.getUTCMonth() + 1, v.getUTCDate()];
  }
  const m = String(v).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? [parseInt(m[2]), parseInt(m[3])] : null;
}

/**
 * Analisa as colunas de data da planilha inteira e decide se há inversão.
 * Chamado uma vez por processamento, antes de formatar qualquer linha.
 */
function detectDateSwap(raw, dateKeys) {
  _swapDetected = null;
  let diaMaiorQue12 = 0;
  for (const row of raw) {
    for (const k of dateKeys) {
      const slots = _rawDateSlots(row[k]);
      if (slots && slots[1] > 12) diaMaiorQue12++;
    }
  }
  // 3+ ocorrências descartam ruído de célula corrompida isolada.
  if (diaMaiorQue12 >= 3) _swapDetected = false;
  return { swapped: _swapDetected !== false, evidencias: diaMaiorQue12 };
}

/**
 * Decide mês e dia reais a partir dos dois valores lidos da planilha.
 * Ordem de prioridade: evidência da própria data → detecção na planilha
 * inteira → semana de referência → padrão legado (inverte).
 */
function _resolveDayMonth(rawM, rawD) {
  if (rawM > 12 && rawD <= 12) return { month: rawD, day: rawM };  // rawM só pode ser dia
  if (rawD > 12 && rawM <= 12) return { month: rawM, day: rawD };  // rawD só pode ser dia
  if (_swapDetected === false)  return { month: rawM, day: rawD };  // planilha sem inversão
  if (_refMonth > 0) {
    if (rawM === _refMonth) return { month: rawM, day: rawD };
    if (rawD === _refMonth) return { month: rawD, day: rawM };
  }
  return { month: rawD, day: rawM };                                // SIGMD legado
}

function parseDateFixed(v) {
  if (v === '' || v === null || v === undefined) return null;

  let year, month, day, hour = 0, min = 0;

  if (typeof v === 'number') {
    // Serial numérico do Excel
    if (!isFinite(v) || v <= 0) return null;
    const ms = Math.round((v - 25569) * 86400 * 1000);
    const d  = new Date(ms);
    if (isNaN(d.getTime())) return null;
    year  = d.getUTCFullYear();
    hour  = d.getUTCHours();
    min   = d.getUTCMinutes();
    // Inversão mês/dia só é aplicada quando a planilha realmente exige
    const r = _resolveDayMonth(d.getUTCMonth() + 1, d.getUTCDate());
    month = r.month; day = r.day;
  } else if (v instanceof Date || (typeof v === 'object' && v !== null && typeof v.getMonth === 'function')) {
    // JS Date object entregue pelo SheetJS (células tipo 'd')
    // O SheetJS armazena datas como UTC — usamos métodos UTC para extrair
    if (isNaN(v.getTime())) return null;
    const rawM = v.getUTCMonth() + 1; // "mês" conforme lido (pode ser dia real)
    const rawD = v.getUTCDate();       // "dia" conforme lido (pode ser mês real)
    year = v.getUTCFullYear();
    hour = v.getUTCHours();
    min  = v.getUTCMinutes();
    // Aplica a mesma decisão usada em todos os formatos
    const r = _resolveDayMonth(rawM, rawD);
    month = r.month; day = r.day;
  } else {
    // String — tenta ISO YYYY-MM-DD HH:MM ou outros formatos
    const s = String(v).trim();
    // Tenta ISO
    let m = s.match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/);
    if (!m) {
      // Tenta formato DD/MM/YYYY HH:MM (já formatado)
      const m2 = s.match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/);
      if (m2) {
        // Já está no formato correto DD/MM/YYYY — não precisa de swap
        day = parseInt(m2[1]); month = parseInt(m2[2]);
        year = parseInt(m2[3]); hour = parseInt(m2[4]); min = parseInt(m2[5]);
        if (month < 1 || month > 12 || day < 1 || day > 31) return null;
        return new Date(Date.UTC(year, month - 1, day, hour, min));
      }
      return null;
    }
    year = parseInt(m[1]);
    const p2 = parseInt(m[2]);
    const p3 = parseInt(m[3]);
    hour = parseInt(m[4]);
    min  = parseInt(m[5]);

    const r = _resolveDayMonth(p2, p3);
    month = r.month; day = r.day;
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(Date.UTC(year, month - 1, day, hour, min));
}

/** Formata Date → "DD/MM/AAAA HH:MM" */
function dateToStr(d) {
  if (!d) return '';
  const dd = String(d.getUTCDate()).padStart(2,'0');
  const mm = String(d.getUTCMonth()+1).padStart(2,'0');
  const yy = d.getUTCFullYear();
  const hh = String(d.getUTCHours()).padStart(2,'0');
  const mi = String(d.getUTCMinutes()).padStart(2,'0');
  return `${dd}/${mm}/${yy} ${hh}:${mi}`;
}

function fmtDate(v) { return dateToStr(parseDateFixed(v)); }

/**
 * A GM cai dentro da semana de referência?
 *
 * Com horários (ciclo de GMs), compara o instante de início da janela
 * com [início às horaIni, fim às horaFim). Sem horários, compara só a
 * data, com as duas pontas incluídas. Sem data na GM ou sem semana
 * informada devolve true: descartar o que não se consegue julgar seria
 * pior que deixar passar.
 */
function dentroDaSemana(iniDate, semIni, semFim, horaIni, horaFim) {
  if (!iniDate || !semIni || !semFim) return true;
  const a = semIni.split('-').map(Number);
  const b = semFim.split('-').map(Number);
  if (a.length !== 3 || b.length !== 3) return true;
  const hm = h => /^\d{2}:\d{2}$/.test(h || '') ? h.split(':').map(Number) : null;
  const hi = hm(horaIni), hf = hm(horaFim);
  if (hi && hf) {
    // Ciclo de GMs com horário: [início às horaIni, fim às horaFim)
    // — ex.: terça 09:30 até antes da terça seguinte 07:00.
    const t = iniDate.getTime();
    return t >= Date.UTC(a[0], a[1]-1, a[2], hi[0], hi[1]) && t < Date.UTC(b[0], b[1]-1, b[2], hf[0], hf[1]);
  }
  const dia = Date.UTC(iniDate.getUTCFullYear(), iniDate.getUTCMonth(), iniDate.getUTCDate());
  return dia >= Date.UTC(a[0], a[1]-1, a[2]) && dia <= Date.UTC(b[0], b[1]-1, b[2]);
}

function computeDuracao(iniRaw, fimRaw) {
  const ini = parseDateFixed(iniRaw);
  const fim = parseDateFixed(fimRaw);
  if (!ini || !fim) return '—';
  const diffMin = Math.round((fim - ini) / 60000);
  if (diffMin <= 0) return '—';
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m === 0 ? `${h}h` : `${h}h ${String(m).padStart(2,'0')}m`;
}
