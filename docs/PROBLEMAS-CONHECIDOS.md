# Problemas conhecidos

Levantados na análise completa do código (nov/2026). A tabela mostra como
cada um foi tratado; os detalhes ficam abaixo.

| # | Problema | Situação |
|---|---|---|
| 1 | Painel de e-mail sem botão para abrir | ✅ Corrigido |
| 2 | Seção "Transferências" do e-mail nunca recebia GMs; chave `ot` casava com nomes | ✅ Corrigido |
| 3 | Feriados de 2027 errados | ✅ Corrigido |
| 4 | Escala de sobreaviso acabava em 08/01/2027 | ✅ Resolvido: a escala passou a ser planilha enviada |
| 5 | CSV sem BOM quebrava acentos | ✅ Corrigido |
| 6 | Gráfico e aba Responsabilidades tratavam "Time: Nome" como outro time | ✅ Corrigido |
| 7 | Resquícios do visual antigo | ✅ Corrigido |
| 8 | Palavras-chave casavam dentro de outras palavras | ✅ Corrigido |
| 9 | Nomes de colaboradores publicados no site | ✅ Resolvido. Desde a 1.3.0, por decisão do dono do sistema, a escala volta ao site só com nome e um sobrenome, sem telefones |
| 10 | Código sem uso | ✅ Removido |
| 11 | `copyEmail()` dependia do `event` global | ✅ Corrigido |
| 12 | Texto de GM com aspas podia executar código na prévia (atributo `title`) | ✅ Corrigido na 1.4.0 — ver SEGURANCA.md |
| 13 | Feriados mantidos em lista anual (erros em 2027) | ✅ Desde a 1.4.0, datas móveis calculadas pela Páscoa |

---

### 1. Painel de e-mail sem botão
`toggleEmailPanel()` existia, mas nada o chamava. Agora há o botão **E-mail**
na barra flutuante.

### 2. Seções do e-mail
`EMAIL_SECTIONS` procurava `sobreaviso`, mas o Responsável usa `Transferência`.
A seção agora casa `transferência`/`transferencia` (e mantém `sobreaviso`). A
chave `ot` virou regex de palavra inteira: "Otávio" não cai mais em OT.

### 3. Feriados de 2027
Corpus Christi corrigido de 24/06 para **27/05/2027**; `02/04/2027` (que não é
feriado) trocado por 27/03 e 28/03 (sábado e domingo de Páscoa), seguindo o
padrão dos outros anos.

### 4 e 9. Escala de sobreaviso e dados da empresa
A escala estava gravada no código (nomes completos, publicados no GitHub
Pages) e cobria só até 08/01/2027. Agora é uma **planilha enviada pelo
usuário** (`entrada/planilha-escala.js`), guardada apenas no navegador de quem
a enviou. Atualizar a escala passou a ser enviar o arquivo novo — sem código.

> **Atenção ao histórico do Git:** os commits antigos (do repositório de origem)
> ainda contêm os nomes. Se este repositório for público, publique-o com um
> histórico novo (sem esses commits) ou mantenha-o privado.

### 5. CSV e acentos
O SheetJS lia CSV sem BOM como Latin-1 ("Aplicação" → "AplicaÃ§Ã£o"), o que
também impedia remover o time duplicado no Responsável. `lerPlanilha()` agora
decodifica o CSV antes: BOM, senão UTF-8, senão Windows-1252 (CSV do Excel em
português). Vale para GMs, responsáveis e escala.

### 6. Contagem por time
Gráfico, chips/filtro da prévia, aba Responsabilidades e a observação
"Possui múltiplos responsáveis" usam `timesDoResponsavel()`: `Redes: Rafael`
conta como Redes, e cada time conta uma vez por GM.

### 7. Resquícios do visual antigo
`resetApp()` não usa mais `--accent`/`pulse` e agora também limpa o aviso de
semana; link "Reprocessar" usa `--primary`; `.btn-reprocessing` ganhou estilo
(bloqueia clique duplo).

### 8. Palavra inteira
Escala de execução e sistemas críticos/de alto risco usam `contemTermo()`:
"thm" não casa em "algorithm", "eks" não casa em "seeks". Plural em "s" é
aceito. Efeito colateral consciente: `auth` não casa mais dentro de
"authentication" — o termo em português "autenticação" continua na lista.

### 10. Código removido
`ROLLBACK_KW`, `TEST_KW`, `IMPACT_KW`, `COMM_KW`; `verdict`/`label`/`color`/`score`
de `computePreAprovacao` (agora retorna `{ count, text }`); `SITRE_TEAM_LABELS`;
leitura dos campos não usados `lideranca`, `resultado`, `tipo_grupo_gestao`.

### 11. Copiar e-mail
O botão passa a si mesmo: `copyEmail(this)`.

---

## Pendências

Nenhuma no código. Itens de operação:
- Enviar a planilha da escala de sobreaviso quando a versão final estiver pronta.
- Atualizar `dados/feriados.js` para 2028 (ver MANUTENCAO.md §2).
