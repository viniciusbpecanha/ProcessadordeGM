// Escala do time de Aplicação por tipo de GM e dia de execução.
//
// Alguns tipos de GM do time de Aplicação têm analista definido pelo dia
// da semana em que a GM será executada (data de Prev. Início). Quando a GM
// é desse tipo, o analista do dia entra na coluna Responsável como
// "Aplicação: Nome" (no lugar de um "Aplicação" genérico, mantendo os
// outros times). Para acrescentar um tipo novo, copie um bloco de
// ESCALA_APLICACAO e ajuste.
//
// Regras de cada tipo:
//   - detectar: expressão procurada no assunto, descrição, sistemas,
//     agrupamento e processos envolvidos da GM;
//   - dias: dia da semana (1 = segunda … 5 = sexta) → analista;
//   - sexta (opcional): revezamento semanal — a partir da data de
//     referência, cada sexta vai para o próximo da lista;
//   - GM aberta por um dos analistas do tipo (resp. técnico ou solicitante)
//     fica com ele, qualquer que seja o dia. Reconhecido pelo nome na
//     planilha de logins — sem ela, vale só a escala do dia.
//   - Sábado e domingo sem escala: a GM recebe uma observação para alocar
//     na reunião.
//
// Nomes com nome e um sobrenome (regra de dados da empresa, ver CLAUDE.md).
// Se a planilha de logins estiver carregada, aparece o nome como está nela.

const ESCALA_APLICACAO = [
  {
    tipo: 'Sensedia (API Gateway)',
    detectar: /sensedia/i,
    analistas: {
      ghullite: { nome: 'Ghullite Tacone', chaves: ['ghullite'] },
      tiago:    { nome: 'Tiago Andrade',   chaves: ['tiago', 'andrade'] },
    },
    dias: { 1: 'ghullite', 2: 'tiago', 3: 'tiago', 4: 'ghullite' },
    sexta: { referencia: '2026-12-11', revezamento: ['ghullite', 'tiago'] },
  },
];

const _DIAS_ESCALA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const _normEsc = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** O nome (da planilha de logins) é deste analista? Todas as chaves precisam aparecer. */
function _ehAnalista(nome, analista) {
  const n = _normEsc(nome);
  return !!n && analista.chaves.every(c => new RegExp('\\b' + c + '\\b').test(n));
}

/** Nome para exibir: o da planilha de logins, se ela tiver o analista; senão o da escala. */
function _nomeExibicao(analista) {
  const mapa = typeof RESPONSAVEIS_MAP !== 'undefined' ? RESPONSAVEIS_MAP : {};
  const achado = Object.values(mapa).find(i => i && _ehAnalista(i.nome, analista));
  return achado ? achado.nome.trim() : analista.nome;
}

/** Analista da sexta pelo revezamento semanal a partir da data de referência. */
function _analistaDaSexta(cfg, data) {
  const [a, m, d] = cfg.sexta.referencia.split('-').map(Number);
  const ref = Date.UTC(a, m - 1, d);
  const dia = Date.UTC(data.getFullYear(), data.getMonth(), data.getDate());
  const semanas = Math.round((dia - ref) / (7 * 86400000));
  const lista = cfg.sexta.revezamento;
  return lista[((semanas % lista.length) + lista.length) % lista.length];
}

/**
 * Aplica a escala de Aplicação a uma GM.
 *   ctx = { campos: {assunto, descricao, sistemas, agrupamento, processos_envolvidos},
 *           data: Date de Prev. Início (ou null),
 *           abertaPor: [{nome, time}] — resp. técnico e solicitante na planilha de logins }
 * Devolve null (GM não é de nenhum tipo da escala) ou
 *   { tipo, nome, motivo }               — analista definido;
 *   { tipo, nome: '', motivo, pendente } — sem analista (fim de semana / sem data).
 */
function escalaAplicacao(ctx) {
  const texto = Object.values(ctx.campos || {}).map(v => String(v || '')).join('\n');
  const cfg = ESCALA_APLICACAO.find(c => c.detectar.test(texto));
  if (!cfg) return null;

  // Aberta por um dos analistas do tipo: fica com ele.
  for (const p of ctx.abertaPor || []) {
    if (!p || !p.nome) continue;
    const chave = Object.keys(cfg.analistas).find(k => _ehAnalista(p.nome, cfg.analistas[k]));
    if (chave) return { tipo: cfg.tipo, nome: p.nome.trim(),
                        motivo: cfg.tipo + ': aberta por ' + p.nome.trim() + ', fica com ele' };
  }

  const data = ctx.data instanceof Date && !isNaN(ctx.data) ? ctx.data : null;
  if (!data) return { tipo: cfg.tipo, nome: '', pendente: true,
                      motivo: cfg.tipo + ': sem data de início para definir o analista' };
  const dow = data.getDay();
  let chave = cfg.dias[dow];
  if (dow === 5 && cfg.sexta) chave = _analistaDaSexta(cfg, data);
  if (!chave) return { tipo: cfg.tipo, nome: '', pendente: true,
                       motivo: cfg.tipo + ': ' + _DIAS_ESCALA[dow] + ' sem escala — definir na reunião' };

  const nome = _nomeExibicao(cfg.analistas[chave]);
  return { tipo: cfg.tipo, nome, motivo: cfg.tipo + ': ' + nome + ' (escala de ' + _DIAS_ESCALA[dow] + ')' };
}

/**
 * Coloca "Aplicação: Nome" na coluna Responsável: tira um "Aplicação"
 * genérico (sem nome) e mantém os demais trechos. Se a pessoa já está na
 * coluna (por exemplo, pelo resp. técnico), não repete.
 */
function aplicarNomeAplicacao(responsavel, nome) {
  const partes = String(responsavel || '').split(/\s*\+\s*/).map(s => s.trim())
    .filter(p => p && p !== '—' && _normEsc(p) !== 'aplicacao');
  if (!partes.some(p => _normEsc(p).includes(_normEsc(nome)))) partes.push('Aplicação: ' + nome);
  return partes.join(' + ');
}
