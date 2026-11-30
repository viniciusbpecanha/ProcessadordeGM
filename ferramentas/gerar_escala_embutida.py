#!/usr/bin/env python3
"""
Gera assets/js/dados/escala-sobreaviso.js a partir das planilhas oficiais.

Uso (na raiz do repositório):

    python3 ferramentas/gerar_escala_embutida.py \
        --aplicacoes "Escala de Sobreaviso - Aplicações - 2026.xlsx" \
        --infra "Escala Infra.xlsx"

Pode passar só uma das duas: os dias da outra são mantidos do arquivo atual.
Requer: pip install openpyxl

Mesmas regras do site (assets/js/entrada/planilha-escala.js):
  • abas reconhecidas pelo cabeçalho (INÍCIO/FIM/App/Citrix/AD + Transferências;
    Início/Fim/Sobreaviso);
  • vale o primeiro turno que começa em cada dia;
  • a coluna de Transferências, mesclada por semana, vale para todo o bloco;
  • nomes reduzidos a "Nome Sobrenome", sem telefones nem números
    (política da empresa para a escala publicada).
"""
import argparse, datetime as dt, json, os, re, sys, unicodedata

try:
    import openpyxl
except ImportError:
    sys.exit('Instale o openpyxl: pip install openpyxl')

DESTINO = os.path.join(os.path.dirname(__file__), '..', 'assets', 'js', 'dados', 'escala-sobreaviso.js')
PARTICULAS = {'da', 'de', 'do', 'das', 'dos', 'e', 'd'}


def norm(v):
    s = unicodedata.normalize('NFD', str(v or '').lower())
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    s = re.sub(r'\s+', '_', s)
    return re.sub(r'[^a-z0-9_]', '', s).strip()


def nome_curto(nome):
    """Espelho de nomeCurto() em assets/js/util/texto.js."""
    s = str(nome or '')
    s = re.sub(r'\([^)]*\d[^)]*\)', ' ', s)
    s = re.sub(r'[+\d][\d\s().\-/]{5,}\d', ' ', s)
    s = re.sub(r'\d+', ' ', s)
    s = re.sub(r'[|;,:]+', ' ', s)
    p = s.split()
    if len(p) <= 1:
        return ''.join(p)
    resto = [x for x in p[1:] if x.lower().rstrip("'") not in PARTICULAS]
    if not resto:
        return p[0]
    sob = resto[0] + ' ' + resto[1] if re.fullmatch(r"sant'?", resto[0], re.I) and len(resto) > 1 else resto[0]
    return p[0] + ' ' + sob


def time_transf(v):
    s = norm(v)
    if re.match(r'^(app|aplicacao)', s): return 'app'
    if re.match(r'^(ctx|citrix)', s): return 'ctx'
    if re.match(r'^(m365|ad$)', s): return 'm365'
    if re.match(r'^(inf|infra)', s): return 'inf'
    return ''


def ler(caminho):
    wb = openpyxl.load_workbook(caminho, data_only=True)
    for ws in wb.worksheets:
        mescl = {}
        for rg in ws.merged_cells.ranges:
            v = ws.cell(rg.min_row, rg.min_col).value
            for r in range(rg.min_row, rg.max_row + 1):
                for c in range(rg.min_col, rg.max_col + 1):
                    mescl[(r, c)] = v
        val = lambda r, c: ws.cell(r, c).value if ws.cell(r, c).value not in (None, '') else mescl.get((r, c))
        for hr in range(1, 9):
            cab = [norm(ws.cell(hr, c).value) for c in range(1, ws.max_column + 1)]
            idx = lambda n: cab.index(n) + 1 if n in cab else None
            ini, fim = idx('inicio'), idx('fim')
            if not ini or not fim:
                continue
            app, ctx = idx('app'), idx('citrix')
            ad = idx('ad') or idx('m365ad') or idx('m365')
            sob = idx('sobreaviso')
            if app and ctx and ad:
                tc = next((i + 1 for i, h in enumerate(cab) if h.startswith('responsavel_a_fazer') or 'transfer' in h), None)
                tipo = 'aplicacoes'
            elif sob:
                tipo = 'infra'
            else:
                continue
            dias = {}
            for r in range(hr + 1, ws.max_row + 1):
                v = ws.cell(r, ini).value
                if not isinstance(v, dt.datetime):
                    continue
                iso = v.date().isoformat()
                if iso in dias and dias[iso][0] <= v:
                    continue
                d = {}
                if tipo == 'aplicacoes':
                    for k, c in (('a', app), ('c', ctx), ('m', ad)):
                        n = nome_curto(ws.cell(r, c).value)
                        if n: d[k] = n
                    t = time_transf(val(r, tc)) if tc else ''
                    if t: d['t'] = t
                else:
                    n = nome_curto(ws.cell(r, sob).value)
                    if n: d['i'] = n
                if d:
                    dias[iso] = (v, d)
            if dias:
                return tipo, ws.title, {k: v[1] for k, v in dias.items()}
    sys.exit(f'{caminho}: nenhuma aba de escala reconhecida.')


