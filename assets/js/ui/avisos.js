// Quadro "Avisos": feriados próximos (nacionais e das localidades da
// empresa), validade da escala de sobreaviso e alertas da semana.
//
// Regras:
//  • Feriados do mês da SEMANA DE REFERÊNCIA (sem semana, o mês de hoje).
//    Se a semana começa a partir do dia 20, ou vira o mês, entra também o
//    mês seguinte. Os da semana ganham destaque; os que já passaram ficam
//    esmaecidos.
//  • Escala: avisa quando a de Aplicações ou a de Infra termina em até
//    45 dias (ou já terminou), e quando a semana de referência não tem escala.
//  • Pontes da empresa: avisa se o período exibido entra num ano sem pontes
//    cadastradas.
//  • GMs: depois do processamento, quantas caem em feriado local ou ponte.

const AVISO_DIAS_ESCALA = 45;
const AVISO_DIA_PROX_MES = 20;
const _MESES = ['janeiro','fevereiro','março','abril','maio','junho','julho',
                'agosto','setembro','outubro','novembro','dezembro'];
const _DIAS_CURTOS = ['dom','seg','ter','qua','qui','sex','sáb'];

let _ultimasLinhasAvisos = null;

/** Data local de hoje como Date UTC à meia-noite (mesma base das GMs). */
function _hojeUTC() {
  const h = new Date();
  return new Date(Date.UTC(h.getFullYear(), h.getMonth(), h.getDate()));
}
const _addDias = (d, n) => new Date(d.getTime() + n * 86400000);
const _brCurto = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const _brLongo = iso => iso.split('-').reverse().join('/');

/** Feriados entre duas datas (inclusive), em ordem. */
function feriadosNoPeriodo(ini, fim) {
  const lista = [];
  for (let d = ini; d <= fim; d = _addDias(d, 1)) {
    for (const f of feriadosDoDia(d)) lista.push(f);
  }
  return lista;
}

function _semanaReferencia() {
  const a = document.getElementById('semanaIni')?.value || '';
  const b = document.getElementById('semanaFim')?.value || '';
  return { ini: a, fim: b };
}

function _chip(txt, cls) {
  return '<span class="aviso-chip ' + (cls || '') + '">' + esc(txt) + '</span>';
}

function _itemAviso(nivel, html) {
  const ico = nivel === 'info' ? 'i' : '!';
  return '<li class="alerta alerta-' + nivel + '"><span class="ai" aria-hidden="true">' + ico + '</span><span>' + html + '</span></li>';
}

/** "hoje", "amanhã", "em 9 dias", "há 3 dias". */
function _quando(iso, hojeIso) {
  const n = Math.round((Date.parse(iso) - Date.parse(hojeIso)) / 86400000);
  if (n === 0) return 'hoje';
  if (n === 1) return 'amanhã';
  if (n === -1) return 'ontem';
  return n > 0 ? 'em ' + n + ' dias' : 'há ' + (-n) + ' dias';
}

const AVISO_DATAS_VISIVEIS = 4;

/** Última data com analista de um time na escala carregada. */
function _fimDaEscala(chave) {
  let ultimo = '';
  for (const [iso, dia] of Object.entries(SCHEDULE_DAILY || {})) {
    if (dia[chave] && iso > ultimo) ultimo = iso;
  }
  return ultimo;
}

function renderAvisos(linhasGM) {
  if (linhasGM !== undefined) _ultimasLinhasAvisos = linhasGM;
  const lista = document.getElementById('avisosLista');
  if (!lista) return;
  try {
    _montarAvisos(lista);
  } catch (err) {
    // Nunca deixar o quadro vazio sem explicação (ex.: arquivos de versões
    // diferentes misturados pelo cache do navegador).
    console.error(err);
    lista.innerHTML = '<ul class="alertas">' + _itemAviso('alerta',
      'Não foi possível montar os avisos. Recarregue a página sem cache ' +
      '(<b>Ctrl+F5</b>, ou <b>Cmd+Shift+R</b> no Mac).') + '</ul>';
  }
}

