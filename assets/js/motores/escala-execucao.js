// Escala fixa de execução: em quais dias da semana cada sistema pode
// ser implantado.

// ═══════════════════════════════════════════════════════════════════
// ESCALA FIXA DE EXECUÇÃO — Middleware
// 0=Dom,1=Seg,2=Ter,3=Qua,4=Qui,5=Sex,6=Sáb  (getUTCDay())
// ═══════════════════════════════════════════════════════════════════
const ESCALA = [
  // [keywords_sistema, dias_permitidos, nome_dias]
  { kw:['azure devops','appsettings'],                             dias:[1,2,5], nome:'segunda, terça ou sexta' },
  { kw:['rabbitmq','proton','attendance'],                         dias:[2],     nome:'terça' },
  { kw:['websijur','web sijur'],                                   dias:[2,3],   nome:'terça ou quarta' },
  { kw:['rm totvs','rm-totvs'],                                    dias:[3,4],   nome:'quarta ou quinta' },
  { kw:['sgm'],                                                    dias:[2,3,4], nome:'terça, quarta ou quinta' },
  { kw:['ahm','thm'],                                              dias:[2,3,4], nome:'terça, quarta ou quinta' },
  { kw:['sensedia'],                                               dias:[3,4],   nome:'quarta ou quinta' },
  { kw:['datagas','papercut','ppm'],                               dias:[3],     nome:'quarta' },
  { kw:['f5','dns','domínio','dominios','control-m','smtp'],       dias:[4],     nome:'quinta' },
  { kw:['powerbuilder','aplicação cliente/servidor','aplicacao cliente/servidor'], dias:[2], nome:'terça' },
  { kw:['aplicativos de terceiros','terceiros/outros'],            dias:[2],     nome:'terça' },
];

const DIAS_PT = ['domingo','segunda-feira','terça-feira','quarta-feira','quinta-feira','sexta-feira','sábado'];

function validarEscala(sistemas, iniDate) {
  if (!iniDate || !sistemas || sistemas === 'nan') return null;
  const sis = sistemas.toLowerCase();
  const diaSemana = iniDate.getUTCDay(); // 0=Dom … 6=Sáb

  // A PRIMEIRA regra que casar decide, para o bem e para o mal. As regras
  // específicas (RM TOTVS, PROTON…) vêm antes das genéricas (cliente/
  // servidor, aplicativos de terceiros): um RM TOTVS na quinta está
  // permitido e não pode ser barrado pela regra genérica de terceiros.
  for (const regra of ESCALA) {
    // Palavra inteira: "thm" ou "f5" não podem casar dentro de outro nome
    const termo = regra.kw.find(k => contemTermo(sis, k));
    if (!termo) continue;
    if (regra.dias.includes(diaSemana)) return null;
    return `Sistema "${termo}" está na escala de ${regra.nome}. ` +
           `Esta GM está programada para ${DIAS_PT[diaSemana]}. ` +
           `Recomenda-se ajuste para ${regra.nome}.`;
  }
  return null; // nenhuma regra se aplica
}
