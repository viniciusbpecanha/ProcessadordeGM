// DADOS — feriados e datas especiais.
//
// Datas fixas valem todo ano; as móveis (Carnaval, Sexta-feira Santa,
// Corpus Christi) são calculadas pela Páscoa em motores/calendario.js,
// então não há lista para atualizar a cada ano — só quando uma lei mudar.
//
// tipo:        feriado      → feriado (lei)
//              facultativo  → ponto facultativo nacional
//              ponte        → dia ponte definido pela empresa
// abrangencia: nacional | estadual | municipal | empresa
// local:       UF (estadual) ou "Cidade - UF" (municipal)
// fonte:       de onde veio a data, para conferência

const FERIADOS_FIXOS = [
  // — Nacionais (Lei 662/1949, Lei 6.802/1980, Lei 14.759/2023) —
  { dm:'01-01', nome:'Confraternização Universal', tipo:'feriado', abrangencia:'nacional' },
  { dm:'04-21', nome:'Tiradentes',                 tipo:'feriado', abrangencia:'nacional' },
  { dm:'05-01', nome:'Dia do Trabalho',            tipo:'feriado', abrangencia:'nacional' },
  { dm:'09-07', nome:'Independência do Brasil',    tipo:'feriado', abrangencia:'nacional' },
  { dm:'10-12', nome:'Nossa Senhora Aparecida',    tipo:'feriado', abrangencia:'nacional' },
  { dm:'11-02', nome:'Finados',                    tipo:'feriado', abrangencia:'nacional' },
  { dm:'11-15', nome:'Proclamação da República',   tipo:'feriado', abrangencia:'nacional' },
  { dm:'11-20', nome:'Consciência Negra',          tipo:'feriado', abrangencia:'nacional' },
  { dm:'12-25', nome:'Natal',                      tipo:'feriado', abrangencia:'nacional' },
  // — Pontos facultativos nacionais (portaria anual do governo federal) —
  { dm:'12-24', nome:'Véspera de Natal (após 14h)',     tipo:'facultativo', abrangencia:'nacional' },
  { dm:'12-31', nome:'Véspera de Ano Novo (após 14h)',  tipo:'facultativo', abrangencia:'nacional' },

  // — Minas Gerais / Cataguases —
  { dm:'05-22', nome:'Santa Rita de Cássia (padroeira)', tipo:'feriado', abrangencia:'municipal', local:'Cataguases - MG',
    fonte:'Lei municipal 1.044/1981 (calendário de feriados locais do TRT-3)' },
  { dm:'07-07', nome:'Aniversário de Cataguases',        tipo:'feriado', abrangencia:'municipal', local:'Cataguases - MG',
    fonte:'Informado pelo responsável do sistema (28/11/2026)' },

  // — Paraíba / João Pessoa —
  { dm:'08-05', nome:'Nossa Senhora das Neves / Aniversário da Paraíba', tipo:'feriado', abrangencia:'estadual', local:'PB',
    fonte:'Feriado em toda a Paraíba (A União, jornal oficial do Estado); também aniversário de João Pessoa' },
  { dm:'06-24', nome:'São João',               tipo:'feriado', abrangencia:'municipal', local:'João Pessoa - PB',
    fonte:'Feriado municipal (Prefeitura de João Pessoa); planilha de feriados da Infra' },
  { dm:'12-08', nome:'Nossa Senhora da Conceição', tipo:'feriado', abrangencia:'municipal', local:'João Pessoa - PB',
    fonte:'Planilha de feriados da Infra ("Feriado Nordeste"); calendários públicos de João Pessoa' },

  // — Mato Grosso do Sul / Campo Grande —
  { dm:'10-11', nome:'Criação do Estado de Mato Grosso do Sul', tipo:'feriado', abrangencia:'estadual', local:'MS',
    fonte:'Decreto estadual de feriados de MS' },
  { dm:'06-13', nome:'Santo Antônio (padroeiro)',  tipo:'feriado', abrangencia:'municipal', local:'Campo Grande - MS',
    fonte:'Calendário municipal de Campo Grande' },
  { dm:'08-26', nome:'Aniversário de Campo Grande', tipo:'feriado', abrangencia:'municipal', local:'Campo Grande - MS',
    fonte:'Calendário municipal de Campo Grande' },
];

// Móveis, em dias a partir do Domingo de Páscoa (calculados por ano)
const FERIADOS_MOVEIS = [
  { delta:-48, nome:'Carnaval (segunda-feira)',      tipo:'facultativo', abrangencia:'nacional' },
  { delta:-47, nome:'Carnaval (terça-feira)',        tipo:'facultativo', abrangencia:'nacional' },
  { delta:-46, nome:'Quarta-feira de Cinzas (até 14h)', tipo:'facultativo', abrangencia:'nacional' },
  { delta: -2, nome:'Sexta-feira Santa',             tipo:'feriado',     abrangencia:'nacional' },
  { delta: 60, nome:'Corpus Christi',                tipo:'facultativo', abrangencia:'nacional' },
];

// Pontes definidas pela empresa, ano a ano (das planilhas de escala).
// Cadastre as do ano seguinte quando forem divulgadas.
// detalhe: aparece ao lado do nome no quadro de avisos e nas observações.
const PONTES_EMPRESA = [
  { data:'2026-01-02', nome:'Ano Novo' },
  { data:'2026-02-18', nome:'Quarta-feira de Cinzas', detalhe:'até 13h' },
  { data:'2026-06-05', nome:'Corpus Christi' },
  { data:'2026-12-24', nome:'Véspera de Natal',    detalhe:'sem expediente — compensação pelo banco de horas' },
  { data:'2026-12-31', nome:'Véspera de Ano Novo', detalhe:'sem expediente — compensação pelo banco de horas' },
];
