# Regras de negócio

Descrição de **tudo** o que o sistema decide sobre uma GM, na ordem em que
acontece. Cada seção indica o arquivo onde a regra mora.

---

## 0. Ciclo de GMs (semana de referência)

`ui/ciclo.js`

O Comitê de Gestão de Mudanças se reúne às **terças, 09:30**; as GMs aprovadas
podem ser executadas do fim da reunião até a **terça seguinte, antes das 07:00**.

| Situação | Ciclo |
|---|---|
| Ao abrir a página | O ciclo que contém hoje: começa no dia da reunião mais recente (o próprio dia, se for terça). Ex.: domingo 29/11/2026 → terça 24/11 09:30 a terça 01/12 07:00 |
| ◀ Anterior / Próximo ▶ | Volta ou avança uma semana; *Ciclo atual* volta para hoje |
| Reunião em outro dia **só nesta semana** | Mudar a data de início; o fim vai para o próximo início padrão com pelo menos 4 dias de distância (reunião na quarta → até a terça seguinte). Aparece "semana especial". Horários editáveis |
| Reunião mudou **de vez** | "Reunião em outro dia?" → dia e horários padrão, guardados no navegador; "Voltar para terça" restaura |

O ciclo define: a grade da escala (7 dias a partir do início, na ordem do
ciclo), o time que faz transferências manuais (GMEs) na semana, o mês esperado
na correção de datas, os avisos e o filtro de GMs. Planilha, ata e e-mail
mostram o ciclo com os horários.

## 1. Leitura e mapeamento de colunas

`entrada/leitura-arquivo.js`, `config/colunas.js`

### 1.1 Formatos

- **XML do SIGMD**: vem em **UTF-16LE com BOM** e declaração `encoding="UTF-16LE"`,
  que o `DOMParser` rejeita. O sistema decodifica pelo BOM (`decodeTextBuffer`),
  remove a declaração e lê cada filho da raiz como uma GM e cada neto como um campo.
  Campos repetidos são concatenados com `, `.
- **XLSX/XLS/CSV**: lidos pelo SheetJS; usa-se só a **primeira aba**. CSV é
  decodificado antes (BOM → UTF-8 → Windows-1252) para não quebrar acentos.
- O tipo é detectado pela extensão **ou** pelo conteúdo (começa com `<`).

### 1.2 Normalização de cabeçalho

`normKey`: minúsculas → remove acentos → espaços viram `_` → remove o resto.
Ex.: `"Nº Mudança"` → `n_mudanca`; `"Previsão Implantação Início"` → `previsao_implantacao_inicio`.

### 1.3 Campos canônicos e aliases

O nome canônico é tentado primeiro; os aliases cobrem o layout **Grade de GMs**
(códigos internos do banco).

| Campo canônico | Aliases aceitos |
|---|---|
| `n_mudanca` **(obrigatório)** | numslc_mud, numero_gm, num_gm, numero_da_mudanca, num_mudanca |
| `assunto` **(obrigatório)** | solicitacao_mudanca_assunto, dscast, assunto_da_mudanca, titulo |
| `descricao` | dscmud, dscdet, descricao_da_mudanca, detalhamento |
| `solicitante` | sglusu_slc, login_solicitante, usuario_solicitante |
| `responsavel_tecnico` | sglusu_res, sglusu_tec, login_responsavel |
| `contato_responsavel_tecnico` | numram_slc, ramal, telefone, contato |
| `data_solicitacao` | dthslc, data_da_solicitacao, dt_solicitacao |
| `previsao_implantacao_inicio` | dthpvs_ipl, dthini_ipl, previsao_de_implantacao, dt_previsao_implantacao |
| `previsao_implantacao_fim` | dthfim_ipl, dthpvs_fim, fim_da_implantacao |
| `situacao` | dscsit_slc, descricao_situacao, status |
| `categoria` | dsccat, categoria_da_mudanca, tipo |
| `sistemas` | dscsis, sistema, sistemas_impactados |
| `agrupamento` | dscagr, grupo, agrupamento_da_mudanca |
| `demandas` | dscdmd, demanda, tipo_de_demanda |
| `duracao_prevista` | durpvs, duracao, tempo_previsto |
| `prioridade` | codpri, dscpri, criticidade |
| `responsavel_por_execucao` | sglusu_exe, login_executor, executor |
| `processos_envolvidos` | *(sem alias)* |

