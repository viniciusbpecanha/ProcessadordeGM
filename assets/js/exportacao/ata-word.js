// Exportação da ATA de GMs em Word (.doc gerado a partir de HTML).

// ═══════════════════════════════════════════════════════════════════
// WORD EXPORT — ATA DE GMs (.docx via HTML→Blob)
// Gera um documento Word profissional usando HTML estruturado.
// O navegador reconhece o MIME type e o Word abre corretamente.
// ═══════════════════════════════════════════════════════════════════
function downloadWord() {
  if (!processedRows.length) { alert('Carregue uma planilha primeiro.'); return; }

  const today = new Date().toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'});
  const h = s => String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');

  // ── Escala SITRE ───────────────────────────────────────────────
  const ativos     = getSitreAtivos();
  const DIAS_ORDER = ordemDiasDoCiclo();   // na ordem do ciclo (terça → segunda)
  const DIAS_PT    = {Seg:'Segunda',Ter:'Terça',Qua:'Quarta',Qui:'Quinta',Sex:'Sexta',Sab:'Sábado',Dom:'Domingo'};
  const sobTeams   = [
    {key:'app', label:'Aplicação'},{key:'ctx',label:'Citrix'},
    {key:'m365',label:'M365/AD'}, {key:'inf',label:'Infraestrutura'},
  ];

  const diasComNome = DIAS_ORDER.filter(d => sobTeams.some(t => (ativos[t.key]||{})[d]));

  const thCols = diasComNome.map(d =>
    '<th style="padding:6pt 10pt;background:#1C2130;color:#fff;font-size:9pt;text-align:center;border:1px solid #D7DCF5;">'+(DIAS_PT[d]||d)+'</th>'
  ).join('');

  const tbRows = sobTeams.map((t,ti) => {
    const bg = ti%2===0?'#FFFFFF':'#F1F3FB';
    const isT = SITRE_TRANSFER[t.key];
    const lbl = isT
      ? '<b style="color:#3949AB">'+h(t.label)+'</b> <span style="font-size:8pt;color:#52606D">(Transferência)</span>'
      : '<b>'+h(t.label)+'</b>';
    const cells = diasComNome.map(d => {
      const nome = (ativos[t.key]||{})[d]||'';
      return '<td style="padding:5pt 10pt;border:1px solid #D7DCF5;text-align:center;font-size:9pt;background:'+bg+';">'+(nome?h(nome):'<span style="color:#bbb">—</span>')+'</td>';
    }).join('');
    return '<tr><td style="padding:5pt 10pt;border:1px solid #D7DCF5;font-size:9pt;background:'+bg+';">'+lbl+'</td>'+cells+'</tr>';
  }).join('');

  const escalaTable = diasComNome.length>0
    ? '<table style="width:100%;border-collapse:collapse;margin-bottom:16pt;"><thead><tr>'
      +'<th style="padding:6pt 10pt;background:#1C2130;color:#fff;font-size:9pt;text-align:left;border:1px solid #D7DCF5;width:20%">Time</th>'
      +thCols+'</tr></thead><tbody>'+tbRows+'</tbody></table>'
    : '<p style="color:#888;font-style:italic;font-size:9pt;">Nenhum analista configurado na escala SITRE.</p>';

  // ── Blocos de GMs ──────────────────────────────────────────────
  const gmBlocks = processedRows.map(r => {
    const meta = r['_pa_meta'];
    const hasObs = meta && (meta.count || 0) > 0;
    const obsColor = hasObs ? '#7B4800' : '#333';
    const obsBg    = hasObs ? '#FFF7E6' : '#F1F3FB';
    const obsTxt = h(r['Observações Técnicas']||'—').replace(/\n/g,'<br>');
    return '<table style="width:100%;border-collapse:collapse;margin-bottom:14pt;border:1px solid #D7DCF5;">'
      +'<tr style="background:#1C2130;"><td colspan="4" style="padding:6pt 10pt;color:#fff;font-weight:bold;font-size:11pt;">GM '+h(r['Número GM'])+' — '+h(r['Assunto'])+'</td></tr>'
      +'<tr style="background:#F1F3FB;"><td style="padding:5pt 8pt;width:18%;font-weight:bold;">Categoria:</td><td style="padding:5pt 8pt;width:32%;">'+h(r['Categoria'])+'</td><td style="padding:5pt 8pt;width:18%;font-weight:bold;">Responsável:</td><td style="padding:5pt 8pt;width:32%;">'+h(r['Responsável'])+'</td></tr>'
      +'<tr><td style="padding:5pt 8pt;font-weight:bold;">Prev. Início:</td><td style="padding:5pt 8pt;">'+h(r['Prev. Início'])+'</td><td style="padding:5pt 8pt;font-weight:bold;">Prev. Fim:</td><td style="padding:5pt 8pt;">'+h(r['Prev. Fim'])+'</td></tr>'
      +'<tr style="background:#F1F3FB;"><td style="padding:5pt 8pt;font-weight:bold;">Duração:</td><td style="padding:5pt 8pt;">'+h(r['Duração'])+'</td><td style="padding:5pt 8pt;font-weight:bold;">Resp. Técnico:</td><td style="padding:5pt 8pt;">'+h(r['Resp. Técnico'])+(r['Contato']?' ('+h(r['Contato'])+')'  :'')+'</td></tr>'
      +'<tr><td colspan="4" style="padding:5pt 8pt;"><b>Sistemas:</b> '+h(r['Sistemas']||'—')+'</td></tr>'
      +'<tr style="background:'+obsBg+';"><td style="padding:5pt 8pt;font-weight:bold;vertical-align:top;">Obs. Técnicas:</td><td colspan="3" style="padding:5pt 8pt;color:'+obsColor+';font-size:9pt;">'+obsTxt+'</td></tr>'
      +'</table>';
  }).join('\n');

  // ── HTML do documento ──────────────────────────────────────────
  const html = '<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><meta name="ProgId" content="Word.Document"><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View></w:WordDocument></xml><![endif]--><style>@page{margin:2cm}body{font-family:"DM Sans",Calibri,sans-serif;font-size:10pt;color:#1C2130}h1{font-size:16pt;text-align:center;color:#1C2130;margin-bottom:4pt}h2{font-size:12pt;color:#1C2130;border-bottom:2px solid #D7DCF5;padding-bottom:4pt;margin-top:18pt;margin-bottom:10pt}.footer{margin-top:24pt;font-size:9pt;color:#4B5262;text-align:center;border-top:1px solid #cbd5e1;padding-top:8pt}</style></head><body>'
    +'<h1>ATA DE GMs</h1>'
    +'<p style="text-align:center;color:#4B5262;font-size:9pt;margin-bottom:18pt;">Data de emissão: '+today+' &nbsp;|&nbsp; Total de GMs: '+processedRows.length+'</p>'
    +'<h2>Escala de Sobreaviso da Semana</h2>'
    +escalaTable
    +'<h2>Detalhamento das GMs</h2>'
    +gmBlocks
    +'<div class="footer">Documento gerado automaticamente &nbsp;|&nbsp; '+today+' &nbsp;|&nbsp; Processador de GMs v'+APP_VERSAO+'</div>'
    +'</body></html>';

  const blob = new Blob(['\ufeff', html], {type:'application/msword;charset=utf-8'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const todayFile = new Date().toLocaleDateString('pt-BR').replace(/\//g,'-');
  a.download = fileName.replace(/\.(xlsx|xls|csv|xml)$/i,'')+'_ATA_'+todayFile+'.doc';
  document.body.appendChild(a); a.click();
  document.body.removeChild(a); URL.revokeObjectURL(a.href);
}
