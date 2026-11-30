// Tema claro/escuro e elevação da app bar.

// ═══════════════════════════════════════════════════════════
// TEMA E APP BAR
// ═══════════════════════════════════════════════════════════

/** Preferência do sistema, tolerante a ambientes sem matchMedia. */
function prefereEscuro() {
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

/** Alterna claro/escuro. Sem escolha salva, segue o sistema. */
function toggleTheme() {
  const raiz  = document.documentElement;
  const atual = raiz.getAttribute('data-theme');
  const escuroAgora = atual ? atual === 'dark' : prefereEscuro();
  const novo = escuroAgora ? 'light' : 'dark';
  raiz.setAttribute('data-theme', novo);
  try { localStorage.setItem('gms-theme', novo); } catch (e) { /* modo privado */ }
  syncThemeButton();
}

function syncThemeButton() {
  const btn = document.getElementById('themeToggle');
  if (!btn) return;
  const t = document.documentElement.getAttribute('data-theme');
  const escuro = t ? t === 'dark' : prefereEscuro();
  btn.textContent = escuro ? '☀️' : '🌙';
  btn.title = escuro ? 'Mudar para tema claro' : 'Mudar para tema escuro';
}

(function initTheme() {
  let salvo = null;
  try { salvo = localStorage.getItem('gms-theme'); } catch (e) { /* modo privado */ }
  if (salvo === 'dark' || salvo === 'light') document.documentElement.setAttribute('data-theme', salvo);
  syncThemeButton();
})();

// Data de hoje na barra do topo ("domingo, 29 de novembro de 2026"; no
// celular, "dom, 29/11"). Confere a cada minuto para virar à meia-noite —
// e, se a página ficar aberta de um dia para o outro, atualiza também o
// resumo do ciclo e os avisos, que dependem de "hoje".
let _hojeExibido = '';
function atualizarDataHoje() {
  const el = document.getElementById('hojeData');
  const d = new Date();
  const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  if (iso === _hojeExibido) return;
  const virouDia = _hojeExibido !== '';
  _hojeExibido = iso;
  if (el) {
    const longa = d.toLocaleDateString('pt-BR', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
    const curta = d.toLocaleDateString('pt-BR', { weekday:'short', day:'2-digit', month:'2-digit' }).replace('.', '');
    el.dateTime = iso;
    el.innerHTML = '<span class="hd-longa">' + longa + '</span><span class="hd-curta">' + curta + '</span>';
  }
  if (virouDia) {
    if (typeof atualizarResumoCiclo === 'function') atualizarResumoCiclo();
    if (typeof renderAvisos === 'function') renderAvisos();
  }
}
atualizarDataHoje();
setInterval(atualizarDataHoje, 60000);

// Elevação da app bar ao rolar, como manda o Material 3
document.addEventListener('DOMContentLoaded', () => {
  const bar = document.getElementById('appbar');
  if (!bar) return;
  const aoRolar = () => bar.classList.toggle('scrolled', window.scrollY > 4);
  window.addEventListener('scroll', aoRolar, { passive: true });
  aoRolar();
});

// Init sob rows on load so they're ready
document.addEventListener('DOMContentLoaded', () => { initSobRows(); });
