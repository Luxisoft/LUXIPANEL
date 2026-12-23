const nginx = {
  "placeholders": {
    "domain": "beispiel.de",
    "aliases": "www.beispiel.de, app.beispiel.de",
    "docRoot": "/var/www/beispiel.de",
    "email": "admin@beispiel.de",
    "appDomain": "app.beispiel.de"
  },
  "pageTitle": "NGINX",
  "settings": {
    "title": "NGINX-Einstellungen",
    "button": "Einstellungen",
    "description": "Einstellungen für Tabelle und KI-Diagnose.",
    "sites": "Sites",
    "upstreams": "Traffic-Pools",
    "ai": "KI-Assistent",
    "pagination": "Seitennummerierung",
    "sitesPageSize": "Zeilen pro Seite in der Seitentabelle.",
    "upstreamsPageSize": "Zeilen pro Seite in der Tabelle der Traffic-Pools.",
    "actions": "Sichtbare Aktionen",
    "actionsHelp": "Wählen Sie die Aktionen im Menü jeder Zeile. Nur die Ansicht wird geändert.",
    "aiHelp": "Der Assistent liest einen begrenzten, bereinigten Diagnoseauszug und schlägt nächste Schritte vor. Diese Schaltflächen wenden keine Änderungen an.",
    "submitMode": "Beim Öffnen der Diagnose",
    "auto": "Anfrage senden",
    "prefill": "Zur Prüfung vorbereiten",
    "logLines": "Maximale Protokollzeilen",
    "privacy": "Vertrauliche Header, Abfragewerte und IP-Adressen werden ausgeblendet, bevor Logauszüge den Assistenten erreichen."
  },
  "overview": {
    "eyebrow": "DIENSTPRÜFUNG",
    "heading": "NGINX auf einen Blick",
    "description": "Prüfen Sie, ob NGINX läuft, seine Konfiguration gültig ist und was als Nächstes zu tun ist.",
    "diagnose": "Mit KI diagnostizieren",
    "loading": "NGINX wird geprüft…",
    "openSites": "Sites anzeigen",
    "siteDiagnosis": "Site untersuchen",
    "siteDiagnosisHelp": "Wählen Sie eine Seite, um ihre Einstellungen und letzten Fehler mit dem Assistenten zu prüfen.",
    "aiUnavailable": "Aktivieren Sie KI-Agenten und die NGINX-Lesewerkzeuge für die Diagnose.",
    "customSiteReadOnly": "Diese Seite enthält eigene Direktiven. Bitten Sie einen Administrator um eine sichere Bearbeitung.",
    "selectSite": "Wählen Sie eine Seite, um ihre Logs zu lesen.",
    "checking": "Konfiguration wird geprüft…",
    "aiOverviewPrompt": "Prüfen Sie NGINX auf dem verbundenen Server mit nginx.status und nginx.list_sites. Wenn erlaubt, führen Sie nginx.test_config aus und lesen Sie die letzten Fehler. Erklären Sie die Belege, priorisieren Sie Probleme und schlagen Sie Schritte vor, ohne Änderungen anzuwenden.",
    "aiSitePrompt": "Diagnostizieren Sie die NGINX-Seite {site} auf dem verbundenen Server. Nutzen Sie nginx.inspect_site und nginx.tail_error_log mit site={site} und lines={lines}. Erklären Sie Belege und schlagen Sie Schritte ohne Änderungen vor.",
    "aiLogsPrompt": "Analysieren Sie die letzten {lines} Zeilen des NGINX-Logs {type} für {site}. Nutzen Sie {tool}; erklären Sie wahrscheinliche Ursachen und schlagen Sie Schritte ohne Änderungen vor.",
    "aiGlobalSite": "global (Parameter site weglassen)"
  },
  "tabs": {
    "overview": "Übersicht",
    "sitesHttps": "Sites und HTTPS",
    "traffic": "Traffic",
    "service": "Dienst",
    "sites": "Seiten",
    "reverseProxy": "Reverse-Proxy",
    "balance": "Lastenausgleich",
    "performance": "Performance",
    "ssl": "SSL/TLS",
    "logs": "Protokolle",
    "status": "Status"
  },
  "sites": {
    "heading": "NGINX-Seiten",
    "btnNewSite": "Neue Seite",
    "tableTitle": "Websites",
    "descriptionPre": "Server-Blöcke in",
    "descriptionMid": ". Validierung mit",
    "descriptionPost": "vor dem Neuladen."
  },
  "proxy": {
    "formHeading": "Neuer Reverse Proxy",
    "formDescription": "Mit mehreren Upstreams wird ein Pool mit Lastenausgleich generiert.",
    "labelDomain": "Domain",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ Upstream hinzufügen",
    "labelBalance": "Lastenausgleich",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS erzwingen",
    "btnPreview": "Vorschau",
    "btnCreate": "Erstellen"
  },
  "ssl": {
    "heading": "SSL/TLS-Zertifikate",
    "description": "Let's Encrypt über das SSL-Modul. «HTTPS aktivieren» stellt das Zertifikat aus und fügt TLS-Direktiven in die Website ein.",
    "btnEnableHttps": "HTTPS auf einer Seite aktivieren",
    "certInfoPre": "Das Zertifikat wird pro Website mit Let's Encrypt ausgestellt (Schaltfläche",
    "certInfoMid": "oder Zeilenaktion im Tab",
    "certInfoPost": "und wird automatisch vom Certbot-Timer auf dem Server erneuert.",
    "renewalTitle": "Automatische Erneuerung",
    "renewalChecking": "Erneuerung wird geprüft…",
    "renewalActive": "Die automatische Erneuerung ist aktiv. NGINX wird danach neu geladen.",
    "renewalMissing": "Die automatische Erneuerung ist auf diesem Server noch nicht aktiv.",
    "renewalMissingHook": "Der Erneuerungsauftrag ist aktiv, aber NGINX wird danach nicht neu geladen.",
    "renewalMissingScheduler": "Das Neuladen von NGINX ist vorbereitet, aber die Erneuerung ist nicht geplant.",
    "renewalNoCertbot": "Certbot ist auf diesem Server nicht installiert.",
    "renewalConfigure": "Erneuerung einrichten",
    "renewalTest": "Erneuerung testen",
    "renewalConfiguring": "Erneuerung wird eingerichtet…",
    "renewalTesting": "Erneuerung wird getestet…",
    "renewalConfigured": "Automatische Erneuerung eingerichtet.",
    "renewalFailed": "Erneuerung konnte nicht geprüft oder eingerichtet werden.",
    "renewalTestSuccess": "Erneuerungstest bestanden.",
    "renewalTestFailed": "Erneuerungstest fehlgeschlagen.",
    "renewalWarning": "Die automatische Erneuerung benötigt Aufmerksamkeit.",
    "siteRenewalTitle": "HTTPS-Erneuerung der Seite",
    "siteRenewalActive": "Das Zertifikat dieser Seite wird automatisch erneuert.",
    "siteRenewalNoHttps": "Diese Seite hat noch kein HTTPS. Aktivieren Sie es, um ein Zertifikat auszustellen.",
    "siteRenewalExternal": "Diese Seite verwendet ein Zertifikat außerhalb von Certbot. Prüfen Sie die Erneuerung beim Anbieter.",
    "siteRenewalMissingConfig": "Certbot hat keine Erneuerungsdatei für dieses Zertifikat. Ein globaler Zeitplan behebt das nicht.",
    "siteRenewalMissingCertificate": "Die für diese Seite konfigurierte Zertifikatsdatei fehlt auf dem Server. Prüfen Sie HTTPS vor der Erneuerung.",
    "siteRenewalCertbotMissing": "Certbot ist auf diesem Server nicht installiert.",
    "siteRenewalSchedulerMissing": "Das Zertifikat ist bei Certbot registriert, aber Zeitplan oder NGINX-Neuladen benötigen Aufmerksamkeit.",
    "siteRenewalUnknown": "Die Erneuerung dieser Seite konnte nicht geprüft werden.",
    "siteRenewalScopeHelp": "Certbot-Konfiguration und Test gelten für alle registrierten Zertifikate auf diesem Server.",
    "siteRenewalTestAll": "Alle Zertifikate testen"
  },
  "logs": {
    "labelSite": "Seite",
    "optionGlobal": "— Global —",
    "labelType": "Typ",
    "labelLines": "Zeilen",
    "btnRefresh": "Aktualisieren",
    "labelAutoRefresh": "Automatisch (5s)",
    "outputPlaceholder": "Filter auswählen und auf «Aktualisieren» klicken."
  },
  "status": {
    "serviceControlHeading": "Service-Kontrolle",
    "btnStart": "Starten",
    "btnStop": "Stoppen",
    "btnRestart": "Neustarten",
    "btnReload": "Neu laden",
    "globalConfHeading": "Globale nginx.conf",
    "btnEditConf": "Bearbeiten (Erweitert)",
    "confLoading": "Wird geladen…"
  },
  "balance": {
    "heading": "Lastenausgleich",
    "labelPublicDomain": "Öffentliche Domain",
    "labelBackendServers": "Backend-Server (App 1, App 2, …)",
    "btnAddServer": "+ Server hinzufügen",
    "labelMethod": "Methode",
    "optionRoundRobin": "Round-Robin (fair)",
    "optionLeastConn": "least_conn (weniger Verbindungen)",
    "optionIpHash": "ip_hash (klebrige Sitzung)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS erzwingen",
    "btnPreview": "Vorschau",
    "btnCreate": "Lastenausgleich erstellen",
    "previewHeading": "Vorschau",
    "previewPlaceholder": "Klicke auf «Vorschau», um die generierte Konfiguration anzuzeigen.",
    "descriptionPre": "Verteilt Traffic zwischen mehreren Servern oder Prozessen. Ein Block wird generiert",
    "descriptionMid": "und eine Website, die ",
    "descriptionPost": "zu diesem führt.",
    "diagram": "Benutzer → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "Performance verbessern",
    "compressionHeading": "Kompression und Zwischenspeicher",
    "labelGzip": "Gzip-Kompression",
    "labelGzipLevel": "Gzip-Stufe (1–9)",
    "labelSendfile": "Statische Dateien schnell servieren (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (Dateideskriptoren)",
    "labelProxyCache": "Proxy-Antwort-Cache (proxy_cache)",
    "labelCacheDays": "Gültigkeit des Proxy-Cache (Tage)",
    "connectionsHeading": "Verbindungen",
    "labelKeepalive": "keepalive_timeout (s)",
    "labelWorkers": "Worker-Prozesse",
    "placeholderWorkers": "auto oder eine Zahl",
    "labelWorkerConns": "worker_connections (Gleichzeitigkeit pro Worker)",
    "workerConnsNote": "Ungefähre gleichzeitige Verbindungen = worker_processes × worker_connections.",
    "btnApply": "Anwenden und validieren",
    "descriptionPre": "Komprimiert Antworten, serviert Statikinhalte schnell (sendfile + open_file_cache), wiederverwendet Verbindungen und unterstützt mehr gleichzeitige Verbindungen. Angewendet via",
    "descriptionMid": "und Einstellungen in",
    "descriptionPost": ", validiert mit",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "Neue Seite",
    "labelType": "Typ",
    "optionStatic": "Statisch",
    "optionPhp": "PHP-FPM",
    "optionProxy": "Reverse-Proxy",
    "labelDomain": "Domain",
    "labelAliases": "Alias",
    "aliasesSuffix": "(getrennt durch Leerzeichen)",
    "labelDocRoot": "Dokumentenstammverzeichnis",
    "labelPhpSocket": "PHP-FPM-Socket",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "WebSocket-Header weitergeben",
    "labelForceHttps": "HTTPS erzwingen",
    "labelExtraDirectives": "Zusätzliche Direktiven",
    "extraDirectivesSuffix": "(optional)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "Abbrechen",
    "btnAdvanced": "Erweitert",
    "btnAdvancedTitle": "Generierte Konfiguration Zeile für Zeile bearbeiten",
    "btnSave": "Speichern"
  },
  "advDialog": {
    "titleEdit": "Konfiguration bearbeiten",
    "labelFileName": "Dateiname",
    "btnCancel": "Abbrechen",
    "btnSave": "Speichern und validieren"
  },
  "httpsDialog": {
    "titleEnable": "HTTPS aktivieren",
    "labelSite": "Seite",
    "labelEmail": "E-Mail (Let's Encrypt)",
    "btnCancel": "Abbrechen",
    "btnSubmit": "Ausstellen und anwenden"
  },
  "labels": {
    "yes": "Ja",
    "no": "Nein",
    "active": "Aktiv",
    "inactive": "Inaktiv",
    "service": "Dienst",
    "running": "Aktiv",
    "stopped": "Angehalten",
    "version": "Version",
    "activeSites": "Aktive Websites",
    "ok": "OK",
    "error": "Fehler",
    "cfBannerMsg": "Website erstellt. Soll {domain} auf diesem Server in Cloudflare zeigen?"
  },
  "actions": {
    "cfBannerCreateDns": "DNS-Eintrag erstellen",
    "cfBannerClose": "Schließen"
  },
  "titles": {
    "editSite": "{name} bearbeiten",
    "editSiteAdv": "{name} bearbeiten (erweitert)",
    "newSiteAdv": "Neue Website (erweitert)",
    "editNginxConf": "nginx.conf bearbeiten"
  },
  "toasts": {
    "errorLoadSites": "Websites konnten nicht geladen werden",
    "siteDisabled": "Website deaktiviert",
    "siteEnabled": "Website aktiviert",
    "errorToggleSite": "Status konnte nicht geändert werden",
    "siteDeleted": "Website gelöscht",
    "errorDeleteSite": "Konnte nicht gelöscht werden",
    "errorLoadLogs": "Logs konnten nicht gelesen werden",
    "errorLoadStatus": "Status konnte nicht abgerufen werden",
    "errorReadConf": "nginx.conf konnte nicht gelesen werden",
    "errorLoadPerf": "Leistung konnte nicht gelesen werden",
    "confSaved": "Konfiguration gespeichert und validiert",
    "siteCreated": "Website erstellt",
    "siteUpdated": "Website aktualisiert",
    "errorPreview": "Vorschau konnte nicht angezeigt werden",
    "proxyCreated": "Reverse Proxy erstellt",
    "issuingCert": "Zertifikat wird ausgestellt … kann dauern",
    "httpsEnabled": "HTTPS aktiviert",
    "svcActionDone": "Aktion „{action}“ abgeschlossen",
    "svcActionOk": "nginx: Aktion „{action}“ abgeschlossen",
    "svcActionFailed": "Aktion „{action}“ fehlgeschlagen",
    "lbCreated": "Load Balancer erstellt",
    "perfApplied": "Leistung angewendet und validiert"
  },
  "errors": {
    "errorReadSiteConf": "Website-Konfiguration konnte nicht gelesen werden",
    "indicateDomainFirst": "Geben Sie die Domain ein, bevor Sie zu erweitert wechseln",
    "domainRequired": "Domain ist erforderlich",
    "errorSaveSite": "Fehler beim Speichern der Website",
    "indicateFileName": "Geben Sie den Dateinamen an",
    "nginxTestFailedSave": "nginx -t fehlgeschlagen oder konnte nicht gespeichert werden",
    "domainAndUpstreamRequired": "Domain und mindestens ein Upstream sind erforderlich",
    "errorCreateProxy": "Proxy konnte nicht erstellt werden",
    "siteAndEmailRequired": "Website und E-Mail sind erforderlich",
    "errorIssueCert": "Zertifikat konnte nicht ausgestellt werden",
    "domainAndTwoServersRequired": "Geben Sie die Domain und mindestens 2 Backend-Server an",
    "errorCreateLb": "Load Balancer konnte nicht erstellt werden",
    "nginxTestFailedApply": "nginx -t fehlgeschlagen oder konnte nicht angewendet werden"
  },
  "confirm": {
    "deleteSiteTitle": "Website löschen",
    "deleteSiteBody": "Der Server-Block \"{name}\" und sein Symlink werden gelöscht. Diese Aktion kann nicht rückgängig gemacht werden.",
    "svcActionBody": "«{action}» auf dem nginx-Dienst ausführen?"
  },
  "empty": {
    "logsEmpty": "(leer)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "Seite",
        "domains": "Domains",
        "kind": "Typ",
        "target": "Wurzelverzeichnis / Proxy",
        "ssl": "SSL",
        "renewal": "HTTPS-Erneuerung",
        "estado": "Status"
      },
      "filters": {
        "searchSite": "Site suchen…",
        "estado": "Status",
        "estadoActivo": "Aktiv",
        "estadoInactivo": "Inaktiv",
        "kind": "Typ"
      },
      "rowActions": {
        "edit": "Bearbeiten",
        "toggle": "Aktivieren / Deaktivieren",
        "ssl": "HTTPS aktivieren",
        "renewal": "HTTPS-Erneuerung ansehen",
        "delete": "Löschen"
      },
      "badges": {
        "estadoActivo": "Aktiv",
        "estadoInactivo": "Inaktiv",
        "sslYes": "Ja",
        "sslNo": "Nein",
        "renewalActive": "Aktiv",
        "renewalAttention": "Aufmerksamkeit nötig",
        "renewalExternal": "Extern",
        "renewalNoHttps": "Kein HTTPS",
        "renewalUnknown": "Nicht verfügbar"
      }
    },
    "upstreams": {
      "columns": {
        "name": "Name",
        "kind": "Typ",
        "servers": "Server",
        "ssl": "HTTPS",
        "file": "Datei"
      },
      "filters": {
        "search": "Domain, Server oder Datei suchen…"
      },
      "badges": {
        "direct": "Direkt",
        "pool": "Gruppe",
        "other": "Andere"
      }
    }
  }
} as const;

export default nginx;
