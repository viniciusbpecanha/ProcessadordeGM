// Observações técnicas (antiga "pré-aprovação"): alertas em tópicos
// gerados para cada GM. Não emite veredicto.

// ═══════════════════════════════════════════════════════════════════
// PRÉ-APROVAÇÃO ENGINE
// Baseado nos critérios do documento de Hard Stops e Score de Risco.
// Retorna { count, text } — quantidade de observações e o texto em tópicos.
// ═══════════════════════════════════════════════════════════════════

// Sistemas de alto risco
const HIGH_RISK_SYSTEMS = [
  'kafka','auth','autenticação','autenticacao','f5','api gateway','apigateway',
  'ldap','active directory','firewall','citrix','exchange','oracle','exadata',
  'kubernetes','openshift','eks','dns','dhcp','vpn','scada','adms',
];

// Sistemas críticos — nível máximo de risco
const CRITICAL_SYSTEMS = [
  'kafka','firewall','ldap','active directory','oracle','exadata','scada','adms',
];

// Reformulado: gera apenas observações sucintas e relevantes (formato em tópicos).
// NÃO emite mais veredicto (bloqueada/liberada/aprovada/reprovada) — apenas apoio analítico.
// Regras:
//  • Sem menção a fallback (não validável com os dados disponíveis).
//  • Sem redundância (uma única linha por tópico — ex.: duração consolidada).
//  • Apenas tópicos relevantes.
function computePreAprovacao(row) {
  // Sem coluna "Sistemas", o assunto é a melhor fonte para reconhecer
  // sistemas críticos e validar a escala de execução.
  const sistemas = (String(row['sistemas'] || '').trim()
                    || String(row['_textoFallback'] || '')).toLowerCase();
  const demanda  = String(row['demandas']    || '').toLowerCase();
  const categ    = String(row['categoria']   || '').toLowerCase();
  const durPrev  = parseFloat(String(row['duracao_prevista'] || '0').replace(',','.')) || 0;
  const iniRaw   = row['previsao_implantacao_inicio'];
  const fimRaw   = row['previsao_implantacao_fim'];
  const iniDate  = parseDateFixed(iniRaw);
  const fimDate  = parseDateFixed(fimRaw);

  const obs = [];

  // ── Duração da janela (consolidada — uma única linha) ──────────
  // Prioriza duração real (fim - início); usa duracao_prevista declarada como fallback.
  let durH = null;
  if (iniDate && fimDate) {
    durH = (fimDate - iniDate) / 3600000;
  } else if (durPrev > 0) {
    durH = durPrev;
  }
  if (durH !== null && durH >= 10) {
    const fmt = durH % 1 === 0 ? durH.toFixed(0) : durH.toFixed(1);
    obs.push(`Execução prevista de ${fmt} horas`);
  }

  // ── Data de implantação implausível (erro de digitação na origem) ──
  // Ex.: GM solicitada em 2026 com previsão para 2926.
  {
    const solDate = parseDateFixed(row['data_solicitacao']);
    if (iniDate && solDate) {
      const diasDeDiferenca = (iniDate - solDate) / 86400000;
      if (diasDeDiferenca > 365) {
        obs.push(`Previsão de implantação implausível (${dateToStr(iniDate).slice(0,10)}) — verificar data na origem`);
      }
    }
  }

  // ── Início em horário comercial ────────────────────────────────
  if (iniDate) {
    const h = iniDate.getUTCHours();
    if (h >= 8 && h < 18) {
      obs.push(`Início em horário comercial (${String(h).padStart(2,'0')}h)`);
    }
  }

  // ── Validação contra Escala Fixa de Execução ──────────────────
  if (iniDate) {
    const alertaEscala = validarEscala(sistemas, iniDate);
    if (alertaEscala) obs.push(alertaEscala);
  }

  // ── Sistemas críticos / alto risco ────────────────────────────
  // Palavra inteira: "eks" não pode casar dentro de outro nome
  const foundCritical = CRITICAL_SYSTEMS.filter(s => contemTermo(sistemas, s));
  const foundHighRisk = HIGH_RISK_SYSTEMS.filter(s => contemTermo(sistemas, s) && !foundCritical.includes(s));
  if (foundCritical.length > 0) {
    obs.push(`Sistema crítico envolvido: ${foundCritical.join(', ')}`);
  } else if (foundHighRisk.length > 0) {
    obs.push(`Sistema de alto risco: ${foundHighRisk.join(', ')}`);
  }

  // ── Categoria sensível ─────────────────────────────────────────
  if (categ.includes('infraestrutura') || categ.includes('banco de dados')) {
    obs.push('Categoria de infraestrutura ou banco de dados');
  }

  // ── Demanda corretiva ──────────────────────────────────────────
  if (demanda.startsWith('corretiva')) {
    obs.push('Demanda corretiva');
  }

  // ── Deploy de aplicação ultrapassando meia-noite ──────────────
  const isAppTeam = computeResponsavel(row).toLowerCase().includes('aplicação');
  const isDeploySystem = /aplicação web|aplicacao web|web service|aplicação cliente\/servidor|aplicacao cliente\/servidor/i.test(sistemas);
  if (isAppTeam && isDeploySystem && iniDate && fimDate) {
    const iniDay = Date.UTC(iniDate.getUTCFullYear(), iniDate.getUTCMonth(), iniDate.getUTCDate());
    const fimDay = Date.UTC(fimDate.getUTCFullYear(), fimDate.getUTCMonth(), fimDate.getUTCDate());
    if (fimDay > iniDay) {
      obs.push('Deploy de aplicação ultrapassa a meia-noite do dia de início');
    }
  }

  const text = obs.length ? obs.map(o => '• ' + o).join('\n') : '';

  return { count: obs.length, text };
}
