// Crivo de solicitante: sinaliza logins vazios/genéricos/numéricos.

// ═══════════════════════════════════════════════════════════════════
// CRIVO DE SOLICITANTE
// ═══════════════════════════════════════════════════════════════════
// Logins válidos: maiúsculos, alfanumérico, 3-12 chars
// Inválidos: vazio, só números, palavras genéricas
const SOLICITANTE_INVALIDOS = new Set([
  'nan','n/a','na','none','null','','admin','sistema','user','teste','test',
  'desconhecido','indefinido','outros','outro',
]);

function validarSolicitante(v) {
  const s = String(v||'').trim();
  if (!s || SOLICITANTE_INVALIDOS.has(s.toLowerCase())) {
    return { ok:false, msg:'⚠️ Solicitante vazio ou inválido' };
  }
  if (/^\d+$/.test(s)) {
    return { ok:false, msg:'⚠️ Solicitante parece número (possível erro)' };
  }
  if (s.length < 2) {
    return { ok:false, msg:'⚠️ Solicitante muito curto' };
  }
  return { ok:true, msg:'' };
}