Se faltar Número da GM ou Assunto, o processamento é abortado com a mensagem
"Layout não reconhecido", listando os campos encontrados.

### 1.4 Ajustes por linha

- **Categoria na grade de GMs**: se `categoria` estiver vazia, junta os valores de
  `tooltip_img_1` … `tooltip_img_10` como `"Cat1 + Cat2"`.
- **Sem descrição**: o assunto vira o texto de apoio (`_textoFallback`) para o
  motor de responsáveis e para reconhecer sistemas nas observações.
- **Número da GM**: remove o prefixo `GM`, `GM:`, `GM-` etc.; guarda também como número.

### 1.5 Login de referência da GM

A coluna **`responsavel_tecnico`** é o login de referência em todo o sistema:
coluna Resp. Técnico (tela e planilha), "Área: Nome" na coluna Responsável,
regras exclusivas do comitê e aba Responsabilidades. O `responsavel_por_execucao`
só entra se ela vier vazia. A coluna `solicitante` serve apenas à observação
"Solicitante vazio ou inválido".

### 1.6 Colunas de saída

| Coluna | Prévia | Planilha |
|---|:-:|:-:|
| Número GM, Assunto, Resp. Técnico, Contato, Data Solicitação, Prev. Início, Prev. Fim, Duração, Situação, Categoria, Responsável, Sistemas, Observações Técnicas | ✔ | ✔ |
| Descrição, Solicitante, Demanda, Agrupamento | ✔ | ✘ |

---

## 2. Filtros

`processamento.js`

1. **Canceladas** — situação contendo `cancelad` é descartada e contada em "Canceladas".
2. **Fora do ciclo** — compara o **instante** de início da GM com o ciclo de
   GMs (`dentroDaSemana`): entra quem começa a partir de *início às hora de
   início* e antes de *fim às hora de fim* — no padrão, de terça 09:30 até antes
   da terça seguinte 07:00. GMs sem data, ou sem ciclo informado, **passam**.
   - Switch desligado (padrão): mantém e mostra aviso laranja com a contagem.
   - Switch ligado: descarta e informa quantas.
3. **Ordenação** — crescente por número; não numéricas vão para o fim em ordem alfabética.

---

## 3. Datas

`motores/datas.js`

### 3.1 O problema

Parte das exportações do SIGMD grava datas com **mês e dia trocados**
(10/04 vira 04/10). Outras (a grade, colunas `dthslc`/`dthpvs_ipl`) vêm corretas.

### 3.2 Decisão por data (`_resolveDayMonth`), em ordem de prioridade

1. Se um dos valores é **> 12**, só ele pode ser o dia → usa-o como dia.
2. Se o **arquivo inteiro** provou não estar invertido → mantém.
3. Se há **semana de referência**: o valor igual ao mês da semana é o mês.
4. Senão → **inverte** (comportamento legado do SIGMD).

### 3.3 Detecção por arquivo (`detectDateSwap`)

Se uma exportação estivesse sempre invertida, o "dia" gravado nunca passaria
de 12. Logo, **3 ou mais** datas com dia > 12 provam que o arquivo **não** está
invertido (`_swapDetected = false`). Com menos evidência fica indeterminado.

### 3.4 Formatos de data aceitos

- Serial do Excel (número) · objeto `Date` · texto `AAAA-MM-DD HH:MM` (ou com `T`)
  · texto `DD/MM/AAAA HH:MM` (já correto, sem troca).

### 3.5 Saídas

- Exibição: `DD/MM/AAAA HH:MM`.
- **Duração** = fim − início, em `Xh` ou `Xh YYm`; `—` se faltar data ou for ≤ 0.

---

## 4. Motor de responsáveis

`motores/responsaveis.js` — `computeResponsavelDetalhado(row)`

Times possíveis, na ordem de exibição:
**Aplicação, Transferência Automática, Dados, Sist.Terceiros, Citrix, Teccom, Infra, Cloud,
Redes, Segurança, OT, Banco.** O resultado é `"Time1 + Time2"` (ou `—`), e
**cada time guarda o motivo** (visível no tooltip da prévia e na seção
"Por que cada time foi atribuído").

