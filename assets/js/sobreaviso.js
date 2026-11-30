// Escala de sobreaviso: monta a grade da semana a partir de SCHEDULE_DAILY
// (analistas de Aplicação, Citrix, M365/AD e Infra por dia, e o time que
// faz as transferências manuais da semana — GMEs; as GMs normais têm
// transferência automática pelo SITRE e não recebem nome de analista).

// SITRE_ESCALA[team][day] = { nome }   → analista do dia (por dia da semana)
// SITRE_TRANSFER[team]    = true/false → time de transferência da semana (exibição)
let SITRE_ESCALA    = { app:{}, ctx:{}, m365:{}, inf:{} };
let SITRE_TRANSFER  = { app:false, ctx:false, m365:false, inf:false };

// Escala diária: { "AAAA-MM-DD": { a, c, m, i, t } }
//   a = Aplicação, c = Citrix, m = M365/AD, i = Infra,
//   t = time da Transferência no dia (app | ctx | m365 | inf).
// Começa com a escala embutida no site (dados/escala-sobreaviso.js, só
// nome e um sobrenome). Planilhas enviadas pela tela complementam ou
// atualizam os dias que trazem (entrada/planilha-escala.js).
let SCHEDULE_DAILY = (typeof ESCALA_EMBUTIDA !== 'undefined') ? JSON.parse(JSON.stringify(ESCALA_EMBUTIDA)) : {};

