// Versão do sistema — fonte única. Aparece na barra do topo e no rodapé
// da ata. A cada mudança publicada, atualize aqui e no CHANGELOG.md
// (regras em docs/VERSIONAMENTO.md).
const APP_VERSAO = '1.11.1';
const APP_VERSAO_DATA = '2026-11-30';

document.addEventListener('DOMContentLoaded', () => {
  const el = document.getElementById('appVersao');
  if (el) {
    el.textContent = 'v' + APP_VERSAO;  // selo na barra do topo
    el.title = 'Versão ' + APP_VERSAO + ' de ' + APP_VERSAO_DATA.split('-').reverse().join('/');
  }
});