Os sinais são avaliados do mais confiável ao menos:

### 4.1 Processos envolvidos (`processos_envolvidos`)

| Texto contém | Time |
|---|---|
| `script bd` / `script de banco` | Banco |
| `citrix` | Citrix |
| `devops` / `pipeline` | Aplicação |

### 4.2 Sistemas (`sistemas`)

O campo vem como `Principal: SIAGO - 14.000.0025 (Aplicação Cliente/Servidor), Afetado: …`
e é interpretado por `parseSistemas` (papel, nome, código, tipo).

**Sistemas SI/SE ficam de fora destas regras**: são atualizados pela
Transferência Automática (4.7) e não envolvem o time de Aplicação. As regras
abaixo olham só os demais sistemas da GM — Aplicação entra se algum deles
pedir (ex.: SICPG + MSGBA "Serviço do Windows" → Aplicação; SICON sozinho → não).

| Condição | Times |
|---|---|
| palavra `bi` | Dados |
| `sofarfat` | Aplicação |
| `api atendimento`, `aplicação web`, `web service` | Aplicação |
| `serviço do windows` (sem sofarfat) | Aplicação |
| `aplicação cliente/servidor` | Aplicação |
| `aplicativos de terceiros/outros` (e não BI) | Sist.Terceiros |
| `rm totvs` | Aplicação + Citrix + Banco |
| palavra `sgm` | Aplicação + Citrix + Banco + Teccom |

A Transferência **não** é inferida por tipo de sistema nem por processo — ver 4.7.

### 4.3 Agrupamento (`agrupamento`, prefixo numérico ignorado)

| Agrupamento | Time |
|---|---|
| físicas/telecom, testes de contingência, configurações lógicas telecom | Redes |
| ajustes ambientes cloud | Cloud |
| ajustes ambientes físicos, HW/virtualização/backup | Infra |
| ajustes de configurações de SW e aplicações, ambiente call center | Aplicação |
| ajustes ambientes de segurança, atualização de patchs | Segurança |
| ajustes ambientes OT e ADMS | OT |
| ajustes de configurações de banco de dados | Banco |

### 4.4 Categoria — só se 4.1–4.3 não classificaram

| Categoria contém | Time |
|---|---|
| telecom / telefonia / redes | Redes |
| banco de dados | Banco |
| citrix | Citrix |
| seguran | Segurança |
| cloud | Cloud |
| infraestrutura | Infra |
| sistema | Aplicação |

`"6 - SISTEMA (INFRAESTRUTURA)"` casa duas regras → Aplicação + Infra (intencional).

### 4.5 Texto livre — só se nada acima classificou

Usa a descrição (ou o assunto, na falta dela):

| Texto menciona | Time |
|---|---|
| tabela, procedure, proc, etl, dw, datawarehouse, banco de dados, schema, trigger, view | Banco |
| switch, roteador, fibra, telecom, rede, vlan, acl | Redes |
| vulnerabilidade, firewall, certificado ssl | Segurança |
| (nenhum acima) aplicação, rotina, serviço, api, sistema | Aplicação |

> Categoria e texto livre ficam por último de propósito: como reforço, palavras
> soltas geravam falsos positivos (um teste de links "SDWAN" não é GM de banco).

### 4.6 Enriquecimento com a planilha de responsáveis

`entrada/planilha-responsaveis.js`

- Colunas aceitas: login = `Login`/`Usuario`/`User`/`Matricula`; nome =
  `Nome Completo`/`Nome`; time = `Time`/`Equipe`/`Area`/`Squad`.
- Busca o login da coluna **`responsavel_tecnico`** (o mesmo da coluna Resp. Técnico;
  o `responsavel_por_execucao` só entra se ela vier vazia). O solicitante não é usado.
- Achou → acrescenta `"Time: Nome"` ao Responsável e remove o segmento que era só
  o nome desse time (ex.: `Aplicação + Redes` + Maria/Aplicação →
  `Redes + Aplicação: Maria Souza`).
- Não achou (e há planilha carregada) → o login aparece em laranja com ⚠ na prévia.

