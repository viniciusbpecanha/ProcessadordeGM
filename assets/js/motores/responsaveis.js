// Motor de responsáveis: decide quais times atendem cada GM e por quê.

// ═══════════════════════════════════════════════════════════════════
// RESPONSIBILITY ENGINE
// ═══════════════════════════════════════════════════════════════════
const TEAM_ORDER = ['Aplicação','Transferência Automática','Dados','Sist.Terceiros','Citrix',
                    'Teccom','Infra','Cloud','Redes','Segurança','OT','Banco'];

// Individual team colours for bar chart
const TEAM_COLORS = {
  'Aplicação':'#3b82f6','Transferência Automática':'#8b5cf6','Dados':'#06b6d4',
  'Sist.Terceiros':'#64748b','Citrix':'#f59e0b','Teccom':'#ec4899',
  'Infra':'#6366f1','Cloud':'#22d3ee','Redes':'#10b981',
  'Segurança':'#ef4444','OT':'#f97316','Banco':'#84cc16','—':'#475569',
};

/**
 * Interpreta o campo "Sistemas" do SIGMD, que vem no formato
 *   "Principal: SIAGO - 14.000.0025 (Aplicação Cliente/Servidor),
 *    Afetado: APIPRIO - 05.600.0004 (Aplicação Web)"
 * Devolve [{ papel, nome, codigo, tipo }] — lista vazia quando o
 * campo está em formato livre.
 */
function parseSistemas(raw) {
  const s = String(raw||'').trim();
  if (!s || s.toLowerCase() === 'nan') return [];
  const out = [];
  for (const parte of s.split(/\r?\n|,(?=\s*(?:Principal|Afetado)\s*:)/i)) {
    const txt = parte.trim().replace(/,$/, '');
    if (!txt) continue;
    const m = txt.match(/^(Principal|Afetado)\s*:\s*(.+?)\s*(?:\(([^)]*)\))?$/i);
    if (!m) continue;
    const corpo = m[2].trim();
    const cm = corpo.match(/^(.*?)\s+-\s+([\d.]+)$/);
    out.push({
      papel:  m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(),
      nome:   (cm ? cm[1] : corpo).trim(),
      codigo: cm ? cm[2] : '',
      tipo:   (m[3] || '').trim(),
    });
  }
  return out;
}

// Processos envolvidos declarados na GM → time responsável.
// É o sinal mais confiável: vem preenchido pelo próprio solicitante,
// em vez de inferido do tipo de sistema.
const PROCESSO_TEAMS = [
  [/script\s*bd|script de banco/i,                'Banco',         'Script BD'],
  [/citrix/i,                                     'Citrix',        'Citrix'],
  [/devops|pipeline/i,                            'Aplicação',     'DEVOPS'],
];

function respFromProcessos(raw) {
  const found = [];
  const s = String(raw||'');
  if (!s || s.toLowerCase() === 'nan') return found;
  for (const [re, team, label] of PROCESSO_TEAMS) {
    if (re.test(s)) found.push([team, 'processo "' + label + '"']);
  }
  return found;
}

/**
 * @param {string} raw   conteúdo do campo Sistemas
 * @param {boolean} temProcessos  a GM declara processos envolvidos?
 *   Em caso afirmativo, Transferência não é mais inferida pelo tipo de
 *   sistema — o campo "Processos envolvidos" já responde isso e evita
 *   marcar como transferência uma GM que é só deploy.
 */
function respFromSistema(raw, temProcessos) {
  const found = [];
  if (!String(raw||'').trim() || String(raw).toLowerCase()==='nan') return found;

  // Sistemas SI/SE são atualizados pela Transferência Automática (SITRE) e
  // não envolvem o time de Aplicação: as regras abaixo olham só os DEMAIS
  // sistemas da GM. Aplicação entra se algum outro sistema pedir.
  const todos = parseSistemas(raw);
  const itens = todos.filter(i => !_ehSistemaSitre(i));
  const s = (todos.length
    ? itens.map(i => i.papel + ': ' + i.nome + (i.codigo ? ' - ' + i.codigo : '') + (i.tipo ? ' (' + i.tipo + ')' : '')).join('\n')
    : String(raw)).toLowerCase();
  if (!s.trim()) return found;
  const rotulo = itens.length
    ? 'sistema ' + itens.map(i => i.nome).slice(0,3).join(', ')
    : 'campo Sistemas';

  // BI: responsabilidade do time de Dados
  let temBI = false;
  if (/\bbi\b/.test(s))                                            { found.push(['Dados', rotulo]); temBI = true; }
  if (/sofarfat/.test(s))                                           found.push(['Aplicação','sistema SOFARFAT']);
  if (/api atendimento|aplicação web|aplicacao web/.test(s)) found.push(['Aplicação', rotulo]);
  if (/web service/.test(s))                                         found.push(['Aplicação', rotulo]);
  // Cliente/servidor e serviço do Windows são sistemas mantidos pelo time
  // de Aplicação. A Transferência não é mais inferida pelo tipo: ela é
  // automática e depende só dos sistemas SI/SE (ver sistemasViaSitre).
  if (/serviço do windows/.test(s) && !/sofarfat/.test(s)) found.push(['Aplicação','tipo "Serviço do Windows"']);
  if (/aplicação cliente\/servidor|aplicacao cliente\/servidor/.test(s)) found.push(['Aplicação','tipo "Aplicação Cliente/Servidor"']);
  if (/aplicativos de terceiros\/outros/.test(s) && !temBI)          found.push(['Sist.Terceiros', rotulo]);

  // ── Special systems ──────────────────────────────────────────────
  if (/rm totvs/.test(s))  ['Aplicação','Citrix','Banco'].forEach(t => found.push([t,'sistema RM TOTVS']));
  if (/\bsgm\b/.test(s))   ['Aplicação','Citrix','Banco','Teccom'].forEach(t => found.push([t,'sistema SGM']));

  return found;
}

