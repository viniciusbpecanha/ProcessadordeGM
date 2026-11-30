#!/usr/bin/env python3
"""
Marca uma nova versão do sistema em todos os lugares de uma vez.

Uso (na raiz do repositório):

    python3 ferramentas/nova_versao.py 1.5.0

Atualiza:
  • assets/js/versao.js   — APP_VERSAO e APP_VERSAO_DATA (hoje)
  • README.md             — linha "Versão atual"
  • index.html            — "?v=X.Y.Z" em todos os arquivos de assets/

O "?v=" faz o navegador baixar de novo CSS e JavaScript a cada versão.
Sem ele, o cache (o GitHub Pages guarda por ~10 min) pode misturar
arquivos novos e antigos e quebrar a página.
O CHANGELOG.md continua sendo escrito à mão.
"""
import datetime as dt, os, re, sys

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')


def trocar(caminho, padrao, novo, minimo=1):
    p = os.path.join(RAIZ, caminho)
    s = open(p, encoding='utf-8').read()
    s2, n = re.subn(padrao, novo, s)
    if n < minimo:
        sys.exit(f'{caminho}: padrão não encontrado ({padrao})')
    open(p, 'w', encoding='utf-8').write(s2)
    return n


def main():
    if len(sys.argv) != 2 or not re.fullmatch(r'\d+\.\d+\.\d+', sys.argv[1]):
        sys.exit('uso: python3 ferramentas/nova_versao.py X.Y.Z')
    v = sys.argv[1]
    hoje = dt.date.today().isoformat()
    trocar('assets/js/versao.js', r"const APP_VERSAO = '[^']*';", f"const APP_VERSAO = '{v}';")
    trocar('assets/js/versao.js', r"const APP_VERSAO_DATA = '[^']*';", f"const APP_VERSAO_DATA = '{hoje}';")
    trocar('README.md', r'\*\*Versão atual: [\d.]+\*\*', f'**Versão atual: {v}**')
    n = trocar('index.html', r'((?:src|href)="assets/[^"?]+)(?:\?v=[^"]*)?"', rf'\1?v={v}"')
    print(f'versão {v} ({hoje}); {n} arquivos com ?v={v} no index.html')
    print('Falta: registrar a versão no topo do CHANGELOG.md.')


if __name__ == '__main__':
    main()
