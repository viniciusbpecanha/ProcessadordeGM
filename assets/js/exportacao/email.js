// Template de e-mail semanal das GMs.

// ═══════════════════════════════════════════════════════════════════
// EMAIL ENGINE
// ═══════════════════════════════════════════════════════════════════

// Sections: ordem do e-mail → array de palavras-chave do campo Responsável
const EMAIL_SECTIONS = [
  { title:'TRANSFERÊNCIAS -  SITRE',        keys:['transferência','transferencia','sobreaviso'] },
  { title:'APPS - APLICAÇÃO',               keys:['aplicação'] },
  { title:'APPS  - INFRA M365 e AD',        keys:['m365','m365/ad','ad:','rogerio','rogério'] },
  { title:'APPS - CITRIX',                  keys:['citrix'] },
  { title:'DC - CLOUD',                     keys:['cloud'] },
  { title:'DC - INFRA',                     keys:['infra'] },
  { title:'SUPORTE TELEFONIA E REDES',      keys:['redes'] },
  { title:'BANCO DE DADOS',                 keys:['banco'] },
  { title:'SEGURANÇA Sustentação + ESEG',   keys:['segurança','seguranca'] },
  // "ot" precisa ser palavra inteira: como trecho, casava com nomes como "Otávio".
  { title:'OT',                             keys:[/(?<![\p{L}\d])ot(?![\p{L}\d])/iu] },
  { title:'BACK OFFICE',                    keys:['back office','backoffice'] },
  { title:'BACKUP',                         keys:['backup'] },
  { title:'DEV',                            keys:['sist.terceiros','dev:','digital:'] },
  { title:'CANCELADA',                      keys:['cancelada','cancelado'] },
];

function rowMatchesSection(resp, keys) {
  const r = (resp||'').toLowerCase();
  // Chave pode ser texto (busca por trecho) ou RegExp (regra mais precisa)
  return keys.some(k => k instanceof RegExp ? k.test(r) : r.includes(k));
}

// Default sobreaviso infra rows based on a reference week pattern
const DEFAULT_SOB_INFRA = [
  { periodo:'xx/xx 22:00 - segunda → xx/xx 07:30 - terça',   analista:'' },
  { periodo:'xx/xx 22:00 - terça → xx/xx 07:30 - quarta',    analista:'' },
  { periodo:'xx/xx 22:00 - quarta → xx/xx 07:30 - quinta',   analista:'' },
  { periodo:'xx/xx 22:00 - quinta → xx/xx 07:30 - sexta',    analista:'' },
  { periodo:'xx/xx 22:00 - sexta → xx/xx 07:30 - sábado',    analista:'' },
  { periodo:'xx/xx 07:30 - sábado → xx/xx 07:30 - domingo',  analista:'' },
  { periodo:'xx/xx 07:30 - domingo → xx/xx 07:30 - segunda', analista:'' },
];

let sobRowsData = [];

function initSobRows() {
  sobRowsData = DEFAULT_SOB_INFRA.map(r => ({...r}));
  renderSobRows();
}

function renderSobRows() {
  const container = document.getElementById('sobRows');
  container.innerHTML = sobRowsData.map((row, i) => `
    <div class="sob-row-item">
      <input class="sob-row-input" placeholder="Período (ex: 16/03 22:00 → 17/03 07:30)"
             value="${esc(row.periodo)}" data-sob-i="${i}" data-sob-campo="periodo">
      <input class="sob-row-input" placeholder="Analista" style="grid-column:span 2"
             value="${esc(row.analista)}" data-sob-i="${i}" data-sob-campo="analista">
      <button class="sob-remove-btn" data-acao="sob-remover" data-i="${i}" aria-label="Remover turno">✕</button>
    </div>`).join('');
}

function addSobRow() {
  sobRowsData.push({ periodo:'', analista:'' });
  renderSobRows();
}

function removeSobRow(i) {
  sobRowsData.splice(i, 1);
  renderSobRows();
}

function toggleEmailPanel() {
  const panel = document.getElementById('emailPanel');
  const isShowing = panel.classList.contains('show');
  if (isShowing) { panel.classList.remove('show'); return; }
  panel.classList.add('show');
  if (sobRowsData.length === 0) initSobRows();
  generateEmailPreview();
  panel.scrollIntoView({ behavior:'smooth', block:'start' });
}