/**
 * Sistemas da GM atualizados pela transferência automática do SITRE:
 * os de código começando com SI ou SE (SICOC, SECOCECR, SIFAR…).
 *
 *  • Só códigos de uma palavra (letras e números): um nome como
 *    "SITE XYZ (Aplicação Web)" é um site, não um sistema do SITRE.
 *  • Tipo "Aplicativos de Terceiros/Outros" não entra: sistema de
 *    terceiro não passa pelo SITRE (ex.: SIGODPDA).
 */
// Código sozinho ou seguido de " - 13.000.0020 …" (às vezes o SIGMD anexa
// observações como "(VERSÃO JÁ IMPLANTADA EM PRODUÇÃO)" depois do tipo).
const _CODIGO_SITRE = /^(S[IE][A-Z0-9]+)(?:\s+-\s+\d[\d.]*.*)?$/;
function _ehSistemaSitre(i) {
  return _CODIGO_SITRE.test(i.nome) && !/terceiros/i.test(i.tipo + ' ' + i.nome);
}

function sistemasViaSitre(raw) {
  const itens = parseSistemas(raw);
  if (itens.length) {
    return [...new Set(itens.filter(_ehSistemaSitre).map(i => i.nome.match(_CODIGO_SITRE)[1]))];
  }
  // Campo fora do padrão "Principal: X - código (tipo)": procura "SICOC - 13.000.0020"
  const achados = [];
  for (const m of String(raw || '').matchAll(/\b(S[IE][A-Z0-9]+)\s+-\s+\d[\d.]*/g)) achados.push(m[1]);
  return [...new Set(achados)];
}

// O SIGMD prefixa o agrupamento com um código ("25 - Ajustes Ambientes Cloud").
const AGRUPAMENTO_RULES = [
  [/físicas.*telecom|telecom.*físicas|testes de contingência|configurações lógicas.*telecom/, 'Redes'],
  [/ajustes ambientes cloud/,                                   'Cloud'],
  [/ajustes ambientes físicos|hw.*virtualiz|virtualiz.*backup/, 'Infra'],
  [/ajustes de configurações de sw e aplicações|ambiente call center/, 'Aplicação'],
  [/ajustes ambientes de segurança|atualização de patchs/,      'Segurança'],
  [/ajustes ambientes ot e adms/,                               'OT'],
  [/ajustes de configurações de banco de dados/,                'Banco'],
];

function respFromAgrupamento(raw) {
  const found = [];
  const s = String(raw||'').toLowerCase().trim();
  if (!s || s==='nan') return found;
  // Rótulo sem o código numérico, para a explicação ficar legível
  const rotulo = 'agrupamento "' + String(raw).trim().replace(/^\d+\s*-\s*/,'') + '"';
  for (const [re, team] of AGRUPAMENTO_RULES) if (re.test(s)) found.push([team, rotulo]);
  return found;
}

// Categoria do SIGMD. Vem numerada no XML ("8 - SISTEMA") e por extenso
// na grade de GMs ("Telefonia e Redes"); ambos os formatos são aceitos.
const CATEGORIA_RULES = [
  [/telecom|telefonia|redes/,        ['Redes']],
  [/banco de dados/,                 ['Banco']],
  [/citrix/,                         ['Citrix']],
  [/seguran/,                        ['Segurança']],
  [/cloud/,                          ['Cloud']],
  [/infraestrutura/,                 ['Infra']],
  [/sistema/,                        ['Aplicação']],
];

