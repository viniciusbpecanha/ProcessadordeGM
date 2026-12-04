# Manutenção

Tarefas recorrentes e onde mexer. Depois de qualquer mudança, abra o
`index.html`, carregue `exemplos/gms_exemplo.xml` e confira a prévia.

## 1. Atualizar a escala de sobreaviso

A escala do site é gerada das planilhas oficiais das equipes:

- **Escala de Sobreaviso – Aplicações** (aba "Nova Escala de 24hs");
- **Escala Infra** (aba "Infra 2026 construção").

**Para atualizar a escala do site** (gera uma nova versão):

```bash
python3 ferramentas/gerar_escala_embutida.py --aplicacoes "Escala de Sobreaviso - Aplicações.xlsx" --infra "Escala Infra.xlsx"
```

Pode passar só uma das duas; a outra fica como está. O script aplica a regra
de nomes (nome + um sobrenome, sem telefones) e reescreve
`assets/js/dados/escala-sobreaviso.js`. Confira o resultado, registre no
CHANGELOG e publique. **Não** adicione os arquivos xlsx ao repositório.

**Para usar uma planilha mais nova sem esperar a atualização do site:** envie-a
no painel "Escala de sobreaviso". Vale só no navegador de quem enviou.

O sistema reconhece as abas
pelo cabeçalho, então mudar o nome da aba (por exemplo, para 2027) não quebra a
leitura — desde que as colunas continuem com os mesmos títulos (`INÍCIO`, `FIM`,
`App`, `Citrix`, `AD`, coluna de Transferências; e `Início`, `Fim`, `Sobreaviso`).

Se for preciso montar uma escala à mão, use o formato simples:

| Data | Aplicação | Citrix | M365/AD | Infra | Transferência |
|---|---|---|---|---|---|
| 01/02/2027 | Nome | Nome | Nome | Nome | Aplicação |

- Uma linha por dia; a ordem das linhas não importa.
- Qualquer coluna de time pode ficar vazia (o dia aparece com `—`).
- Transferência: Aplicação, Citrix, M365/AD ou Infra.
- O nome precisa estar escrito igual nos dias da mesma semana; é ele que vai para
  `Transferência: Nome`.
- Modelo com nomes fictícios: `exemplos/escala_exemplo.csv`.
- **Não** versione a planilha real no repositório: ela tem dados da empresa.

## 2. Feriados e datas especiais

**Arquivo:** `assets/js/dados/feriados.js`. Não há lista anual para atualizar:

- **Datas fixas** (`FERIADOS_FIXOS`) valem todo ano — nacionais, estaduais
  (PB, MS) e municipais (Cataguases, João Pessoa, Campo Grande). Mexa só se uma
  lei mudar ou para incluir uma nova localidade: `{ dm:'MM-DD', nome, tipo,
  abrangencia, local, fonte }`.
- **Móveis** (`FERIADOS_MOVEIS`) — Carnaval, Quarta de Cinzas, Sexta-feira
  Santa, Corpus Christi — são calculados pela Páscoa de cada ano.
- **Dias ponte da empresa** (`PONTES_EMPRESA`) mudam todo ano: cadastre os do
  ano seguinte quando forem divulgados (`{ data:'AAAA-MM-DD', nome, detalhe }` —
  `detalhe` é opcional, ex.: `'até 13h'` ou `'sem expediente — compensação pelo banco de horas'`). O quadro
  de Avisos lembra quando o período exibido entra num ano sem pontes.

## 3a. Regras de responsável exclusivo

**Arquivo:** `assets/js/motores/regras-especiais.js`.

- **Login exclusivo** (GMs sempre só dele): acrescente o login, em maiúsculas,
  em `RESP_EXCLUSIVOS_LOGINS` — ex.: `['DANIEL.LINS', 'FULANO.TAL']`.
- **Assunto com time fixo** (como TNSNAMES): `REGRA_TNSNAMES` e `TIME_TNSNAMES`.
- A ordem das regras fica em `regraExclusiva()`; a primeira que se aplica decide.

## 3. Ajustar a classificação de times

**Arquivo:** `assets/js/motores/responsaveis.js`

| Para… | Mexa em |
|---|---|
| novo processo envolvido | `PROCESSO_TEAMS` — `[regex, 'Time', 'rótulo']` |
| novo sistema/tipo de sistema | `respFromSistema` |
| novo agrupamento | `AGRUPAMENTO_RULES` — `[regex, 'Time']` (texto em minúsculas, sem o número) |
| nova categoria | `CATEGORIA_RULES` |
| palavras do texto livre | `respFromDescricao` |
| **novo time** | `TEAM_ORDER` (ordem de exibição) e `TEAM_COLORS` (cor no gráfico); se o time precisar de seção no e-mail, `EMAIL_SECTIONS` em `exportacao/email.js` |

Os rótulos dos motivos precisam começar com `processo `, `sistema `, `tipo `,
`agrupamento `, `categoria ` ou `texto menciona` para serem agrupados
corretamente em "Por que cada time foi atribuído" (`SINAL_LABELS` em `ui/resultados.js`).

## 4. Escala fixa de execução

**Arquivo:** `assets/js/motores/escala-execucao.js` — tabela `ESCALA`.
Dias: `0`=domingo … `6`=sábado. Palavras-chave em minúsculas; são buscadas
como **palavra inteira** (com plural em "s") dentro do campo Sistemas.

## 5. Sistemas críticos / de alto risco

**Arquivo:** `assets/js/motores/observacoes-tecnicas.js` —
`CRITICAL_SYSTEMS` e `HIGH_RISK_SYSTEMS`. Limite de "janela longa" (10 h) e de
"horário comercial" (8h–18h) ficam em `computePreAprovacao`.

## 6. Novo layout de exportação do SIGMD

**Arquivo:** `assets/js/config/colunas.js` — acrescente o nome normalizado da
nova coluna em `COLUMN_ALIASES` do campo correspondente. Para ver o nome
normalizado, aplique a regra de `normKey` (minúsculas, sem acento, espaços → `_`).

## 7. Colunas da planilha

**Arquivo:** `assets/js/config/colunas.js` — `FINAL_COLS`.
`noExport: true` mostra só na prévia; `hidden: true` não mostra em lugar
nenhum. Larguras e alinhamentos ficam em `downloadResult` (`COL_W`, `CENTRO`).

## 8. Biblioteca de planilhas e fontes

Ficam no próprio repositório (`assets/vendor/xlsx-js-style/` e
`assets/fonts/`), sem CDN. Como atualizar a biblioteca: ver
[SEGURANCA.md](SEGURANCA.md#atualizar-a-biblioteca-de-planilhas).