### 4.7 Transferência Automática (`sistemasViaSitre`)

A transferência de sistemas pelo SITRE é **automática**. Ela só é necessária
quando o campo **Sistemas** da GM tem um sistema de código começando com **SI**
ou **SE** (ex.: SICOC, SIFAR, SECOCECR, SECAI). Nesse caso entra
`Transferência Automática` no Responsável — **uma vez só**, mesmo com vários
sistemas SI/SE, e **sem nome de analista**. Qualquer outra GM não tem
transferência.

| Situação | Transferência? |
|---|---|
| `SICOC - 13.000.0020 (Aplicação Cliente/Servidor)`, `SECAI … (Serviço do Windows)` | Sim (uma) — e sem Aplicação, se não houver outro sistema |
| `RM TOTVS`, `FLUIG`, `PROTON` (terceiros) | Não |
| `SITE XYZ (Aplicação Web)` — nome de mais de uma palavra: é um site | Não |
| `SIGODPDA` com tipo "Aplicativos de Terceiros/Outros" (terceiro não passa pelo SITRE) | Não |
| Processo "Transf. Versão", tipo de sistema ou a palavra "sobreaviso" no texto | Não (deixaram de contar) |

A escala de sobreaviso continua mostrando o time que faz transferências manuais
na semana (GMEs), só como informação.

### 4.8 Múltiplos responsáveis

Se o Responsável final citar mais de um **time distinto** (`Redes: Rafael`
conta como Redes), entra a observação "Possui múltiplos responsáveis". A
Transferência Automática não conta (é automática, sem pessoa a alocar).

### 4.9 Regras de responsável exclusivo (`motores/regras-especiais.js`)

Definidas pelo comitê. Valem **depois** da classificação acima e a substituem:
o responsável fica com uma só pessoa ou time; se for preciso envolver mais
alguém, isso é pedido na reunião de terça. A primeira que se aplicar decide.

| Ordem | Quando | Responsável |
|---|---|---|
| 1 | Resp. técnico na lista de **logins exclusivos** (hoje: `DANIEL.LINS`) | Só ele ("Time: Nome") |
| 2 | Assunto "**Distribuição do arquivo TNSNAMES**" | `Infraestrutura` (a pessoa é alocada na reunião) |
| 3 | Categoria com **TELECOM** | Só o resp. técnico ("Time: Nome"); sem o login na planilha de logins, `Redes` |
| 4 | Resp. técnico do **time Citrix** (planilha de logins) | Só ele ("Citrix: Nome") |

"Resp. técnico" é o login da coluna Resp. Técnico (ou o responsável pela
execução, se a coluna vier vazia). O motivo aparece no painel "Por que cada
time foi atribuído" como **regra especial do comitê**.

---

### 4.10 Escala do time de Aplicação por tipo de GM (`motores/escala-aplicacao.js`)

Alguns tipos de GM do time de Aplicação têm analista definido pelo **dia em que
a GM será executada** (data de Prev. Início). A regra roda depois das regras
exclusivas (4.9) e só quando nenhuma delas decidiu o responsável.

**Sensedia (API Gateway)** — GM que cita "Sensedia" no assunto, descrição,
sistemas, agrupamento ou processos envolvidos:

| Dia da execução | Analista |
|---|---|
| Segunda e quinta | Ghullite Tacone |
| Terça e quarta | Tiago Andrade |
| Sexta | Revezamento semanal: 11/12/2026 Ghullite, 18/12/2026 Tiago, e assim por diante |
| Sábado e domingo | Sem escala: a GM recebe a observação "definir na reunião" |

- GM **aberta por Ghullite ou Tiago** (resp. técnico ou solicitante) fica com
  quem abriu, em qualquer dia. Eles são reconhecidos pelo nome na planilha de
  logins; sem ela, vale só a escala do dia.
- Na coluna Responsável entra "Aplicação: Nome" no lugar de um "Aplicação"
  genérico; os outros times continuam. Se a pessoa já está na coluna, não se
  repete. Com a planilha de logins, aparece o nome como está nela.
- A Observação Técnica registra a escala aplicada, por exemplo
  "Sensedia (API Gateway): Tiago Andrade (escala de terça)".