function respFromCategoria(raw) {
  const found = [];
  const s = String(raw||'').toLowerCase().trim();
  if (!s || s === 'nan') return found;
  const rotulo = 'categoria "' + String(raw).trim().replace(/^\d+\s*-\s*/,'') + '"';
  // "6 - SISTEMA (INFRAESTRUTURA)" casa com duas regras, e é isso mesmo:
  // a GM envolve os dois times.
  for (const [re, teams] of CATEGORIA_RULES) {
    if (re.test(s)) teams.forEach(t => found.push([t, rotulo]));
  }
  return found;
}

function respFromDescricao(raw, existing) {
  const found = [];
  const s = String(raw||'').toLowerCase();
  if (!s || s==='nan') return found;
  const add = (t, termo) => { if (!existing.has(t)) found.push([t, 'texto menciona ' + termo]); };

  if (/\btabelas?\b|\bprocedure|\bproc\b|\betl\b|\bdw\b|\bdatawarehouse\b|\bbanco de dados\b|\bschema\b|\btrigger\b|\bview\b/.test(s)) add('Banco','objeto de banco de dados');
  if (/switch|roteador|fibra|telecom|rede\b|vlan|\bacl\b/.test(s))                          add('Redes','equipamento de rede');
  if (/vulnerabilidade|firewall|certificado ssl/.test(s))                                    add('Segurança','tema de segurança');
  if (existing.size === 0 && found.length === 0 &&
      /\baplicação\b|\brotina\b|\bserviço\b|\bapi\b|\bsistema\b/.test(s)) found.push(['Aplicação','texto menciona aplicação/serviço']);
  return found;
}

/**
 * MOTOR DE RESPONSÁVEIS
 *
 * Combina os sinais da GM em ordem decrescente de confiança e registra
 * o motivo de cada time atribuído, para que a classificação seja
 * auditável na interface em vez de uma caixa-preta.
 *
 *   1. Processos envolvidos — declarados na própria GM
 *   2. Sistemas             — quando a GM é de sistema/aplicação
 *   3. Agrupamento          — quando a GM é de infra/telecom/segurança
 *   4. Categoria            — classificação formal, sempre preenchida
 *   5. Texto livre          — descrição, ou assunto na falta dela
 *
 * Sistemas e Agrupamento são mutuamente exclusivos no SIGMD, então a
 * categoria só entra como reforço quando nenhum dos dois classificou.
 */
function computeResponsavelDetalhado(row) {
  const fontes = new Map();  // time → [motivos]
  const add = ([time, motivo]) => {
    if (!fontes.has(time)) fontes.set(time, []);
    const lista = fontes.get(time);
    if (motivo && !lista.includes(motivo)) lista.push(motivo);
  };

  const processos    = String(row['processos_envolvidos'] || '').trim();
  const temProcessos = !!processos && processos.toLowerCase() !== 'nan';

  respFromProcessos(processos).forEach(add);
  respFromSistema(row['sistemas'], temProcessos).forEach(add);
  respFromAgrupamento(row['agrupamento']).forEach(add);

  // Sistemas SI/SE já classificam a GM (Transferência Automática): sem
  // eles, categoria "8 - SISTEMA" devolveria Aplicação pela porta dos fundos.
  const sitre = sistemasViaSitre(row['sistemas']);

  // Os campos acima são estruturados e preenchidos pelo solicitante.
  // Categoria e texto livre só entram quando nenhum deles classificou:
  // como reforço, palavras soltas na descrição geram falsos positivos
  // (um teste de links "SDWAN" não é uma GM de banco de dados).
  if (fontes.size === 0 && !sitre.length) respFromCategoria(row['categoria']).forEach(add);
  if (fontes.size === 0 && !sitre.length) {
    const texto = String(row['descricao']||'').trim() || String(row['_textoFallback']||'');
    respFromDescricao(texto, new Set()).forEach(add);
  }

  // Transferência Automática: uma só por GM, se houver sistema SI/SE.
  if (sitre.length) {
    add(['Transferência Automática', 'sistema via SITRE: ' + sitre.slice(0, 4).join(', ') + (sitre.length > 4 ? '…' : '')]);
  }

  const ordered = TEAM_ORDER.filter(t => fontes.has(t));
  [...fontes.keys()].filter(t => !TEAM_ORDER.includes(t)).sort().forEach(t => ordered.push(t));

  return {
    times:  ordered,
    fontes: ordered.map(t => ({ time: t, motivos: fontes.get(t) })),
    texto:  ordered.length ? ordered.join(' + ') : '—',
  };
}

function computeResponsavel(row) {
  return computeResponsavelDetalhado(row).texto;
}
