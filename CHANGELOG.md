# Histórico de versões

Todas as mudanças publicadas, da mais recente para a mais antiga.
Numeração explicada em [docs/VERSIONAMENTO.md](docs/VERSIONAMENTO.md).

## [1.11.1] — 30/11/2026

### Correções
- Retirada a última referência a marca do grupo (palavra-chave de um produto do grupo na
  seção DEV do e-mail).

## [1.11.0] — 30/11/2026

### Mudanças
- **Sem marca de empresa**: saíram logos, nome, cores institucionais, as formas
  curvas e os ícones da apresentação corporativa, do site, da ata e da planilha.
- **Identidade própria e neutra**: símbolo do aplicativo ("M"), ícones de traço
  simples em SVG, paleta índigo/cinza-ardósia nos temas claro e escuro.
- O rodapé fixo com o logo foi retirado; a página fica mais limpa.

## [1.10.0] — 30/11/2026

Ajustes a partir da análise da planilha gerada no ciclo de 01/12 a 08/12.

### Mudanças
- **Transferência Automática**: a transferência pelo SITRE é automática e só
  existe quando o campo Sistemas tem sistema de código começando com **SI** ou
  **SE** (SICOC, SECOCECR…). Aparece uma única vez, como "Transferência
  Automática", sem nome de analista. Deixou de ser inferida por tipo de
  sistema, pelo processo "Transf. Versão", pela palavra "sobreaviso" ou pela
  escala — o que gerava "Transferência" repetida e em GMs que não a têm
  (como RM TOTVS).
- **Aba Responsabilidades**: cada GM conta uma vez, pelo **time de quem abriu
  a GM** (planilha de logins), com a lista de logins; logins fora da planilha
  aparecem agrupados. A coluna Responsável continua com a responsabilidade
  compartilhada da execução.

