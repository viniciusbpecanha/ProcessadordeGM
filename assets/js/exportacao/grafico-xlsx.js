// Gráfico nativo do Excel acrescentado a um .xlsx já gerado.
//
// O xlsx-js-style monta a planilha, mas não escreve gráficos. Um .xlsx é
// um arquivo zip com XMLs dentro; aqui ele é aberto com o leitor de zip
// que já vem na biblioteca (XLSX.CFB) e recebe três peças:
//   xl/charts/chartN.xml      — o gráfico (barras horizontais)
//   xl/drawings/drawingN.xml  — onde ele fica na aba
//   ligações (.rels) e tipos  — para o Excel achar as peças
// O gráfico lê os dados das células da própria aba: quem editar os números
// no Excel vê o gráfico mudar. Os valores também vão guardados no gráfico,
// para ele aparecer mesmo em leitores que não recalculam.

const GRAF_COR = {
  barra:  '3949AB',   // índigo do sistema
  cinza:  'A3A9B6',   // "login não encontrado": não é um time
  texto:  '1C2130',
  suave:  '4B5262',
};

function _xmlEsc(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;');
}

function _texto(rgb, sz, negrito) {
  return `<a:defRPr sz="${sz}" b="${negrito ? 1 : 0}"><a:solidFill><a:srgbClr val="${rgb}"/></a:solidFill>`
       + `<a:latin typeface="Calibri"/></a:defRPr>`;
}

