# Histórico

## Origem

Sistema criado pelo dono deste repositório e publicado por Lucas Tamanaka em
`tamanakalucas/GMs` (GitHub Pages: <https://tamanakalucas.github.io/GMs/>),
como um único `index.html` (~3.100 linhas, ~190 KB) com CSS, JavaScript e a
escala de sobreaviso embutidos.

## Commits do repositório de origem

| Data | Mudança |
|---|---|
| 15/07/2026 | Upload inicial do `index.html` |
| 11/09/2026 | Suporte ao layout de grade do SIGMD e correção da inversão de datas |
| 11/09/2026 | Leitura do XML do SIGMD e classificação de responsáveis pelos campos estruturados |
| 11/09/2026 | Interface redesenhada em Material 3 Expressive |
| 11/09/2026 | Filtro opcional de GMs pela semana de referência |
| 11/09/2026 | Exportação da planilha com tipos reais e formatação sóbria |

## Histórico do Git reiniciado (30/11/2026)

Para excluir do repositório público as versões antigas que continham logos e
nome de empresa, o histórico de commits foi reiniciado na v1.11.1: a `main`
passou a ter um único commit com o estado atual. O que mudou em cada versão
continua registrado no [CHANGELOG.md](../CHANGELOG.md). As tags/releases
antigas criadas pela página de Releases do GitHub são excluídas por lá.

## Reorganização (nov/2026)

- `index.html` dividido em `assets/css/estilos.css` e 20 arquivos em `assets/js/`
  por responsabilidade (config, motores, dados, entrada, ui, exportação).
- Escala de sobreaviso passou de uma linha de 41 KB para um dia por linha (depois retirada do código; ver abaixo).
- **Sem mudança de lógica nesta etapa**: o código de cada função foi movido sem edição.
  Verificado carregando a versão original e a nova no Chromium com o mesmo
  arquivo de GMs e a mesma planilha de responsáveis: linhas processadas, todas
  as seções da tela, ata `.doc` e conteúdo das três abas do `.xlsx` idênticos.
- Documentação criada em `docs/` e arquivos de teste em `exemplos/`.

## Correções (nov/2026)

Todos os itens de [PROBLEMAS-CONHECIDOS.md](PROBLEMAS-CONHECIDOS.md), com
destaque para:

- **Escala de sobreaviso fora do código**: os nomes são dados da empresa; a
  escala passou a ser uma planilha enviada pelo usuário e guardada só no
  navegador dele (`entrada/planilha-escala.js`). O arquivo
  `dados/escala-sobreaviso.js` foi removido.
- Botão **E-mail** e seção de Transferências do e-mail funcionando.
- CSV com acentos corretos (UTF-8 com/sem BOM e Windows-1252).
- Contagem por time sem dividir "Time: Nome".
- Feriados de 2027 corrigidos; busca de sistemas por palavra inteira.

Verificado no Chromium com os arquivos de `exemplos/` (29 verificações, todas
corretas) e com a planilha da escala real, que gera a mesma grade de antes.