Para acrescentar outro tipo de GM, copie o bloco de `ESCALA_APLICACAO` no
começo do arquivo e ajuste a expressão de detecção, os analistas, os dias e o
revezamento da sexta (se houver). Os nomes ficam com nome e um sobrenome
(regra de dados da empresa).

## 5. Escala de sobreaviso

`entrada/planilha-escala.js`, `sobreaviso.js`

- A escala **já vem no site** (`dados/escala-sobreaviso.js`), gerada das
  planilhas oficiais. Planilhas enviadas pela tela valem sobre ela, nos dias e
  campos que trazem, até serem descartadas.
- **Nomes:** apenas nome e um sobrenome, sem telefones ou números (política da
  empresa). Partículas não contam como sobrenome ("João da Silva" → "João
  Silva"); sobrenome composto em duas palavras é mantido ("Sant Ana").
- As planilhas (embutidas ou enviadas) são detectadas pelo cabeçalho, em
  qualquer aba do arquivo:

  | Planilha | Aba / cabeçalho reconhecido | Fornece |
  |---|---|---|
  | Escala oficial de **Aplicações** | `INÍCIO`, `FIM`, `App`, `Citrix`, `AD` e "Responsável a fazer Transferências" (hoje a aba "Nova Escala de 24hs") | Aplicação, Citrix, M365/AD e o time da Transferência |
  | Escala oficial de **Infra** | `Início`, `Fim`, `Sobreaviso` (hoje a aba "Infra 2026 construção") | Infra |
  | Planilha simples | `Data` + colunas de time (abaixo) | o que trouxer |

  **Planilhas oficiais (um turno por linha):** vale o **primeiro turno que começa
  em cada dia** (o da 00:00 quando houver). É a mesma regra da escala que antes
  ficava no código — conferida contra ela. A coluna de Transferências vem
  mesclada por semana (Aplicação, Citrix ou AD) e é replicada para cada dia do
  bloco. Na Infra, as colunas ao lado de "Sobreaviso" (nomes em maiúsculas,
  destacados em verde) **não** são lidas.

  Aplicações e Infra se completam: cada arquivo preenche só os seus campos, e os
  dois podem ser enviados juntos ou um de cada vez. Reenviar um arquivo do mesmo
  tipo atualiza os dias que ele traz.

  **Planilha simples**, uma linha por dia:

  | Data | Aplicação | Citrix | M365/AD | Infra | Transferência |
  |---|---|---|---|---|---|
  | 23/11/2026 | Ana | Caio | Marta | Igor | Citrix |

  Data em `DD/MM/AAAA`, `AAAA-MM-DD` ou data do Excel. Transferência aceita
  Aplicação, Citrix, M365/AD, Infra (ou app/ctx/m365/inf). Células vazias ou `—`
  ficam sem analista. Exemplo com nomes fictícios: `exemplos/escala_exemplo.csv`.
- Internamente vira `SCHEDULE_DAILY["AAAA-MM-DD"] = { a, c, m, i, t }`.
- A última escala enviada fica guardada no navegador; **remover** apaga.
- Ao mudar o início da semana, pega os 7 dias a partir dele e monta a grade.
- **Time da Transferência da semana** = o que aparece mais vezes em `t` nos 7 dias.
- Destaques: dia de hoje em azul; ↔ nos dias em que o time é o da Transferência.
- Sem escala carregada, a grade pede o envio da planilha; com escala que não
  cobre a semana, avisa que a semana está fora do período.

---

## 6. Observações técnicas

`motores/observacoes-tecnicas.js` + `processamento.js`

Lista em tópicos (`• …`), sem veredicto de aprovação. Cada regra gera no máximo uma linha:

| Regra | Condição | Texto |
|---|---|---|
| Janela longa | duração (fim − início, ou `duracao_prevista`) ≥ 10 h | Execução prevista de N horas |
| Data implausível | início > 365 dias após a solicitação | Previsão de implantação implausível (data) — verificar data na origem |
| Horário comercial | início entre 08:00 e 17:59 | Início em horário comercial (HHh) |
| Escala fixa de execução | sistema fora do dia permitido (tabela abaixo) | Sistema "X" está na escala de … Recomenda-se ajuste … |
| Sistema crítico | kafka, firewall, ldap, active directory, oracle, exadata, scada, adms | Sistema crítico envolvido: … |
| Alto risco (se não crítico) | auth, autenticação, f5, api gateway, citrix, exchange, kubernetes, openshift, eks, dns, dhcp, vpn | Sistema de alto risco: … |
| Categoria sensível | infraestrutura ou banco de dados | Categoria de infraestrutura ou banco de dados |
| Corretiva | demanda começa com "corretiva" | Demanda corretiva |
| Deploy após meia-noite | time Aplicação + sistema web/web service/cliente-servidor + fim em dia posterior ao início | Deploy de aplicação ultrapassa a meia-noite do dia de início |
| Feriado / fim de semana | data de início em feriado ou ponto facultativo **nacional**, ou sábado/domingo | Janela em feriado nacional / final de semana / feriado e final de semana |
| Feriado local / dia ponte | data de início em feriado estadual (PB, MS), municipal (Cataguases, João Pessoa, Campo Grande) ou dia ponte da empresa | Janela em feriado municipal — João Pessoa - PB: São João / Janela em dia ponte da empresa (…) |
| Solicitante | vazio, genérico (admin, teste, sistema…), só números ou < 2 caracteres | Solicitante vazio ou inválido / parece número / muito curto |
| Múltiplos responsáveis | mais de um **time distinto** (ver 4.8) | Possui múltiplos responsáveis |

Sistemas são buscados no campo Sistemas (ou no assunto, se não houver Sistemas),
sempre como **palavra inteira** (`contemTermo`): "eks" não casa em "seeks";
um "s" final é aceito ("domínio" casa com "domínios").

### 6.1 Escala fixa de execução (`motores/escala-execucao.js`)

| Sistema (palavra-chave) | Dias permitidos |
|---|---|
| azure devops, appsettings | segunda, terça, sexta |
| rabbitmq, proton, attendance | terça |
| websijur | terça, quarta |
| rm totvs | quarta, quinta |
| sgm | terça, quarta, quinta |
| ahm, thm | terça, quarta, quinta |
| sensedia | quarta, quinta |
| datagas, papercut, ppm | quarta |
| f5, dns, domínio, control-m, smtp | quinta |
| powerbuilder, aplicação cliente/servidor | terça |
| aplicativos de terceiros, terceiros/outros | terça |

Vale a **primeira regra que casar**, permitindo ou não: as específicas vêm
antes das genéricas, então um RM TOTVS na quinta está permitido e não é barrado
pela regra genérica de "aplicativos de terceiros". A mensagem cita o termo que
casou. A busca é por palavra inteira ("thm" não casa em "algorithm").

---

## 7. Feriados e quadro de avisos

`dados/feriados.js`, `motores/calendario.js`, `ui/avisos.js`

### 7.1 Feriados cadastrados

| Data | Feriado | Tipo | Abrangência |
|---|---|---|---|
| 01/01, 21/04, 01/05, 07/09, 12/10, 02/11, 15/11, 20/11, 25/12 | Nacionais | feriado | Nacional |
| Páscoa − 2 | Sexta-feira Santa | feriado | Nacional |
| Páscoa − 48 / − 47 | Carnaval (segunda e terça) | ponto facultativo | Nacional |
| Páscoa − 46 | Quarta-feira de Cinzas (até 14h) | ponto facultativo | Nacional |
| Páscoa + 60 | Corpus Christi | ponto facultativo | Nacional |
| 24/12, 31/12 | Vésperas de Natal e Ano Novo (após 14h) | ponto facultativo | Nacional |
| 22/05 | Santa Rita de Cássia (padroeira) | feriado | Cataguases - MG |
| 07/07 | Aniversário de Cataguases | feriado | Cataguases - MG |
| 05/08 | Nossa Senhora das Neves / Aniversário da Paraíba | feriado | PB |
| 24/06 | São João | feriado | João Pessoa - PB |
| 08/12 | Nossa Senhora da Conceição | feriado | João Pessoa - PB |
| 11/10 | Criação do Estado de Mato Grosso do Sul | feriado | MS |
| 13/06 | Santo Antônio (padroeiro) | feriado | Campo Grande - MS |
| 26/08 | Aniversário de Campo Grande | feriado | Campo Grande - MS |
| 2026: 02/01, 18/02 (até 13h), 05/06 | Dias ponte | ponte | Empresa |
| 2026: 24/12, 31/12 | Vésperas de Natal e Ano Novo — **sem expediente**, compensação pelo banco de horas | ponte | Empresa |

A Páscoa é calculada para cada ano; não há lista anual para manter. A fonte de
cada data local fica registrada no arquivo de dados e aparece ao passar o mouse
sobre o feriado no quadro de avisos.

**Nas GMs:** feriados e pontos facultativos **nacionais** contam como "feriado
nacional" (mesmo conjunto que a lista antiga usava; Sábado e Domingo de Páscoa
deixaram de contar — continuam sinalizados como fim de semana — e a Quarta de
Cinzas passou a contar). Feriados estaduais, municipais e pontes geram um tópico
próprio, citando o local, porque a GM não informa onde será executada.

