// Utilitários de texto compartilhados pelos motores e pelas telas.

/**
 * O texto contém o termo como palavra (ou expressão) inteira?
 *
 * `includes()` fazia termos curtos casarem no meio de outros nomes
 * ("thm" em "algorithm", "eks" em "seeks"). Aqui o termo precisa estar
 * cercado por algo que não seja letra nem dígito; um "s" final é aceito
 * para cobrir o plural ("domínio" casa com "domínios").
 */
function contemTermo(texto, termo) {
  const t = String(termo || '').trim();
  if (!t) return false;
  const escapado = t.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&');
  return new RegExp('(?<![\\p{L}\\d])' + escapado + 's?(?![\\p{L}\\d])', 'iu')
    .test(String(texto || ''));
}

/**
 * Time de um segmento do campo Responsável.
 * "Redes: Rafael Lima" → "Redes"; "Transferência: Fulano" → "Transferência".
 */
function timeDoSegmento(seg) {
  return String(seg || '').replace(/:\s*.*$/, '').trim();
}

/** Times distintos citados no campo Responsável ("—" → lista vazia). */
function timesDoResponsavel(resp) {
  const v = String(resp || '').trim();
  if (!v || v === '—') return [];
  return [...new Set(v.split(/\s*\+\s*/).map(timeDoSegmento).filter(Boolean))];
}

/**
 * Nome da escala reduzido a "Nome Sobrenome", sem telefone nem números.
 *
 * Política da empresa para a escala publicada: só nome e um sobrenome.
 *   "Ana Maria da Silva Souza"   → "Ana Maria"
 *   "João da Silva"               → "João Silva"   (partículas não contam)
 *   "Matheus Sant Ana"            → "Matheus Sant Ana" ("Sant Ana" = Sant'Ana)
 *   "Carlos (65) 99999-0000"      → "Carlos"
 */
const _PARTICULAS = new Set(['da','de','do','das','dos','e','d']);
function nomeCurto(nome) {
  const limpo = String(nome || '')
    .replace(/\([^)]*\d[^)]*\)/g, ' ')        // trechos entre parênteses com números
    .replace(/[+\d][\d\s().\-\/]{5,}\d/g, ' ') // telefones e sequências numéricas
    .replace(/\d+/g, ' ')
    .replace(/[|;,:]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const p = limpo.split(' ').filter(Boolean);
  if (p.length <= 1) return p.join('');
  const resto = p.slice(1).filter(x => !_PARTICULAS.has(x.toLowerCase().replace(/'$/, '')));
  if (!resto.length) return p[0];
  // "Sant Ana", "Sant'Ana": sobrenome composto escrito em duas palavras
  const sob = /^sant'?$/i.test(resto[0]) && resto[1] ? resto[0] + ' ' + resto[1] : resto[0];
  return p[0] + ' ' + sob;
}
