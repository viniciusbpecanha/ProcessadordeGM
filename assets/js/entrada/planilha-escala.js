// Planilha da escala de sobreaviso, enviada pelo usuário.
//
// O site já traz a escala embutida (dados/escala-sobreaviso.js), com
// apenas nome e um sobrenome. Planilhas enviadas pela tela servem para
// usar uma versão mais nova antes de o site ser atualizado: completam ou
// substituem os dias que trazem, ficam guardadas no navegador de quem as
// enviou (localStorage) e podem ser descartadas pelo link "descartar".
// Os nomes lidos passam pela mesma política (nomeCurto).
//
// Formatos aceitos (detectados automaticamente; ver "FORMATOS OFICIAIS"):
//   • escala oficial de Aplicações (turnos, App/Citrix/AD + Transferência)
//   • escala oficial de Infra (turnos, coluna Sobreaviso)
//   • planilha simples, uma linha por dia:
//       Data | Aplicação | Citrix | M365/AD | Infra | Transferência
//     Data em DD/MM/AAAA, AAAA-MM-DD ou data do Excel. Transferência indica o
//     time do dia: Aplicação, Citrix, M365/AD ou Infra (ou app/ctx/m365/inf).
// Aplicações e Infra se completam e podem ser enviadas juntas.

const ESCALA_STORAGE_KEY = 'gms-escala-sobreaviso';
// Planilhas enviadas ficam guardadas por até 30 dias: num computador
// compartilhado, a escala não fica disponível indefinidamente.
const ESCALA_VALIDADE_DIAS = 30;

// Coluna da planilha (normalizada por normKey) → chave em SCHEDULE_DAILY
const ESCALA_COLUNAS = {
  a: ['aplicacao','app'],
  c: ['citrix','ctx'],
  m: ['m365ad','m365_ad','m365','ad'],
  i: ['infra','infraestrutura','inf'],
  t: ['transferencia','time_transferencia','transf'],
};

/** "Aplicação" / "app" / "M365/AD"… → código do time da Transferência. */
function _codigoTimeTransf(v) {
  const s = normKey(v);
  if (!s) return '';
  if (/^(app|aplicacao)/.test(s)) return 'app';
  if (/^(ctx|citrix)/.test(s))    return 'ctx';
  if (/^(m365|ad$)/.test(s))      return 'm365';
  if (/^(inf|infra)/.test(s))     return 'inf';
  return '';
}

/** Data da planilha → "AAAA-MM-DD" (sem a correção de mês/dia do SIGMD). */
function _isoDaEscala(v) {
  if (v === '' || v === null || v === undefined) return '';
  let d = null;
  if (typeof v === 'number' && isFinite(v) && v > 0) {
    d = new Date(Math.round((v - 25569) * 86400000));
  } else if (v instanceof Date && !isNaN(v.getTime())) {
    d = v;
  } else {
    const s = String(v).trim();
    let m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
    m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }
  if (!d || isNaN(d.getTime())) return '';
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') +
         '-' + String(d.getUTCDate()).padStart(2, '0');
}

/** Linhas da planilha → objeto no formato de SCHEDULE_DAILY. */
function montarEscala(linhas) {
  if (!linhas.length) throw new Error('a planilha está vazia.');
  const km = {};
  Object.keys(linhas[0]).forEach(k => { km[normKey(k)] = k; });
  const kData = km['data'] || km['dia'];
  if (!kData) throw new Error('falta a coluna "Data".');
  const col = {};
  for (const [chave, nomes] of Object.entries(ESCALA_COLUNAS)) {
    const n = nomes.find(x => km[x]);
    if (n) col[chave] = km[n];
  }
  if (!col.a && !col.c && !col.m && !col.i) {
    throw new Error('nenhuma coluna de time encontrada (Aplicação, Citrix, M365/AD, Infra).');
  }

  const escala = {};
  for (const r of linhas) {
    const iso = _isoDaEscala(r[kData]);
    if (!iso) continue;
    const dia = {};
    for (const chave of ['a','c','m','i']) {
      const nome = col[chave] ? nomeCurto(r[col[chave]]) : '';
      if (nome && nome !== '—' && nome !== '-') dia[chave] = nome;
    }
    const t = col.t ? _codigoTimeTransf(r[col.t]) : '';
    if (t) dia.t = t;
    if (Object.keys(dia).length) escala[iso] = dia;
  }
  if (!Object.keys(escala).length) throw new Error('nenhuma linha com data válida.');
  return escala;
}

