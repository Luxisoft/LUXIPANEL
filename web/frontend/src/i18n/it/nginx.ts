const nginx = {
  "placeholders": {
    "domain": "esempio.it",
    "aliases": "www.esempio.it, app.esempio.it",
    "docRoot": "/var/www/esempio.it",
    "email": "admin@esempio.it",
    "appDomain": "app.esempio.it"
  },
  "pageTitle": "NGINX",
  "settings": {
    "title": "Impostazioni NGINX",
    "button": "Impostazioni",
    "description": "Preferenze della tabella e della diagnosi IA.",
    "sites": "Siti",
    "upstreams": "Pool di traffico",
    "ai": "Assistente IA",
    "pagination": "Paginazione",
    "sitesPageSize": "Righe per pagina nella tabella dei siti.",
    "upstreamsPageSize": "Righe per pagina nella tabella dei pool di traffico.",
    "actions": "Azioni visibili",
    "actionsHelp": "Scegli le azioni nel menu di ogni riga. Cambia solo la visualizzazione.",
    "aiHelp": "L'assistente legge un estratto diagnostico limitato e ripulito, poi suggerisce i passi successivi. Questi pulsanti non applicano modifiche.",
    "submitMode": "All’apertura di una diagnosi",
    "auto": "Invia richiesta",
    "prefill": "Prepara per la revisione",
    "logLines": "Numero massimo di righe di log",
    "privacy": "Intestazioni sensibili, valori delle query e indirizzi IP sono nascosti prima che gli estratti dei log raggiungano l'assistente."
  },
  "overview": {
    "eyebrow": "CONTROLLO DEL SERVIZIO",
    "heading": "NGINX a colpo d’occhio",
    "description": "Verifica se NGINX è in esecuzione, se la configurazione è valida e cosa fare dopo.",
    "diagnose": "Diagnostica con IA",
    "loading": "Verifica NGINX…",
    "openSites": "Mostra siti",
    "siteDiagnosis": "Analizza un sito",
    "siteDiagnosisHelp": "Scegli un sito per esaminarne le impostazioni e gli errori recenti con l'assistente.",
    "aiUnavailable": "Attiva gli agenti IA e gli strumenti di lettura NGINX per usare la diagnosi.",
    "customSiteReadOnly": "Questo sito contiene direttive personalizzate. Chiedi a un amministratore di modificarlo in sicurezza.",
    "selectSite": "Scegli un sito per leggere i suoi log.",
    "checking": "Verifica della configurazione…",
    "aiOverviewPrompt": "Esamina NGINX sul server connesso con nginx.status e nginx.list_sites. Se consentito, esegui nginx.test_config e leggi gli errori recenti. Spiega le prove, dai priorità ai problemi e proponi passi senza applicare modifiche.",
    "aiSitePrompt": "Diagnostica il sito NGINX {site} sul server connesso. Usa nginx.inspect_site e nginx.tail_error_log con site={site} e lines={lines}. Spiega le prove e proponi passi senza applicare modifiche.",
    "aiLogsPrompt": "Analizza le ultime {lines} righe del log NGINX {type} per {site}. Usa {tool}; spiega le cause probabili e proponi passi senza applicare modifiche.",
    "aiGlobalSite": "globale (ometti il parametro site)"
  },
  "tabs": {
    "overview": "Panoramica",
    "sitesHttps": "Siti e HTTPS",
    "traffic": "Traffico",
    "service": "Servizio",
    "sites": "Siti",
    "reverseProxy": "Proxy inverso",
    "balance": "Bilanciamento",
    "performance": "Prestazioni",
    "ssl": "SSL/TLS",
    "logs": "Log",
    "status": "Stato"
  },
  "sites": {
    "heading": "Siti NGINX",
    "btnNewSite": "Nuovo sito",
    "tableTitle": "siti",
    "descriptionPre": "Server block in",
    "descriptionMid": ". Modifica convalida con",
    "descriptionPost": "prima di ricaricare."
  },
  "proxy": {
    "formHeading": "Nuovo reverse proxy",
    "formDescription": "Con più upstream viene generato un pool con bilanciamento.",
    "labelDomain": "Dominio",
    "labelUpstreams": "Upstream",
    "btnAddUpstream": "+ Aggiungi upstream",
    "labelBalance": "Bilanciamento",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Forza HTTPS",
    "btnPreview": "Visualizza anteprima",
    "btnCreate": "Crea"
  },
  "ssl": {
    "heading": "Certificati SSL/TLS",
    "description": "Let's Encrypt tramite il modulo SSL. «Abilita HTTPS» emette il certificato e inietta le direttive TLS nel sito.",
    "btnEnableHttps": "Abilita HTTPS su un sito",
    "certInfoPre": "Il certificato viene emesso con Let's Encrypt per sito (pulsante",
    "certInfoMid": "o l'azione di riga nella scheda",
    "certInfoPost": "e si rinnova automaticamente dal timer certbot nel server.",
    "renewalTitle": "Rinnovo automatico",
    "renewalChecking": "Controllo del rinnovo…",
    "renewalActive": "Il rinnovo automatico è attivo. NGINX si ricarica dopo il rinnovo.",
    "renewalMissing": "Il rinnovo automatico non è ancora attivo su questo server.",
    "renewalMissingHook": "L'attività di rinnovo è attiva, ma manca il successivo ricaricamento di NGINX.",
    "renewalMissingScheduler": "Il ricaricamento di NGINX è pronto, ma il rinnovo non è programmato.",
    "renewalNoCertbot": "Certbot non è installato su questo server.",
    "renewalConfigure": "Configura rinnovo",
    "renewalTest": "Prova rinnovo",
    "renewalConfiguring": "Configurazione del rinnovo…",
    "renewalTesting": "Prova del rinnovo…",
    "renewalConfigured": "Rinnovo automatico configurato.",
    "renewalFailed": "Impossibile controllare o configurare il rinnovo.",
    "renewalTestSuccess": "Prova di rinnovo riuscita.",
    "renewalTestFailed": "Prova di rinnovo non riuscita.",
    "renewalWarning": "Il rinnovo automatico richiede attenzione.",
    "siteRenewalTitle": "Rinnovo HTTPS del sito",
    "siteRenewalActive": "Il certificato di questo sito ha il rinnovo automatico attivo.",
    "siteRenewalNoHttps": "Questo sito non ha ancora HTTPS. Attivalo per ottenere un certificato.",
    "siteRenewalExternal": "Questo sito usa un certificato non gestito da Certbot. Verifica il rinnovo presso il provider.",
    "siteRenewalMissingConfig": "Certbot non ha un file di rinnovo per questo certificato. Configurare la pianificazione globale non risolverà il problema.",
    "siteRenewalMissingCertificate": "Il file del certificato configurato per questo sito non esiste sul server. Controlla HTTPS prima di rinnovare.",
    "siteRenewalCertbotMissing": "Certbot non è installato su questo server.",
    "siteRenewalSchedulerMissing": "Il certificato è registrato con Certbot, ma pianificazione o ricaricamento di NGINX richiedono attenzione.",
    "siteRenewalUnknown": "Impossibile verificare il rinnovo di questo sito.",
    "siteRenewalScopeHelp": "La configurazione e la prova di Certbot si applicano a tutti i certificati registrati su questo server.",
    "siteRenewalTestAll": "Prova tutti i certificati"
  },
  "logs": {
    "labelSite": "Sito",
    "optionGlobal": "— Globale —",
    "labelType": "Tipo",
    "labelLines": "Righe",
    "btnRefresh": "Aggiorna",
    "labelAutoRefresh": "Auto (5s)",
    "outputPlaceholder": "Seleziona i filtri e premi «Aggiorna»."
  },
  "status": {
    "serviceControlHeading": "Controllo servizio",
    "btnStart": "Avvia",
    "btnStop": "Arresta",
    "btnRestart": "Riavvia",
    "btnReload": "Ricarica",
    "globalConfHeading": "nginx.conf globale",
    "btnEditConf": "Modifica (avanzato)",
    "confLoading": "Caricamento..."
  },
  "balance": {
    "heading": "Bilanciamento del carico",
    "labelPublicDomain": "Dominio pubblico",
    "labelBackendServers": "Server backend (App 1, App 2, ...)",
    "btnAddServer": "+ Aggiungi server",
    "labelMethod": "Metodo",
    "optionRoundRobin": "round-robin (equo)",
    "optionLeastConn": "least_conn (meno connessioni)",
    "optionIpHash": "ip_hash (sessione appiccicosa)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Forza HTTPS",
    "btnPreview": "Visualizza anteprima",
    "btnCreate": "Crea bilanciatore",
    "previewHeading": "Anteprima",
    "previewPlaceholder": "Premi «Anteprima» per vedere la configurazione generata.",
    "descriptionPre": "Distribuisce il traffico tra più server o processi. Genera un blocco",
    "descriptionMid": "e un sito che esegue",
    "descriptionPost": "verso di esso.",
    "diagram": "Utente → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "Migliora le prestazioni",
    "compressionHeading": "Compressione e cache",
    "labelGzip": "Compressione gzip",
    "labelGzipLevel": "Livello gzip (1–9)",
    "labelSendfile": "Servi file statici velocemente (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (descrittori di file)",
    "labelProxyCache": "Cache di risposte proxy (proxy_cache)",
    "labelCacheDays": "Validità cache proxied (giorni)",
    "connectionsHeading": "Connessioni",
    "labelKeepalive": "keepalive_timeout (s)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto o un numero",
    "labelWorkerConns": "worker_connections (concorrenza per worker)",
    "workerConnsNote": "Connessioni simultanee circa = worker_processes × worker_connections.",
    "btnApply": "Applica e valida",
    "descriptionPre": "Comprime le risposte, serve i file statici velocemente (sendfile + open_file_cache), riutilizza le connessioni e supporta più connessioni simultanee. Si applica tramite",
    "descriptionMid": "e impostazioni in",
    "descriptionPost": ", convalidate con",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "Nuovo sito",
    "labelType": "Tipo",
    "optionStatic": "Statico",
    "optionPhp": "PHP-FPM",
    "optionProxy": "proxy inverso",
    "labelDomain": "Dominio",
    "labelAliases": "Alias",
    "aliasesSuffix": "(separati da spazi)",
    "labelDocRoot": "Radice dei documenti",
    "labelPhpSocket": "Socket PHP-FPM",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "Passa header WebSocket",
    "labelForceHttps": "Forza HTTPS",
    "labelExtraDirectives": "Direttive extra",
    "extraDirectivesSuffix": "(facoltativo)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "Annulla",
    "btnAdvanced": "Avanzato",
    "btnAdvancedTitle": "Modifica la configurazione generata riga per riga",
    "btnSave": "Salva"
  },
  "advDialog": {
    "titleEdit": "Modifica configurazione",
    "labelFileName": "Nome file",
    "btnCancel": "Annulla",
    "btnSave": "Salva e valida"
  },
  "httpsDialog": {
    "titleEnable": "Abilita HTTPS",
    "labelSite": "Sito",
    "labelEmail": "Email (Let's Encrypt)",
    "btnCancel": "Annulla",
    "btnSubmit": "Emetti e applica"
  },
  "labels": {
    "yes": "Sì",
    "no": "No",
    "active": "Attivo",
    "inactive": "Inattivo",
    "service": "Servizio",
    "running": "Attivo",
    "stopped": "Fermo",
    "version": "Versione",
    "activeSites": "Siti attivi",
    "ok": "OK",
    "error": "Errore",
    "cfBannerMsg": "Sito creato. Puntare {domain} a questo server in Cloudflare?"
  },
  "actions": {
    "cfBannerCreateDns": "Crea record DNS",
    "cfBannerClose": "Chiudi"
  },
  "titles": {
    "editSite": "Modifica {name}",
    "editSiteAdv": "Modifica {name} (avanzate)",
    "newSiteAdv": "Nuovo sito (avanzate)",
    "editNginxConf": "Modifica nginx.conf"
  },
  "toasts": {
    "errorLoadSites": "Impossibile caricare i siti",
    "siteDisabled": "Sito disattivato",
    "siteEnabled": "Sito attivato",
    "errorToggleSite": "Impossibile modificare lo stato",
    "siteDeleted": "Sito eliminato",
    "errorDeleteSite": "Impossibile eliminare",
    "errorLoadLogs": "Impossibile leggere i log",
    "errorLoadStatus": "Impossibile ottenere lo stato",
    "errorReadConf": "Impossibile leggere nginx.conf",
    "errorLoadPerf": "Impossibile leggere le prestazioni",
    "confSaved": "Configurazione salvata e convalidata",
    "siteCreated": "Sito creato",
    "siteUpdated": "Sito aggiornato",
    "errorPreview": "Impossibile visualizzare l'anteprima",
    "proxyCreated": "Reverse proxy creato",
    "issuingCert": "Emissione certificato… potrebbe richiedere tempo",
    "httpsEnabled": "HTTPS abilitato",
    "svcActionDone": "Azione «{action}» completata",
    "svcActionOk": "nginx: azione «{action}» completata",
    "svcActionFailed": "Azione «{action}» non riuscita",
    "lbCreated": "Bilanciatore creato",
    "perfApplied": "Prestazioni applicate e convalidate"
  },
  "errors": {
    "errorReadSiteConf": "Impossibile leggere la configurazione",
    "indicateDomainFirst": "Indica il dominio prima di passare alle opzioni avanzate",
    "domainRequired": "Il dominio è obbligatorio",
    "errorSaveSite": "Errore nel salvataggio del sito",
    "indicateFileName": "Indica il nome del file",
    "nginxTestFailedSave": "nginx -t fallito o non è stato possibile salvare",
    "domainAndUpstreamRequired": "Dominio e almeno un upstream sono obbligatori",
    "errorCreateProxy": "Impossibile creare il proxy",
    "siteAndEmailRequired": "Sito ed email sono obbligatori",
    "errorIssueCert": "Impossibile emettere il certificato",
    "domainAndTwoServersRequired": "Indica il dominio e almeno 2 server backend",
    "errorCreateLb": "Impossibile creare il load balancer",
    "nginxTestFailedApply": "nginx -t fallito o non è stato possibile applicare"
  },
  "confirm": {
    "deleteSiteTitle": "Elimina sito",
    "deleteSiteBody": "Il blocco server \"{name}\" e il suo symlink verranno eliminati. Questa azione non può essere annullata.",
    "svcActionBody": "Eseguire «{action}» sul servizio nginx?"
  },
  "empty": {
    "logsEmpty": "(vuoto)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "Sito",
        "domains": "Domini",
        "kind": "Tipo",
        "target": "Root / Proxy",
        "ssl": "SSL",
        "renewal": "Rinnovo HTTPS",
        "estado": "Stato"
      },
      "filters": {
        "searchSite": "Cerca sito…",
        "estado": "Stato",
        "estadoActivo": "Attivo",
        "estadoInactivo": "Inattivo",
        "kind": "Tipo"
      },
      "rowActions": {
        "edit": "Modifica",
        "toggle": "Attiva / Disattiva",
        "ssl": "Abilita HTTPS",
        "renewal": "Vedi rinnovo HTTPS",
        "delete": "Elimina"
      },
      "badges": {
        "estadoActivo": "Attivo",
        "estadoInactivo": "Inattivo",
        "sslYes": "Sì",
        "sslNo": "No",
        "renewalActive": "Attivo",
        "renewalAttention": "Richiede attenzione",
        "renewalExternal": "Esterno",
        "renewalNoHttps": "Senza HTTPS",
        "renewalUnknown": "Non disponibile"
      }
    },
    "upstreams": {
      "columns": {
        "name": "Nome",
        "kind": "Tipo",
        "servers": "Server",
        "ssl": "HTTPS",
        "file": "File"
      },
      "filters": {
        "search": "Cerca dominio, server o file…"
      },
      "badges": {
        "direct": "Diretto",
        "pool": "Gruppo",
        "other": "Altro"
      }
    }
  }
} as const;

export default nginx;
