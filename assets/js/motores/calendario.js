// Calendário: feriados (nacionais, estaduais, municipais e pontes da
// empresa), fim de semana e classificação do dia da GM.
// Os dados ficam em dados/feriados.js.

/** Domingo de Páscoa (algoritmo de Meeus/Jones/Butcher), em UTC. */
function domingoDePascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(ano, mes - 1, dia));
}

const _isoUTC = d => d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') +
                     '-' + String(d.getUTCDate()).padStart(2, '0');

const _cacheAno = {};
/** Todos os feriados/datas especiais de um ano: { iso: [ {nome,tipo,abrangencia,local,fonte} ] } */
function feriadosDoAno(ano) {
  if (_cacheAno[ano]) return _cacheAno[ano];
  const mapa = {};
  const add = (iso, f) => (mapa[iso] = mapa[iso] || []).push(Object.assign({ iso }, f));
  for (const f of FERIADOS_FIXOS) add(ano + '-' + f.dm, f);
  const pascoa = domingoDePascoa(ano);
  for (const f of FERIADOS_MOVEIS) {
    add(_isoUTC(new Date(pascoa.getTime() + f.delta * 86400000)), f);
  }
  for (const p of PONTES_EMPRESA) {
    if (p.data.startsWith(ano + '-')) add(p.data, { nome:p.nome, detalhe:p.detalhe, tipo:'ponte', abrangencia:'empresa' });
  }
  return (_cacheAno[ano] = mapa);
}

/** Feriados de uma data (Date em UTC ou "AAAA-MM-DD"). */
function feriadosDoDia(d) {
  if (!d) return [];
  const iso = typeof d === 'string' ? d : _isoUTC(d);
  return feriadosDoAno(+iso.slice(0, 4))[iso] || [];
}

/**
 * Feriado "nacional" para as regras das GMs: feriados e pontos
 * facultativos nacionais — o mesmo conjunto que a lista antiga tratava
 * como feriado (Carnaval, 24/12 e 31/12 incluídos).
 */
function isFeriado(d) {
  return feriadosDoDia(d).some(f => f.abrangencia === 'nacional');
}

/** Feriados estaduais, municipais e pontes da empresa no dia. */
function feriadosLocaisDoDia(d) {
  return feriadosDoDia(d).filter(f => f.abrangencia !== 'nacional');
}

function isWeekend(d) {
  if (!d) return false;
  const day = d.getUTCDay();
  return day === 0 || day === 6;
}

function observacaoDia(d) {
  if (!d) return '';
  const fe = isFeriado(d);
  const we = isWeekend(d);
  if (fe && we) return '⚠️ Feriado + Final de Semana';
  if (fe) return '📅 Feriado Nacional';
  if (we) return '🗓️ Final de Semana';
  return '';
}

/** Texto curto do local de um feriado ("Nacional", "PB", "João Pessoa - PB", "Empresa"). */
function rotuloAbrangencia(f) {
  if (f.abrangencia === 'nacional') return 'Nacional';
  if (f.abrangencia === 'empresa')  return 'Empresa';
  return f.local || f.abrangencia;
}