// ═══════════════════════════════════════════════════════════════════
// FORMATOS OFICIAIS
// As equipes mantêm a escala em planilhas próprias, com um turno por
// linha. O sistema as lê diretamente, sem conversão:
//
//  • Aplicações — aba com cabeçalho INÍCIO | FIM | … | App | Citrix | AD
//    e uma coluna "Responsável a fazer Transferências" mesclada por semana
//    (Aplicação, Citrix ou AD). Fornece a, c, m e t.
//  • Infra — aba com cabeçalho Início | Fim | … | Sobreaviso. Fornece i.
//
// Regra do dia: vale o PRIMEIRO turno que começa naquele dia (o da
// 00:00 quando houver), a mesma usada na escala que ficava no código —
// conferido contra ela: Transferência e analistas batem integralmente
// nos meses anteriores às trocas registradas na planilha nova.
// ═══════════════════════════════════════════════════════════════════

/** Serial do Excel → "AAAA-MM-DD" do dia em que o turno começa. */
function _isoDoSerial(v) {
  if (typeof v !== 'number' || !isFinite(v) || v <= 0) return '';
  // epsilon: 23:59:59,995 não pode virar o dia seguinte por arredondamento
  const d = new Date(Math.round((Math.floor(v + 1e-8) - 25569) * 86400000));
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') +
         '-' + String(d.getUTCDate()).padStart(2, '0');
}

/** Linhas da aba como matriz, com células mescladas preenchidas. */
function _matrizDaAba(ws) {
  if (!ws || !ws['!ref']) return [];
  const rng = XLSX.utils.decode_range(ws['!ref']);
  const m = XLSX.utils.sheet_to_json(ws, { header:1, raw:true, defval:'', blankrows:true });
  // A coluna da Transferência vem mesclada por semana: só a primeira
  // célula tem valor. Replica o valor para todas as linhas do bloco.
  for (const mg of (ws['!merges'] || [])) {
    const v = (m[mg.s.r - rng.s.r] || [])[mg.s.c - rng.s.c];
    if (v === '' || v === undefined) continue;
    for (let r = mg.s.r; r <= mg.e.r; r++) {
      const linha = m[r - rng.s.r]; if (!linha) continue;
      for (let c = mg.s.c; c <= mg.e.c; c++) {
        if (linha[c - rng.s.c] === '' || linha[c - rng.s.c] === undefined) linha[c - rng.s.c] = v;
      }
    }
  }
  return m;
}

/** Procura, nas primeiras linhas, o cabeçalho de um formato conhecido. */
function _detectarFormato(m) {
  for (let r = 0; r < Math.min(8, m.length); r++) {
    const cab = (m[r] || []).map(v => normKey(v));
    const col = nome => cab.indexOf(nome);
    const iIni = col('inicio'), iFim = col('fim');
    if (iIni < 0 || iFim < 0) continue;
    const iApp = col('app'), iCtx = col('citrix');
    const iAd  = [col('ad'), col('m365ad'), col('m365')].find(x => x >= 0);
    if (iApp >= 0 && iCtx >= 0 && iAd !== undefined) {
      const iT = cab.findIndex(h => h.startsWith('responsavel_a_fazer') || h.includes('transfer'));
      return { tipo:'aplicacoes', linha:r, iIni, iApp, iCtx, iAd, iT };
    }
    const iSob = col('sobreaviso');
    if (iSob >= 0) return { tipo:'infra', linha:r, iIni, iSob };
  }
  return null;
}

/** Turnos → escala por dia, pegando o primeiro turno de cada dia. */
function _escalaDosTurnos(m, f) {
  const porDia = {};
  for (let r = f.linha + 1; r < m.length; r++) {
    const l = m[r] || [];
    const ini = l[f.iIni];
    const iso = _isoDoSerial(ini);
    if (!iso) continue;
    if (porDia[iso] && porDia[iso].ini <= ini) continue;  // já há turno mais cedo
    const dia = {};
    // Só nome e um sobrenome, sem telefone (política da escala publicada)
    const nome = i => nomeCurto(l[i] === undefined ? '' : l[i]);
    if (f.tipo === 'aplicacoes') {
      if (nome(f.iApp)) dia.a = nome(f.iApp);
      if (nome(f.iCtx)) dia.c = nome(f.iCtx);
      if (nome(f.iAd))  dia.m = nome(f.iAd);
      const t = f.iT >= 0 ? _codigoTimeTransf(l[f.iT]) : '';
      if (t) dia.t = t;
    } else if (nome(f.iSob)) {
      dia.i = nome(f.iSob);
    }
    if (Object.keys(dia).length) porDia[iso] = { ini, dia };
  }
  const escala = {};
  for (const [iso, v] of Object.entries(porDia)) escala[iso] = v.dia;
  return escala;
}

