// E-mail pós-reunião: "Programação de GMs".
//
// Fluxo: a planilha processada passa pela revisão técnica dos times, é
// ajustada na reunião de terça (09:30) e depois segue por e-mail para o
// time, para ciência de quem é responsável por cada GM. Aqui o usuário
// envia essa planilha JÁ REVISADA e o sistema monta o e-mail:
//   - assunto "Programação de GMs: dd/mm/aaaa a dd/mm/aaaa";
//   - saudação e sobreaviso enxuto (aba Sobreaviso: dias seguidos com a
//     mesma pessoa viram "Seg a Sex: Fulano");
//   - resumo por time (quantas GMs e quem são os responsáveis);
//   - pontos de atenção (madrugada, fim de semana, longas, vários times);
//   - programação agrupada por dia, em ordem de início;
//   - canceladas numa seção própria, em vermelho, no fim;
//   - a planilha revisada anexada do jeito que foi enviada.
// Sai como rascunho .eml (abre no Outlook pronto para enviar) ou copiado
// para colar. Destinatários ficam em branco: são endereços da empresa e o
// site é público, então não são guardados aqui.
// Tudo vem da planilha revisada; nada depende do processamento da tela.

const POS_COR = {
  texto: '#1C2130', suave: '#4B5262', hdrFundo: '#E8EBF7', hdrLinha: '#3949AB',
  grade: '#D9D9D9', zebra: '#FAFAFA',
  cancelada: '#C00000',  // vermelho
};
const POS_COLUNAS = ['Número GM', 'Assunto', 'Prev. Início', 'Prev. Fim', 'Responsável'];

let _posReuniao = null;   // { nomeArquivo, bytes, periodo, gms, sobreaviso, avisos }

// ── Leitura da planilha revisada ──────────────────────────────────

const _posNorm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '')
                                                 .replace(/\s+/g, ' ').trim().toLowerCase();

/** Valor de data da planilha → "dd/mm/aaaa hh:mm" (número do Excel ou texto). */
function _posData(v) {
  if (typeof v === 'number') return XLSX.SSF.format('dd/mm/yyyy hh:mm', v);
  if (v instanceof Date) return XLSX.SSF.format('dd/mm/yyyy hh:mm', xlsSerial(v));
  return String(v == null ? '' : v).trim();
}

/** Linhas da aba como matriz de valores crus. */
function _posMatriz(ws) {
  return ws ? XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' }) : [];
}

function _posGMs(wb) {
  const nomeAba = wb.SheetNames.find(n => _posNorm(n) === 'gms') || wb.SheetNames[0];
  const m = _posMatriz(wb.Sheets[nomeAba]);
  const iHdr = m.findIndex(l => l.some(c => _posNorm(c) === 'numero gm'));
  if (iHdr < 0) throw new Error('não encontrei a coluna "Número GM" na aba ' + nomeAba + '.');
  const hdr = m[iHdr].map(_posNorm);
  const col = nome => hdr.indexOf(_posNorm(nome));
  const iSit = col('Situação');
  const gms = [];
  for (const l of m.slice(iHdr + 1)) {
    const num = String(l[col('Número GM')] ?? '').trim();
    if (!num) continue;
    const g = {};
    POS_COLUNAS.forEach(c => {
      const i = col(c);
      const v = i >= 0 ? l[i] : '';
      g[c] = /^prev\./i.test(c) ? _posData(v) : String(v ?? '').trim();
    });
    g.cancelada = /cancelad/i.test(g['Responsável']) || (iSit >= 0 && /cancelad/i.test(String(l[iSit])));
    gms.push(g);
  }
  return gms;
}

function _posSobreaviso(wb) {
  const nomeAba = wb.SheetNames.find(n => /sobreaviso/.test(_posNorm(n)));
  if (!nomeAba) return null;
  const m = _posMatriz(wb.Sheets[nomeAba]);
  const iHdr = m.findIndex(l => _posNorm(l[0]) === 'time' && l.some(c => _posNorm(c) === 'segunda'));
  if (iHdr < 0) return null;
  const cab = m[iHdr].map(c => String(c).trim()).filter(Boolean);
  const linhas = [];
  for (const l of m.slice(iHdr + 1)) {
    if (!String(l[0]).trim()) break;
    linhas.push(cab.map((_, i) => String(l[i] ?? '').trim()));
  }
  return { cab, linhas };
}