**No quadro:** uma linha por data. Quando a empresa define ponte num dia que já
é feriado ou ponto facultativo (ex.: 24/12), vale o nome e o detalhe da ponte
("sem expediente — compensação pelo banco de horas"), com as etiquetas de todos.

### 7.2 Quadro de avisos

Fica na coluna lateral e é atualizado ao abrir a página, ao mudar a
semana de referência (inclusive enquanto a data é digitada), ao enviar escala
e ao processar GMs. Se algo falhar, o quadro mostra a mensagem "recarregue a
página sem cache" em vez de ficar vazio.

| Aviso | Quando aparece |
|---|---|
| Feriados e datas especiais | O mês da **semana de referência** (sem semana, o mês de hoje); se a semana começa a partir do dia **20** ou vira o mês, também o mês seguinte. Os da semana ganham o selo "nesta semana"; os que já passaram ficam esmaecidos |
| Escala de Aplicações / Infra | Quando termina em até **45 dias** (amarelo) ou já terminou (vermelho) |
| Semana sem escala | A semana de referência não tem nenhum dia na escala |
| Dias ponte não cadastrados | O período exibido entra num ano sem `PONTES_EMPRESA` |
| GMs em feriado local | Depois de processar: quantas GMs caem em feriado local ou dia ponte, com os números |

