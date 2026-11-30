// Definição das colunas: o que sai na prévia/planilha (FINAL_COLS),
// aliases dos dois layouts do SIGMD e o resolvedor de cabeçalhos.

// ═══════════════════════════════════════════════════════════════════
// COLUMN DEFINITIONS
// noExport = visible in preview but excluded from xlsx download
// ═══════════════════════════════════════════════════════════════════
const FINAL_COLS = [
  { src:'n_mudanca',                   out:'Número GM' },
  { src:'assunto',                     out:'Assunto' },
  { src:'descricao',                   out:'Descrição',        noExport:true },
  { src:'solicitante',                 out:'Solicitante',      noExport:true },
  { src:'responsavel_tecnico',         out:'Resp. Técnico' },
  { src:'contato_responsavel_tecnico', out:'Contato' },
  { src:'data_solicitacao',            out:'Data Solicitação' },
  { src:'previsao_implantacao_inicio', out:'Prev. Início' },
  { src:'previsao_implantacao_fim',    out:'Prev. Fim' },
  { src:'_duracao',                    out:'Duração' },
  { src:'situacao',                    out:'Situação' },
  { src:'categoria',                   out:'Categoria' },
  { src:'_responsavel',                out:'Responsável' },
  { src:'sistemas',                    out:'Sistemas' },
  { src:'demandas',                    out:'Demanda',           noExport:true },
  { src:'agrupamento',                 out:'Agrupamento',       noExport:true },
  { src:'_pre_aprovacao',              out:'Observações Técnicas' }, // ÚLTIMA coluna exportada
  { src:'duracao_prevista',            out:'_durPrev',          noExport:true, hidden:true },
  { src:'prioridade',                  out:'_prioridade',       noExport:true, hidden:true },
];

// KEY RESOLVER
// ═══════════════════════════════════════════════════════════════════
const normKey = k => String(k||'').toLowerCase()
  .normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/\s+/g,'_').replace(/[^a-z0-9_]/g,'').trim();

// ═══════════════════════════════════════════════════════════
// ALIASES DE COLUNA
// O SIGMD exporta em dois layouts diferentes:
//   • Relatório detalhado — cabeçalhos em português ("Nº Mudança", "Assunto"…)
//   • Grade de GMs        — códigos internos do banco ("numslc_mud", "dscast"…)
// O nome canônico é sempre tentado primeiro; os aliases só entram
// quando ele não existe, então planilhas antigas seguem inalteradas.
// ═══════════════════════════════════════════════════════════
const COLUMN_ALIASES = {
  n_mudanca:                   ['numslc_mud','numero_gm','num_gm','numero_da_mudanca','num_mudanca'],
  assunto:                     ['solicitacao_mudanca_assunto','dscast','assunto_da_mudanca','titulo'],
  descricao:                   ['dscmud','dscdet','descricao_da_mudanca','detalhamento'],
  solicitante:                 ['sglusu_slc','login_solicitante','usuario_solicitante'],
  responsavel_tecnico:         ['sglusu_res','sglusu_tec','login_responsavel'],
  contato_responsavel_tecnico: ['numram_slc','ramal','telefone','contato'],
  data_solicitacao:            ['dthslc','data_da_solicitacao','dt_solicitacao'],
  previsao_implantacao_inicio: ['dthpvs_ipl','dthini_ipl','previsao_de_implantacao','dt_previsao_implantacao'],
  previsao_implantacao_fim:    ['dthfim_ipl','dthpvs_fim','fim_da_implantacao'],
  situacao:                    ['dscsit_slc','descricao_situacao','status'],
  categoria:                   ['dsccat','categoria_da_mudanca','tipo'],
  sistemas:                    ['dscsis','sistema','sistemas_impactados'],
  agrupamento:                 ['dscagr','grupo','agrupamento_da_mudanca'],
  demandas:                    ['dscdmd','demanda','tipo_de_demanda'],
  duracao_prevista:            ['durpvs','duracao','tempo_previsto'],
  prioridade:                  ['codpri','dscpri','criticidade'],
  responsavel_por_execucao:    ['sglusu_exe','login_executor','executor'],
};

// Campos sem os quais a planilha não é reconhecível como export de GMs
const REQUIRED_FIELDS = ['n_mudanca','assunto'];

// Campo de origem → chave onde a data real (objeto Date) é guardada
const DATE_KEYS = {
  data_solicitacao:            '_dtSolicitacao',
  previsao_implantacao_inicio: '_dtInicio',
  previsao_implantacao_fim:    '_dtFim',
};

/** Constrói o resolvedor de colunas para um conjunto de cabeçalhos. */
function buildResolver(headers) {
  const keyMap = {};
  headers.forEach(k => { keyMap[normKey(k)] = k; });
  const resolve = src => {
    const direct = keyMap[normKey(src)];
    if (direct) return direct;
    for (const alt of (COLUMN_ALIASES[src] || [])) {
      const k = keyMap[normKey(alt)];
      if (k) return k;
    }
    return null;
  };
  return { keyMap, resolve };
}