/** Período "dd/mm/aaaa a dd/mm/aaaa": aba Sobreaviso, nome do arquivo ou ciclo da tela. */
function _posPeriodo(wb, nomeArquivo) {
  const RE = /(\d{2}\/\d{2}\/\d{4})\s*(?:a|até|-)\s*(\d{2}\/\d{2}\/\d{4})/i;
  const nomeAba = wb.SheetNames.find(n => /sobreaviso/.test(_posNorm(n)));
  if (nomeAba) {
    for (const l of _posMatriz(wb.Sheets[nomeAba]).slice(0, 6)) {
      for (const c of l) { const r = RE.exec(String(c)); if (r) return { ini: r[1], fim: r[2], origem: 'aba Sobreaviso' }; }
    }
  }
  const brIso = iso => iso ? iso.split('-').reverse().join('/') : '';
  const ini = brIso(document.getElementById('semanaIni')?.value);
  const fim = brIso(document.getElementById('semanaFim')?.value);
  if (ini && fim) return { ini, fim, origem: 'ciclo selecionado na tela' };
  return { ini: '', fim: '', origem: '' };
}

function lerPlanilhaRevisada(buffer, nomeArquivo) {
  const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
  const gms = _posGMs(wb);
  const sobreaviso = _posSobreaviso(wb);
  const periodo = _posPeriodo(wb, nomeArquivo);
  const avisos = [];
  if (!sobreaviso) avisos.push('A planilha não tem a aba Sobreaviso no formato do sistema; o e-mail sai sem a tabela de sobreaviso.');
  if (periodo.origem && periodo.origem !== 'aba Sobreaviso') avisos.push('Período tirado do ' + periodo.origem + ' — confira o assunto.');
  if (!periodo.origem) avisos.push('Não encontrei o período da semana; preencha o assunto.');
  return { gms, sobreaviso, periodo, avisos };
}

// ── Montagem do e-mail ─────────────────────────────────────────────
//
// Ordem do corpo: saudação → sobreaviso (enxuto) → resumo por time →
// pontos de atenção → programação agrupada por dia → canceladas → anexo.

const POS_DIAS      = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const POS_DIAS_ABR  = { segunda:'Seg', terca:'Ter', quarta:'Qua', quinta:'Qui', sexta:'Sex', sabado:'Sáb', domingo:'Dom' };
const POS_LIMITE_LONGA_H = 8;     // acima disso a GM é "longa"
const POS_MADRUGADA_ATE  = 6;     // início antes das 06:00 = madrugada

function _posSaudacao(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function posAssuntoPadrao(p) {
  return 'Programação de GMs' + (p.ini ? ': ' + p.ini + ' a ' + p.fim : '');
}

/** "dd/mm/aaaa hh:mm" → Date (ou null). */
function _posParseData(t) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(t || ''));
  return m ? new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0)) : null;
}
const _pad2 = n => String(n).padStart(2, '0');
const _posHora = d => _pad2(d.getHours()) + ':' + _pad2(d.getMinutes());
const _posDiaMes = d => _pad2(d.getDate()) + '/' + _pad2(d.getMonth() + 1);

const POS_SEM_TIME = 'Sem time informado';

/**
 * Campo Responsável (editado à mão na revisão) → [{ time, nome }].
 * Aceita "Time: Nome", "Time:Time: Nome" (time repetido), "Fornecedor X" /
 * "Fornecedor: X" (time Fornecedor, nome X) e um trecho sem ":" — que é time
 * se estiver em `conhecidos` (times escritos como "Time: Nome" em alguma GM
 * da planilha ou da lista do sistema) ou começar por "Time " ("Time Projeto");
 * senão é o nome de uma pessoa sem time.
 * Anotações entre parênteses no nome, como "(10/11)", saem.
 */
