# Processador de GMs

**Versão atual: 1.15.0** · [o que mudou em cada versão](CHANGELOG.md)

Ferramenta web para o **Comitê de Mudanças**: recebe a exportação de GMs
(Gestão de Mudanças) do **SIGMD** e devolve, em segundos, a pauta da semana
pronta — datas corrigidas, duração calculada, **times responsáveis
classificados automaticamente**, escala de sobreaviso aplicada e alertas
técnicos para cada GM. O resultado sai em planilha Excel, ata em Word e
texto de e-mail.

Tudo roda **no navegador**: nenhum dado de GM é enviado a servidor algum.
Não há build, banco de dados nem backend — é um site estático.

> Versão publicada originalmente em <https://tamanakalucas.github.io/GMs/>.

---

## Sumário

1. [O que o sistema faz](#o-que-o-sistema-faz)
2. [Como usar (passo a passo)](#como-usar-passo-a-passo)
3. [Entradas aceitas](#entradas-aceitas)
4. [Saídas geradas](#saídas-geradas)
5. [Estrutura do projeto](#estrutura-do-projeto)
6. [Como rodar localmente e publicar](#como-rodar-localmente-e-publicar)
7. [Documentação detalhada](#documentação-detalhada)

---

## O que o sistema faz

| Etapa | O que acontece |
|---|---|
| **Leitura** | Lê XML (UTF-16 do SIGMD), XLSX, XLS ou CSV. Reconhece os dois layouts do SIGMD (relatório detalhado e grade de GMs) por aliases de coluna. |
| **Limpeza** | Remove GMs **canceladas**; opcionalmente descarta GMs fora da semana de referência; tira o prefixo "GM" do número e ordena numericamente. |
| **Datas** | Corrige o bug do SIGMD que exporta **mês e dia invertidos**, com detecção automática por arquivo. Calcula a duração da janela (`Xh YYm`). |
| **Responsáveis** | Classifica cada GM entre 12 times (Aplicação, Transferência, BI, Sist.Terceiros, Citrix, Teccom, Infra, Cloud, Redes, Segurança, OT, Banco), registrando **o motivo** de cada atribuição. |
| **Sobreaviso** | A partir da **planilha da escala** enviada pelo usuário e da data de início da semana, monta a escala (Aplicação, Citrix, M365/AD, Infra) e identifica o time da Transferência; adiciona `Transferência: Nome` às GMs desse time. |
| **Observações técnicas** | Gera alertas em tópicos: janela longa, horário comercial, feriado/fim de semana, sistema crítico, fora da escala fixa de execução, deploy que passa da meia-noite, solicitante inválido, data implausível etc. |
| **Avisos** | Feriados do mês (nacionais, MG, PB, MS, Cataguases, João Pessoa, Campo Grande e pontes da empresa), validade da escala e alertas da semana. |
| **Exportação** | Planilha `.xlsx` (3 abas), ata `.doc` e texto de e-mail. |
| **Segurança** | Sem dependências externas, política de segurança do navegador, escape de todo texto de arquivo, limites de tamanho — ver [SEGURANCA.md](docs/SEGURANCA.md). |

## Como usar (passo a passo)

A tela tem duas colunas: à esquerda, **o que fazer** (enviar o arquivo e ver o
resultado); à direita, **o contexto da semana** (ciclo, avisos e sobreaviso). No
celular, a coluna do contexto vem logo abaixo.

1. **Arraste o arquivo de GMs** exportado do SIGMD no cartão principal (ou
   *Selecionar arquivo*). É a única etapa obrigatória.
2. *(Opcional)* Nos atalhos abaixo dele:
   - **Responsáveis** — planilha `Login`, `Nome Completo`, `Time`, para trocar
     logins por nomes na coluna Responsável;
   - **Atualizar escala** — só se houver planilha oficial mais nova que a escala
     que já vem no site.
3. **Confira o ciclo** na coluna da direita: ele já vem com o ciclo de hoje (terça
   09:30 → terça seguinte 07:00), com as datas, uma barra de progresso e as setas
   **‹ Hoje ›** para trocar de semana. Ajustes finos (reunião em outro dia,
   horários, novo padrão) ficam em **Ajustar ciclo**.
4. *(Opcional)* Ligue **"Só GMs deste ciclo"** se o arquivo trouxer outras semanas.
5. Veja os **Avisos**: o próximo feriado em destaque, alertas (escala perto do
   fim, GMs em feriado local) e as datas do período, com contagem regressiva.
6. O **Sobreaviso** mostra quem está em cada time no ciclo e o time da
   Transferência; **Ver escala completa** abre a grade dia a dia.
7. Revise métricas, gráfico, "Por que cada time foi atribuído" e a prévia
   (20 primeiras linhas; passe o mouse na coluna Responsável para ver os motivos).
   Os chips acima da tabela filtram por time.
8. Use a barra flutuante: **Baixar planilha**, **Ata (.doc)**, **E-mail**, **Reprocessar**
   (reaplica ciclo/escala/responsáveis sem reenviar o arquivo) ou **Novo arquivo**.

Arquivos de exemplo para testar estão em [`exemplos/`](exemplos/).

## Entradas aceitas

| Arquivo | Formatos | Campos obrigatórios |
|---|---|---|
| GMs (SIGMD) | `.xml`, `.xlsx`, `.xls`, `.csv` | Número da GM e Assunto (demais campos são opcionais, mas enriquecem a análise) |
| Escala de sobreaviso | `.xlsx`, `.xls`, `.csv` | As planilhas oficiais das equipes, lidas sem conversão: **Aplicações** (aba com `INÍCIO`, `FIM`, `App`, `Citrix`, `AD` e a coluna de Transferências) e **Infra** (aba com `Início`, `Fim`, `Sobreaviso`). Também aceita uma planilha simples com `Data`, `Aplicação`, `Citrix`, `M365/AD`, `Infra`, `Transferência` |
| Responsáveis | `.xlsx`, `.xls`, `.csv` | `Login` e `Nome Completo`; `Time` opcional |

CSV pode estar em UTF-8 (com ou sem BOM) ou no padrão do Excel em português (Windows-1252).

> **Dados da empresa:** a escala de sobreaviso já vem no site, com **apenas nome
> e um sobrenome** e sem telefones (política da empresa). As planilhas enviadas
> pela tela e a planilha de responsáveis ficam só no navegador de quem as envia.

A lista completa de colunas reconhecidas (e seus aliases) está em
[docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md#1-leitura-e-mapeamento-de-colunas).

## Saídas geradas

- **`<arquivo>_PROCESSADO_<data>.xlsx`**
  - Aba **GMs**: Número GM, Assunto, Resp. Técnico, Contato, Data Solicitação,
    Prev. Início, Prev. Fim, Duração, Situação, Categoria, Responsável, Sistemas,
    Observações Técnicas — com números e datas como tipos reais (ordenáveis) e autofiltro.
  - Aba **Sobreaviso**: escala da semana (time × dia).
  - Aba **Responsabilidades**: quantidade e % de GMs por time do Resp. Técnico,
    nomes dos analistas de cada time e um gráfico de barras ao lado.
- **`<arquivo>_ATA_<data>.doc`** — ata com a escala e um bloco por GM.
- **Texto de e-mail** — botão **E-mail** na barra flutuante: sobreavisos da semana + GMs agrupadas por time, para baixar em `.txt` ou copiar.
- **E-mail de programação (pós-reunião)** — depois da revisão dos times e da
  reunião de terça, envie a planilha revisada no quadro *Depois da reunião*: o
  sistema monta o e-mail "Programação de GMs: …" com sobreaviso enxuto, resumo
  por time, pontos de atenção, GMs agrupadas por dia, canceladas à parte (em
  vermelho) e a planilha anexada, como rascunho do Outlook (`.eml`) ou para
  copiar e colar.

## Estrutura do projeto

```
index.html                         página (marcação apenas)
assets/
  css/estilos.css                  identidade visual própria e neutra (claro/escuro)
  img/                             símbolo do aplicativo e ícones (SVG)
  fonts/                           DM Sans e DM Mono (servidas pelo próprio site)
  vendor/xlsx-js-style/            biblioteca de planilhas (cópia local, sem CDN)
  js/                              carregados em ordem pelo index.html
    util/texto.js                  busca por palavra inteira, times do campo Responsável
    config/colunas.js              colunas de saída, aliases do SIGMD, resolvedor
    motores/                       regras de negócio, sem interface
      responsaveis.js              classificação de times + motivos
      observacoes-tecnicas.js      alertas por GM
      datas.js                     correção mês/dia, semana, duração
      escala-execucao.js           dias permitidos por sistema
      calendario.js                feriado / fim de semana
      solicitante.js               crivo de login do solicitante
    dados/feriados.js              feriados nacionais 2025–2027 (manutenção anual)
    dados/escala-sobreaviso.js     escala embutida (gerada pelo script em ferramentas/)
    sobreaviso.js                  grade da escala + "Transferência: Nome"
    processamento.js               pipeline principal (processRows)
    entrada/                       leitura do arquivo de GMs e das planilhas de escala e de responsáveis
    ui/                            telas de resultado, status, tema
    exportacao/                    xlsx, ata Word, e-mail
ferramentas/gerar_escala_embutida.py  gera a escala embutida a partir das planilhas oficiais
ferramentas/nova_versao.py            marca uma nova versão (versao.js, README, ?v= no index.html)
docs/                              documentação detalhada
exemplos/                          arquivos de teste
```

## Como rodar localmente e publicar

- **Local:** abra o `index.html` no navegador (duplo clique). Não precisa de
  internet: biblioteca de planilhas e fontes estão no próprio repositório.
- **GitHub Pages:** *Settings → Pages → Deploy from a branch → `main` / root*.
  O site fica em `https://<usuario>.github.io/<repositorio>/`.

## Documentação detalhada

| Documento | Conteúdo |
|---|---|
| [docs/ARQUITETURA.md](docs/ARQUITETURA.md) | Fluxo de dados, módulos, estado global, ordem de carregamento |
| [docs/REGRAS-DE-NEGOCIO.md](docs/REGRAS-DE-NEGOCIO.md) | Todas as regras: colunas, datas, responsáveis, sobreaviso, observações, exportações |
| [docs/MANUTENCAO.md](docs/MANUTENCAO.md) | Como atualizar escala, feriados, regras de time e escala de execução |
| [docs/PROBLEMAS-CONHECIDOS.md](docs/PROBLEMAS-CONHECIDOS.md) | Problemas encontrados na análise e como foram resolvidos |
| [docs/HISTORICO.md](docs/HISTORICO.md) | Origem do projeto e mudanças |
| [docs/SEGURANCA.md](docs/SEGURANCA.md) | Camadas de segurança aplicadas e o roteiro do que depende da TI |
| [docs/IDENTIDADE-VISUAL.md](docs/IDENTIDADE-VISUAL.md) | Cores, fonte, símbolo e ícones do sistema (identidade própria, sem marca de empresa) |
| [docs/VERSIONAMENTO.md](docs/VERSIONAMENTO.md) | Como as versões são numeradas e publicadas |
| [CHANGELOG.md](CHANGELOG.md) | O que mudou em cada versão |