**Como aparece:**
- **Próximo feriado ou ponte** em destaque (a partir de hoje, até 120 dias), com
  quantos dias faltam.
- **Alertas** compactos; o selo no título mostra quantos são (ou quantas datas).
- **Cartões de data** com o dia em destaque, etiquetas e contagem ("em 9 dias",
  "amanhã", "há 3 dias"). Aparecem as 4 próximas (incluindo as da semana); as
  que já passaram e o restante ficam em **Ver todas as datas do período**.

## 8. Tela de resultados

`ui/resultados.js`

- **Métricas**: Total lidas, Exportadas, Canceladas, Sem responsável (`—`).
- **Gráfico**: GMs por time. `Time: Nome` conta como o time; cada time conta uma vez por GM.
- **Combinações**: contagem por valor exato do Responsável; contagem com/sem observações.
- **Por que cada time foi atribuído**: por time, quantas GMs vieram de cada tipo de sinal.
- **Prévia**: 20 primeiras linhas (do filtro ativo); linhas coloridas por feriado/fim de
  semana; chips filtram por time (`Time: Nome` conta como o próprio time).

---

## 9. Exportações

### 9.1 Planilha (`exportacao/planilha.js`)

- **GMs**: cabeçalho na linha 1, autofiltro, números e datas como tipos reais
  (`dd/mm/yyyy hh:mm`), altura de linha calculada pelo Assunto e Observações,
  zebra e linhas horizontais em cinza.
- **Sobreaviso**: título, período, tabela Time × Segunda…Domingo; o time da
  Transferência leva "(Transferência)".
