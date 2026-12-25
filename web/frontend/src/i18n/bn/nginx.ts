const nginx = {
  "placeholders": {
    "domain": "example.com",
    "aliases": "www.example.com, app.example.com",
    "docRoot": "/var/www/example.com",
    "email": "admin@example.com",
    "appDomain": "app.example.com"
  },
  "pageTitle": "NGINX",
  "settings": {
    "title": "NGINX সেটিংস",
    "button": "সেটিংস",
    "description": "টেবিল ও AI নির্ণয়ের পছন্দ।",
    "sites": "সাইট",
    "upstreams": "ট্রাফিক পুল",
    "ai": "এআই সহকারী",
    "pagination": "পৃষ্ঠা বিভাজন",
    "sitesPageSize": "সাইট টেবিলের প্রতি পৃষ্ঠায় সারির সংখ্যা।",
    "upstreamsPageSize": "ট্রাফিক পুল টেবিলের প্রতি পৃষ্ঠায় সারির সংখ্যা।",
    "actions": "দৃশ্যমান কাজ",
    "actionsHelp": "প্রতিটি সারির মেনুতে কোন কাজগুলো থাকবে বেছে নিন। শুধু দৃশ্য বদলাবে।",
    "aiHelp": "সহকারী সীমিত ও সংবেদনশীল তথ্য বাদ দেওয়া নির্ণয়ের অংশ পড়ে পরবর্তী পদক্ষেপের পরামর্শ দেয়। এই বোতামগুলো থেকে কোনো পরিবর্তন করে না।",
    "submitMode": "ডায়াগনসিস খোলার সময়",
    "auto": "অনুরোধ পাঠান",
    "prefill": "পর্যালোচনার জন্য রাখুন",
    "logLines": "সর্বোচ্চ লগ লাইন",
    "privacy": "লগের অংশ সহকারীর কাছে যাওয়ার আগে সংবেদনশীল হেডার, ক্যোয়ারি মান ও IP ঠিকানা আড়াল করা হয়।"
  },
  "overview": {
    "eyebrow": "পরিষেবা পরীক্ষা",
    "heading": "এক নজরে NGINX",
    "description": "NGINX চলছে কি না, কনফিগারেশন ঠিক আছে কি না এবং পরের পদক্ষেপ কী তা দেখুন।",
    "diagnose": "এআই দিয়ে নির্ণয়",
    "loading": "NGINX পরীক্ষা হচ্ছে…",
    "openSites": "সাইট দেখুন",
    "siteDiagnosis": "সাইট পরীক্ষা",
    "siteDiagnosisHelp": "সহকারীর সাহায্যে সেটিংস ও সাম্প্রতিক ত্রুটি দেখতে একটি সাইট বেছে নিন।",
    "aiUnavailable": "নির্ণয় ব্যবহার করতে AI এজেন্ট ও NGINX পড়ার টুল চালু করুন।",
    "customSiteReadOnly": "এই সাইটে কাস্টম নির্দেশনা আছে। নিরাপদে সম্পাদনার জন্য প্রশাসককে বলুন।",
    "selectSite": "লগ পড়তে একটি সাইট বেছে নিন।",
    "checking": "কনফিগারেশন পরীক্ষা হচ্ছে…",
    "aiOverviewPrompt": "সংযুক্ত সার্ভারে nginx.status ও nginx.list_sites দিয়ে NGINX পরীক্ষা করুন। অনুমতি থাকলে nginx.test_config চালান এবং সাম্প্রতিক ত্রুটি পড়ুন। প্রমাণ ব্যাখ্যা করুন, সমস্যার অগ্রাধিকার দিন এবং পরিবর্তন না করে পরবর্তী পদক্ষেপ বলুন।",
    "aiSitePrompt": "সংযুক্ত সার্ভারের NGINX সাইট {site} নির্ণয় করুন। site={site} এবং lines={lines} দিয়ে nginx.inspect_site ও nginx.tail_error_log ব্যবহার করুন। প্রমাণ ব্যাখ্যা করুন এবং পরিবর্তন না করে পদক্ষেপ বলুন।",
    "aiLogsPrompt": "{site}-এর NGINX {type} লগের শেষ {lines}টি লাইন বিশ্লেষণ করুন। {tool} ব্যবহার করে সম্ভাব্য কারণ ও পরিবর্তন ছাড়া পদক্ষেপ বলুন।",
    "aiGlobalSite": "সার্বিক (site প্যারামিটার বাদ দিন)"
  },
  "tabs": {
    "overview": "সারসংক্ষেপ",
    "sitesHttps": "সাইট ও HTTPS",
    "traffic": "ট্রাফিক",
    "service": "সেবা",
    "sites": "সাইট",
    "reverseProxy": "রিভার্স প্রক্সি",
    "balance": "লোড ব্যালেন্সিং",
    "performance": "পারফরম্যান্স",
    "ssl": "SSL/TLS",
    "logs": "লগ",
    "status": "অবস্থা"
  },
  "sites": {
    "heading": "NGINX সাইট",
    "btnNewSite": "নতুন সাইট",
    "tableTitle": "সাইট",
    "descriptionPre": "Server blocks এ",
    "descriptionMid": "। সম্পাদনা যাচাই করে",
    "descriptionPost": "পুনরায় লোড করার আগে।"
  },
  "proxy": {
    "formHeading": "নতুন reverse proxy",
    "formDescription": "একাধিক upstream থাকলে ব্যালেন্সিং সহ একটি pool তৈরি হয়।",
    "labelDomain": "ডোমেইন",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ আপস্ট্রিম যোগ করুন",
    "labelBalance": "ব্যালেন্সিং",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS বাধ্যতামূলক করুন",
    "btnPreview": "প্রিভিউ",
    "btnCreate": "তৈরি করুন"
  },
  "ssl": {
    "heading": "SSL/TLS সার্টিফিকেট",
    "description": "SSL মডিউলের মাধ্যমে Let's Encrypt। «HTTPS সক্ষম করুন» সার্টিফিকেট ইস্যু করে এবং সাইটে TLS নির্দেশিকা ইনজেক্ট করে।",
    "btnEnableHttps": "একটি সাইটে HTTPS সক্রিয় করুন",
    "certInfoPre": "সার্টিফিকেট প্রতিটি সাইটের জন্য Let's Encrypt দিয়ে জারি হয় (বোতাম",
    "certInfoMid": "বা পেস্তায় সারির অ্যাকশন",
    "certInfoPost": "এবং সার্ভারে certbot টাইমার দ্বারা স্বয়ংক্রিয়ভাবে নবায়ন হয়।",
    "renewalTitle": "স্বয়ংক্রিয় নবায়ন",
    "renewalChecking": "নবায়ন পরীক্ষা করা হচ্ছে…",
    "renewalActive": "স্বয়ংক্রিয় নবায়ন চালু আছে। নবায়নের পরে NGINX আবার লোড হয়।",
    "renewalMissing": "এই সার্ভারে স্বয়ংক্রিয় নবায়ন এখনো চালু নেই।",
    "renewalMissingHook": "নবায়নের কাজ চালু আছে, কিন্তু পরে NGINX পুনরায় লোডের ব্যবস্থা নেই।",
    "renewalMissingScheduler": "NGINX পুনরায় লোড প্রস্তুত, কিন্তু নবায়নের সময়সূচি নেই।",
    "renewalNoCertbot": "এই সার্ভারে Certbot ইনস্টল নেই।",
    "renewalConfigure": "নবায়ন সেট করুন",
    "renewalTest": "নবায়ন পরীক্ষা করুন",
    "renewalConfiguring": "নবায়ন সেট করা হচ্ছে…",
    "renewalTesting": "নবায়ন পরীক্ষা করা হচ্ছে…",
    "renewalConfigured": "স্বয়ংক্রিয় নবায়ন সেট করা হয়েছে।",
    "renewalFailed": "নবায়ন পরীক্ষা বা সেট করা যায়নি।",
    "renewalTestSuccess": "নবায়নের পরীক্ষা সফল।",
    "renewalTestFailed": "নবায়নের পরীক্ষা ব্যর্থ।",
    "renewalWarning": "স্বয়ংক্রিয় নবায়ন পর্যালোচনা দরকার।",
    "siteRenewalTitle": "সাইটের HTTPS নবায়ন",
    "siteRenewalActive": "এই সাইটের সার্টিফিকেটের স্বয়ংক্রিয় নবায়ন চালু আছে।",
    "siteRenewalNoHttps": "এই সাইটে এখনো HTTPS নেই। সার্টিফিকেট পেতে এটি চালু করুন।",
    "siteRenewalExternal": "এই সাইটের সার্টিফিকেট Certbot পরিচালনা করে না। প্রদানকারীর কাছে নবায়ন পরীক্ষা করুন।",
    "siteRenewalMissingConfig": "এই সার্টিফিকেটের জন্য Certbot নবায়ন ফাইল নেই। সামগ্রিক সময়সূচি বদলালে এটি ঠিক হবে না।",
    "siteRenewalMissingCertificate": "এই সাইটের সার্টিফিকেট ফাইল সার্ভারে নেই। নবায়নের আগে HTTPS কনফিগারেশন দেখুন।",
    "siteRenewalCertbotMissing": "এই সার্ভারে Certbot ইনস্টল নেই।",
    "siteRenewalSchedulerMissing": "সার্টিফিকেট Certbot-এ নথিভুক্ত, কিন্তু সময়সূচি বা NGINX পুনরায় লোড পরীক্ষা দরকার।",
    "siteRenewalUnknown": "এই সাইটের নবায়ন যাচাই করা যায়নি।",
    "siteRenewalScopeHelp": "Certbot কনফিগারেশন ও পরীক্ষা এই সার্ভারের সব নথিভুক্ত সার্টিফিকেটে প্রযোজ্য।",
    "siteRenewalTestAll": "সব সার্টিফিকেট পরীক্ষা করুন"
  },
  "logs": {
    "labelSite": "সাইট",
    "optionGlobal": "— বৈশ্বিক —",
    "labelType": "ধরন",
    "labelLines": "লাইন",
    "btnRefresh": "রিফ্রেশ করুন",
    "labelAutoRefresh": "স্বয়ংক্রিয় (5s)",
    "outputPlaceholder": "ফিল্টার নির্বাচন করুন এবং «আপডেট করুন» চাপুন।"
  },
  "status": {
    "serviceControlHeading": "সার্ভিস নিয়ন্ত্রণ",
    "btnStart": "শুরু করুন",
    "btnStop": "থামান",
    "btnRestart": "পুনরায় চালু করুন",
    "btnReload": "পুনরায় লোড করুন",
    "globalConfHeading": "nginx.conf গ্লোবাল",
    "btnEditConf": "সম্পাদনা করুন (উন্নত)",
    "confLoading": "লোড হচ্ছে…"
  },
  "balance": {
    "heading": "লোড ব্যালেন্সিং",
    "labelPublicDomain": "পাবলিক ডোমেইন",
    "labelBackendServers": "ব্যাকেন্ড সার্ভার (অ্যাপ ১, অ্যাপ ২, …)",
    "btnAddServer": "+ সার্ভার যোগ করুন",
    "labelMethod": "পদ্ধতি",
    "optionRoundRobin": "round-robin (সমানভাবে)",
    "optionLeastConn": "least_conn (কম সংযোগ)",
    "optionIpHash": "ip_hash (স্টিকি সেশন)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS বাধ্যতামূলক করুন",
    "btnPreview": "প্রিভিউ",
    "btnCreate": "ব্যালেন্সার তৈরি করুন",
    "previewHeading": "প্রিভিউ",
    "previewPlaceholder": "তৈরি কনফিগারেশন দেখতে «প্রিভিউ» চাপুন।",
    "descriptionPre": "একাধিক সার্ভার বা প্রক্রিয়ার মধ্যে ট্র্যাফিক বিতরণ করে। একটি",
    "descriptionMid": "ব্লক এবং একটি সাইট তৈরি হয় যা",
    "descriptionPost": "সেদিকে করে।",
    "diagram": "ব্যবহারকারী → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "পারফরম্যান্স উন্নত করুন",
    "compressionHeading": "কম্প্রেশন এবং ক্যাশে",
    "labelGzip": "gzip কম্প্রেশন",
    "labelGzipLevel": "gzip স্তর (১–৯)",
    "labelSendfile": "স্ট্যাটিক দ্রুত পরিবেশন (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (ফাইল ডেসক্রিপ্টর)",
    "labelProxyCache": "proxy করা রেসপন্সের ক্যাশে (proxy_cache)",
    "labelCacheDays": "proxy করা ক্যাশের মেয়াদ (দিন)",
    "connectionsHeading": "সংযোগ",
    "labelKeepalive": "keepalive_timeout (s)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto বা একটি সংখ্যা",
    "labelWorkerConns": "worker_connections (প্রতি worker সমান্তরালতা)",
    "workerConnsNote": "আনুমানিক একযোগ সংযোগ = worker_processes × worker_connections।",
    "btnApply": "প্রয়োগ ও যাচাই করুন",
    "descriptionPre": "রেসপন্স সংকুচিত করে, স্ট্যাটিক ফাইল দ্রুত পরিবেশন করে (sendfile + open_file_cache), সংযোগ পুনর্ব্যবহার করে এবং বেশি সমবর্তী সংযোগ সমর্থন করে। প্রয়োগ হয়",
    "descriptionMid": "এবং সেটিংস",
    "descriptionPost": "এ, যাচাই করা হয়",
    "descriptionFinal": "দিয়ে।"
  },
  "siteDialog": {
    "titleNew": "নতুন সাইট",
    "labelType": "ধরন",
    "optionStatic": "স্ট্যাটিক",
    "optionPhp": "PHP-FPM",
    "optionProxy": "রিভার্স প্রক্সি",
    "labelDomain": "ডোমেইন",
    "labelAliases": "এলিয়াস",
    "aliasesSuffix": "(স্পেস দিয়ে আলাদা)",
    "labelDocRoot": "ডকুমেন্ট রুট",
    "labelPhpSocket": "PHP-FPM সকেট",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "WebSocket হেডার পাঠান",
    "labelForceHttps": "HTTPS বাধ্যতামূলক করুন",
    "labelExtraDirectives": "অতিরিক্ত নির্দেশিকা",
    "extraDirectivesSuffix": "(ঐচ্ছিক)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "বাতিল করুন",
    "btnAdvanced": "উন্নত",
    "btnAdvancedTitle": "তৈরি কনফিগারেশন লাইন-বাই-লাইন সম্পাদনা করুন",
    "btnSave": "সংরক্ষণ করুন"
  },
  "advDialog": {
    "titleEdit": "কনফিগারেশন সম্পাদনা করুন",
    "labelFileName": "ফাইলের নাম",
    "btnCancel": "বাতিল করুন",
    "btnSave": "সংরক্ষণ ও যাচাই করুন"
  },
  "httpsDialog": {
    "titleEnable": "HTTPS সক্রিয় করুন",
    "labelSite": "সাইট",
    "labelEmail": "ইমেইল (Let's Encrypt)",
    "btnCancel": "বাতিল করুন",
    "btnSubmit": "ইস্যু ও প্রয়োগ করুন"
  },
  "labels": {
    "yes": "হ্যাঁ",
    "no": "না",
    "active": "সক্রিয়",
    "inactive": "নিষ্ক্রিয়",
    "service": "সেবা",
    "running": "চলছে",
    "stopped": "বন্ধ",
    "version": "সংস্করণ",
    "activeSites": "সক্রিয় সাইট",
    "ok": "ঠিক আছে",
    "error": "ত্রুটি",
    "cfBannerMsg": "সাইট তৈরি হয়েছে। Cloudflare-এ {domain} এই সার্ভারে নির্দেশ করবেন?"
  },
  "actions": {
    "cfBannerCreateDns": "DNS রেকর্ড তৈরি করুন",
    "cfBannerClose": "বন্ধ করুন"
  },
  "titles": {
    "editSite": "{name} সম্পাদনা করুন",
    "editSiteAdv": "{name} সম্পাদনা করুন (উন্নত)",
    "newSiteAdv": "নতুন সাইট (উন্নত)",
    "editNginxConf": "nginx.conf সম্পাদনা করুন"
  },
  "toasts": {
    "errorLoadSites": "সাইট লোড করা যায়নি",
    "siteDisabled": "সাইট নিষ্ক্রিয় করা হয়েছে",
    "siteEnabled": "সাইট সক্রিয় করা হয়েছে",
    "errorToggleSite": "অবস্থা পরিবর্তন করা যায়নি",
    "siteDeleted": "সাইট মুছে ফেলা হয়েছে",
    "errorDeleteSite": "মুছে ফেলা যায়নি",
    "errorLoadLogs": "লগ পড়া যায়নি",
    "errorLoadStatus": "অবস্থা পাওয়া যায়নি",
    "errorReadConf": "nginx.conf পড়া যায়নি",
    "errorLoadPerf": "পারফরম্যান্স তথ্য পড়া যায়নি",
    "confSaved": "কনফিগারেশন সংরক্ষিত ও যাচাই হয়েছে",
    "siteCreated": "সাইট তৈরি হয়েছে",
    "siteUpdated": "সাইট আপডেট হয়েছে",
    "errorPreview": "প্রিভিউ দেখা যায়নি",
    "proxyCreated": "Reverse proxy তৈরি হয়েছে",
    "issuingCert": "সার্টিফিকেট জারি হচ্ছে… কিছু সময় লাগতে পারে",
    "httpsEnabled": "HTTPS সক্রিয় হয়েছে",
    "svcActionDone": "«{action}» কাজটি সম্পন্ন হয়েছে",
    "svcActionOk": "nginx: «{action}» কাজটি সম্পন্ন হয়েছে",
    "svcActionFailed": "«{action}» কাজটি ব্যর্থ হয়েছে",
    "lbCreated": "লোড ব্যালান্সার তৈরি হয়েছে",
    "perfApplied": "পারফরম্যান্স প্রয়োগ ও যাচাই সম্পন্ন"
  },
  "errors": {
    "errorReadSiteConf": "কনফিগারেশন পড়া যায়নি",
    "indicateDomainFirst": "অ্যাডভান্সডে যাওয়ার আগে ডোমেইন উল্লেখ করুন",
    "domainRequired": "ডোমেইন আবশ্যক",
    "errorSaveSite": "সাইট সংরক্ষণে ত্রুটি",
    "indicateFileName": "ফাইলের নাম উল্লেখ করুন",
    "nginxTestFailedSave": "nginx -t ব্যর্থ হয়েছে বা সংরক্ষণ করা যায়নি",
    "domainAndUpstreamRequired": "ডোমেইন এবং কমপক্ষে একটি আপস্ট্রিম আবশ্যক",
    "errorCreateProxy": "প্রক্সি তৈরি করা যায়নি",
    "siteAndEmailRequired": "সাইট এবং ইমেইল আবশ্যক",
    "errorIssueCert": "সার্টিফিকেট ইস্যু করা যায়নি",
    "domainAndTwoServersRequired": "ডোমেইন এবং কমপক্ষে ২টি ব্যাকএন্ড সার্ভার উল্লেখ করুন",
    "errorCreateLb": "লোড ব্যালান্সার তৈরি করা যায়নি",
    "nginxTestFailedApply": "nginx -t ব্যর্থ হয়েছে বা প্রয়োগ করা যায়নি"
  },
  "confirm": {
    "deleteSiteTitle": "সাইট মুছুন",
    "deleteSiteBody": "\"{name}\" সার্ভার ব্লক এবং তার সিমলিংক মুছে ফেলা হবে। এই কাজ পূর্বাবস্থায় ফেরানো যাবে না।",
    "svcActionBody": "nginx সার্ভিসে «{action}» চালাবেন?"
  },
  "empty": {
    "logsEmpty": "(খালি)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "সাইট",
        "domains": "ডোমেইন",
        "kind": "ধরন",
        "target": "Root / Proxy",
        "ssl": "SSL",
        "renewal": "HTTPS নবায়ন",
        "estado": "অবস্থা"
      },
      "filters": {
        "searchSite": "সাইট খুঁজুন…",
        "estado": "অবস্থা",
        "estadoActivo": "সক্রিয়",
        "estadoInactivo": "নিষ্ক্রিয়",
        "kind": "ধরন"
      },
      "rowActions": {
        "edit": "সম্পাদনা",
        "toggle": "সক্রিয় / নিষ্ক্রিয়",
        "ssl": "HTTPS সক্রিয় করুন",
        "renewal": "HTTPS নবায়ন দেখুন",
        "delete": "মুছুন"
      },
      "badges": {
        "estadoActivo": "সক্রিয়",
        "estadoInactivo": "নিষ্ক্রিয়",
        "sslYes": "হ্যাঁ",
        "sslNo": "না",
        "renewalActive": "সক্রিয়",
        "renewalAttention": "পর্যালোচনা দরকার",
        "renewalExternal": "বাহ্যিক",
        "renewalNoHttps": "HTTPS নেই",
        "renewalUnknown": "অনুপলব্ধ"
      }
    },
    "upstreams": {
      "columns": {
        "name": "নাম",
        "kind": "ধরন",
        "servers": "সার্ভার",
        "ssl": "HTTPS",
        "file": "ফাইল"
      },
      "filters": {
        "search": "ডোমেইন, সার্ভার বা ফাইল খুঁজুন…"
      },
      "badges": {
        "direct": "সরাসরি",
        "pool": "গ্রুপ",
        "other": "অন্যান্য"
      }
    }
  }
} as const;

export default nginx;
