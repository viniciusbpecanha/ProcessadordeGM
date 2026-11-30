# Instruções para o Claude neste repositório

Processador de GMs — site estático em JavaScript puro, publicado pelo GitHub
Pages a partir da branch `main`. Visão geral no `README.md`; regras de negócio
em `docs/REGRAS-DE-NEGOCIO.md`; arquitetura em `docs/ARQUITETURA.md`.

## Versionamento (obrigatório)

Todo pedido que altere o comportamento do sistema termina numa **nova versão
numerada**, seguindo `docs/VERSIONAMENTO.md`:

1. Escolher o número (correção / novidade / mudança que quebra o uso).
2. Rodar `python3 ferramentas/nova_versao.py X.Y.Z` (atualiza `versao.js`, o
   README e o `?v=` de todos os arquivos no `index.html`, que evita o navegador
   misturar arquivos de versões diferentes pelo cache). Arquivo novo de
   `assets/` incluído no `index.html` precisa ter o `?v=` também.
3. Registrar no topo do `CHANGELOG.md`, em português, para quem usa o sistema.
4. Commit com a mensagem começando por `vX.Y.Z: `, tag anotada `vX.Y.Z`, e push
   com `--follow-tags`.
5. Dizer ao usuário qual versão foi gerada e o que entrou nela. Se o push da
   tag for recusado pelo ambiente, avisar e passar ao usuário o caminho pela
   página de Releases do GitHub (descrito em `docs/VERSIONAMENTO.md`).

Mudanças só em documentação não geram versão.

## Sem marca de empresa

Não usar logo, nome, cores, ícones ou qualquer elemento visual de marca de
empresa no site, nas exportações ou na documentação (pedido do dono do sistema
em 30/11/2026, por orientação da área de segurança). A identidade é própria e
neutra — ver `docs/IDENTIDADE-VISUAL.md`. Nomes de sistemas que aparecem nos
dados das GMs não entram em regras ou exemplos se contiverem o nome da empresa.

## Dados da empresa

- A escala de sobreaviso **pode** ficar no site (`assets/js/dados/escala-sobreaviso.js`),
  decisão do dono do sistema em 28/11/2026, desde que tenha **apenas nome e um
  sobrenome** e **nenhum telefone** ou outro dado pessoal. Esse arquivo é gerado
  por `ferramentas/gerar_escala_embutida.py`, que aplica a regra; não edite à mão.
- Nunca versionar as planilhas originais (xlsx) da escala, nem a planilha de
  responsáveis real.
- Arquivos de exemplo usam nomes fictícios.
- Antes de publicar, confira que nenhum nome passou de nome + sobrenome
  (exceção: sobrenome composto como "Sant Ana").

## Antes de publicar

Abrir o `index.html` no navegador com `exemplos/gms_exemplo.xml`,
`exemplos/responsaveis_exemplo.csv` e `exemplos/escala_exemplo.csv` e conferir
prévia, planilha, ata e e-mail, e o quadro de avisos. Biblioteca e fontes são
locais (`assets/vendor`, `assets/fonts`): o site não acessa a internet.

## Segurança (ver `docs/SEGURANCA.md`)

- Nunca use `onclick=`/`onchange=` nem `<script>` embutido: a CSP do
  `index.html` bloqueia. Acrescente a ação em `assets/js/ui/acoes.js` e use
  `data-acao="..."`.
- Nada de scripts, fontes ou estilos de outros domínios (CDN, Google Fonts).
- Todo texto vindo de arquivo inserido com `innerHTML` passa por `esc()`.
- Confira no navegador que não há violação da CSP (evento
  `securitypolicyviolation`) antes de publicar.

Ao mudar regras, atualizar também a documentação correspondente em `docs/`.