function _posSegmentos(resp, conhecidos) {
  const limpa = t => String(t || '').replace(/\s+/g, ' ').trim();
  const nomeLimpo = t => limpa(String(t || '').replace(/\([^)]*\)/g, ' '));
  return String(resp || '').split('+').map(limpa).filter(Boolean).map(seg => {
    const forn = /^fornecedor\b\s*:?\s*(.*)$/i.exec(seg);
    if (forn) return { time: 'Fornecedor', nome: nomeLimpo(forn[1]) };
    const partes = seg.split(':').map(limpa).filter(Boolean);
    if (partes.length === 1) {
      return conhecidos && !conhecidos.has(_posNorm(partes[0])) && !/^time\s/i.test(partes[0])
        ? { time: POS_SEM_TIME, nome: nomeLimpo(partes[0]) }
        : { time: partes[0], nome: '' };
    }
    return { time: partes[0], nome: nomeLimpo(partes[partes.length - 1]) };
  });
}

/** Times reconhecidos: os escritos como "Time: …" na planilha + a lista do sistema. */
function _posTimesConhecidos(gms) {
  const set = new Set((typeof TEAM_ORDER !== 'undefined' ? TEAM_ORDER : []).map(_posNorm));
  ['transferencia', 'fornecedor'].forEach(t => set.add(t));
  gms.forEach(g => String(g['Responsável'] || '').split('+').forEach(seg => {
    const i = seg.indexOf(':');
    if (i > 0) set.add(_posNorm(seg.slice(0, i)));
  }));
  return set;
}

/** Etiquetas de atenção de uma GM (madrugada, fim de semana, longa, vários times). */
function _posAtencao(g) {
  const t = [];
  if (g.ini) {
    if (g.ini.getHours() < POS_MADRUGADA_ATE) t.push('madrugada');
    if (g.ini.getDay() === 0 || g.ini.getDay() === 6) t.push('fim de semana');
    if (g.fim && (g.fim - g.ini) / 3600000 > POS_LIMITE_LONGA_H) {
      const h = Math.round((g.fim - g.ini) / 3600000);
      t.push('longa (' + h + 'h)');
    }
  }
  // A Transferência acompanha muitas GMs e não conta como "outro time".
  const times = new Set(g.segs.map(x => x.time).filter(x => !/transfer/i.test(x) && x !== POS_SEM_TIME).map(_posNorm));
  if (times.size > 1) t.push(times.size + ' times');
  return t;
}

/** Sobreaviso enxuto: por time, dias seguidos com a mesma pessoa viram um trecho. */
function _posSobreavisoEnxuto(sob) {
  const dias = sob.cab.slice(1).map(d => POS_DIAS_ABR[_posNorm(d)] || d);
  return sob.linhas.map(l => {
    const nomes = l.slice(1);
    const trechos = [];
    nomes.forEach((n, i) => {
      const ult = trechos[trechos.length - 1];
      if (ult && ult.nome === n) ult.fim = i; else trechos.push({ nome: n, ini: i, fim: i });
    });
    const rot = tr => tr.ini === 0 && tr.fim === dias.length - 1 ? 'Semana toda'
                    : tr.ini === tr.fim ? dias[tr.ini]
                    : tr.fim === tr.ini + 1 ? dias[tr.ini] + ' e ' + dias[tr.fim]
                    : dias[tr.ini] + ' a ' + dias[tr.fim];
    return { time: l[0], trechos: trechos.filter(tr => tr.nome).map(tr => ({ quando: rot(tr), nome: tr.nome })) };
  });
}

/**
 * Resumo por time: GMs programadas (uma GM conta em cada time que atua) e
 * responsáveis. Times iguais sem diferença de acento/maiúscula ("Transferencia"
 * e "Transferência") somam juntos, com o nome escrito como apareceu primeiro.
 */
function _posResumoTimes(prog) {
  const mapa = new Map();
  prog.forEach(g => {
    const vistos = new Set();
    g.segs.forEach(({ time, nome }) => {
      const chave = _posNorm(time);
      const r = mapa.get(chave) || { time, n: 0, nomes: new Set() };
      if (!vistos.has(chave)) { r.n++; vistos.add(chave); }
      if (nome) r.nomes.add(nome);
      mapa.set(chave, r);
    });
  });
  return [...mapa.values()].sort((a, b) => (a.time === POS_SEM_TIME) - (b.time === POS_SEM_TIME)
                                          || b.n - a.n || a.time.localeCompare(b.time, 'pt-BR'));
}

