// Helpers de exibição: pílulas de situação/responsável e escape de HTML.

// ═══════════════════════════════════════════════════════════════════
// STATUS HELPERS
// ═══════════════════════════════════════════════════════════════════
const isCancelled = s => /cancelad/i.test(s||'');
function pillFor(s) {
  if (!s) return `<span class="pill pill-amber">—</span>`;
  if (/comit[êe]/i.test(s)||/aprovac/i.test(s)) return `<span class="pill pill-green">✓ Comitê</span>`;
  if (isCancelled(s)) return `<span class="pill pill-red">✗ Cancelada</span>`;
  return `<span class="pill pill-amber">${esc(s)}</span>`;
}
function pillResp(s) {
  if (!s || s==='—') return `<span class="pill pill-amber">—</span>`;
  return s.includes('+')
    ? `<span class="pill pill-purple">${esc(s)}</span>`
    : `<span class="pill pill-blue">${esc(s)}</span>`;
}
function esc(s) {
  // Aspas também: o resultado vai para atributos (title="…", data-team="…")
  // e um texto de GM com " poderia fechar o atributo e injetar outro.
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}
