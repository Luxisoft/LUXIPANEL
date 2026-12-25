const nginx = {
  "placeholders": {
    "domain": "exemplo.com",
    "aliases": "www.exemplo.com, app.exemplo.com",
    "docRoot": "/var/www/exemplo.com",
    "email": "admin@exemplo.com",
    "appDomain": "app.exemplo.com"
  },
  "pageTitle": "NGINX",
  "settings": {
    "title": "Configurações do NGINX",
    "button": "Configurações",
    "description": "Preferências da tabela e do diagnóstico com IA.",
    "sites": "Sites",
    "upstreams": "Pools de tráfego",
    "ai": "Assistente IA",
    "pagination": "Paginação",
    "sitesPageSize": "Linhas por página na tabela de sites.",
    "upstreamsPageSize": "Linhas por página na tabela de grupos de tráfego.",
    "actions": "Ações visíveis",
    "actionsHelp": "Escolha as ações no menu de cada linha. Só altera a vista.",
    "aiHelp": "O assistente lê um excerto de diagnóstico limitado e sem dados sensíveis e sugere próximos passos. Estes botões não aplicam alterações.",
    "submitMode": "Ao abrir um diagnóstico",
    "auto": "Enviar pedido",
    "prefill": "Deixar para revisão",
    "logLines": "Máximo de linhas de log",
    "privacy": "Cabeçalhos sensíveis, valores das consultas e endereços IP são ocultados antes de os excertos de registo chegarem ao assistente."
  },
  "overview": {
    "eyebrow": "VERIFICAÇÃO DO SERVIÇO",
    "heading": "NGINX num relance",
    "description": "Verifique se o NGINX está em execução, se a configuração é válida e o que fazer a seguir.",
    "diagnose": "Diagnosticar com IA",
    "loading": "A verificar NGINX…",
    "openSites": "Ver sites",
    "siteDiagnosis": "Investigar um site",
    "siteDiagnosisHelp": "Escolha um site para analisar as definições e os erros recentes com o assistente.",
    "aiUnavailable": "Ative os Agentes IA e as ferramentas de leitura do NGINX para usar o diagnóstico.",
    "customSiteReadOnly": "Este site tem diretivas personalizadas. Peça a um administrador para o editar em segurança.",
    "selectSite": "Escolha um site para ler os seus registos.",
    "checking": "A verificar a configuração…",
    "aiOverviewPrompt": "Inspecione o NGINX no servidor ligado com nginx.status e nginx.list_sites. Se permitido, execute nginx.test_config e leia os erros recentes. Explique as evidências, priorize problemas e proponha passos sem aplicar alterações.",
    "aiSitePrompt": "Diagnostique o site NGINX {site} no servidor ligado. Use nginx.inspect_site e nginx.tail_error_log com site={site} e lines={lines}. Explique as evidências e proponha passos sem aplicar alterações.",
    "aiLogsPrompt": "Analise as últimas {lines} linhas do registo NGINX {type} para {site}. Use {tool}; explique causas prováveis e proponha passos sem aplicar alterações.",
    "aiGlobalSite": "global (omita o parâmetro site)"
  },
  "tabs": {
    "overview": "Resumo",
    "sitesHttps": "Sites e HTTPS",
    "traffic": "Tráfego",
    "service": "Serviço",
    "sites": "Sites",
    "reverseProxy": "Proxy reverso",
    "balance": "Balanceamento",
    "performance": "Desempenho",
    "ssl": "SSL/TLS",
    "logs": "Registos",
    "status": "Estado"
  },
  "sites": {
    "heading": "Sites Nginx",
    "btnNewSite": "Novo site",
    "tableTitle": "sites",
    "descriptionPre": "Server blocks em",
    "descriptionMid": ". Editar valida com",
    "descriptionPost": "antes de recarregar."
  },
  "proxy": {
    "formHeading": "Novo reverse proxy",
    "formDescription": "Com vários upstreams é gerado um pool com balanceamento.",
    "labelDomain": "Domínio",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ Adicionar upstream",
    "labelBalance": "Balanceamento",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Forçar HTTPS",
    "btnPreview": "Pré-visualizar",
    "btnCreate": "Criar"
  },
  "ssl": {
    "heading": "Certificados SSL/TLS",
    "description": "Let's Encrypt via o módulo SSL. «Habilitar HTTPS» emite o certificado e injeta as diretivas TLS no site.",
    "btnEnableHttps": "Habilitar HTTPS num site",
    "certInfoPre": "O certificado é emitido com Let's Encrypt por site (botão",
    "certInfoMid": "ou a ação de linha na aba",
    "certInfoPost": "e se renova automaticamente pelo timer de certbot no servidor.",
    "renewalTitle": "Renovação automática",
    "renewalChecking": "A verificar a renovação…",
    "renewalActive": "A renovação automática está ativa. O NGINX recarrega após a renovação.",
    "renewalMissing": "A renovação automática ainda não está ativa neste servidor.",
    "renewalMissingHook": "A tarefa de renovação está ativa, mas falta recarregar o NGINX depois.",
    "renewalMissingScheduler": "O recarregamento do NGINX está pronto, mas a renovação não está agendada.",
    "renewalNoCertbot": "O Certbot não está instalado neste servidor.",
    "renewalConfigure": "Configurar renovação",
    "renewalTest": "Testar renovação",
    "renewalConfiguring": "A configurar a renovação…",
    "renewalTesting": "A testar a renovação…",
    "renewalConfigured": "Renovação automática configurada.",
    "renewalFailed": "Não foi possível verificar ou configurar a renovação.",
    "renewalTestSuccess": "O teste de renovação passou.",
    "renewalTestFailed": "O teste de renovação falhou.",
    "renewalWarning": "A renovação automática precisa de atenção.",
    "siteRenewalTitle": "Renovação HTTPS do site",
    "siteRenewalActive": "O certificado deste site tem renovação automática ativa.",
    "siteRenewalNoHttps": "Este site ainda não tem HTTPS. Ative-o para emitir um certificado.",
    "siteRenewalExternal": "Este site usa um certificado não gerido pelo Certbot. Verifique a renovação com o fornecedor.",
    "siteRenewalMissingConfig": "O Certbot não tem um ficheiro de renovação para este certificado. Configurar o agendamento global não resolverá o problema.",
    "siteRenewalMissingCertificate": "O ficheiro do certificado configurado para este site não existe no servidor. Verifique o HTTPS antes de renovar.",
    "siteRenewalCertbotMissing": "O Certbot não está instalado neste servidor.",
    "siteRenewalSchedulerMissing": "O certificado está registado no Certbot, mas o agendamento ou o recarregamento do NGINX precisa de atenção.",
    "siteRenewalUnknown": "Não foi possível verificar a renovação deste site.",
    "siteRenewalScopeHelp": "A configuração e o teste do Certbot aplicam-se a todos os certificados registados neste servidor.",
    "siteRenewalTestAll": "Testar todos os certificados"
  },
  "logs": {
    "labelSite": "Site",
    "optionGlobal": "— Global —",
    "labelType": "Tipo",
    "labelLines": "Linhas",
    "btnRefresh": "Atualizar",
    "labelAutoRefresh": "Auto (5s)",
    "outputPlaceholder": "Selecione os filtros e clique em «Atualizar»."
  },
  "status": {
    "serviceControlHeading": "Controlo do serviço",
    "btnStart": "Iniciar",
    "btnStop": "Parar",
    "btnRestart": "Reiniciar",
    "btnReload": "Recarregar",
    "globalConfHeading": "nginx.conf global",
    "btnEditConf": "Editar (avançado)",
    "confLoading": "Carregando…"
  },
  "balance": {
    "heading": "Balanceamento de carga",
    "labelPublicDomain": "Domínio público",
    "labelBackendServers": "Servidores backend (App 1, App 2, …)",
    "btnAddServer": "+ Adicionar servidor",
    "labelMethod": "Método",
    "optionRoundRobin": "round-robin (equitativo)",
    "optionLeastConn": "least_conn (menos conexões)",
    "optionIpHash": "ip_hash (sessão persistente)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Forçar HTTPS",
    "btnPreview": "Pré-visualizar",
    "btnCreate": "Criar balanceador",
    "previewHeading": "Pré-visualização",
    "previewPlaceholder": "Clique em «Pré-visualizar» para ver a configuração gerada.",
    "descriptionPre": "Distribui tráfego entre vários servidores ou processos. É gerado um bloco",
    "descriptionMid": "e um site que faz",
    "descriptionPost": "para ele.",
    "diagram": "Usuário → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "Melhorar desempenho",
    "compressionHeading": "Compressão e cache",
    "labelGzip": "Compressão gzip",
    "labelGzipLevel": "Nível gzip (1–9)",
    "labelSendfile": "Servir arquivos estáticos rápido (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (descritores de ficheiro)",
    "labelProxyCache": "Cache de respostas proxied (proxy_cache)",
    "labelCacheDays": "Validade do cache proxied (dias)",
    "connectionsHeading": "Conexões",
    "labelKeepalive": "keepalive_timeout (s)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto ou um número",
    "labelWorkerConns": "worker_connections (concorrência por worker)",
    "workerConnsNote": "Conexões simultâneas aprox. = worker_processes × worker_connections.",
    "btnApply": "Aplicar e validar",
    "descriptionPre": "Comprime respostas, serve estáticos rápido (sendfile + open_file_cache), reutiliza conexões e suporta mais conexões concorrentes. Aplicado via",
    "descriptionMid": "e ajustes em",
    "descriptionPost": ", validado com",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "Novo site",
    "labelType": "Tipo",
    "optionStatic": "Estático",
    "optionPhp": "PHP-FPM",
    "optionProxy": "Proxy reverso",
    "labelDomain": "Domínio",
    "labelAliases": "Aliases",
    "aliasesSuffix": "(separados por espaço)",
    "labelDocRoot": "Raiz dos documentos",
    "labelPhpSocket": "Socket PHP-FPM",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "Passar cabeçalhos WebSocket",
    "labelForceHttps": "Forçar HTTPS",
    "labelExtraDirectives": "Diretivas extra",
    "extraDirectivesSuffix": "(opcional)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "Cancelar",
    "btnAdvanced": "Avançado",
    "btnAdvancedTitle": "Editar a configuração gerada linha a linha",
    "btnSave": "Guardar"
  },
  "advDialog": {
    "titleEdit": "Editar configuração",
    "labelFileName": "Nome do ficheiro",
    "btnCancel": "Cancelar",
    "btnSave": "Guardar e validar"
  },
  "httpsDialog": {
    "titleEnable": "Habilitar HTTPS",
    "labelSite": "Site",
    "labelEmail": "Email (Let's Encrypt)",
    "btnCancel": "Cancelar",
    "btnSubmit": "Emitir e aplicar"
  },
  "labels": {
    "yes": "Sim",
    "no": "Não",
    "active": "Ativo",
    "inactive": "Inativo",
    "service": "Serviço",
    "running": "Ativo",
    "stopped": "Parado",
    "version": "Versão",
    "activeSites": "Sites ativos",
    "ok": "OK",
    "error": "Erro",
    "cfBannerMsg": "Site criado. Apontar {domain} para este servidor no Cloudflare?"
  },
  "actions": {
    "cfBannerCreateDns": "Criar registro DNS",
    "cfBannerClose": "Fechar"
  },
  "titles": {
    "editSite": "Editar {name}",
    "editSiteAdv": "Editar {name} (avançado)",
    "newSiteAdv": "Novo site (avançado)",
    "editNginxConf": "Editar nginx.conf"
  },
  "toasts": {
    "errorLoadSites": "Não foi possível carregar os sites",
    "siteDisabled": "Site desativado",
    "siteEnabled": "Site ativado",
    "errorToggleSite": "Não foi possível alterar o status",
    "siteDeleted": "Site excluído",
    "errorDeleteSite": "Não foi possível excluir",
    "errorLoadLogs": "Não foi possível ler os logs",
    "errorLoadStatus": "Não foi possível obter o status",
    "errorReadConf": "Não foi possível ler nginx.conf",
    "errorLoadPerf": "Não foi possível ler o desempenho",
    "confSaved": "Configuração salva e validada",
    "siteCreated": "Site criado",
    "siteUpdated": "Site atualizado",
    "errorPreview": "Não foi possível visualizar",
    "proxyCreated": "Proxy reverso criado",
    "issuingCert": "Emitindo certificado… pode levar tempo",
    "httpsEnabled": "HTTPS ativado",
    "svcActionDone": "Ação «{action}» concluída",
    "svcActionOk": "nginx: ação «{action}» concluída",
    "svcActionFailed": "Falha na ação «{action}»",
    "lbCreated": "Balanceador criado",
    "perfApplied": "Desempenho aplicado e validado"
  },
  "errors": {
    "errorReadSiteConf": "Não foi possível ler a configuração",
    "indicateDomainFirst": "Indique o domínio antes de passar para avançado",
    "domainRequired": "O domínio é obrigatório",
    "errorSaveSite": "Erro ao salvar o site",
    "indicateFileName": "Indique o nome do arquivo",
    "nginxTestFailedSave": "nginx -t falhou ou não foi possível salvar",
    "domainAndUpstreamRequired": "Domínio e pelo menos um upstream são obrigatórios",
    "errorCreateProxy": "Não foi possível criar o proxy",
    "siteAndEmailRequired": "Site e email são obrigatórios",
    "errorIssueCert": "Não foi possível emitir o certificado",
    "domainAndTwoServersRequired": "Indique o domínio e pelo menos 2 servidores backend",
    "errorCreateLb": "Não foi possível criar o balanceador",
    "nginxTestFailedApply": "nginx -t falhou ou não foi possível aplicar"
  },
  "confirm": {
    "deleteSiteTitle": "Excluir site",
    "deleteSiteBody": "O bloco de servidor \"{name}\" e seu symlink serão excluídos. Esta ação não pode ser desfeita.",
    "svcActionBody": "Executar «{action}» no serviço nginx?"
  },
  "empty": {
    "logsEmpty": "(vazio)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "Site",
        "domains": "Domínios",
        "kind": "Tipo",
        "target": "Root / Proxy",
        "ssl": "SSL",
        "renewal": "Renovação HTTPS",
        "estado": "Estado"
      },
      "filters": {
        "searchSite": "Buscar site…",
        "estado": "Estado",
        "estadoActivo": "Ativo",
        "estadoInactivo": "Inativo",
        "kind": "Tipo"
      },
      "rowActions": {
        "edit": "Editar",
        "toggle": "Ativar / Desativar",
        "ssl": "Habilitar HTTPS",
        "renewal": "Ver renovação HTTPS",
        "delete": "Excluir"
      },
      "badges": {
        "estadoActivo": "Ativo",
        "estadoInactivo": "Inativo",
        "sslYes": "Sim",
        "sslNo": "Não",
        "renewalActive": "Ativa",
        "renewalAttention": "Precisa de atenção",
        "renewalExternal": "Externo",
        "renewalNoHttps": "Sem HTTPS",
        "renewalUnknown": "Indisponível"
      }
    },
    "upstreams": {
      "columns": {
        "name": "Nome",
        "kind": "Tipo",
        "servers": "Servidores",
        "ssl": "HTTPS",
        "file": "Arquivo"
      },
      "filters": {
        "search": "Pesquisar domínio, servidor ou arquivo…"
      },
      "badges": {
        "direct": "Direto",
        "pool": "Grupo",
        "other": "Outro"
      }
    }
  }
} as const;

export default nginx;