// Estilos embutidos (o Outlook ignora CSS externo).
const _PS = {
  th: `padding:6px 10px;text-align:left;font-weight:bold;color:${POS_COR.texto};background:${POS_COR.hdrFundo};border-bottom:2px solid ${POS_COR.hdrLinha};white-space:nowrap;`,
  td: `padding:5px 10px;border-bottom:1px solid ${POS_COR.grade};vertical-align:top;color:${POS_COR.texto};`,
  dia: `padding:10px 10px 5px;font-weight:bold;font-size:11pt;color:${POS_COR.hdrLinha};border-bottom:1px solid ${POS_COR.hdrLinha};`,
  tabela: 'border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:10.5pt;',
  h: `margin:18px 0 8px 0;font-size:12pt;font-weight:bold;color:${POS_COR.texto};`,
  p: 'margin:0 0 12px 0;',
  atencao: `font-weight:bold;color:${POS_COR.texto};white-space:nowrap;`,
};
const _posTd = (conteudo, extra = '') => `<td style="${_PS.td}${extra}">${conteudo}</td>`;
const _posTh = c => `<th style="${_PS.th}">${esc(c)}</th>`;
const _posZebra = i => i % 2 === 1 ? `background:${POS_COR.zebra};` : '';

/** Linhas (HTML) de GMs: Nº, Início, Fim, Assunto, Responsável, Atenção. */
function _posLinhasGM(lista, cor, comDiaNoInicio) {
  return lista.map((g, i) => {
    const z = _posZebra(i) + (cor ? `color:${cor};` : '');
    const ini = g.ini ? (comDiaNoInicio ? _posDiaMes(g.ini) + ' ' : '') + _posHora(g.ini) : g['Prev. Início'];
    const fim = g.fim ? (g.ini && g.fim.toDateString() === g.ini.toDateString() ? _posHora(g.fim) : _posDiaMes(g.fim) + ' ' + _posHora(g.fim)) : g['Prev. Fim'];
    return '<tr>'
      + _posTd(esc(g['Número GM']), z + 'font-weight:bold;white-space:nowrap;')
      + _posTd(esc(ini), z + 'white-space:nowrap;')
      + _posTd(esc(fim), z + 'white-space:nowrap;')
      + _posTd(esc(g['Assunto']), z)
      + _posTd(esc(g['Responsável']), z)
      + _posTd(esc(g.atencao.join(' · ')), z + _PS.atencao)
      + '</tr>';
  }).join('');
}
const POS_CAB_GM = ['Nº GM', 'Início', 'Fim', 'Assunto', 'Responsável', 'Atenção'];

