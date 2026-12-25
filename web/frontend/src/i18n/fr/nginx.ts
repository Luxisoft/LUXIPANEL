const nginx = {
  "placeholders": {
    "domain": "exemple.com",
    "aliases": "www.exemple.com, app.exemple.com",
    "docRoot": "/var/www/exemple.com",
    "email": "admin@exemple.com",
    "appDomain": "app.exemple.com"
  },
  "pageTitle": "NGINX",
  "settings": {
    "title": "Paramètres NGINX",
    "button": "Paramètres",
    "description": "Préférences du tableau et du diagnostic IA.",
    "sites": "Sites",
    "upstreams": "Pools de trafic",
    "ai": "Assistant IA",
    "pagination": "Pagination",
    "sitesPageSize": "Nombre de lignes par page du tableau des sites.",
    "upstreamsPageSize": "Nombre de lignes par page du tableau des pools de trafic.",
    "actions": "Actions visibles",
    "actionsHelp": "Choisissez les actions affichées dans le menu de chaque ligne. Seule la vue change.",
    "aiHelp": "L'assistant lit un extrait de diagnostic limité et expurgé, puis suggère les étapes suivantes. Ces boutons n'appliquent aucune modification.",
    "submitMode": "À l’ouverture du diagnostic",
    "auto": "Envoyer la demande",
    "prefill": "Préparer pour vérification",
    "logLines": "Nombre maximal de lignes",
    "privacy": "Les en-têtes sensibles, les valeurs de requête et les adresses IP sont masqués avant l'envoi des extraits de journaux à l'assistant."
  },
  "overview": {
    "eyebrow": "VÉRIFICATION DU SERVICE",
    "heading": "NGINX en un coup d’œil",
    "description": "Vérifiez si NGINX fonctionne, si sa configuration est valide et quoi faire ensuite.",
    "diagnose": "Diagnostiquer avec l’IA",
    "loading": "Vérification de NGINX…",
    "openSites": "Voir les sites",
    "siteDiagnosis": "Examiner un site",
    "siteDiagnosisHelp": "Choisissez un site pour examiner ses paramètres et ses erreurs récentes avec l'assistant.",
    "aiUnavailable": "Activez les agents IA et les outils de lecture NGINX pour utiliser le diagnostic.",
    "customSiteReadOnly": "Ce site comporte des directives personnalisées. Demandez à un administrateur de les modifier en toute sécurité.",
    "selectSite": "Choisissez un site pour lire ses journaux.",
    "checking": "Vérification de la configuration…",
    "aiOverviewPrompt": "Examinez NGINX sur le serveur connecté avec nginx.status et nginx.list_sites. Si cela est autorisé, exécutez nginx.test_config et lisez les erreurs récentes. Expliquez les faits, hiérarchisez les problèmes et proposez des étapes sans appliquer de changements.",
    "aiSitePrompt": "Diagnostiquez le site NGINX {site} sur le serveur connecté. Utilisez nginx.inspect_site et nginx.tail_error_log avec site={site} et lines={lines}. Expliquez les faits et proposez des étapes sans appliquer de changements.",
    "aiLogsPrompt": "Analysez les {lines} dernières lignes du journal NGINX {type} pour {site}. Utilisez {tool} ; expliquez les causes probables et proposez des étapes sans appliquer de changements.",
    "aiGlobalSite": "global (omettez le paramètre site)"
  },
  "tabs": {
    "overview": "Vue d’ensemble",
    "sitesHttps": "Sites et HTTPS",
    "traffic": "Trafic",
    "service": "Service",
    "sites": "Sites",
    "reverseProxy": "Proxy inverse",
    "balance": "Équilibrage",
    "performance": "Performances",
    "ssl": "SSL/TLS",
    "logs": "Journaux",
    "status": "État"
  },
  "sites": {
    "heading": "Sites NGINX",
    "btnNewSite": "Nouveau site",
    "tableTitle": "sites",
    "descriptionPre": "Blocs serveur dans",
    "descriptionMid": ". Éditer valide avec",
    "descriptionPost": "avant de recharger."
  },
  "proxy": {
    "formHeading": "Nouveau reverse proxy",
    "formDescription": "Avec plusieurs upstreams, un pool avec équilibrage est généré.",
    "labelDomain": "Domaine",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ Ajouter un upstream",
    "labelBalance": "Équilibrage",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Forcer HTTPS",
    "btnPreview": "Prévisualiser",
    "btnCreate": "Créer"
  },
  "ssl": {
    "heading": "Certificats SSL/TLS",
    "description": "Let's Encrypt via le module SSL. «Activer HTTPS» émet le certificat et injecte les directives TLS dans le site.",
    "btnEnableHttps": "Activer HTTPS sur un site",
    "certInfoPre": "Le certificat est émis avec Let's Encrypt par site (bouton",
    "certInfoMid": "ou l'action de ligne dans l'onglet",
    "certInfoPost": "et se renouvelle automatiquement par le minuteur certbot du serveur.",
    "renewalTitle": "Renouvellement automatique",
    "renewalChecking": "Vérification du renouvellement…",
    "renewalActive": "Le renouvellement automatique est actif. NGINX se recharge après le renouvellement.",
    "renewalMissing": "Le renouvellement automatique n'est pas encore actif sur ce serveur.",
    "renewalMissingHook": "La tâche de renouvellement est active, mais le rechargement de NGINX après celle-ci manque.",
    "renewalMissingScheduler": "Le rechargement de NGINX est prêt, mais le renouvellement n'est pas planifié.",
    "renewalNoCertbot": "Certbot n'est pas installé sur ce serveur.",
    "renewalConfigure": "Configurer le renouvellement",
    "renewalTest": "Tester le renouvellement",
    "renewalConfiguring": "Configuration du renouvellement…",
    "renewalTesting": "Test du renouvellement…",
    "renewalConfigured": "Renouvellement automatique configuré.",
    "renewalFailed": "Impossible de vérifier ou de configurer le renouvellement.",
    "renewalTestSuccess": "Test du renouvellement réussi.",
    "renewalTestFailed": "Test du renouvellement échoué.",
    "renewalWarning": "Le renouvellement automatique nécessite une vérification.",
    "siteRenewalTitle": "Renouvellement HTTPS du site",
    "siteRenewalActive": "Le certificat de ce site bénéficie d'un renouvellement automatique actif.",
    "siteRenewalNoHttps": "Ce site n'utilise pas encore HTTPS. Activez-le pour obtenir un certificat.",
    "siteRenewalExternal": "Ce site utilise un certificat non géré par Certbot. Vérifiez son renouvellement auprès du fournisseur.",
    "siteRenewalMissingConfig": "Certbot n'a pas de fichier de renouvellement pour ce certificat. Configurer la planification globale ne corrigera pas cela.",
    "siteRenewalMissingCertificate": "Le fichier de certificat configuré pour ce site n'existe pas sur le serveur. Vérifiez la configuration HTTPS avant de renouveler.",
    "siteRenewalCertbotMissing": "Certbot n'est pas installé sur ce serveur.",
    "siteRenewalSchedulerMissing": "Le certificat est enregistré dans Certbot, mais la planification ou le rechargement de NGINX nécessite une vérification.",
    "siteRenewalUnknown": "Impossible de vérifier le renouvellement de ce site.",
    "siteRenewalScopeHelp": "La configuration et le test de Certbot s'appliquent à tous les certificats enregistrés sur ce serveur.",
    "siteRenewalTestAll": "Tester tous les certificats"
  },
  "logs": {
    "labelSite": "Site",
    "optionGlobal": "— Global —",
    "labelType": "Type",
    "labelLines": "Lignes",
    "btnRefresh": "Actualiser",
    "labelAutoRefresh": "Auto (5s)",
    "outputPlaceholder": "Sélectionnez les filtres et cliquez sur «Actualiser»."
  },
  "status": {
    "serviceControlHeading": "Contrôle du service",
    "btnStart": "Démarrer",
    "btnStop": "Arrêter",
    "btnRestart": "Redémarrer",
    "btnReload": "Recharger",
    "globalConfHeading": "Configuration globale nginx.conf",
    "btnEditConf": "Modifier (avancé)",
    "confLoading": "Chargement…"
  },
  "balance": {
    "heading": "Équilibrage de charge",
    "labelPublicDomain": "Domaine public",
    "labelBackendServers": "Serveurs backend (App 1, App 2, …)",
    "btnAddServer": "+ Ajouter un serveur",
    "labelMethod": "Méthode",
    "optionRoundRobin": "round-robin (équitable)",
    "optionLeastConn": "least_conn (moins de connexions)",
    "optionIpHash": "ip_hash (session persistante)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Forcer HTTPS",
    "btnPreview": "Prévisualiser",
    "btnCreate": "Créer l'équilibreur",
    "previewHeading": "Prévisualisation",
    "previewPlaceholder": "Cliquez sur «Prévisualiser» pour voir la configuration générée.",
    "descriptionPre": "Distribue le trafic entre plusieurs serveurs ou processus. Un bloc",
    "descriptionMid": "et un site qui font",
    "descriptionPost": "vers lui sont générés.",
    "diagram": "Utilisateur → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "Améliorer les performances",
    "compressionHeading": "Compression et cache",
    "labelGzip": "Compression gzip",
    "labelGzipLevel": "Niveau gzip (1–9)",
    "labelSendfile": "Servir les fichiers statiques rapidement (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (descripteurs de fichiers)",
    "labelProxyCache": "Cache des réponses proxiées (proxy_cache)",
    "labelCacheDays": "Validité du cache proxié (jours)",
    "connectionsHeading": "Connexions",
    "labelKeepalive": "keepalive_timeout (s)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto ou un nombre",
    "labelWorkerConns": "worker_connections (concurrence par worker)",
    "workerConnsNote": "Connexions simultanées approx. = worker_processes × worker_connections.",
    "btnApply": "Appliquer et valider",
    "descriptionPre": "Compresse les réponses, sert les statiques rapidement (sendfile + open_file_cache), réutilise les connexions et supporte plus de connexions simultanées. Appliqué via",
    "descriptionMid": "et ajustements dans",
    "descriptionPost": ", validé avec",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "Nouveau site",
    "labelType": "Type",
    "optionStatic": "Statique",
    "optionPhp": "PHP-FPM",
    "optionProxy": "Proxy inverse",
    "labelDomain": "Domaine",
    "labelAliases": "Alias",
    "aliasesSuffix": "(séparés par un espace)",
    "labelDocRoot": "Racine des documents",
    "labelPhpSocket": "Socket PHP-FPM",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "Transmettre les en-têtes WebSocket",
    "labelForceHttps": "Forcer HTTPS",
    "labelExtraDirectives": "Directives supplémentaires",
    "extraDirectivesSuffix": "(optionnel)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "Annuler",
    "btnAdvanced": "Avancé",
    "btnAdvancedTitle": "Modifier la configuration générée ligne par ligne",
    "btnSave": "Enregistrer"
  },
  "advDialog": {
    "titleEdit": "Modifier la configuration",
    "labelFileName": "Nom du fichier",
    "btnCancel": "Annuler",
    "btnSave": "Enregistrer et valider"
  },
  "httpsDialog": {
    "titleEnable": "Activer HTTPS",
    "labelSite": "Site",
    "labelEmail": "Email (Let's Encrypt)",
    "btnCancel": "Annuler",
    "btnSubmit": "Émettre et appliquer"
  },
  "labels": {
    "yes": "Oui",
    "no": "Non",
    "active": "Actif",
    "inactive": "Inactif",
    "service": "Service",
    "running": "Actif",
    "stopped": "Arrêté",
    "version": "Version",
    "activeSites": "Sites actifs",
    "ok": "OK",
    "error": "Erreur",
    "cfBannerMsg": "Site créé. Pointer {domain} vers ce serveur dans Cloudflare ?"
  },
  "actions": {
    "cfBannerCreateDns": "Créer un enregistrement DNS",
    "cfBannerClose": "Fermer"
  },
  "titles": {
    "editSite": "Éditer {name}",
    "editSiteAdv": "Éditer {name} (avancé)",
    "newSiteAdv": "Nouveau site (avancé)",
    "editNginxConf": "Éditer nginx.conf"
  },
  "toasts": {
    "errorLoadSites": "Impossible de charger les sites",
    "siteDisabled": "Site désactivé",
    "siteEnabled": "Site activé",
    "errorToggleSite": "Impossible de modifier l'état",
    "siteDeleted": "Site supprimé",
    "errorDeleteSite": "Impossible de supprimer",
    "errorLoadLogs": "Impossible de lire les journaux",
    "errorLoadStatus": "Impossible d'obtenir l'état",
    "errorReadConf": "Impossible de lire nginx.conf",
    "errorLoadPerf": "Impossible de lire les performances",
    "confSaved": "Configuration enregistrée et validée",
    "siteCreated": "Site créé",
    "siteUpdated": "Site mis à jour",
    "errorPreview": "Impossible d'afficher l'aperçu",
    "proxyCreated": "Reverse proxy créé",
    "issuingCert": "Émission du certificat… cela peut prendre du temps",
    "httpsEnabled": "HTTPS activé",
    "svcActionDone": "Action « {action} » terminée",
    "svcActionOk": "nginx : action « {action} » terminée",
    "svcActionFailed": "Échec de l’action « {action} »",
    "lbCreated": "Équilibreur créé",
    "perfApplied": "Performances appliquées et validées"
  },
  "errors": {
    "errorReadSiteConf": "Impossible de lire la configuration",
    "indicateDomainFirst": "Indiquez le domaine avant de passer à avancé",
    "domainRequired": "Le domaine est obligatoire",
    "errorSaveSite": "Erreur lors de l'enregistrement du site",
    "indicateFileName": "Indiquez le nom du fichier",
    "nginxTestFailedSave": "nginx -t a échoué ou impossible à enregistrer",
    "domainAndUpstreamRequired": "Le domaine et au moins un upstream sont obligatoires",
    "errorCreateProxy": "Impossible de créer le proxy",
    "siteAndEmailRequired": "Le site et l'email sont obligatoires",
    "errorIssueCert": "Impossible d'émettre le certificat",
    "domainAndTwoServersRequired": "Indiquez le domaine et au moins 2 serveurs backend",
    "errorCreateLb": "Impossible de créer l'équilibreur",
    "nginxTestFailedApply": "nginx -t a échoué ou impossible à appliquer"
  },
  "confirm": {
    "deleteSiteTitle": "Supprimer le site",
    "deleteSiteBody": "Le bloc serveur « {name} » et son symlink seront supprimés. Cette action est irréversible.",
    "svcActionBody": "Exécuter « {action} » sur le service nginx ?"
  },
  "empty": {
    "logsEmpty": "(vide)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "Site",
        "domains": "Domaines",
        "kind": "Type",
        "target": "Racine / Proxy",
        "ssl": "SSL",
        "renewal": "Renouvellement HTTPS",
        "estado": "Statut"
      },
      "filters": {
        "searchSite": "Rechercher un site…",
        "estado": "Statut",
        "estadoActivo": "Actif",
        "estadoInactivo": "Inactif",
        "kind": "Type"
      },
      "rowActions": {
        "edit": "Modifier",
        "toggle": "Activer / Désactiver",
        "ssl": "Activer HTTPS",
        "renewal": "Voir le renouvellement HTTPS",
        "delete": "Supprimer"
      },
      "badges": {
        "estadoActivo": "Actif",
        "estadoInactivo": "Inactif",
        "sslYes": "Oui",
        "sslNo": "Non",
        "renewalActive": "Actif",
        "renewalAttention": "À vérifier",
        "renewalExternal": "Externe",
        "renewalNoHttps": "Sans HTTPS",
        "renewalUnknown": "Indisponible"
      }
    },
    "upstreams": {
      "columns": {
        "name": "Nom",
        "kind": "Type",
        "servers": "Serveurs",
        "ssl": "HTTPS",
        "file": "Fichier"
      },
      "filters": {
        "search": "Rechercher un domaine, un serveur ou un fichier…"
      },
      "badges": {
        "direct": "Direct",
        "pool": "Groupe",
        "other": "Autre"
      }
    }
  }
} as const;

export default nginx;