// Format a single GM row for the email body
function gmToEmailLine(row) {
  const num  = row['Número GM']      || '';
  const desc = row['Assunto']        || '';
  const solic= row['Solicitante']    || '';       // login solicitante
  const resp = row['Resp. Técnico']  || '';       // login responsável técnico
  const tel  = row['Contato']        || '';
  const aber = row['Data Solicitação']|| '';
  const ini  = row['Prev. Início']   || '';
  const fim  = row['Prev. Fim']      || '';
  const cat  = row['Categoria']      || '';
  const respo= row['Responsável']    || '';
  const sis  = row['Sistemas']       || '';

  // Build the line matching the email template layout
  // Tab-separated like the original
  return `\t${num}\t${desc}\t${solic}\t${resp}\t${tel}\t${aber}\t${ini}\t${fim}\t${cat}\t${respo}\t${sis}`;
}

function generateEmailPreview() {
  if (!processedRows.length) {
    document.getElementById('emailPreview').textContent = '⚠️ Carregue uma planilha primeiro.';
    return;
  }

  const dataEnvio     = document.getElementById('ef_dataEnvio').value   || '[DATA DO ENVIO]';
  const periodo       = document.getElementById('ef_periodo').value      || textoPeriodoCiclo() || '[PERÍODO]';
  const analistaApp   = document.getElementById('ef_analistaApp').value  || '[ANALISTA APLICAÇÃO]';
  const analistaM365  = document.getElementById('ef_analistaM365').value || '[ANALISTA M365/AD]';
  const analistaCitrix= document.getElementById('ef_analistaCitrix').value|| '[ANALISTA CITRIX]';

  const lines = [];

  // ── Cabeçalho ────────────────────────────────────────────────────
  lines.push(`Boa tarde, @Equipe Suporte Datacenter e @Coordenação Infraestrutura de Aplicações!`);
  lines.push(``);
  lines.push(`Seguem os sobreavisos desta semana:`);
  lines.push(``);

  // ── Tabela de sobreavisos ────────────────────────────────────────
  lines.push(`Equipe\t\t\t\tAnalista\t`);

  // Infraestrutura turnos
  sobRowsData.forEach((row, i) => {
    const partes = (row.periodo||'').split('→');
    const ini    = (partes[0]||'').trim();
    const fim    = (partes[1]||'').trim();
    const prefix = i === 0 ? 'Infraestrutura' : '';
    lines.push(`${prefix}\t${ini}\t${fim}\t${row.analista || '[ANALISTA]'}\t`);
  });

  // Aplicação (transferência)
  lines.push(`Aplicação\tDo dia ${periodo}\t${analistaApp}\tTRANSFERÊNÇA`);
  lines.push(`M365/AD\t\t${analistaM365}\t`);
  lines.push(`Citrix\t\t${analistaCitrix}\t`);
  lines.push(``);
  lines.push(``);
  lines.push(`Segue em anexo e abaixo as GMs da semana:`);
  lines.push(``);

  // ── Cabeçalho da tabela de GMs ────────────────────────────────
  lines.push(`\tNúmero\tDescrição\tSolicitante\tLogins\tTelefone\tData de Abertura\tImplantação Início\tImplantação Fim\tCategoria\tResponsável\tSistemas\t`);

  // ── Seções de GMs ─────────────────────────────────────────────
  EMAIL_SECTIONS.forEach(section => {
    const sectionRows = processedRows.filter(r =>
      rowMatchesSection(r['Responsável'], section.keys)
    );
    if (sectionRows.length === 0) return;

    lines.push(`${section.title}\t${sectionRows[0] ? gmToEmailLine(sectionRows[0]).replace(/^\t/,'') : ''}`);
    sectionRows.slice(1).forEach(r => lines.push(gmToEmailLine(r)));
    lines.push(`\t \t \t \t \t \t \t \t \t \t \t\t`);
    lines.push(``);
  });

  lines.push(`Atenciosamente.`);

  const txt = lines.join('\n');
  document.getElementById('emailPreview').textContent = txt;
  return txt;
}

function downloadEmailTxt() {
  const txt = generateEmailPreview();
  if (!txt) return;
  const blob = new Blob([txt], { type:'text/plain;charset=utf-8' });
  const a    = document.createElement('a');
  a.href     = URL.createObjectURL(blob);
  const today = new Date().toLocaleDateString('pt-BR').replace(/\//g,'-');
  a.download = `Email_GMs_${today}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function copyEmail(btn) {
  const txt = document.getElementById('emailPreview').textContent;
  if (!txt) return;
  navigator.clipboard.writeText(txt).then(() => {
    btn.textContent = '✅ Copiado!';
    setTimeout(() => { btn.textContent = '📋 Copiar texto'; }, 2000);
  });
}
