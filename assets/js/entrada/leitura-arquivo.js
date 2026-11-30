// Leitura do arquivo de GMs (.xml, .xlsx, .xls, .csv) e dropzone.

// ═══════════════════════════════════════════════════════════
// LEITURA DE XML (exportação SIGMD)
// O SIGMD grava o XML em UTF-16LE com BOM e uma declaração
// encoding="UTF-16LE", que o DOMParser rejeita ao receber string.
// ═══════════════════════════════════════════════════════════

/** Decodifica o arquivo respeitando o BOM (UTF-16LE/BE ou UTF-8). */
function decodeTextBuffer(buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
  if (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) return new TextDecoder('utf-8').decode(b.subarray(3));
  // Sem BOM: UTF-16LE deixa a maioria dos bytes ímpares zerados
  let zeros = 0;
  const n = Math.min(b.length, 512);
  for (let i = 1; i < n; i += 2) if (b[i] === 0) zeros++;
  if (zeros > n / 4) return new TextDecoder('utf-16le').decode(b);
  return new TextDecoder('utf-8').decode(b);
}

/**
 * Lê uma planilha (xlsx/xls/csv) em um workbook do SheetJS.
 *
 * CSV é texto, e o SheetJS, ao receber os bytes de um CSV sem BOM, assume
 * Latin-1: "Aplicação" virava "AplicaÃ§Ã£o". Por isso o CSV é decodificado
 * aqui — BOM quando houver; sem BOM, UTF-8 e, se não for UTF-8 válido,
 * Windows-1252 (o "CSV" padrão do Excel em português).
 */
function lerPlanilha(buffer, nomeArquivo) {
  if (/\.csv$/i.test(nomeArquivo || '')) {
    const b = new Uint8Array(buffer);
    const temBom = (b[0] === 0xEF && b[1] === 0xBB && b[2] === 0xBF) ||
                   (b[0] === 0xFF && b[1] === 0xFE) || (b[0] === 0xFE && b[1] === 0xFF);
    let texto;
    if (temBom) {
      texto = decodeTextBuffer(buffer);
    } else {
      try { texto = new TextDecoder('utf-8', { fatal: true }).decode(b); }
      catch (e) { texto = new TextDecoder('windows-1252').decode(b); }
    }
    return XLSX.read(texto, { type:'string', raw:true });
  }
  return XLSX.read(new Uint8Array(buffer), { type:'array', raw:true });
}

/** Converte o XML de GMs em linhas { campo: valor }. */
function parseGmsXml(text) {
  // A declaração de encoding é removida: o texto já chega decodificado.
  const clean = text.replace(/^\uFEFF/, '').replace(/<\?xml[^>]*\?>/i, '').trim();
  const doc = new DOMParser().parseFromString(clean, 'application/xml');
  const perr = doc.getElementsByTagName('parsererror')[0];
  if (perr) throw new Error('XML inválido — ' + perr.textContent.trim().split('\n')[0]);

  const root = doc.documentElement;
  if (!root) throw new Error('XML sem elemento raiz.');

  const rows = [];
  for (const rowEl of Array.from(root.children)) {
    const o = {};
    for (const f of Array.from(rowEl.children)) {
      // Campos repetidos são concatenados em vez de sobrescritos
      const v = (f.textContent || '').trim();
      o[f.tagName] = o[f.tagName] ? (o[f.tagName] + ', ' + v) : v;
    }
    if (Object.keys(o).length) rows.push(o);
  }
  if (!rows.length) throw new Error('Nenhum registro encontrado no XML.');
  return rows;
}

// Limites de tamanho: um arquivo gigante (por engano ou de propósito)
// travaria o navegador ao ser lido inteiro na memória.
const LIMITE_MB = { gms: 25, planilha: 10 };

/** Mensagem de erro se o arquivo passar do limite; '' se estiver ok. */
function excedeLimite(file, tipo) {
  const max = LIMITE_MB[tipo] || 10;
  if (file && file.size > max * 1024 * 1024) {
    return '"' + file.name + '" tem ' + (file.size / 1048576).toFixed(1).replace('.', ',') +
           ' MB; o limite é ' + max + ' MB.';
  }
  return '';
}

function handleFile(file) {
  const grande = excedeLimite(file, 'gms');
  if (grande) { showError(grande); return; }
  showStatus('Lendo arquivo…');
  ['statsGrid','chartSection','respSection','whySection','previewSection','actions','emailPanel']
    .forEach(id=>document.getElementById(id).classList.remove('show'));
  clearError();
  const reader = new FileReader();
  reader.onload = e => {
    try {
      const buf   = e.target.result;
      // Detecta XML pela extensão ou pelo próprio conteúdo (após o BOM)
      const isXml = /\.xml$/i.test(file.name) ||
                    decodeTextBuffer(buf.slice(0, 64)).trimStart().startsWith('<');
      if (isXml) {
        processRows(parseGmsXml(decodeTextBuffer(buf)), file.name);
      } else {
        processWorkbook(lerPlanilha(buf, file.name), file.name);
      }
    } catch(err) { showError('Erro ao ler o arquivo: '+err.message); hideStatus(); }
  };
  reader.readAsArrayBuffer(file);
}

document.getElementById('fileInput').addEventListener('change', e => {
  if (e.target.files[0]) handleFile(e.target.files[0]);
});
const dz = document.getElementById('dropzone');
dz.addEventListener('dragover',  e => { e.preventDefault(); dz.classList.add('drag-over'); });
dz.addEventListener('dragleave', ()  => dz.classList.remove('drag-over'));
dz.addEventListener('drop',      e  => {
  e.preventDefault(); dz.classList.remove('drag-over');
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});