### Correções
- Escala de execução: a regra específica de um sistema prevalece sobre as
  genéricas (RM TOTVS na quinta não é mais sinalizado como "deveria ser
  terça"); a mensagem cita o termo que realmente casou.
- Coluna Sistemas sem os caracteres "_x000D_" (quebras de linha do Windows
  vindas do SIGMD).

## [1.9.0] — 29/11/2026

### Mudanças
- A barra do topo fica só com a **data de hoje e a versão**: a etiqueta do ciclo
  saiu, porque repetia o que o painel "Ciclo de GMs" já mostra.
- No celular a data volta a aparecer (abreviada, "Dom, 29/11"); a versão sai
  apenas em telas muito estreitas.

## [1.8.0] — 29/11/2026

### Mudanças
- **Data de hoje na barra do topo** ("Domingo, 29 de novembro de 2026"; em telas
  menores, "Dom, 29/11"). Vira sozinha à meia-noite, atualizando também o
  progresso do ciclo e a contagem dos avisos se a página ficar aberta.

## [1.7.0] — 29/11/2026

### Mudanças
- **Página redesenhada, mais limpa:**
  - o **envio do arquivo de GMs** vem primeiro, sem rolar; responsáveis e
    atualização da escala viram dois atalhos compactos logo abaixo;
  - **coluna lateral fixa** com o contexto da semana: ciclo, avisos e
    sobreaviso (no celular, logo abaixo do envio);
  - **ciclo** com as datas em destaque, barra de progresso ("dia 6 de 7 ·
    faltam 2 dias"), setas ‹ Hoje › e os ajustes recolhidos em "Ajustar ciclo";
    etiqueta do ciclo na barra do topo;
  - **avisos** visuais: próximo feriado em destaque com contagem regressiva,
    alertas compactos e cartões de data ("em 9 dias"), com as 4 próximas
    visíveis e o resto em "Ver todas as datas";
  - **sobreaviso** resumido por time, com o time da Transferência; a grade
    completa abre numa janela.

## [1.6.0] — 29/11/2026

### Mudanças
- A **semana de referência segue o ciclo do Comitê de Mudanças**: da reunião de
  terça, 09:30, até a terça seguinte, antes das 07:00. Ao abrir a página, o
  ciclo de hoje já vem preenchido (ex.: domingo 29/11 → 24/11 09:30 a 01/12
  07:00).
- Botões **◀ Anterior · Ciclo atual · Próximo ▶** para trocar de ciclo.
- **Semana especial**: mudar a data de início (reunião adiada) leva o fim para o
  próximo início de ciclo; os horários também podem ser ajustados.
- **Reunião em outro dia?**: permite mudar de vez o dia e os horários padrão
  (guardados no navegador) e voltar para terça quando quiser.
- O filtro "Processar apenas GMs desta semana" passa a considerar os horários
  do ciclo (terça antes das 09:30 fica no ciclo anterior; terça até 07:00
  ainda conta no ciclo que termina).
- Escala na planilha e na ata na ordem do ciclo (terça → segunda); período do
  e-mail preenchido pelo ciclo; analista da Transferência buscado pela data da
  GM.

## [1.5.0] — 29/11/2026

### Mudanças
- **24/12 e 31/12 de 2026 sem expediente**: cadastrados como dias ponte da
  empresa, com compensação pelo banco de horas. Aparecem assim no quadro de
  avisos e nas observações técnicas das GMs marcadas para essas datas.
- O quadro de avisos mostra **uma linha por data**: quando o dia é ao mesmo
  tempo feriado/ponto facultativo e ponte da empresa, as etiquetas aparecem
  juntas, com o detalhe da ponte.

## [1.4.1] — 28/11/2026

### Correções
- O quadro de avisos ficava **vazio** quando o navegador misturava arquivos da
  versão nova com arquivos antigos guardados em cache. Agora todos os arquivos
  do site levam o número da versão no endereço, forçando o navegador a baixar
  os novos a cada atualização; se algo ainda falhar, o quadro avisa para
  recarregar a página (Ctrl+F5) em vez de ficar em branco.
- O quadro de avisos passa a seguir a **semana de referência**: ao escolher uma
  semana de dezembro, mostra os feriados de dezembro. Feriados que já passaram
  ficam esmaecidos. Atualiza também enquanto a data é digitada.
- Aniversário de Cataguases corrigido para **07/07**.

## [1.4.0] — 28/11/2026

### Mudanças
- **Quadro de avisos** na tela inicial:
  - feriados do mês — e do mês seguinte a partir do dia 20 — nacionais,
    de MG, PB e MS, de Cataguases, João Pessoa e Campo Grande, e dias ponte
    da empresa, com destaque para os da semana de referência;
  - aviso quando a escala de Aplicações ou de Infra está perto de acabar
    (45 dias) ou acabou, e quando a semana não tem escala;
  - quantas GMs processadas caem em feriado local ou dia ponte.
- GMs em feriado estadual, municipal ou dia ponte ganham um tópico próprio nas
  observações técnicas, citando o local.
- Feriados móveis calculados pela Páscoa: não há mais lista anual para manter.
  Quarta-feira de Cinzas passa a ser sinalizada; Sábado e Domingo de Páscoa
  deixam de contar como feriado (seguem como fim de semana).
- Pontos facultativos (Carnaval, Corpus Christi, 24/12 e 31/12) aparecem
  identificados como tal.

### Segurança
- Corrigida falha em que um texto de GM com aspas podia executar código na prévia.
- Política de segurança do navegador (CSP): só conteúdo do próprio site.
- Biblioteca de planilhas e fontes servidas pelo próprio site: nenhum acesso a
  CDN ou ao Google; o site funciona sem internet.
- Limite de tamanho: GMs até 25 MB; escala e responsáveis até 10 MB.
- Planilhas de escala enviadas pela tela ficam guardadas por até 30 dias.
- Roteiro de proteção do repositório e opções de hospedagem com login em
  `docs/SEGURANCA.md`.

## [1.3.0] — 28/11/2026

### Mudanças
- A escala de sobreaviso **volta a vir no próprio site**, gerada das planilhas
  oficiais de Aplicações e Infra (Aplicações até 08/01/2027, Infra até
  31/01/2027). Não é mais preciso enviar planilha para usar o sistema.
- Por política da empresa, a escala mostra **apenas nome e um sobrenome**, sem
  telefones. A regra vale também para planilhas enviadas pela tela.
- O envio de planilhas pela tela passa a ser opcional: serve para usar uma
  versão mais nova antes de o site ser atualizado, e pode ser descartado.
- Script `ferramentas/gerar_escala_embutida.py` para atualizar a escala do site.

## [1.2.0] — 28/11/2026

### Mudanças
- A escala de sobreaviso agora é lida **direto das planilhas oficiais** das
  equipes, sem conversão:
  - **Aplicações** (aba "Nova Escala de 24hs"): analistas de Aplicação, Citrix e
    M365/AD e o time responsável pela Transferência;
  - **Infra** (aba "Infra 2026 construção"): analista de sobreaviso de Infra.
- As duas planilhas podem ser enviadas juntas ou uma de cada vez; uma completa
  a outra. O painel mostra o período coberto por cada uma.
- A planilha simples (Data, Aplicação, Citrix, M365/AD, Infra, Transferência)
  continua aceita.

## [1.1.0] — 27/11/2026

### Mudanças
- Identidade visual corporativa aplicada (logo, cores, ícones e elementos
  gráficos). *Removida na 1.11.0 a pedido; ver aquela versão.*
- Fonte DM Sans em todo o sistema.
- Versão exibida como selo na barra do topo.

## [1.0.0] — 27/11/2026

Primeira versão neste repositório, a partir do sistema publicado em
`tamanakalucas/GMs`.

### Organização
- Código dividido em módulos (`assets/css`, `assets/js/*`) e documentado em `docs/`.
- Arquivos de teste em `exemplos/`.
- Versão exibida na barra do topo e no rodapé da ata.

### Mudanças
- Escala de sobreaviso deixou de ficar no código: agora é uma planilha
  enviada pelo usuário e guardada só no navegador dele (dados da empresa).
- Botão **E-mail** na barra flutuante.

### Correções
- Seção de Transferências do e-mail passa a receber GMs; seção OT não pega
  nomes como "Otávio".
- Feriados de 2027: Corpus Christi em 27/05; Páscoa em 27–28/03.
- CSV com acentos corretos (UTF-8 com ou sem BOM e Windows-1252).
- Gráfico, filtro e aba Responsabilidades contam "Time: Nome" como o time.
- Sistemas da escala de execução e da lista de risco buscados por palavra inteira.
- Resquícios do visual antigo e código sem uso removidos.
