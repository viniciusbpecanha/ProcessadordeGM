// Ações da interface, ligadas por delegação de eventos.
//
// Nenhum elemento usa onclick/onchange no HTML: a política de segurança
// da página (Content-Security-Policy em index.html) proíbe scripts
// embutidos, o que bloqueia código injetado mesmo que algum texto de
// arquivo escape do tratamento. Cada botão declara data-acao="…" e o
// tratamento fica aqui.

const ACOES_CLIQUE = {
  'tema':              () => toggleTheme(),
  'reprocessar':       () => reprocessar(),
  'novo-arquivo':      () => resetApp(),
  'baixar-planilha':   () => downloadResult(),
  'baixar-ata':        () => downloadWord(),
  'email':             () => toggleEmailPanel(),
  'email-atualizar':   () => generateEmailPreview(),
  'email-add-turno':   () => addSobRow(),
  'email-baixar':      () => downloadEmailTxt(),
  'email-copiar':      el => copyEmail(el),
  'pos-baixar-eml':    () => baixarEmlPosReuniao(),
  'pos-copiar':        el => copiarEmailPosReuniao(el),
  'descartar-escala':  () => removerEscala(),
  'abrir-arquivo':     el => { const alvo = document.getElementById(el.dataset.alvo); if (alvo) alvo.click(); },
  'sitre-toggle':      el => toggleSitreTeam(el.dataset.time, el),
  'sob-remover':       el => removeSobRow(Number(el.dataset.i)),
  'ciclo-anterior':    () => moverCiclo(-1),
  'ciclo-atual':       () => irParaCicloAtual(),
  'ciclo-proximo':     () => moverCiclo(1),
  'ciclo-salvar-padrao':    () => salvarPadraoDaTela(),
  'ciclo-restaurar-padrao': () => restaurarPadraoCiclo(),
  'abrir-escala':      () => { const d = document.getElementById('dlgEscala'); if (d && !d.open) d.showModal(); },
  'fechar-dialogo':    el => el.closest('dialog')?.close(),
  'avisos-todos':      el => { el.closest('.side-card')?.classList.toggle('mostrar-todos'); el.textContent = el.closest('.side-card')?.classList.contains('mostrar-todos') ? 'Mostrar menos' : el.dataset.rotulo; },
};

document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-acao]');
  if (!el) return;
  const acao = ACOES_CLIQUE[el.dataset.acao];
  if (!acao) return;
  ev.preventDefault();      // links "#" não rolam a página
  ev.stopPropagation();     // botões dentro das áreas de envio não reabrem o seletor
  acao(el);
});

// Clique no fundo escurecido fecha a janela
document.addEventListener('click', ev => {
  if (ev.target.tagName === 'DIALOG') ev.target.close();
});

document.addEventListener('change', ev => {
  const el = ev.target;
  if (el.id === 'filtroSemana') { onFiltroSemanaChange(); return; }
  // Campos dos turnos de sobreaviso no painel de e-mail
  if (el.dataset && el.dataset.sobI !== undefined) {
    const linha = sobRowsData[Number(el.dataset.sobI)];
    if (linha) linha[el.dataset.sobCampo] = el.value;
  }
});