/**
 * Lê qualquer planilha de escala aceita.
 * Devolve { tipo, aba, escala } — tipo: aplicacoes | infra | simples.
 */
function lerPlanilhaEscala(wb) {
  for (const aba of wb.SheetNames) {
    const m = _matrizDaAba(wb.Sheets[aba]);
    const f = _detectarFormato(m);
    if (!f) continue;
    const escala = _escalaDosTurnos(m, f);
    if (Object.keys(escala).length) return { tipo: f.tipo, aba, escala };
  }
  // Formato simples (Data | Aplicação | Citrix | M365/AD | Infra | Transferência)
  const aba = wb.SheetNames[0];
  const linhas = XLSX.utils.sheet_to_json(wb.Sheets[aba], { defval:'', raw:true });
  return { tipo:'simples', aba, escala: montarEscala(linhas) };
}

const ESCALA_TIPO_ROTULO = { aplicacoes:'Aplicações', infra:'Infra', simples:'Escala' };

/** Período coberto, para a mensagem de status. */
function _periodoEscala(escala) {
  const dias = Object.keys(escala).sort();
  const br = iso => iso.split('-').reverse().join('/');
  return { qtd: dias.length, de: br(dias[0]), ate: br(dias[dias.length - 1]) };
}

// Escala enviada pela tela neste navegador (sobrepõe a embutida)
let ESCALA_ENVIADA = {};
let ESCALA_SALVA_EM = 0;   // quando foi guardada (para mostrar a validade)
// Fontes enviadas: [{ tipo, nome, de, ate }]
let ESCALA_FONTES = [];

const _EMBUTIDA        = (typeof ESCALA_EMBUTIDA !== 'undefined') ? ESCALA_EMBUTIDA : {};
const _EMBUTIDA_FONTES = (typeof ESCALA_EMBUTIDA_FONTES !== 'undefined') ? ESCALA_EMBUTIDA_FONTES : [];

/** Escala embutida + enviada (a enviada vence nos campos que traz). */
function _comporEscala(enviada) {
  const total = JSON.parse(JSON.stringify(_EMBUTIDA));
  for (const [iso, dia] of Object.entries(enviada || {})) {
    total[iso] = Object.assign({}, total[iso] || {}, dia);
  }
  return total;
}

/** Passa a usar a escala: atualiza grade, status e reprocessa se preciso. */
function ativarEscala(enviada, fontes, origem) {
  ESCALA_ENVIADA = enviada || {};
  ESCALA_FONTES  = fontes || [];
  SCHEDULE_DAILY = _comporEscala(ESCALA_ENVIADA);
  const el = document.getElementById('escalaFileStatus');
  if (el) {
    // Status compacto (cabe no atalho "Atualizar escala")
    const item = f => '<b>' + esc(ESCALA_TIPO_ROTULO[f.tipo] || 'Escala') + '</b>: ' + esc(f.de) + ' a ' + esc(f.ate);
    const partes = [];
    if (_EMBUTIDA_FONTES.length) partes.push('✅ Escala do site — ' + _EMBUTIDA_FONTES.map(item).join(' · '));
    if (ESCALA_FONTES.length) {
      const ate = new Date((ESCALA_SALVA_EM || Date.now()) + ESCALA_VALIDADE_DIAS * 86400000).toLocaleDateString('pt-BR');
      partes.push('📄 ' + esc(origem || 'Planilhas enviadas') + ' (valem sobre a do site até ' + ate + '): ' +
        ESCALA_FONTES.map(f => '<span title="' + esc(f.nome) + '">' + item(f) + '</span>').join(' · ') +
        ' · <a href="#" data-acao="descartar-escala" style="color:var(--primary);">descartar</a>');
    }
    el.innerHTML = partes.join('<br>');
  }
  const ini = document.getElementById('semanaIni');
  applyScheduleForWeek(ini ? ini.value : '');
  if (typeof renderAvisos === 'function') renderAvisos();
  if (_lastRaw) reprocessar();
}

function _salvarEscala() {
  try {
    localStorage.setItem(ESCALA_STORAGE_KEY,
      JSON.stringify({ versao:3, salvoEm: Date.now(), fontes: ESCALA_FONTES, escala: ESCALA_ENVIADA }));
  } catch (err) { /* navegador sem armazenamento: vale só nesta sessão */ }
}

/**
 * Acrescenta uma planilha às enviadas. Aplicações e Infra se completam:
 * cada arquivo preenche só os campos que traz.
 */