def carregar_atual():
    if not os.path.exists(DESTINO):
        return {}, []
    s = open(DESTINO, encoding='utf-8').read()
    esc = json.loads(re.search(r'const ESCALA_EMBUTIDA = (\{.*?\n\});', s, re.S).group(1))
    fon = json.loads(re.search(r'const ESCALA_EMBUTIDA_FONTES = (\[.*?\]);', s, re.S).group(1))
    return esc, fon


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--aplicacoes'); ap.add_argument('--infra')
    a = ap.parse_args()
    if not a.aplicacoes and not a.infra:
        ap.error('informe --aplicacoes e/ou --infra')
    escala, fontes = carregar_atual()
    for caminho, esperado in ((a.aplicacoes, 'aplicacoes'), (a.infra, 'infra')):
        if not caminho:
            continue
        tipo, aba, dias = ler(caminho)
        if tipo != esperado:
            sys.exit(f'{caminho}: parece uma escala de {tipo}, não de {esperado}.')
        campos = ('a', 'c', 'm', 't') if tipo == 'aplicacoes' else ('i',)
        for d in escala.values():           # substitui por inteiro os campos deste tipo
            for k in campos: d.pop(k, None)
        for iso, d in dias.items():
            escala.setdefault(iso, {}).update(d)
        br = lambda iso: '/'.join(reversed(iso.split('-')))
        ks = sorted(dias)
        fontes = [f for f in fontes if f['tipo'] != tipo] + [{
            'tipo': tipo, 'nome': os.path.basename(caminho), 'aba': aba, 'de': br(ks[0]), 'ate': br(ks[-1])}]
        print(f'{tipo}: {len(dias)} dias, {br(ks[0])} a {br(ks[-1])} (aba "{aba}")')
    escala = {k: v for k, v in sorted(escala.items()) if v}
    fontes.sort(key=lambda f: ['aplicacoes', 'infra'].index(f['tipo']))
    linhas = [
        '// DADOS — escala de sobreaviso embutida no site. ARQUIVO GERADO: não edite à mão.',
        '// Gere de novo com ferramentas/gerar_escala_embutida.py (ver docs/MANUTENCAO.md).',
        '// Política: apenas nome e um sobrenome; nenhum telefone ou outro dado pessoal.',
        '// Chaves: a = Aplicação, c = Citrix, m = M365/AD, i = Infra,',
        '//         t = time da Transferência no dia (app | ctx | m365 | inf).',
        f'// Gerado em {dt.date.today().strftime("%d/%m/%Y")}.',
        'const ESCALA_EMBUTIDA_FONTES = ' + json.dumps(fontes, ensure_ascii=False) + ';',
        'const ESCALA_EMBUTIDA = {',
    ]
    ks = list(escala)
    for i, k in enumerate(ks):
        linhas.append(f'  {json.dumps(k)}: {json.dumps(escala[k], ensure_ascii=False)}' + (',' if i < len(ks) - 1 else ''))
    linhas.append('};')
    os.makedirs(os.path.dirname(DESTINO), exist_ok=True)
    open(DESTINO, 'w', encoding='utf-8').write('\n'.join(linhas) + '\n')
    print(f'{len(escala)} dias gravados em {os.path.relpath(DESTINO)}')


if __name__ == '__main__':
    main()
