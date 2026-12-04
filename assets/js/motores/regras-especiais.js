// Regras de responsável exclusivo, definidas pelo Comitê de Mudanças.
//
// Valem DEPOIS da classificação automática e a substituem por inteiro:
// nesses casos o responsável é só uma pessoa ou um time, e se for preciso
// envolver mais alguém isso é pedido na reunião de terça-feira.
// A primeira regra que se aplicar decide (ordem abaixo).
//
//  1. Logins exclusivos   — GM cujo resp. técnico está na lista: só ele.
//  2. TNSNAMES            — "Distribuição do arquivo TNSNAMES": time de
//                           Infraestrutura (a pessoa é alocada na reunião).
//  3. Categoria TELECOM   — só o resp. técnico.
//  4. Resp. técnico Citrix — resp. técnico do time Citrix (planilha de
//                           logins): só ele.
//
// "Resp. técnico" = login da coluna Resp. Técnico (ou o responsável pela
// execução, se a coluna vier vazia), com nome e time da planilha de logins.

// Logins cujas GMs são sempre só deles (maiúsculas, como no SIGMD).
const RESP_EXCLUSIVOS_LOGINS = ['DANIEL.LINS'];

const REGRA_TNSNAMES = /distribui[cç][aã]o\s+do\s+arquivo\s+tnsnames/i;
const TIME_TNSNAMES  = 'Infraestrutura';

/** "Time: Nome" do resp. técnico, como no enriquecimento da coluna Responsável. */
function _rotuloRespTecnico(login, info) {
  if (info && info.nome) return info.time ? info.time.trim() + ': ' + info.nome.trim() : info.nome.trim();
  return login;
}

/**
 * Devolve { texto, time, motivo } quando uma regra exclusiva se aplica,
 * ou null para manter a classificação automática.
 *   ctx = { login, info, assunto, categoria }
 */
function regraExclusiva(ctx) {
  const login = String(ctx.login || '').trim().toUpperCase();
  const info  = ctx.info || null;
  const time  = info && info.time ? info.time.trim() : '';

  if (login && RESP_EXCLUSIVOS_LOGINS.includes(login)) {
    return { texto: _rotuloRespTecnico(login, info), time: time || login,
             motivo: 'regra especial: GMs de ' + login + ' são só dele' };
  }
  if (REGRA_TNSNAMES.test(String(ctx.assunto || ''))) {
    return { texto: TIME_TNSNAMES, time: TIME_TNSNAMES,
             motivo: 'regra especial: Distribuição do arquivo TNSNAMES é do time de Infraestrutura' };
  }
  if (/telecom/i.test(String(ctx.categoria || ''))) {
    // Sem o login na planilha de logins, fica o time de Redes (categoria).
    return { texto: login && info ? _rotuloRespTecnico(login, info) : 'Redes',
             time: time || 'Redes',
             motivo: 'regra especial: categoria TELECOM fica só com o resp. técnico' };
  }
  if (info && /citrix/i.test(time)) {
    return { texto: _rotuloRespTecnico(login, info), time,
             motivo: 'regra especial: resp. técnico do time Citrix fica só com a GM' };
  }
  return null;
}