- **Responsabilidades**: cada GM conta **uma vez**, pelo **time do Resp. Técnico**
  (login da coluna `responsavel_tecnico`, buscado na planilha de logins). Colunas:
  time, qtd., % do total e **Analistas** — o nome de cada resp. técnico do time,
  como está na planilha de logins (sem o login). GMs de logins que não estão na
  planilha vão para "Login não encontrado na planilha de logins"; nessa linha
  aparecem os logins, porque não há nome para mostrar.
  Ao lado da tabela (a partir da coluna F) fica um **gráfico de barras
  horizontais** nativo do Excel, "GMs por time do Resp. Técnico": uma barra
  por time, na mesma ordem da tabela (maior em cima), com a quantidade na
  ponta; a barra de "Login não encontrado" fica em cinza, porque não é um time.
  O gráfico lê as colunas A e B da aba: se alguém mudar os números no Excel,
  ele acompanha. É acrescentado por `exportacao/grafico-xlsx.js`; se falhar, a
  planilha sai igual, só sem o gráfico. Sem planilha de logins carregada, conta pelos times
  classificados (aí uma GM pode contar em mais de um time). A coluna Responsável
  da aba GMs continua com a responsabilidade compartilhada da execução.

### 9.2 Ata Word (`exportacao/ata-word.js`)

HTML com cabeçalhos do Word salvo como `.doc` (o Word abre normalmente):
título, data de emissão, total, tabela da escala (só dias com alguém) e um
bloco por GM (categoria, responsável, início/fim, duração, resp. técnico e
contato, sistemas, observações em destaque).

### 9.3 E-mail (`exportacao/email.js`)

Texto separado por tabulação (para colar no Outlook) com: saudação, tabela de
sobreavisos (turnos de Infra digitados + Aplicação/M365/Citrix), e as GMs
agrupadas por seção (Transferências, Aplicação, M365/AD, Citrix, Cloud, Infra,
Redes, Banco, Segurança, OT, Back Office, Backup, Dev, Cancelada), casando
palavras-chave no campo Responsável (OT como palavra inteira). Aberto pelo botão
**E-mail** da barra flutuante; pode ser baixado em `.txt` ou copiado.

### 9.4 E-mail de programação pós-reunião (`exportacao/email-pos-reuniao.js`)

Último passo da semana. A planilha processada passa pela revisão técnica dos
times, é ajustada na reunião de terça (09:30) e então segue por e-mail para
ciência de cada responsável. No quadro **"Depois da reunião: e-mail de
programação"** o usuário envia essa planilha **já revisada**; tudo sai dela, sem
depender do processamento da tela.

| Parte | De onde vem |
|---|---|
| Assunto | "Programação de GMs: dd/mm/aaaa a dd/mm/aaaa" — período da linha "Semana de … a …" da aba Sobreaviso; sem ela, o ciclo selecionado na tela (com aviso). Editável na tela |
| Saudação | "Bom dia" (até 12h), "Boa tarde" (até 18h) ou "Boa noite", pela hora em que o e-mail é gerado |
| Sobreaviso | Tabela Time × Segunda…Domingo da aba Sobreaviso (linha de cabeçalho começando por "Time"). Sem a aba, o e-mail sai sem ela (com aviso) |
| Programação das GMs | Tabela resumida: Nº GM, Assunto, Prev. Início, Prev. Fim e Responsável, na ordem da planilha. Aprovadas em verde; **canceladas em vermelho** — GM cujo Responsável ou Situação contém "CANCELADA". O texto traz o total de programadas e de canceladas |
| Anexo | A própria planilha revisada, exatamente como foi enviada |
| Destinatários | Em branco: são endereços da empresa e o site é público. Escolhidos no Outlook ao enviar |

Saídas:
- **Rascunho do Outlook (`.eml`)** — abre como e-mail novo (cabeçalho
  `X-Unsent: 1`), com assunto, corpo formatado e anexo; basta escolher os
  destinatários e enviar. Nome do arquivo sem acentos
  (`Programacao_de_GMs-10-11-2026_a_17-11-2026.eml`).
- **Copiar e-mail formatado** — copia o corpo em HTML (e texto simples) para
  colar no Outlook; nesse caso a planilha é anexada à mão.

As tabelas usam estilo embutido em cada célula, porque o Outlook ignora CSS
externo. A aba de GMs é a chamada "GMs" (ou a primeira) e precisa da coluna
"Número GM"; datas vindas como número do Excel são formatadas como
`dd/mm/aaaa hh:mm`.