/** { html, texto, nProg, nCanc } do corpo do e-mail. */
function montarEmailPosReuniao(dados) {
  const conhecidos = _posTimesConhecidos(dados.gms.filter(g => !g.cancelada));
  const gms = dados.gms.map(g => {
    const x = Object.assign({}, g, {
      ini: _posParseData(g['Prev. Início']), fim: _posParseData(g['Prev. Fim']),
      segs: g.cancelada ? [] : _posSegmentos(g['Responsável'], conhecidos),
    });
    x.atencao = g.cancelada ? [] : _posAtencao(x);
    return x;
  });
  const porInicio = (a, b) => (a.ini ? a.ini.getTime() : Infinity) - (b.ini ? b.ini.getTime() : Infinity)
                           || String(a['Número GM']).localeCompare(String(b['Número GM']), undefined, { numeric: true });
  const prog = gms.filter(g => !g.cancelada).sort(porInicio);
  const canc = gms.filter(g => g.cancelada).sort(porInicio);
  const pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);

  const saud = _posSaudacao() + ', equipes.';
  let html = `<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:${POS_COR.texto};">`
           + `<p style="${_PS.p}">${esc(saud)}</p>`;
  let texto = saud + '\n\n';

  // Sobreaviso (enxuto)
  if (dados.sobreaviso) {
    const sob = _posSobreavisoEnxuto(dados.sobreaviso);
    html += `<p style="${_PS.p}">Seguem os sobreavisos desta semana:</p>`
      + `<table cellpadding="0" cellspacing="0" style="${_PS.tabela}"><thead><tr>${_posTh('Time')}${_posTh('Sobreaviso')}</tr></thead><tbody>`
      + sob.map((s, i) => '<tr>' + _posTd(esc(s.time), _posZebra(i) + 'font-weight:bold;white-space:nowrap;')
          + _posTd(s.trechos.map(t => `<span style="color:${POS_COR.suave};">${esc(t.quando)}:</span> ${esc(t.nome)}`).join('<br>'),
                   _posZebra(i) + 'white-space:nowrap;') + '</tr>').join('')
      + '</tbody></table>';
    texto += 'Seguem os sobreavisos desta semana:\n'
      + sob.map(s => '- ' + s.time + ': ' + s.trechos.map(t => t.quando + ': ' + t.nome).join('; ')).join('\n') + '\n\n';
  }

  // Resumo por time
  const resumo = _posResumoTimes(prog);
  const totalTxt = pl(prog.length, 'GM programada', 'GMs programadas')
                 + (canc.length ? ' e ' + pl(canc.length, 'cancelada', 'canceladas') : '');
  html += `<p style="${_PS.h}">Resumo por time</p>`
    + `<p style="${_PS.p}">${esc(totalTxt)} nesta semana. Uma GM com mais de um time conta em cada um deles.</p>`
    + `<table cellpadding="0" cellspacing="0" style="${_PS.tabela}"><thead><tr>${_posTh('Time')}${_posTh('GMs')}${_posTh('Responsáveis')}</tr></thead><tbody>`
    + resumo.map((r, i) => '<tr>' + _posTd(esc(r.time), _posZebra(i) + 'font-weight:bold;white-space:nowrap;')
        + _posTd(String(r.n), _posZebra(i) + 'text-align:center;')
        + _posTd(esc([...r.nomes].sort((a, b) => a.localeCompare(b, 'pt-BR')).join(', ')), _posZebra(i)) + '</tr>').join('')
    + '</tbody></table>';
  texto += 'Resumo por time (' + totalTxt + '):\n'
    + resumo.map(r => '- ' + r.time + ': ' + r.n + (r.nomes.size ? ' (' + [...r.nomes].join(', ') + ')' : '')).join('\n') + '\n\n';

  // Pontos de atenção
  const conta = re => prog.filter(g => g.atencao.some(t => re.test(t))).length;
  const pontos = [
    [conta(/^madrugada/), 'na madrugada (início antes das 06h)'],
    [conta(/^fim de semana/), 'no fim de semana'],
    [conta(/^longa/), `longas (mais de ${POS_LIMITE_LONGA_H}h)`],
    [conta(/times$/), 'com mais de um time'],
  ].filter(([n]) => n);
  if (pontos.length) {
    html += `<p style="${_PS.h}">Pontos de atenção</p><ul style="margin:0 0 12px 18px;padding:0;">`
      + pontos.map(([n, t]) => `<li style="margin:0 0 3px 0;"><b>${n}</b> ${pl(n, 'GM', 'GMs').replace(/^\d+ /, '')} ${esc(t)}</li>`).join('')
      + '</ul><p style="' + _PS.p + `color:${POS_COR.suave};">Estão marcadas na coluna Atenção da programação abaixo.</p>`;
    texto += 'Pontos de atenção:\n' + pontos.map(([n, t]) => '- ' + pl(n, 'GM', 'GMs') + ' ' + t).join('\n') + '\n\n';
  }

  // Programação por dia
  html += `<p style="${_PS.h}">Programação das GMs por dia</p>`
    + `<table cellpadding="0" cellspacing="0" style="${_PS.tabela}"><thead><tr>${POS_CAB_GM.map(_posTh).join('')}</tr></thead><tbody>`;
  texto += 'Programação das GMs por dia:\n';
  const grupos = [];
  prog.forEach(g => {
    const chave = g.ini ? g.ini.toDateString() : 'sem-data';
    const ult = grupos[grupos.length - 1];
    if (ult && ult.chave === chave) ult.itens.push(g); else grupos.push({ chave, d: g.ini, itens: [g] });
  });
  grupos.forEach(gr => {
    const titulo = (gr.d ? POS_DIAS[gr.d.getDay()] + ', ' + _posDiaMes(gr.d) + '/' + gr.d.getFullYear() : 'Sem data prevista')
                 + ' — ' + pl(gr.itens.length, 'GM', 'GMs');
    html += `<tr><td colspan="${POS_CAB_GM.length}" style="${_PS.dia}">${esc(titulo)}</td></tr>` + _posLinhasGM(gr.itens, '', false);
    texto += '\n' + titulo + '\n' + gr.itens.map(g => [g['Número GM'], g['Prev. Início'], g['Prev. Fim'], g['Assunto'], g['Responsável'], g.atencao.join(', ')].join('\t')).join('\n') + '\n';
  });
  html += '</tbody></table>';

  // Canceladas
  if (canc.length) {
    html += `<p style="${_PS.h}color:${POS_COR.cancelada};">Canceladas (${canc.length})</p>`
      + `<table cellpadding="0" cellspacing="0" style="${_PS.tabela}"><thead><tr>${POS_CAB_GM.slice(0, 4).map(_posTh).join('')}</tr></thead><tbody>`
      + canc.map((g, i) => {
          const z = _posZebra(i) + `color:${POS_COR.cancelada};`;
          return '<tr>' + _posTd(esc(g['Número GM']), z + 'font-weight:bold;white-space:nowrap;')
            + _posTd(esc(g.ini ? _posDiaMes(g.ini) + ' ' + _posHora(g.ini) : g['Prev. Início']), z + 'white-space:nowrap;')
            + _posTd(esc(g.fim ? _posDiaMes(g.fim) + ' ' + _posHora(g.fim) : g['Prev. Fim']), z + 'white-space:nowrap;')
            + _posTd(esc(g['Assunto']), z) + '</tr>';
        }).join('')
      + '</tbody></table>';
    texto += '\nCanceladas (' + canc.length + '):\n' + canc.map(g => [g['Número GM'], g['Prev. Início'], g['Assunto']].join('\t')).join('\n') + '\n';
  }

  html += `<p style="${_PS.p}margin-top:16px;">A planilha completa segue em anexo.</p></div>`;
  texto += '\nA planilha completa segue em anexo.\n';
  return { html, texto, nProg: prog.length, nCanc: canc.length };
}

