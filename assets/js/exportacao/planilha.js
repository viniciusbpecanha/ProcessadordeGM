// Exportação .xlsx (abas GMs, Sobreaviso e Responsabilidades).

// ═══════════════════════════════════════════════════════════════════
// EXPORT  — two-sheet xlsx with full formatting
// ═══════════════════════════════════════════════════════════════════
// ═══════════════════════════════════════════════════════════
// EXPORTAÇÃO XLSX
// Três abas: GMs (tabela pura), Sobreaviso e Responsabilidades.
//
// A escala ficava acima da tabela, na própria aba de GMs. Além de
// desalinhada — sete dias espremidos em colunas dimensionadas para
// assunto e observações — ela empurrava o cabeçalho para a linha 8 e
// atrapalhava ordenar e filtrar. Em aba própria, cada tabela ganha as
// larguras de que precisa e a aba GMs começa na linha 1.
// ═══════════════════════════════════════════════════════════

// Paleta monocromática: numa planilha operacional quem informa é o
// texto, então resta à cor apenas guiar a leitura.
// Cores do aplicativo: texto grafite e cabeçalho índigo claro com linha
// índigo. O corpo da tabela continua neutro.
const XLS_C = {
  texto:'1C2130', suave:'4B5262', hdrFundo:'E8EBF7', hdrLinha:'3949AB',
  grade:'D9D9D9', zebra:'FAFAFA', branco:'FFFFFF',
};
const XLS_FONTE = 'Calibri';

// Só linhas horizontais: grade completa vira ruído em tabela larga.
const XLS_LINHA_H = {
  top:    { style:'thin', color:{ rgb:XLS_C.grade } },
  bottom: { style:'thin', color:{ rgb:XLS_C.grade } },
};

const xlsHdr = (centro) => ({
  font:      { name:XLS_FONTE, sz:10, bold:true, color:{ rgb:XLS_C.texto } },
  fill:      { patternType:'solid', fgColor:{ rgb:XLS_C.hdrFundo } },
  alignment: { horizontal: centro ? 'center' : 'left', vertical:'center', wrapText:true },
  border:    { top:{ style:'thin', color:{ rgb:XLS_C.grade } },
               bottom:{ style:'medium', color:{ rgb:XLS_C.hdrLinha } } },
});

const xlsCell = (opts = {}) => ({
  font:      { name:XLS_FONTE, sz:10, bold:!!opts.bold,
               color:{ rgb: opts.suave ? XLS_C.suave : XLS_C.texto } },
  fill:      { patternType:'solid', fgColor:{ rgb: opts.alt ? XLS_C.zebra : XLS_C.branco } },
  alignment: { horizontal: opts.h || 'left', vertical: opts.meio ? 'center' : 'top',
               wrapText: opts.wrap !== false },
  border:    XLS_LINHA_H,
});

/** Quantas linhas de texto uma célula precisa, dada a largura da coluna. */
function xlsLinhas(txt, largura) {
  return String(txt || '').split('\n')
    .reduce((n, l) => n + Math.max(1, Math.ceil(l.length / largura)), 0);
}

/** Data → serial do Excel (dias desde 1899-12-30). */
function xlsSerial(d) { return (d.getTime() / 86400000) + 25569; }

function fmtDataBR(iso) {
  if (!iso) return '';
  const [y, m, d] = String(iso).split('-');
  return `${d}/${m}/${y}`;
}

