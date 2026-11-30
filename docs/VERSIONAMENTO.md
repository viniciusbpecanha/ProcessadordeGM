# Versionamento

Toda mudança publicada no site ganha um número de versão no formato
**MAIOR.MENOR.CORREÇÃO** (ex.: `1.4.2`).

## Qual número sobe

| Tipo de mudança | Sobe | Exemplo |
|---|---|---|
| **Correção** de algo que não funcionava como deveria | CORREÇÃO | 1.0.0 → 1.0.1 |
| **Novidade** ou ajuste de regra que não obriga ninguém a mudar o jeito de usar (novo alerta, novo time, nova coluna, feriados do ano) | MENOR (zera a correção) | 1.0.1 → 1.1.0 |
| **Mudança que quebra o uso atual**: formato das planilhas de entrada muda, coluna de saída sai ou muda de nome, fluxo de uso muda | MAIOR (zera os outros) | 1.4.2 → 2.0.0 |

Vários pedidos entregues juntos geram **uma** versão, com o maior tipo entre eles.
Mudanças só na documentação não geram versão.

## Onde a versão aparece

- Barra do topo do site (`v1.0.0`; passe o mouse para ver a data).
- Rodapé da ata em Word.
- [CHANGELOG.md](../CHANGELOG.md): o que mudou em cada versão.
- Tags do Git (`v1.0.0`), na aba *Tags* do GitHub: permitem ver ou voltar ao
  código exato de qualquer versão.

## Passo a passo de uma nova versão

1. Fazer a mudança e testar com os arquivos de `exemplos/`.
2. Rodar `python3 ferramentas/nova_versao.py X.Y.Z`. Ele atualiza
   `assets/js/versao.js`, a linha "Versão atual" do `README.md` e o `?v=X.Y.Z`
   de todos os arquivos no `index.html` — esse sufixo obriga o navegador a
   baixar os arquivos novos; sem ele, o cache pode misturar versões e quebrar a
   página.
3. Acrescentar a versão no topo do `CHANGELOG.md` (seções Mudanças / Correções),
   em linguagem de quem usa o sistema.
4. Commit com a mensagem começando pela versão: `v1.1.0: …`.
5. Criar a tag e publicar:
   ```bash
   git tag -a v1.1.0 -m "v1.1.0"
   ```
   ```bash
   git push origin main --follow-tags
   ```

### Se a tag não puder ser enviada

Algumas sessões do Claude na nuvem só conseguem enviar branches, não tags.
Nesse caso, crie a versão pelo GitHub: *Releases → Draft a new release →
Choose a tag* → digite `vX.Y.Z` → *Create new tag on publish*, alvo `main`,
título `vX.Y.Z`, cole o trecho do CHANGELOG na descrição → *Publish release*.

## Voltar a uma versão anterior

Para ver o código de uma versão: na página do repositório, *Tags* → escolher a
versão. Para desfazer uma versão publicada, a correção é feita como uma nova
versão (ex.: 1.1.1 desfazendo o problema da 1.1.0), sem apagar histórico.