// ── Rascunho .eml ──────────────────────────────────────────────────

function _b64Bytes(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const _b64Texto = t => _b64Bytes(new TextEncoder().encode(t));
const _quebrar76 = b => b.replace(/.{1,76}/g, '$&\r\n');
const _cabUtf8 = t => '=?UTF-8?B?' + _b64Texto(t) + '?=';

function _posMime(nome) {
  if (/\.xlsx$/i.test(nome)) return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  if (/\.xls$/i.test(nome))  return 'application/vnd.ms-excel';
  if (/\.csv$/i.test(nome))  return 'text/csv';
  return 'application/octet-stream';
}

/**
 * Texto do .eml: rascunho sem destinatários (X-Unsent faz o Outlook abrir
 * como e-mail novo, pronto para enviar), corpo em HTML + texto e a
 * planilha revisada anexada.
 */
function montarEml(assunto, corpo, anexo) {
  const b1 = '=_gm_mix_' + Date.now().toString(36);
  const b2 = '=_gm_alt_' + Date.now().toString(36);
  const htmlDoc = '<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>' + corpo.html + '</body></html>';
  const nomeAnexo = _cabUtf8(anexo.nome);
  return [
    'X-Unsent: 1',
    'Subject: ' + _cabUtf8(assunto),
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${b1}"`,
    '',
    '--' + b1,
    `Content-Type: multipart/alternative; boundary="${b2}"`,
    '',
    '--' + b2,
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    _quebrar76(_b64Texto(corpo.texto)),
    '--' + b2,
    'Content-Type: text/html; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    _quebrar76(_b64Texto(htmlDoc)),
    '--' + b2 + '--',
    '',
    '--' + b1,
    `Content-Type: ${_posMime(anexo.nome)}; name="${nomeAnexo}"`,
    `Content-Disposition: attachment; filename="${nomeAnexo}"`,
    'Content-Transfer-Encoding: base64',
    '',
    _quebrar76(_b64Bytes(anexo.bytes)),
    '--' + b1 + '--',
    '',
  ].join('\r\n');
}

// ── Tela ───────────────────────────────────────────────────────────

function _posAssuntoAtual() {
  const el = document.getElementById('posAssunto');
  return (el && el.value.trim()) || posAssuntoPadrao(_posReuniao.periodo);
}

function renderPosReuniao() {
  const painel = document.getElementById('posReuniaoPanel');
  if (!painel || !_posReuniao) return;
  const corpo = montarEmailPosReuniao(_posReuniao);
  _posReuniao.corpo = corpo;
  document.getElementById('posAssunto').value = posAssuntoPadrao(_posReuniao.periodo);
  document.getElementById('posResumo').innerHTML =
    '<b>' + esc(_posReuniao.nomeArquivo) + '</b> — ' + corpo.nProg + ' programada(s), ' + corpo.nCanc + ' cancelada(s).'
    + _posReuniao.avisos.map(a => '<div class="pos-aviso">⚠️ ' + esc(a) + '</div>').join('');
  document.getElementById('posPreview').innerHTML = corpo.html;   // textos já passaram por esc()
  painel.classList.add('show');
  painel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function handleRevisadaFile(file) {
  const status = document.getElementById('revisadaFileStatus');
  const grande = excedeLimite(file, 'gms');
  if (grande) { showError(grande); return; }
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const bytes = new Uint8Array(e.target.result);
      const dados = lerPlanilhaRevisada(e.target.result, file.name);
      if (!dados.gms.length) throw new Error('a aba de GMs está vazia.');
      _posReuniao = Object.assign({ nomeArquivo: file.name, bytes }, dados);
      if (status) status.innerHTML = '✅ <b>' + dados.gms.length + '</b> GMs lidas de <i>' + esc(file.name) + '</i>.';
      clearError();
      renderPosReuniao();
    } catch (err) {
      if (status) status.textContent = '';
      showError('Erro ao ler a planilha revisada: ' + err.message);
    }
  };
  reader.readAsArrayBuffer(file);
}