/** XML do gráfico de barras horizontais (uma série, maior em cima). */
function _xmlGraficoBarras(o) {
  const n    = o.categorias.length;
  const aba  = "'" + o.planilha.replace(/'/g, "''") + "'";
  const fCat = `${aba}!$A$2:$A$${n + 1}`;
  const fVal = `${aba}!$B$2:$B$${n + 1}`;
  const pts  = (lista, f) => lista.map((v, i) => `<c:pt idx="${i}"><c:v>${f(v)}</c:v></c:pt>`).join('');
  const cinza = o.destacarCinza >= 0
    ? `<c:dPt><c:idx val="${o.destacarCinza}"/><c:invertIfNegative val="0"/><c:bubble3D val="0"/>`
      + `<c:spPr><a:solidFill><a:srgbClr val="${GRAF_COR.cinza}"/></a:solidFill></c:spPr></c:dPt>`
    : '';

  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"'
  + ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"'
  + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
  + '<c:roundedCorners val="0"/>'
  + '<c:chart>'
  +   '<c:title><c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr>' + _texto(GRAF_COR.texto, 1300, true) + '</a:pPr>'
  +     `<a:r><a:rPr lang="pt-BR" sz="1300" b="1"><a:solidFill><a:srgbClr val="${GRAF_COR.texto}"/></a:solidFill></a:rPr><a:t>${_xmlEsc(o.titulo)}</a:t></a:r>`
  +   '</a:p></c:rich></c:tx><c:overlay val="0"/></c:title>'
  +   '<c:autoTitleDeleted val="0"/>'
  +   '<c:plotArea><c:layout/>'
  +     '<c:barChart><c:barDir val="bar"/><c:grouping val="clustered"/><c:varyColors val="0"/>'
  +       '<c:ser><c:idx val="0"/><c:order val="0"/>'
  +         `<c:tx><c:v>Qtd. GMs</c:v></c:tx>`
  +         `<c:spPr><a:solidFill><a:srgbClr val="${GRAF_COR.barra}"/></a:solidFill></c:spPr>`
  +         '<c:invertIfNegative val="0"/>'
  +         cinza
  +         '<c:dLbls><c:numFmt formatCode="0" sourceLinked="0"/><c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>'
  +           '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>' + _texto(GRAF_COR.texto, 1000, true) + '</a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>'
  +           '<c:dLblPos val="outEnd"/><c:showLegendKey val="0"/><c:showVal val="1"/><c:showCatName val="0"/>'
  +           '<c:showSerName val="0"/><c:showPercent val="0"/><c:showBubbleSize val="0"/></c:dLbls>'
  +         `<c:cat><c:strRef><c:f>${fCat}</c:f><c:strCache><c:ptCount val="${n}"/>${pts(o.categorias, _xmlEsc)}</c:strCache></c:strRef></c:cat>`
  +         `<c:val><c:numRef><c:f>${fVal}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${n}"/>${pts(o.valores, v => v)}</c:numCache></c:numRef></c:val>`
  +       '</c:ser>'
  +       '<c:gapWidth val="45"/><c:axId val="500100"/><c:axId val="500200"/>'
  +     '</c:barChart>'
  // Eixo dos times: ordem invertida para seguir a tabela (maior em cima);
  // tickLblSkip=1 mostra o nome de todos os times, sem pular nenhum.
  +     '<c:catAx><c:axId val="500100"/><c:scaling><c:orientation val="maxMin"/></c:scaling><c:delete val="0"/>'
  +       '<c:axPos val="l"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/>'
  +       '<c:tickLblPos val="nextTo"/>'
  +       '<c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr>'
  +       '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>' + _texto(GRAF_COR.suave, 900, false) + '</a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>'
  +       '<c:crossAx val="500200"/><c:crosses val="autoZero"/><c:auto val="1"/><c:lblAlgn val="ctr"/><c:lblOffset val="100"/><c:tickLblSkip val="1"/><c:noMultiLvlLbl val="0"/>'
  +     '</c:catAx>'
  // Eixo dos valores escondido: cada barra já traz o número.
  +     '<c:valAx><c:axId val="500200"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="1"/>'
  +       '<c:axPos val="t"/><c:numFmt formatCode="0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/>'
  +       '<c:tickLblPos val="nextTo"/><c:crossAx val="500100"/><c:crosses val="max"/><c:crossBetween val="between"/>'
  +     '</c:valAx>'
  +     '<c:spPr><a:noFill/><a:ln><a:noFill/></a:ln></c:spPr>'
  +   '</c:plotArea>'
  +   '<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/>'
  + '</c:chart>'
  + '<c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>'
  +   '<a:ln w="9525"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln></c:spPr>'
  + '<c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr>' + _texto(GRAF_COR.suave, 1000, false) + '</a:pPr><a:endParaRPr lang="pt-BR"/></a:p></c:txPr>'
  + '</c:chartSpace>';
}

/** XML do desenho: o gráfico ancorado numa célula, com tamanho fixo. */
function _xmlDesenho(coluna, largura, altura) {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"'
  + ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'
  + `<xdr:oneCellAnchor><xdr:from><xdr:col>${coluna}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from>`
  + `<xdr:ext cx="${largura}" cy="${altura}"/>`
  + '<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="2" name="Gráfico de responsabilidades"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr>'
  + '<xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm>'
  + '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">'
  + '<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"'
  + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="rId1"/>'
  + '</a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>';
}

function _rels(lista) {
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
  + lista.join('') + '</Relationships>';
}

/**
 * Recebe os bytes de um .xlsx e devolve os bytes com o gráfico de barras na aba.
 *   o = { planilha, indice (1 = primeira aba), titulo, categorias[], valores[],
 *         destacarCinza (índice da barra cinza, ou -1), coluna (0 = A) }
 * As categorias e valores precisam estar em A2:B(n+1) da aba.
 */
function xlsxComGraficoDeBarras(bytes, o) {
  if (!o.categorias.length) return bytes;
  const CFB = XLSX.CFB;
  const zip = CFB.read(bytes, { type: 'buffer' });
  // Caminhos começam com "/" (raiz do zip) para o CFB.find achá-los.
  const ler = caminho => {
    const ent = CFB.find(zip, '/' + caminho);
    return ent ? new TextDecoder('utf-8').decode(ent.content) : null;
  };
  const gravar = (caminho, texto) => {
    const conteudo = new TextEncoder().encode(texto);
    const ent = CFB.find(zip, '/' + caminho);
    if (ent) { ent.content = conteudo; ent.size = conteudo.length; }
    else CFB.utils.cfb_add(zip, '/' + caminho, conteudo);
  };

  const pathAba = `xl/worksheets/sheet${o.indice}.xml`;
  let aba = ler(pathAba);
  if (!aba) throw new Error('aba não encontrada: ' + pathAba);
  if (/<drawing\b/.test(aba)) throw new Error('a aba já tem um desenho');

  // Primeiro número livre para chart/drawing (hoje é sempre 1).
  let k = 1;
  while (ler(`xl/charts/chart${k}.xml`) || ler(`xl/drawings/drawing${k}.xml`)) k++;

  // Tamanho: largo o bastante para os nomes dos times; altura cresce com as barras.
  const CM = 360000;   // EMU por centímetro
  const largura = Math.round(18 * CM);
  const altura  = Math.round(Math.max(7.5, 2.6 + o.categorias.length * 1.15) * CM);

  gravar(`xl/charts/chart${k}.xml`, _xmlGraficoBarras(o));
  gravar(`xl/drawings/drawing${k}.xml`, _xmlDesenho(o.coluna, largura, altura));
  gravar(`xl/drawings/_rels/drawing${k}.xml.rels`, _rels([
    `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/chart${k}.xml"/>`]));

  // Ligação aba → desenho (a aba pode já ter um .rels).
  const pathRels = `xl/worksheets/_rels/sheet${o.indice}.xml.rels`;
  const relsAtual = ler(pathRels);
  const relDesenho = `<Relationship Id="rIdGrafico${k}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${k}.xml"/>`;
  gravar(pathRels, relsAtual ? relsAtual.replace('</Relationships>', relDesenho + '</Relationships>') : _rels([relDesenho]));

  // <drawing> tem lugar certo na aba: antes destes elementos, ou no fim.
  if (!/xmlns:r=/.test(aba)) {
    aba = aba.replace(/<worksheet\b/, '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"');
  }
  const tagDesenho = `<drawing r:id="rIdGrafico${k}"/>`;
  const depois = aba.search(/<(legacyDrawing|legacyDrawingHF|drawingHF|picture|oleObjects|controls|webPublishItems|tableParts|extLst)\b/);
  aba = depois >= 0 ? aba.slice(0, depois) + tagDesenho + aba.slice(depois)
                    : aba.replace('</worksheet>', tagDesenho + '</worksheet>');
  gravar(pathAba, aba);

  // Tipos de conteúdo das peças novas.
  let tipos = ler('[Content_Types].xml');
  tipos = tipos.replace('</Types>',
      `<Override PartName="/xl/charts/chart${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`
    + `<Override PartName="/xl/drawings/drawing${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`
    + '</Types>');
  gravar('[Content_Types].xml', tipos);

  return new Uint8Array(CFB.write(zip, { fileType: 'zip', type: 'array' }));
}