// ── Aba Sobreaviso ─────────────────────────────────────────────
function montarAbaSobreaviso() {
  const ativos    = getSitreAtivos();
  const DIAS      = ordemDiasDoCiclo();   // na ordem do ciclo (terça → segunda)
  const DIAS_NOME = {Seg:'Segunda',Ter:'Terça',Qua:'Quarta',Qui:'Quinta',Sex:'Sexta',Sab:'Sábado',Dom:'Domingo'};
  const TIMES     = [['app','Aplicação'],['ctx','Citrix'],['m365','M365/AD'],['inf','Infraestrutura']];

  const semIni = document.getElementById('semanaIni')?.value || '';
  const semFim = document.getElementById('semanaFim')?.value || '';
  const periodo = semIni
    ? `Ciclo de GMs: ${fmtDataBR(semIni)} ${document.getElementById('horaIni')?.value || ''}` +
      `${semFim ? ' a ' + fmtDataBR(semFim) + ' ' + (document.getElementById('horaFim')?.value || '') : ''}`
    : 'Semana não informada';

  const dados = [
    ['Escala de sobreaviso', '', '', '', '', '', '', ''],
    [periodo, '', '', '', '', '', '', ''],
    [],
    ['Time', ...DIAS.map(d => DIAS_NOME[d])],
    ...TIMES.map(([k, nome]) => [
      SITRE_TRANSFER[k] ? nome + ' (Transferência)' : nome,
      ...DIAS.map(d => (ativos[k] || {})[d] || '—'),
    ]),
  ];

  const ws = XLSX.utils.aoa_to_sheet(dados);
  ws['!ref']  = 'A1:H' + dados.length;
  ws['!cols'] = [{ wch:24 }, ...new Array(7).fill({ wch:18 })];
  ws['!rows'] = [{ hpt:22 }, { hpt:16 }, { hpt:8 }, { hpt:20 },
                 ...new Array(TIMES.length).fill({ hpt:18 })];
  ws['!merges'] = [
    { s:{ r:0, c:0 }, e:{ r:0, c:7 } },
    { s:{ r:1, c:0 }, e:{ r:1, c:7 } },
  ];

  for (let R = 0; R < dados.length; R++) {
    for (let C_ = 0; C_ < 8; C_++) {
      const ref = XLSX.utils.encode_cell({ r:R, c:C_ });
      if (!ws[ref]) ws[ref] = { t:'s', v:'' };
      if (R === 0) {
        ws[ref].s = { font:{ name:XLS_FONTE, sz:13, bold:true, color:{ rgb:XLS_C.texto } },
                      alignment:{ horizontal:'left', vertical:'center' } };
      } else if (R === 1) {
        ws[ref].s = { font:{ name:XLS_FONTE, sz:10, color:{ rgb:XLS_C.suave } },
                      alignment:{ horizontal:'left', vertical:'center' } };
      } else if (R === 2) {
        ws[ref].s = { fill:{ patternType:'solid', fgColor:{ rgb:XLS_C.branco } } };
      } else if (R === 3) {
        ws[ref].s = xlsHdr(C_ > 0);
      } else {
        ws[ref].s = xlsCell({ bold:C_ === 0, h: C_ === 0 ? 'left' : 'center',
                              meio:true, wrap:false, alt:(R - 4) % 2 === 1,
                              suave: C_ > 0 && ws[ref].v === '—' });
      }
    }
  }
  return ws;
}