function baixarEmlPosReuniao() {
  if (!_posReuniao) return;
  const assunto = _posAssuntoAtual();
  const eml = montarEml(assunto, _posReuniao.corpo, { nome: _posReuniao.nomeArquivo, bytes: _posReuniao.bytes });
  // Nome só com letras sem acento: alguns navegadores trocam por "download" se houver acento.
  const nome = assunto.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '-').replace(/[^\w.-]+/g, '_').replace(/_?-_?/g, '-') + '.eml';
  baixarArquivo(new TextEncoder().encode(eml), nome, 'message/rfc822');
}

function copiarEmailPosReuniao(btn) {
  if (!_posReuniao) return;
  const { html, texto } = _posReuniao.corpo;
  const ok = () => { const r = btn.dataset.rotulo || btn.textContent; btn.dataset.rotulo = r;
                     btn.textContent = '✅ Copiado! Cole no Outlook'; setTimeout(() => { btn.textContent = r; }, 2500); };
  // Copia formatado (HTML) para o Outlook manter as tabelas; sem a API, seleciona a prévia.
  const porSelecao = () => {
    const prev = document.getElementById('posPreview');
    const sel = window.getSelection(); const range = document.createRange();
    range.selectNodeContents(prev); sel.removeAllRanges(); sel.addRange(range);
    const feito = document.execCommand('copy'); sel.removeAllRanges();
    if (feito) ok();
  };
  if (navigator.clipboard && window.ClipboardItem) {
    navigator.clipboard.write([new ClipboardItem({
      'text/html':  new Blob([html],  { type: 'text/html' }),
      'text/plain': new Blob([texto], { type: 'text/plain' }),
    })]).then(ok, porSelecao);
  } else porSelecao();
}

document.addEventListener('DOMContentLoaded', () => {
  const fi = document.getElementById('fileInputRevisada');
  if (fi) fi.addEventListener('change', e => { if (e.target.files[0]) handleRevisadaFile(e.target.files[0]); e.target.value = ''; });
  const dz = document.getElementById('dropzoneRevisada');
  if (dz) {
    dz.addEventListener('click', e => {
      if (e.target.tagName !== 'BUTTON' && e.target.tagName !== 'INPUT') fi.click();
    });
    dz.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('drag-over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('drag-over'));
    dz.addEventListener('drop',      e => {
      e.preventDefault(); dz.classList.remove('drag-over');
      if (e.dataTransfer.files[0]) handleRevisadaFile(e.dataTransfer.files[0]);
    });
  }
});
