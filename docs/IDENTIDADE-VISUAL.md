# Identidade visual

O sistema tem uma identidade **própria e neutra**. Não usa logo, nome, cores ou
elementos gráficos de nenhuma empresa (regra desde a v1.11.0 — ver `CLAUDE.md`).

## Elementos

| Elemento | Onde | Arquivo |
|---|---|---|
| Símbolo do aplicativo ("M" em quadrado índigo → violeta) | Barra do topo e ícone da aba do navegador | `assets/img/marca-app.svg` |
| Ícones de traço simples em círculo cinza | Cabeçalhos dos cartões e atalhos de envio | `assets/img/icones/*.svg` |
| Fonte DM Sans (texto) e DM Mono (números e códigos) | Todo o sistema | `assets/fonts/` (SIL OFL 1.1) |

Ícones disponíveis: `busca`, `calendario`, `documento`, `email`, `ideia`,
`mensagem`, `pessoas`, `relogio`. Uso:

```html
<img class="ico-img" src="assets/img/icones/calendario.svg" alt="">
```

## Cores

| Cor | Hex | Uso |
|---|---|---|
| Índigo | `#3949AB` | Cor principal: botões, links, destaques (contraste AA com branco) |
| Índigo claro | `#E0E4FA` | Fundos de destaque (cartões, etiquetas) |
| Cinza-ardósia | `#52606D` | Cor secundária |
| Verde | `#2F8A63` | Confirmações e sucesso |
| Grafite | `#1C2130` | Títulos e texto |
| Gradiente | `#3949AB → #5C6BC0 → #7E57C2` | Barra de progresso do ciclo e cartão do próximo feriado |

As cores ficam como variáveis no topo de `assets/css/estilos.css` (paleta clara
e escura). Para ajustar, mexa só ali.

## Layout

- **Duas colunas** (a partir de 1100 px): principal (envio e resultados) e
  lateral fixa (ciclo, avisos, sobreaviso). Abaixo disso, uma coluna só.
- **Barra do topo:** símbolo, nome do sistema, data de hoje, versão e tema. O
  ciclo fica só no painel lateral. No celular a data aparece abreviada ("Dom,
  29/11"); em telas muito estreitas (até 420 px) a versão sai.
- Detalhes sob demanda: *Ajustar ciclo* (recolhido), *Ver todas as datas* e a
  janela *Ver escala completa*.

## Exportações

- **Ata (.doc):** títulos e cabeçalhos em grafite, bordas em índigo claro,
  fonte DM Sans (o Word usa Calibri se a DM Sans não estiver instalada).
- **Planilha (.xlsx):** texto grafite, cabeçalho em índigo claro com linha
  índigo; corpo neutro para leitura. O gráfico da aba Responsabilidades usa
  barras em índigo (`#3949AB`), texto grafite e a barra de "Login não
  encontrado" em cinza (`#A3A9B6`).

## O que não segue a paleta

As cores das barras do gráfico por time e dos pontos da escala continuam
distintas por time, para que cada time seja reconhecível de relance.
