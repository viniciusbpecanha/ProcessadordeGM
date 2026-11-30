# Segurança

O Processador de GMs é um site estático: todo o processamento acontece no
navegador de quem usa, e nenhum arquivo enviado sai da máquina. Os riscos estão
em três pontos — arquivos maliciosos, dependências de terceiros e onde ficam os
dados — e cada um tem uma camada de proteção.

## Camadas aplicadas (v1.4.0)

| # | Camada | O que faz | Onde |
|---|---|---|---|
| 1 | **Escape de todo texto vindo de arquivo** | Nomes, assuntos, descrições, nomes de arquivo etc. passam por `esc()` antes de ir para a tela, inclusive aspas — um texto não consegue fechar um atributo HTML e injetar código | `ui/formatadores.js` |
| 2 | **Política de segurança do navegador (CSP)** | A página só carrega scripts, estilos, fontes e imagens do próprio site; scripts embutidos e de terceiros são bloqueados pelo navegador, mesmo que algo escape da camada 1 | `<meta http-equiv="Content-Security-Policy">` no `index.html` |
| 3 | **Sem eventos embutidos no HTML** | Nenhum `onclick`/`onchange`: as ações são ligadas por `data-acao` em um único arquivo — requisito para a CSP valer de verdade | `ui/acoes.js` |
| 4 | **Sem dependências externas** | Biblioteca de planilhas e fontes copiadas para o repositório: nada é baixado de CDN ou do Google; o IP de quem usa não vai a terceiros (LGPD) e o site funciona em redes que bloqueiam CDNs | `assets/vendor/`, `assets/fonts/` |
| 5 | **Limite de tamanho de arquivo** | GMs até 25 MB; escala e responsáveis até 10 MB — um arquivo gigante não trava o navegador | `entrada/leitura-arquivo.js` (`LIMITE_MB`) |
| 6 | **Validade das planilhas guardadas** | Planilhas de escala enviadas pela tela ficam no navegador por no máximo 30 dias (o painel mostra até quando) e podem ser descartadas a qualquer momento | `entrada/planilha-escala.js` (`ESCALA_VALIDADE_DIAS`) |
| 7 | **Dados pessoais mínimos** | A escala publicada tem só nome e um sobrenome, sem telefones; a planilha de responsáveis nunca é guardada nem versionada | `util/texto.js` (`nomeCurto`) |
| 8 | **Sem referenciador** | Links não informam a outros sites de onde o usuário veio | `<meta name="referrer" content="no-referrer">` |

### Falha corrigida nesta versão

Até a v1.3.0, um texto de GM com aspas (por exemplo no Assunto) conseguia
fechar o atributo `title` da tabela e executar código ao passar o mouse.
Reproduzido em teste contra a v1.3.0 e corrigido pelas camadas 1 e 2.

### Política de conteúdo (CSP) atual

```
default-src 'self' file:; script-src 'self' file:; style-src 'self' 'unsafe-inline' file:;
img-src 'self' data: blob: file:; font-src 'self' file:; connect-src 'none';
object-src 'none'; base-uri 'none'; form-action 'none'
```

- `file:` permite abrir o `index.html` direto do disco; num site publicado em
  HTTPS ele não tem efeito.
- `'unsafe-inline'` só em **estilos** (há atributos `style=` no HTML); estilos
  não executam código.
- `connect-src 'none'`: a página não faz nenhuma requisição de rede.

**Regras para manter a CSP funcionando ao mexer no código:**
- não use `onclick=`/`onchange=` — acrescente a ação em `ui/acoes.js` e use
  `data-acao="..."`;
- não inclua `<script>` embutido nem scripts/fontes de outros domínios;
- todo texto de arquivo inserido com `innerHTML` passa por `esc()`.

## Pendências que dependem de você / da TI

### Acesso ao site (decisão institucional)

Hoje o site e o repositório são **públicos**: qualquer pessoa vê as regras de
negócio e a escala (nome e sobrenome). Os dados das GMs nunca ficam expostos,
porque não saem do navegador. Opções, da mais para a menos protegida:

| Opção | Proteção | Observação |
|---|---|---|
| Intranet da empresa | Só a rede interna acessa | A TI hospeda os arquivos (é um site estático, basta copiar a pasta) |
| Azure Static Web Apps com Entra ID | Login corporativo | Permite também cabeçalhos de segurança no servidor |
| GitHub Pages privado | Login do GitHub | Exige plano GitHub Enterprise |
| GitHub Pages público (atual) | Nenhuma | — |

O GitHub Pages não permite configurar cabeçalhos HTTP. Numa hospedagem que
permita, acrescente: `Content-Security-Policy` com `frame-ancestors 'none'`
(impede que o site seja embutido em outro), `X-Content-Type-Options: nosniff`
e `Strict-Transport-Security`.

### Configurações do repositório no GitHub (roteiro)

1. **Proteger a branch `main`** — *Settings → Branches → Add branch ruleset*:
   alvo `main`; marcar *Restrict deletions*, *Block force pushes* e, se houver
   mais de uma pessoa, *Require a pull request before merging* com 1 aprovação.
2. **HTTPS obrigatório** — *Settings → Pages → Enforce HTTPS*.
3. **Alertas de segurança** — *Settings → Code security*: ativar *Secret
   scanning* e *Push protection* (bloqueia envio acidental de senhas/tokens).
4. **Autenticação em duas etapas** na sua conta GitHub (*Settings → Password
   and authentication*), se ainda não estiver ativa.

## Atualizar a biblioteca de planilhas

A cópia local é a `xlsx-js-style@1.2.0` (licença Apache-2.0 em
`assets/vendor/xlsx-js-style/LICENSE`), SHA-256
`1c7abf2993ff2cd61e508f9268e9acda0098c9796f3925d2ba0d2579072653e2`.
Para atualizar, baixe o `dist/xlsx.bundle.js` da versão nova pelo npm
(`npm pack xlsx-js-style@X.Y.Z`), substitua o arquivo, registre o novo hash
aqui e teste prévia, planilha, ata e e-mail antes de publicar.

## Reiniciar o histórico do repositório

Feito em 30/11/2026 (ver [HISTORICO.md](HISTORICO.md)). Roteiro mantido para
referência, caso seja preciso repetir. **Irreversível**: o histórico de commits some; o
registro das versões continua no CHANGELOG. Faça num computador com Git e
acesso de escrita ao repositório:

```bash
git clone https://github.com/viniciusbpecanha/ProcessadordeGM.git
```
```bash
cd ProcessadordeGM
```
```bash
git checkout --orphan limpo && git add -A && git commit -m "Histórico reiniciado sem marca de empresa"
```
```bash
git branch -D main && git branch -m main
```
```bash
git push --force origin main
```
```bash
git push origin --delete v1.0.0 v1.1.0 v1.2.0 v1.3.0 v1.4.0 v1.4.1 v1.5.0 v1.6.0 v1.7.0 v1.8.0 v1.9.0 v1.10.0 v1.11.0
```

Depois, no GitHub: **Releases** → excluir cada release antiga (*Delete*). Se
houver regra de proteção na `main` que bloqueie envio forçado, desative-a só
durante o procedimento. Commits antigos ainda podem ser abertos por link direto
por algum tempo; para removê-los de vez, peça ao Suporte do GitHub a limpeza de
"cached views" do repositório.