function _incorporarEscala(base, fontesBase, nomeArquivo, lida) {
  const atual = Object.assign({}, base);
  for (const [iso, dia] of Object.entries(lida.escala)) {
    atual[iso] = Object.assign({}, atual[iso] || {}, dia);
  }
  const p = _periodoEscala(lida.escala);
  // Um arquivo novo do mesmo tipo substitui a fonte anterior na lista
  const fontes = fontesBase.filter(f => f.tipo !== lida.tipo);
  fontes.push({ tipo: lida.tipo, nome: nomeArquivo, de: p.de, ate: p.ate });
  const ordem = ['aplicacoes','infra','simples'];
  fontes.sort((a, b) => ordem.indexOf(a.tipo) - ordem.indexOf(b.tipo));
  return { escala: atual, fontes };
}

function _lerArquivo(file) {
  return new Promise((ok, falha) => {
    const reader = new FileReader();
    reader.onload  = e => ok(e.target.result);
    reader.onerror = () => falha(new Error('não foi possível ler o arquivo.'));
    reader.readAsArrayBuffer(file);
  });
}

async function handleEscalaFiles(files) {
  const erros = [];
  let escala = ESCALA_ENVIADA, fontes = ESCALA_FONTES, lidos = 0;
  for (const file of files) {
    try {
      const grande = excedeLimite(file, 'planilha');
      if (grande) throw new Error(grande);
      const wb   = lerPlanilha(await _lerArquivo(file), file.name);
      const lida = lerPlanilhaEscala(wb);
      ({ escala, fontes } = _incorporarEscala(escala, fontes, file.name, lida));
      lidos++;
    } catch (err) {
      erros.push(file.name + ': ' + err.message);
    }
  }
  if (lidos) {
    clearError();
    ESCALA_SALVA_EM = Date.now();
    ativarEscala(escala, fontes, lidos === 1 ? 'Planilha enviada' : lidos + ' planilhas enviadas');
    _salvarEscala();
  }
  if (erros.length) {
    showError('Não foi possível ler a escala — ' + erros.join(' · ') +
      ' Aceitas: a escala oficial de Aplicações, a escala oficial de Infra, ou uma planilha com ' +
      'Data, Aplicação, Citrix, M365/AD, Infra, Transferência.');
  }
}

/** Compatibilidade: um único arquivo. */
function handleEscalaFile(file) { return handleEscalaFiles([file]); }

/** Descarta as planilhas enviadas e volta à escala embutida no site. */
function removerEscala() {
  try { localStorage.removeItem(ESCALA_STORAGE_KEY); } catch (e) { /* idem */ }
  const fi = document.getElementById('fileInputEscala');
  if (fi) fi.value = '';
  ativarEscala({}, [], '');
}

/** Restaura as planilhas enviadas neste navegador, se houver. */
function restaurarEscalaSalva() {
  let salvo = null;
  try { salvo = JSON.parse(localStorage.getItem(ESCALA_STORAGE_KEY) || 'null'); }
  catch (e) { /* armazenamento indisponível ou corrompido */ }
  // Vencida (ou salva por versão antiga, sem data): descarta
  const validade = ESCALA_VALIDADE_DIAS * 86400000;
  if (salvo && (!salvo.salvoEm || Date.now() - salvo.salvoEm > validade)) {
    try { localStorage.removeItem(ESCALA_STORAGE_KEY); } catch (e) { /* idem */ }
    salvo = null;
  }
  if (salvo && salvo.escala && Object.keys(salvo.escala).length) {
    ESCALA_SALVA_EM = salvo.salvoEm;
    // Formato da v1.1: { nome, escala }
    const fontes = salvo.fontes || (() => {
      const p = _periodoEscala(salvo.escala);
      return [{ tipo:'simples', nome: salvo.nome || 'arquivo', de: p.de, ate: p.ate }];
    })();
    // Escalas salvas antes desta versão podem ter nome completo: aplica a política
    for (const dia of Object.values(salvo.escala)) {
      for (const k of ['a','c','m','i']) if (dia[k]) dia[k] = nomeCurto(dia[k]);
    }
    ativarEscala(salvo.escala, fontes, 'Planilhas enviadas neste navegador');
  } else {
    ativarEscala({}, [], '');   // só a embutida
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const fi = document.getElementById('fileInputEscala');
  if (fi) fi.addEventListener('change', e => { if (e.target.files.length) handleEscalaFiles([...e.target.files]); });
  const dz = document.getElementById('dropzoneEscala');
  if (dz) {
    dz.addEventListener('click', e => {
      if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT' && e.target.tagName !== 'A')
        document.getElementById('fileInputEscala').click();
    });
    dz.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('drag-over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
    dz.addEventListener('drop',      e => {
      e.preventDefault(); dz.classList.remove('drag-over');
      if (e.dataTransfer.files.length) handleEscalaFiles([...e.dataTransfer.files]);
    });
  }
  restaurarEscalaSalva();
});