// Mapa de time da Transferência: código curto → chave interna
function _dateAddDays(iso, n){
  const p = iso.split('-').map(Number);
  const d = new Date(p[0], p[1]-1, p[2]);
  d.setDate(d.getDate()+n);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function _dowFromISO(iso){
  const p = iso.split('-').map(Number);
  return new Date(p[0], p[1]-1, p[2]).getDay(); // 0=Dom..6=Sáb
}
function applyScheduleForWeek(iniStr){
  const info = document.getElementById('scheduleInfo');
  if(!iniStr){ if(info){ info.style.display='none'; info.innerHTML=''; } renderSobreavisoResumo(null); return; }
  const iso = String(iniStr).slice(0,10);

  // Reset inputs
  ['app','ctx','m365','inf'].forEach(team=>{
    for(let d=0; d<=6; d++){
      const el = document.getElementById('sitre_'+team+'_'+d);
      if(el) el.value = '';
    }
  });

  const respCount = { app:0, ctx:0, m365:0, inf:0 };
  let foundAny = false;
  const daysISO = [];
  const perDay = []; // {iso, dow, a,c,m,i,t}
  for(let i=0; i<7; i++){
    const dIso = _dateAddDays(iso, i);
    daysISO.push(dIso);
    const entry = SCHEDULE_DAILY[dIso];
    const dow = _dowFromISO(dIso);
    if(!entry){ perDay.push({iso:dIso,dow}); continue; }
    foundAny = true;
    const map = { app: entry.a||'', ctx: entry.c||'', m365: entry.m||'', inf: entry.i||'' };
    ['app','ctx','m365','inf'].forEach(team=>{
      const el = document.getElementById('sitre_'+team+'_'+dow);
      if(el) el.value = map[team];
    });
    if(entry.t && respCount[entry.t]!==undefined) respCount[entry.t]++;
    perDay.push({iso:dIso,dow,a:map.app,c:map.ctx,m:map.m365,i:map.inf,t:entry.t});
  }

  // Time predominante da Transferência
  let activeTeam = null, best = 0;
  ['app','ctx','m365','inf'].forEach(k=>{ if(respCount[k]>best){ best=respCount[k]; activeTeam=k; } });
  ['app','ctx','m365','inf'].forEach(k=>{
    const btn = document.getElementById('sitre_tog_'+k);
    if(!btn) return;
    if(k===activeTeam){ btn.classList.add('active'); SITRE_TRANSFER[k]=true; }
    else               { btn.classList.remove('active'); SITRE_TRANSFER[k]=false; }
  });

  renderSobreavisoResumo(foundAny ? perDay : null, activeTeam);
  if(!info) return;
  if(!foundAny){
    info.style.display='block';
    const semEscala = !Object.keys(SCHEDULE_DAILY).length;
    info.innerHTML = semEscala
      ? '<div class="sched-empty">📄 Nenhuma escala disponível. Envie a planilha oficial em "Atualizar escala".</div>'
      : '<div class="sched-empty">⚠️ A escala do site não cobre <b>'+daysISO[0]+' → '+daysISO[6]+'</b>. Envie a planilha oficial atualizada em "Atualizar escala".</div>';
    return;
  }

  const DIAS   = ['Dom','Seg','Ter','Qua','Qui','Sex','Sáb'];
  const TCOLOR = {app:'#3b82f6', ctx:'#8b5cf6', m365:'#ec4899', inf:'#f59e0b'};
  const TLABEL = {app:'Aplicação', ctx:'Citrix', m365:'M365/AD', inf:'Infra'};
  const KEYMAP = {app:'a', ctx:'c', m365:'m', inf:'i'};
  const todayIso = (()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();

  const fmtBR = iso => { const p=iso.split('-'); return p[2]+'/'+p[1]; };

  let html = '<div class="sched-card">';
  html += '<div class="sched-head">';
  html += '<div class="sched-title">📅 Escala de Sobreaviso <span class="sched-period">'+fmtBR(daysISO[0])+' → '+fmtBR(daysISO[6])+'</span></div>';
  html += '<div class="sched-transf">Transferência: '+(activeTeam?TLABEL[activeTeam]:'—')+'</div>';
  html += '</div>';

  html += '<div class="sched-grid">';
  html += '<div class="sh-corner">Time</div>';
  perDay.forEach(pd=>{
    const isToday = pd.iso===todayIso;
    html += '<div class="sh-day'+(isToday?' sh-today':'')+'">'+DIAS[pd.dow]+'<br><span style="font-weight:400;opacity:.7;">'+fmtBR(pd.iso)+'</span></div>';
  });
  ['app','ctx','m365','inf'].forEach(team=>{
    html += '<div class="sh-team"><span class="sched-dot" style="background:'+TCOLOR[team]+'"></span>'+TLABEL[team]+'</div>';
    perDay.forEach(pd=>{
      const name = pd[KEYMAP[team]] || '';
      const cls = ['sh-cell'];
      if(!name) cls.push('sh-empty');
      if(pd.iso===todayIso) cls.push('sh-today');
      if(pd.t===team) cls.push('sh-transf');
      html += '<div class="'+cls.join(' ')+'" title="'+(pd.t===team?'Responsável pela Transferência':'')+'">'+(name ? esc(name) : '—')+'</div>';
    });
  });
  html += '</div></div>';

  info.style.display='block';
  info.innerHTML = html;
}
document.addEventListener('DOMContentLoaded', function(){
  const ini = document.getElementById('semanaIni');
  if(ini){
    const trig = ()=>applyScheduleForWeek(ini.value);
    ini.addEventListener('change', trig);
    ini.addEventListener('input',  trig);
    ini.addEventListener('blur',   trig);
  }
});

/**
 * Resumo da escala na coluna lateral: um analista por time (ou o de hoje,
 * quando muda ao longo do ciclo), com o time da Transferência marcado.
 * A grade completa fica na janela "Ver escala completa".
 */
function renderSobreavisoResumo(perDay, activeTeam) {
  const el = document.getElementById('sobreavisoResumo');
  const badge = document.getElementById('sobreavisoTransf');
  const TLABEL = {app:'Aplicação', ctx:'Citrix', m365:'M365/AD', inf:'Infra'};
  const TCOLOR = {app:'#3b82f6', ctx:'#8b5cf6', m365:'#ec4899', inf:'#f59e0b'};
  const KEYMAP = {app:'a', ctx:'c', m365:'m', inf:'i'};
  if (badge) badge.textContent = activeTeam ? '↔ Transferência: ' + TLABEL[activeTeam] : '';
  if (!el) return;
  if (!perDay) {
    el.innerHTML = '<p class="sob-vazio">' + (Object.keys(SCHEDULE_DAILY).length
      ? 'A escala não cobre este ciclo. Envie a planilha atualizada em "Atualizar escala".'
      : 'Nenhuma escala disponível. Envie a planilha em "Atualizar escala".') + '</p>';
    return;
  }
  const h = new Date();
  const hojeIso = h.getFullYear() + '-' + String(h.getMonth()+1).padStart(2,'0') + '-' + String(h.getDate()).padStart(2,'0');
  const hoje = perDay.find(pd => pd.iso === hojeIso);
  el.innerHTML = '<ul class="sob-lista">' + ['app','ctx','m365','inf'].map(team => {
    const nomes = [...new Set(perDay.map(pd => pd[KEYMAP[team]]).filter(Boolean))];
    let txt;
    if (!nomes.length) txt = '<small>sem analista</small>';
    else if (nomes.length === 1) txt = esc(nomes[0]);
    else if (hoje && hoje[KEYMAP[team]]) txt = esc(hoje[KEYMAP[team]]) + ' <small>hoje · ' + nomes.length + ' no ciclo</small>';
    else txt = esc(nomes[0]) + ' <small>+' + (nomes.length - 1) + ' no ciclo</small>';
    return '<li class="sob-item"><span class="sob-time"><span class="sched-dot" style="background:' + TCOLOR[team] + '"></span>' +
      TLABEL[team] + '</span><span class="sob-nome" title="' + esc(nomes.join(', ')) + '">' + txt + '</span>' +
      (team === activeTeam ? '<span class="sob-tr" title="Responsável pela Transferência">↔</span>' : '') + '</li>';
  }).join('') + '</ul>';
}

// A semana de referência é preenchida por ui/ciclo.js (ciclo de GMs que
// contém hoje: terça 09:30 → terça seguinte 07:00). Aqui só se monta a grade.
document.addEventListener('DOMContentLoaded', function(){
  const ini = document.getElementById('semanaIni');
  if(ini) applyScheduleForWeek(ini.value);
});



/**
 * Cria os campos de escala (4 times × 7 dias) e os botões de
 * Transferência. Ficam ocultos: são o estado que a grade visível
 * renderiza, preenchido automaticamente pela data da semana.
 */
function buildSitreInputs() {
  const host = document.querySelector('.sitre-scales');
  if (!host || host.dataset.built) return;
  host.dataset.built = '1';
  host.innerHTML = ['app','ctx','m365','inf'].map(team =>
    '<div data-team="' + team + '">' +
    '<button type="button" id="sitre_tog_' + team + '" data-acao="sitre-toggle" data-time="' + team + '"></button>' +
    [1,2,3,4,5,6,0].map(d => '<input id="sitre_' + team + '_' + d + '">').join('') +
    '</div>'
  ).join('');
}
buildSitreInputs();

// Toggle: apenas 1 time pode ser responsável pela Transferência por vez
function toggleSitreTeam(team, btn) {
  const willActivate = !btn.classList.contains('active');
  // Desmarca todos os times
  ['app','ctx','m365','inf'].forEach(k => {
    SITRE_TRANSFER[k] = false;
    const b = document.getElementById('sitre_tog_' + k);
    if (b) b.classList.remove('active');
  });
  // Ativa apenas o clicado (se estava inativo) — permite também desmarcar
  if (willActivate) {
    btn.classList.add('active');
    SITRE_TRANSFER[team] = true;
  }
}

// Mapeamento: texto do campo Responsável → chave de time SITRE
const SITRE_TEAM_MAP = [
  { key:'app',  match: r => /aplicação/i.test(r) },
  { key:'ctx',  match: r => /citrix/i.test(r) },
  { key:'m365', match: r => /m365|m365\/ad|\bad:/i.test(r) },
  { key:'inf',  match: r => /\binfra\b/i.test(r) },
];

/**
 * Retorna todos os analistas preenchidos, por time e dia.
 * Usado no cabeçalho da planilha e na ATA.
 * Marca com asterisco (*) o time responsável pela Transferência.
 */
function getSitreAtivos() {
  const DIAS_LABEL = {0:'Dom',1:'Seg',2:'Ter',3:'Qua',4:'Qui',5:'Sex',6:'Sab'};
  const result = { app:{}, ctx:{}, m365:{}, inf:{} };
  for (const team of Object.keys(result)) {
    for (let d = 0; d <= 6; d++) {
      const entry = (SITRE_ESCALA[team] || {})[d];
      if (entry && entry.nome) {
        result[team][DIAS_LABEL[d]] = entry.nome;
      }
    }
  }
  return result;
}