function downloadResult() {
  if (!processedRows.length) return;

  const wb = XLSX.utils.book_new();

  // ── Aba GMs ──────────────────────────────────────────────────
  const exportCols = FINAL_COLS.filter(c => !c.noExport && !c.hidden);
  const labels     = exportCols.map(c => c.out);
  const dataRows   = processedRows.map(r => labels.map(col => r[col] ?? ''));

  const ws1 = XLSX.utils.aoa_to_sheet([labels, ...dataRows]);
  const totalRows = dataRows.length + 1;
  const ultimaCol = XLSX.utils.encode_col(labels.length - 1);
  ws1['!ref'] = 'A1:' + ultimaCol + totalRows;
  // O autofilter cobre a tabela inteira; o Excel ordena e filtra por ele.
  // Congelar o cabeçalho não é possível aqui: o xlsx-js-style lê panes
  // mas não os escreve.
  ws1['!autofilter'] = { ref: 'A1:' + ultimaCol + totalRows };

  const COL_W = {
    'Número GM':11, 'Assunto':44, 'Resp. Técnico':13, 'Contato':15,
    'Data Solicitação':17, 'Prev. Início':17, 'Prev. Fim':17, 'Duração':9,
    'Situação':30, 'Categoria':24, 'Responsável':34, 'Sistemas':40,
    'Observações Técnicas':52,
  };
  ws1['!cols'] = labels.map(l => ({ wch: COL_W[l] || 18 }));

  // Altura pelo conteúdo: fixa deixava linha curta com um vão enorme
  // e cortava as observações longas.
  const iAssunto = labels.indexOf('Assunto');
  const iObs     = labels.indexOf('Observações Técnicas');
  ws1['!rows'] = [{ hpt:28 }, ...dataRows.map(r => {
    const n = Math.max(
      iAssunto !== -1 ? xlsLinhas(r[iAssunto], COL_W['Assunto']) : 1,
      iObs     !== -1 ? xlsLinhas(r[iObs],     COL_W['Observações Técnicas']) : 1);
    return { hpt: Math.min(90, Math.max(16, n * 12.6 + 3)) };
  })];

  // Datas e números precisam chegar ao Excel como datas e números;
  // como texto, ordenar e filtrar não funciona.
  const FMT_DATA  = 'dd/mm/yyyy hh:mm';
  const CHAVE_DATA = {
    'Data Solicitação':'_dtSolicitacao', 'Prev. Início':'_dtInicio', 'Prev. Fim':'_dtFim',
  };
  const CENTRO = new Set(['Número GM','Data Solicitação','Prev. Início','Prev. Fim','Duração','Resp. Técnico']);

  for (let R = 0; R < totalRows; R++) {
    for (let C_ = 0; C_ < labels.length; C_++) {
      const ref = XLSX.utils.encode_cell({ r:R, c:C_ });
      if (!ws1[ref]) ws1[ref] = { t:'s', v:'' };
      const cel    = ws1[ref];
      const coluna = labels[C_];

      if (R === 0) { cel.s = xlsHdr(false); continue; }

      const linha  = R - 1;
      const origem = processedRows[linha];
      if (coluna === 'Número GM' && origem && origem['_numGM'] !== null) {
        cel.t = 'n'; cel.v = origem['_numGM']; cel.z = '0';
      } else if (CHAVE_DATA[coluna] && origem && origem[CHAVE_DATA[coluna]]) {
        cel.t = 'n'; cel.v = xlsSerial(origem[CHAVE_DATA[coluna]]); cel.z = FMT_DATA;
      }
      cel.s = xlsCell({ alt: linha % 2 === 1, h: CENTRO.has(coluna) ? 'center' : 'left' });
    }
  }

  XLSX.utils.book_append_sheet(wb, ws1, 'GMs');
  XLSX.utils.book_append_sheet(wb, montarAbaSobreaviso(), 'Sobreaviso');

  // ── Aba Responsabilidades ──────────────────────────────────────
  // Cada GM conta uma vez, pelo TIME DO RESP. TÉCNICO (login da coluna
  // responsavel_tecnico, buscado na planilha de logins). A coluna
  // Responsável da aba GMs continua com a responsabilidade compartilhada
  // entre os times que atuam na execução. Sem planilha de logins, conta
  // pelos times classificados (cada GM pode aparecer em mais de um time).
  const comLogins = Object.keys(RESPONSAVEIS_MAP).length > 0;
  const SEM_TIME  = 'Login não encontrado na planilha de logins';
  // Coluna Analistas: nome de quem é o resp. técnico, como está na planilha
  // de logins. Só quando o login não está lá aparece o próprio login.
  const grupos = new Map();   // time → { n, analistas:Set }
  const somar = (time, analista) => {
    const g = grupos.get(time) || { n:0, analistas:new Set() };
    g.n++; if (analista) g.analistas.add(analista); grupos.set(time, g);
  };
  processedRows.forEach(r => {
    if (comLogins) somar(r['_timeRespTecnico'] || SEM_TIME,
                         r['_nomeRespTecnico'] || r['_loginRespTecnico'] || '(sem login)');
    else timesDoResponsavel(r['Responsável']).forEach(t => somar(t, ''));
  });
  const teamSorted = [...grupos.entries()].sort((a, b) =>
    (a[0] === SEM_TIME) - (b[0] === SEM_TIME) || b[1].n - a[1].n);
  const total = processedRows.length;

  const sheet2Data = [
    comLogins
      ? ['Time do Resp. Técnico', 'Qtd. GMs', '% do Total', 'Analistas']
      : ['Time classificado (sem planilha de logins — uma GM pode contar em mais de um time)', 'Qtd. GMs', '% das GMs', ''],
    ...teamSorted.map(([team, g]) => [team, g.n, Number((g.n / total * 100).toFixed(1)),
      comLogins ? [...g.analistas].sort((a, b) => a.localeCompare(b, 'pt-BR')).join(', ') : '']),
    ['', '', '', ''],
    ['Total de GMs processadas', total, comLogins ? 100 : '', ''],
  ];

  const ws2 = XLSX.utils.aoa_to_sheet(sheet2Data);
  ws2['!ref'] = `A1:D${sheet2Data.length}`;
  ws2['!cols'] = [{ wch: 40 }, { wch: 12 }, { wch: 12 }, { wch: 60 }];
  ws2['!rows'] = [];
  ws2['!autofilter'] = { ref: 'A1:D1' };

  const total2 = (centro) => ({
    font:      { name:XLS_FONTE, sz:10, bold:true, color:{ rgb:XLS_C.texto } },
    fill:      { patternType:'solid', fgColor:{ rgb:XLS_C.hdrFundo } },
    alignment: { horizontal: centro ? 'center' : 'left', vertical:'center' },
    border:    { top:{ style:'medium', color:{ rgb:XLS_C.hdrLinha } } },
  });

  for (let R = 0; R < sheet2Data.length; R++) {
    const linhasD = R > 0 ? xlsLinhas(sheet2Data[R][3], 58) : 1;
    ws2['!rows'].push({ hpt: R === 0 ? 26 : Math.max(18, linhasD * 12.6 + 5) });
    const isHdr   = R === 0;
    const isTotal = R === sheet2Data.length - 1;
    const isEmpty = !sheet2Data[R][0] && !sheet2Data[R][1];

    for (let C_ = 0; C_ < 4; C_++) {
      const ref = XLSX.utils.encode_cell({ r:R, c:C_ });
      if (!ws2[ref]) ws2[ref] = { t:'s', v:'' };
      if (isEmpty) { ws2[ref].s = { fill:{ patternType:'solid', fgColor:{ rgb:XLS_C.branco } } }; continue; }
      ws2[ref].s = isHdr ? xlsHdr(C_ > 0)
                 : isTotal ? total2(C_ > 0)
                 : xlsCell({ alt: R % 2 === 0, h: C_ === 1 || C_ === 2 ? 'center' : 'left', meio:true, wrap: C_ === 3 });
      if (!isHdr && C_ === 2) ws2[ref].z = '0.0"%"';
    }
  }

  XLSX.utils.book_append_sheet(wb, ws2, 'Responsabilidades');

  const today = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
  const nomeArq = fileName.replace(/\.(xlsx|xls|csv|xml)$/i, '') + `_PROCESSADO_${today}.xlsx`;
  const opcoes  = { bookSST: false, cellStyles: true };

  // Gráfico da aba Responsabilidades: a biblioteca não escreve gráficos,
  // então ele é acrescentado ao arquivo pronto (ver exportacao/grafico-xlsx.js).
  // Se algo falhar, a planilha sai igual, só sem o gráfico.
  try {
    const bytes = XLSX.write(wb, Object.assign({ type:'array', bookType:'xlsx' }, opcoes));
    const final = xlsxComGraficoDeBarras(new Uint8Array(bytes), {
      planilha:  'Responsabilidades',
      indice:    wb.SheetNames.indexOf('Responsabilidades') + 1,
      titulo:    comLogins ? 'GMs por time do Resp. Técnico' : 'GMs por time classificado',
      categorias: teamSorted.map(([t]) => t),
      valores:    teamSorted.map(([, g]) => g.n),
      destacarCinza: teamSorted.findIndex(([t]) => t === SEM_TIME),
      coluna: 5,   // coluna F, ao lado da tabela
    });
    baixarArquivo(final, nomeArq,
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  } catch (e) {
    console.warn('Planilha exportada sem o gráfico:', e);
    XLSX.writeFile(wb, nomeArq, opcoes);
  }
}

function baixarArquivo(bytes, nome, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: tipo }));
  a.download = nome;
  document.body.appendChild(a); a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
