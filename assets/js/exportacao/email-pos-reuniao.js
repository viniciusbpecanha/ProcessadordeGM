// E-mail pós-reunião: "Programação de GMs".
//
// Fluxo: a planilha processada passa pela revisão técnica dos times, é
// ajustada na reunião de terça (09:30) e depois segue por e-mail para o
// time, para ciência de quem é responsável por cada GM. Aqui o usuário
// envia essa planilha JÁ REVISADA e o sistema monta o e-mail:
//   - assunto "Programação de GMs: dd/mm/aaaa a dd/mm/aaaa";
//   - saudação, tabela de sobreaviso (aba Sobreaviso da planilha);
//   - programação das GMs em tabela resumida (Nº GM, Assunto, Prev. Início,
//     Prev. Fim, Responsável), canceladas em vermelho;
//   - a planilha revisada anexada do jeito que foi enviada.
// Sai como rascunho .eml (abre no Outlook pronto para enviar) ou copiado
// para colar. Destinatários ficam em branco: são endereços da empresa e o
// site é público, então não são guardados aqui.
// Tudo vem da planilha revisada; nada depende do processamento da tela.

const POS_COR = {
  texto: '#1C2130', suave: '#4B5262', hdrFundo: '#E8EBF7', hdrLinha: '#3949AB',
  grade: '#D9D9D9', zebra: '#FAFAFA',
  aprovada: '#1B7F4B',   // verde, como na planilha revisada
  cancelada: '#C00000',  // vermelho
};
const POS_COLUNAS = ['Número GM', 'Assunto', 'Prev. Início', 'Prev. Fim', 'Responsável'];
const POS_ROTULOS = { 'Número GM': 'Nº GM' };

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

function _posSaudacao(d = new Date()) {
  const h = d.getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

function posAssuntoPadrao(p) {
  return 'Programação de GMs' + (p.ini ? ': ' + p.ini + ' a ' + p.fim : '');
}

/** Tabela com estilo embutido (o Outlook ignora CSS externo); semQuebra = colunas sem quebra de linha. */
function _posTabela(cab, linhas, estiloLinha, semQuebra = () => false) {
  const th = `padding:6px 10px;text-align:left;font-weight:bold;color:${POS_COR.texto};`
           + `background:${POS_COR.hdrFundo};border-bottom:2px solid ${POS_COR.hdrLinha};`;
  const td = `padding:5px 10px;border-bottom:1px solid ${POS_COR.grade};vertical-align:top;`;
  return `<table cellpadding="0" cellspacing="0" style="border-collapse:collapse;font-family:Calibri,Arial,sans-serif;font-size:10.5pt;">`
    + '<thead><tr>' + cab.map(c => `<th style="${th}">${esc(c)}</th>`).join('') + '</tr></thead><tbody>'
    + linhas.map((l, i) => {
        const extra = estiloLinha ? estiloLinha(i) : '';
        const fundo = i % 2 === 1 ? `background:${POS_COR.zebra};` : '';
        return '<tr>' + l.map((c, j) => `<td style="${td}${fundo}${j === 0 ? 'font-weight:bold;' : ''}${semQuebra(j) ? 'white-space:nowrap;' : ''}${extra}">${esc(c)}</td>`).join('') + '</tr>';
      }).join('')
    + '</tbody></table>';
}

/** { html, texto } do corpo do e-mail. */
function montarEmailPosReuniao(dados) {
  const { gms, sobreaviso } = dados;
  const nCanc = gms.filter(g => g.cancelada).length;
  const nProg = gms.length - nCanc;
  const p = (t, extra = '') => `<p style="margin:0 0 12px 0;${extra}">${t}</p>`;

  let html = `<div style="font-family:Calibri,Arial,sans-serif;font-size:11pt;color:${POS_COR.texto};">`
    + p(esc(_posSaudacao()) + ',');
  let texto = _posSaudacao() + ',\n\n';

  if (sobreaviso) {
    html += p('Seguem os sobreavisos desta semana:')
          + _posTabela(sobreaviso.cab, sobreaviso.linhas, null, () => true) + '<br>';
    texto += 'Seguem os sobreavisos desta semana:\n\n'
           + [sobreaviso.cab, ...sobreaviso.linhas].map(l => l.join('\t')).join('\n') + '\n\n';
  }

  const resumo = `<b>${nProg}</b> GM${nProg === 1 ? '' : 's'} programada${nProg === 1 ? '' : 's'}`
    + (nCanc ? ` e <b style="color:${POS_COR.cancelada};">${nCanc} cancelada${nCanc === 1 ? '' : 's'}</b> (em vermelho)` : '')
    + '. A planilha completa segue em anexo.';
  html += p('E a programação das GMs: ' + resumo)
        + _posTabela(POS_COLUNAS.map(c => POS_ROTULOS[c] || c),
                     gms.map(g => POS_COLUNAS.map(c => g[c])),
                     i => `color:${gms[i].cancelada ? POS_COR.cancelada : POS_COR.aprovada};`,
                     j => j !== 1 && j !== 4)   // Assunto e Responsável quebram; nº e datas não
        + '</div>';
  texto += 'E a programação das GMs: ' + resumo.replace(/<[^>]+>/g, '') + '\n\n'
         + [POS_COLUNAS.map(c => POS_ROTULOS[c] || c), ...gms.map(g => POS_COLUNAS.map(c => g[c]))]
             .map(l => l.join('\t')).join('\n') + '\n';

  return { html, texto, nProg, nCanc };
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