function _montarAvisos(lista) {
  const hoje = _hojeUTC();
  const hojeIso = _isoUTC(hoje);
  const sem = _semanaReferencia();
  const itens = [];

  // ── Escala de sobreaviso ─────────────────────────────────────
  for (const [chave, nome] of [['a', 'Aplicações'], ['i', 'Infra']]) {
    const fim = _fimDaEscala(chave);
    if (!fim) {
      itens.push(_itemAviso('alerta', '<b>Escala de ' + nome + '</b> não carregada.'));
      continue;
    }
    const faltam = Math.round((Date.parse(fim) - hoje.getTime()) / 86400000);
    if (faltam < 0) {
      itens.push(_itemAviso('alerta', '<b>Escala de ' + nome + '</b> terminou em ' + _brLongo(fim) +
        '. Envie a planilha atualizada no painel da escala.'));
    } else if (faltam <= AVISO_DIAS_ESCALA) {
      itens.push(_itemAviso('atencao', '<b>Escala de ' + nome + '</b> vai até ' + _brLongo(fim) +
        ' (faltam ' + faltam + (faltam === 1 ? ' dia' : ' dias') + '). Peça a próxima à equipe.'));
    }
  }
  if (sem.ini) {
    let temDia = false;
    for (let i = 0; i < 7; i++) if (SCHEDULE_DAILY[_dateAddDays(sem.ini, i)]) temDia = true;
    if (!temDia) itens.push(_itemAviso('alerta', 'A <b>semana de referência</b> não tem escala de sobreaviso.'));
  }

  // ── GMs em feriado local ─────────────────────────────────────
  const linhas = _ultimasLinhasAvisos;
  if (linhas && linhas.length) {
    const locais = linhas.filter(r => feriadosLocaisDoDia(r['_dtInicio']).length);
    if (locais.length) {
      const nums = locais.slice(0, 8).map(r => r['Número GM']).join(', ') + (locais.length > 8 ? '…' : '');
      itens.push(_itemAviso('atencao', '<b>' + locais.length + (locais.length === 1 ? ' GM' : ' GMs') +
        '</b> em feriado local ou dia ponte da empresa: ' + esc(nums) + '. Veja as observações técnicas.'));
    }
  }

  // ── Feriados do período da semana de referência ─────────────
  const base = /^\d{4}-\d{2}-\d{2}$/.test(sem.ini) ? new Date(sem.ini + 'T00:00:00Z') : hoje;
  const viraMes = /^\d{4}-\d{2}-\d{2}$/.test(sem.fim) && sem.fim.slice(0, 7) !== sem.ini.slice(0, 7);
  const de  = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), 1));
  const ate = (base.getUTCDate() >= AVISO_DIA_PROX_MES || viraMes)
    ? new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 2, 0))
    : new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + 1, 0));
  const feriados = feriadosNoPeriodo(de, ate);

  // Pontes da empresa: o período cobre um ano sem pontes cadastradas?
  for (let ano = de.getUTCFullYear(); ano <= ate.getUTCFullYear(); ano++) {
    if (!PONTES_EMPRESA.some(p => p.data.startsWith(ano + '-'))) {
      itens.push(_itemAviso('info', 'Dias ponte da empresa de <b>' + ano + '</b> ainda não cadastrados.'));
    }
  }

  // Uma entrada por data: quando a empresa define ponte num dia que já é
  // feriado/ponto facultativo (ex.: 24/12), o nome da ponte prevalece e as
  // etiquetas de todos aparecem juntas.
  const porData = new Map();
  for (const f of feriados) (porData.get(f.iso) || porData.set(f.iso, []).get(f.iso)).push(f);

  // ── Próximo feriado (a partir de hoje, mesmo fora do período) ──
  let proximoHtml = '';
  for (let d = hoje, n = 0; n < 120; n++, d = _addDias(d, 1)) {
    const fs = feriadosDoDia(d);
    if (!fs.length) continue;
    const iso = _isoUTC(d), p = fs.find(f => f.tipo === 'ponte') || fs[0];
    const dias = Math.round((d - hoje) / 86400000);
    const dow = _DIAS_CURTOS[d.getUTCDay()];
    proximoHtml = '<div class="proximo"><div class="px-rot">Próximo feriado ou ponte</div>' +
      '<div class="px-nome">' + esc(p.nome) + '</div>' +
      '<div class="px-quando">' + (dias === 0 ? '<span class="px-n">Hoje</span>'
        : '<span class="px-n">' + dias + '</span><span>' + (dias === 1 ? 'dia' : 'dias') + '</span>') +
      '<span>· ' + dow + ', ' + _brCurto(iso) + ' · ' + esc(rotuloAbrangencia(p)) + '</span></div></div>';
    break;
  }

  // ── Cartões de data ──
  // Visíveis: as próximas datas (e as da semana), até AVISO_DATAS_VISIVEIS.
  // As que já passaram e o excedente ficam em "Ver todas as datas".
  const blocos = [];
  let mesAtual = '', n = 0, visiveis = 0, ocultas = 0;
  const visivel = {};
  for (const iso of porData.keys()) {
    const naSem = sem.ini && sem.fim && iso >= sem.ini && iso <= sem.fim;
    if ((iso >= hojeIso || naSem) && visiveis < AVISO_DATAS_VISIVEIS) { visivel[iso] = true; visiveis++; }
    else ocultas++;
  }
  const mesVisivel = {};
  for (const iso of Object.keys(visivel)) mesVisivel[iso.slice(0, 7)] = true;
  for (const [iso, lista] of porData) {
    const extra = visivel[iso] ? '' : ' extra';
    const mes = iso.slice(0, 7);
    if (mes !== mesAtual) {
      mesAtual = mes;
      blocos.push('<li class="datas-mes' + (mesVisivel[mes] ? '' : ' extra') + '">' + _MESES[+mes.slice(5) - 1] + ' de ' + mes.slice(0, 4) + '</li>');
    }
    const principal = lista.find(f => f.tipo === 'ponte') || lista[0];
    const d = new Date(iso + 'T00:00:00Z');
    const naSemana = sem.ini && sem.fim && iso >= sem.ini && iso <= sem.fim;
    const chips = [], vistos = new Set();
    const addChip = (txt, cls) => { if (!vistos.has(txt)) { vistos.add(txt); chips.push(_chip(txt, cls)); } };
    for (const f of lista) {
      addChip(rotuloAbrangencia(f), 'ab-' + f.abrangencia);
      if (f.tipo === 'facultativo') addChip('ponto facultativo', 'tipo');
      if (f.tipo === 'ponte')       addChip('dia ponte', 'tipo');
    }
    if (naSemana && iso !== hojeIso) addChip('nesta semana', 'destaque');
    const passou = iso < hojeIso && !naSemana;
    const fontes = lista.filter(f => f.fonte).map(f => 'Fonte: ' + f.fonte);
    const outros = lista.filter(f => f !== principal).map(f => f.nome);
    blocos.push('<li class="data-tile' + extra + (naSemana || iso === hojeIso ? ' em-destaque' : '') +
      (passou ? ' passado' : '') + '" data-iso="' + iso + '" style="--i:' + n + '"' +
      (fontes.length || outros.length ? ' title="' + esc(outros.concat(fontes).join(' · ')) + '"' : '') + '>' +
      '<div class="dt-data"><span class="dt-dia">' + iso.slice(8, 10) + '</span><span class="dt-sem">' + _DIAS_CURTOS[d.getUTCDay()] + '</span></div>' +
      '<div class="dt-corpo"><div class="dt-nome">' + esc(principal.nome) + '</div>' +
      (principal.detalhe ? '<div class="dt-det">' + esc(principal.detalhe) + '</div>' : '') +
      '<div class="dt-chips">' + chips.join('') + '</div></div>' +
      '<div class="dt-quando">' + _quando(iso, hojeIso) + '</div></li>');
    n++;
  }
  const feriadosHtml = porData.size
    ? '<ul class="datas">' + blocos.join('') + '</ul>' +
      (ocultas ? '<button type="button" class="m3-btn m3-btn-text ver-mais avisos-mais" data-acao="avisos-todos" ' +
        'data-rotulo="Ver todas as datas do período (+' + ocultas + ')">Ver todas as datas do período (+' + ocultas + ')</button>' : '')
    : '<p class="sob-vazio">Nenhum feriado entre ' + _brLongo(_isoUTC(de)) + ' e ' + _brLongo(_isoUTC(ate)) + '.</p>';

  const card = lista.closest('.side-card');
  if (card) card.classList.remove('mostrar-todos');
  const badge = document.getElementById('avisosContagem');
  if (badge) {
    const alertas = itens.filter(i => /alerta-(alerta|atencao)/.test(i)).length;
    badge.textContent = alertas ? alertas + (alertas === 1 ? ' alerta' : ' alertas') : (porData.size ? porData.size + (porData.size === 1 ? ' data' : ' datas') : '');
    badge.classList.toggle('alerta', alertas > 0);
  }

  lista.innerHTML = proximoHtml +
    (itens.length ? '<ul class="alertas">' + itens.join('') + '</ul>' : '') +
    '<div class="section-label">Feriados e pontes de ' + _MESES[de.getUTCMonth()] +
      (ate.getUTCMonth() !== de.getUTCMonth() ? ' e ' + _MESES[ate.getUTCMonth()] : '') + '</div>' +
    feriadosHtml;
}

document.addEventListener('DOMContentLoaded', () => {
  const ini = document.getElementById('semanaIni');
  const fim = document.getElementById('semanaFim');
  [ini, fim].forEach(el => el && ['change','input'].forEach(t => el.addEventListener(t, () => renderAvisos())));
  renderAvisos();
});
