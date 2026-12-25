const firewall = {
  "pageTitle": "Firewall",
  "installWarning": {
    "title": "Componentes do firewall não detectados",
    "description": "O gerenciador de pacotes (apt/dnf/apk/...) será executado com configuração padrão e os serviços serão habilitados ao término.",
    "btnInstall": "Instalar agora"
  },
  "statusCard": {
    "label": "Estado do Firewall (UFW)",
    "verifying": "Verificando...",
    "btnDisable": "Desativar",
    "btnEnable": "Ativar"
  },
  "securityAudit": {
    "title": "Auditoria de Segurança (Premium)",
    "btnStartAudit": "Iniciar análise",
    "scannerChecking": "verificando…",
    "btnInstallScanner": "Instalar",
    "scanProgress": "Progresso da verificação",
    "scanAi": "Análise IA: 0%",
    "noReports": "Não há auditorias concluídas. Inicie uma nova para começar.",
    "scannerInstalled": "Instalado",
    "scannerMissing": "Não instalado",
    "scannerUnknown": "Não foi possível verificar"
  },
  "ufwRules": {
    "title": "Regras UFW",
    "btnNewRule": "Nova regra",
    "btnAllowCloudflare": "Permitir Cloudflare",
    "searchPlaceholder": "Buscar porta, IP ou comentário…"
  },
  "fail2ban": {
    "btnBanIp": "Banir IP",
    "missingTitle": "O Fail2ban não está instalado",
    "missingDescription": "Bloqueia os IPs que falham repetidamente ao iniciar sessão. Instale-o para proteger este servidor.",
    "stoppedTitle": "O Fail2ban está parado",
    "stoppedDescription": "Enquanto não estiver em execução, não bloqueia nenhum IP.",
    "errorTitle": "Não foi possível consultar o Fail2ban",
    "btnStart": "Iniciar",
    "starting": "A iniciar o Fail2ban…",
    "started": "O Fail2ban está em execução.",
    "installing": "A instalar o Fail2ban… pode demorar alguns minutos."
  },
  "ruleDialog": {
    "title": "Nova regra UFW",
    "labelAction": "Ação",
    "optionAllow": "Permitir",
    "optionDeny": "Negar",
    "optionReject": "Rejeitar",
    "labelProtocol": "Protocolo",
    "optionAny": "Qualquer",
    "labelPort": "Porta",
    "placeholderPort": "25 ou 8080:8090",
    "labelFromIp": "A partir do IP",
    "placeholderFromIp": "any ou 192.168.0.0/24",
    "labelComment": "Comentário (opcional)",
    "placeholderComment": "SMTP de entrada",
    "btnCancel": "Cancelar",
    "btnAdd": "Adicionar regra",
    "portHint": "Vazio: todas as portas desse IP."
  },
  "banDialog": {
    "title": "Banir IP manualmente",
    "labelIp": "Endereço IP",
    "placeholderIp": "192.168.1.100",
    "labelJail": "Jail",
    "btnCancel": "Cancelar",
    "btnBan": "Banir"
  },
  "auditReportDialog": {
    "title": "Relatório de auditoria de segurança",
    "btnClose": "Fechar"
  },
  "aiAssistant": {
    "btnSuggestRules": "Sugerir regras (IA)",
    "btnSuggestBans": "Sugerir banimentos (IA)",
    "btnAnalyze": "Análise IA",
    "promptUfw": "Analise o firewall UFW do servidor conectado: reveja o estado e as regras atuais (use a ferramenta firewall.ufw_status) e sugira regras UFW inteligentes para melhorar a segurança sem quebrar os serviços em uso. Para cada regra proposta, explique o porquê e inclua o comando `ufw` exato para aplicá-la.",
    "promptFail2ban": "Analise o Fail2ban no servidor conectado: reveja as jails configuradas e os IPs banidos (use a ferramenta firewall.fail2ban_status) e sugira banimentos e melhorias de configuração para protegê-lo contra ataques de força bruta. Indique jail, IP/intervalo e motivo, e os comandos para aplicá-los.",
    "promptAnalyze": "Faça uma análise geral de segurança do firewall no servidor conectado. Revise o estado do UFW e do Fail2ban (use as ferramentas firewall.ufw_status e firewall.fail2ban_status), identifique riscos, portas expostas e configurações fracas, e entregue recomendações priorizadas com os comandos para aplicá-las.",
    "analyzeRule": "Analisar com IA",
    "promptRule": "Analise esta regra UFW existente no servidor conectado. Explique qual tráfego ela permite ou bloqueia, avalie seus riscos e recomende se deve ser mantida, ajustada ou substituída. Se propuser mudanças, inclua os comandos exatos.\n\nRegra #{number}\nAção: {action}\nDestino/porta: {to}\nOrigem: {from}\nProtocolo: {proto}\nComentário: {comment}"
  },
  "labels": {
    "active": "Ativo",
    "inactive": "Inativo",
    "installingText": "Instalando UFW e Fail2ban… pode levar alguns minutos.",
    "installSuccessText": "Firewall instalado com sucesso.",
    "cfEdgeBlockQuestion": "Bloquear {ip} também no Cloudflare edge?",
    "findingsCount": "{n} constatações encontradas",
    "completedAt": "Concluído em {time}",
    "scanAiProgress": "Análise IA: {pct}%",
    "overallRisk": "Risco Geral",
    "unknown": "DESCONHECIDO",
    "keyThreats": "Ameaças principais",
    "recommendations": "Recomendações",
    "findingsTitle": "Constatações ({n})",
    "moreFindingsCount": "+{n} constatações mais",
    "scanLynisProgress": "Lynis: {pct}%",
    "scanRkhunterProgress": "Rkhunter: {pct}%",
    "scanChkrootkitProgress": "Chkrootkit: {pct}%"
  },
  "empty": {
    "noJails": "Sem jails ativos"
  },
  "actions": {
    "unban": "Desbloquear",
    "blockInCloudflare": "Bloquear no Cloudflare",
    "dismiss": "Descartar"
  },
  "confirm": {
    "deleteRuleMsg": "Excluir a regra #{number}?",
    "deleteRuleTitle": "Excluir regra",
    "disableFwMsg": "Desativar o firewall? O servidor ficará sem proteção de rede.",
    "disableFwTitle": "Desativar firewall",
    "disableFwBtn": "Sim, desativar",
    "cfAllowMsg": "Regras UFW serão adicionadas para permitir 80/443 dos intervalos oficiais de Cloudflare. Continuar?",
    "cfAllowTitle": "Permitir IPs da Cloudflare",
    "cfAllowBtn": "Continuar",
    "sshWarning": "Inclui o acesso SSH: pode perder a ligação ao servidor.",
    "unbanMsg": "Desbloquear {ip} em {jail}?"
  },
  "toasts": {
    "ruleDeleted": "Regra excluída",
    "errorDelete": "Erro ao excluir",
    "ipUnbanned": "{ip} desbloqueada",
    "errorUnban": "Erro ao desbloquear",
    "fwEnabled": "Firewall ativado",
    "errorEnable": "Erro ao ativar",
    "fwDisabled": "Firewall desativado",
    "errorDisable": "Erro ao desativar",
    "fwInstalled": "Firewall instalado",
    "ruleAdded": "Regra adicionada",
    "ipBanned": "{ip} banido em {jail}",
    "errorBan": "Erro ao banir",
    "cfRulesApplied": "Regras do Cloudflare aplicadas ({applied})",
    "errorCfRules": "Erro ao aplicar regras do Cloudflare",
    "errorStartAudit": "Erro ao iniciar auditoria",
    "auditCompleted": "Auditoria concluída",
    "auditFailed": "Auditoria falhou",
    "errorLoadReport": "Erro ao carregar relatório",
    "reportOf": "Relatório de {date}"
  },
  "errors": {
    "addRule": "Erro ao adicionar regra",
    "portOrIp": "Indique uma porta ou um IP de origem.",
    "rangeProtocol": "Para um intervalo de portas escolha TCP ou UDP."
  },
  "runtime": {
    "statusError": "Não foi possível consultar o estado",
    "rulesLoadError": "Não foi possível carregar as regras.",
    "loggingSaved": "Nível de registro salvo.",
    "loggingSaveError": "Não foi possível salvar o nível de registro."
  },
  "settingsUi": {
    "ufwLog": "Registro UFW",
    "related": "Relacionados",
    "title": "Configurações do firewall",
    "description": "Registo UFW do servidor ativo e módulos relacionados.",
    "sectionsLabel": "Seções de configuração do firewall",
    "limit": "Limitar",
    "serverSettingHint": "Esta configuração altera o servidor ativo.",
    "logLevel": "Nível de registro",
    "off": "Desativado",
    "low": "Baixo",
    "medium": "Médio",
    "high": "Alto",
    "full": "Completo",
    "saveLevel": "Salvar nível",
    "relatedModules": "Módulos relacionados"
  },
  "table": {
    "number": "N.º",
    "source": "Origem",
    "direction": "Direção",
    "comment": "Comentário",
    "in": "Entrada",
    "out": "Saída",
    "forward": "Encaminhado",
    "all": "Todos",
    "blockedIps": "IPs bloqueados",
    "jails": "Jails",
    "searchIp": "Pesquisar IP…",
    "searchJail": "Pesquisar jail…",
    "bannedNow": "Bloqueados agora",
    "bannedTotal": "Total bloqueados",
    "failed": "Tentativas falhadas"
  }
} as const;

export default firewall;
