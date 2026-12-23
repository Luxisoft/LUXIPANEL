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
    "title": "NGINX सेटिंग्स",
    "button": "सेटिंग्स",
    "description": "तालिका और AI निदान की प्राथमिकताएँ।",
    "sites": "साइटें",
    "upstreams": "ट्रैफ़िक पूल",
    "ai": "AI सहायक",
    "pagination": "पेज आकार",
    "sitesPageSize": "साइट तालिका के प्रत्येक पृष्ठ पर पंक्तियाँ।",
    "upstreamsPageSize": "ट्रैफ़िक पूल तालिका के प्रत्येक पृष्ठ पर पंक्तियाँ।",
    "actions": "दिखने वाली कार्रवाइयाँ",
    "actionsHelp": "हर पंक्ति के मेनू में कौन से काम दिखें, चुनें। केवल दृश्य बदलेगा।",
    "aiHelp": "सहायक सीमित, संवेदनशील जानकारी हटाया हुआ निदान अंश पढ़ता है और अगले कदम सुझाता है। इन बटनों से बदलाव लागू नहीं करता।",
    "submitMode": "जाँच खोलते समय",
    "auto": "अनुरोध भेजें",
    "prefill": "समीक्षा के लिए तैयार रखें",
    "logLines": "अधिकतम लॉग पंक्तियाँ",
    "privacy": "लॉग के अंश सहायक तक पहुँचने से पहले संवेदनशील हेडर, क्वेरी मान और IP पते छिपा दिए जाते हैं।"
  },
  "overview": {
    "eyebrow": "सेवा जाँच",
    "heading": "NGINX एक नज़र में",
    "description": "जाँचें कि NGINX चल रहा है, उसका कॉन्फ़िगरेशन सही है और आगे क्या करना है।",
    "diagnose": "AI से जाँचें",
    "loading": "NGINX जाँचा जा रहा है…",
    "openSites": "साइटें देखें",
    "siteDiagnosis": "साइट की जाँच",
    "siteDiagnosisHelp": "सहायक से सेटिंग और हाल की त्रुटियाँ जाँचने के लिए साइट चुनें।",
    "aiUnavailable": "निदान के लिए AI एजेंट और NGINX पढ़ने के टूल चालू करें।",
    "customSiteReadOnly": "इस साइट में कस्टम निर्देश हैं। सुरक्षित संपादन के लिए प्रशासक से कहें।",
    "selectSite": "लॉग पढ़ने के लिए साइट चुनें।",
    "checking": "कॉन्फ़िगरेशन जाँचा जा रहा है…",
    "aiOverviewPrompt": "जुड़े सर्वर पर nginx.status और nginx.list_sites से NGINX जाँचें। अनुमति होने पर nginx.test_config चलाएँ और हाल की त्रुटियाँ पढ़ें। प्रमाण बताएँ, समस्याओं को प्राथमिकता दें और बदलाव लागू किए बिना कदम सुझाएँ।",
    "aiSitePrompt": "जुड़े सर्वर पर NGINX साइट {site} का निदान करें। site={site} और lines={lines} के साथ nginx.inspect_site और nginx.tail_error_log का उपयोग करें। प्रमाण और बिना बदलाव के अगले कदम बताएँ।",
    "aiLogsPrompt": "{site} के NGINX {type} लॉग की पिछली {lines} पंक्तियाँ जाँचें। {tool} का उपयोग करें; संभावित कारण और बिना बदलाव के कदम बताएँ।",
    "aiGlobalSite": "वैश्विक (site पैरामीटर छोड़ें)"
  },
  "tabs": {
    "overview": "सारांश",
    "sitesHttps": "साइटें और HTTPS",
    "traffic": "ट्रैफ़िक",
    "service": "सेवा",
    "sites": "साइटें",
    "reverseProxy": "रिवर्स प्रॉक्सी",
    "balance": "बैलेंसिंग",
    "performance": "प्रदर्शन",
    "ssl": "SSL/TLS",
    "logs": "लॉग",
    "status": "स्थिति"
  },
  "sites": {
    "heading": "Nginx साइटें",
    "btnNewSite": "नई साइट",
    "tableTitle": "साइटें",
    "descriptionPre": "Server blocks यहाँ",
    "descriptionMid": "। संपादन",
    "descriptionPost": "से पहले सत्यापित होता है फिर पुनः लोड होता है।"
  },
  "proxy": {
    "formHeading": "नया reverse proxy",
    "formDescription": "कई upstreams के साथ बैलेंसिंग pool बनता है।",
    "labelDomain": "डोमेन",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ Upstream जोड़ें",
    "labelBalance": "बैलेंसिंग",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS बाध्य करें",
    "btnPreview": "पूर्वावलोकन",
    "btnCreate": "बनाएँ"
  },
  "ssl": {
    "heading": "SSL/TLS प्रमाणपत्र",
    "description": "SSL मॉड्यूल के माध्यम से Let's Encrypt। «HTTPS सक्षम करें» प्रमाणपत्र जारी करता है और साइट में TLS निर्देश इंजेक्ट करता है।",
    "btnEnableHttps": "किसी साइट पर HTTPS सक्षम करें",
    "certInfoPre": "प्रमाणपत्र Let's Encrypt द्वारा प्रति साइट जारी किया जाता है (बटन",
    "certInfoMid": "या टैब में पंक्ति क्रिया",
    "certInfoPost": "और सर्वर पर certbot टाइमर द्वारा स्वचालित रूप से नवीनीकृत किया जाता है।",
    "renewalTitle": "स्वचालित नवीनीकरण",
    "renewalChecking": "नवीनीकरण जाँचा जा रहा है…",
    "renewalActive": "स्वचालित नवीनीकरण सक्रिय है। नवीनीकरण के बाद NGINX फिर लोड होता है।",
    "renewalMissing": "इस सर्वर पर स्वचालित नवीनीकरण अभी सक्रिय नहीं है।",
    "renewalMissingHook": "नवीनीकरण कार्य सक्रिय है, लेकिन बाद में NGINX फिर लोड करने की व्यवस्था नहीं है।",
    "renewalMissingScheduler": "NGINX फिर लोड करने की व्यवस्था तैयार है, लेकिन नवीनीकरण निर्धारित नहीं है।",
    "renewalNoCertbot": "इस सर्वर पर Certbot स्थापित नहीं है।",
    "renewalConfigure": "नवीनीकरण सेट करें",
    "renewalTest": "नवीनीकरण जाँचें",
    "renewalConfiguring": "नवीनीकरण सेट हो रहा है…",
    "renewalTesting": "नवीनीकरण जाँचा जा रहा है…",
    "renewalConfigured": "स्वचालित नवीनीकरण सेट हो गया।",
    "renewalFailed": "नवीनीकरण जाँचा या सेट नहीं किया जा सका।",
    "renewalTestSuccess": "नवीनीकरण परीक्षण सफल रहा।",
    "renewalTestFailed": "नवीनीकरण परीक्षण विफल रहा।",
    "renewalWarning": "स्वचालित नवीनीकरण पर ध्यान देना आवश्यक है।",
    "siteRenewalTitle": "साइट HTTPS नवीनीकरण",
    "siteRenewalActive": "इस साइट के प्रमाणपत्र का स्वचालित नवीनीकरण सक्रिय है।",
    "siteRenewalNoHttps": "इस साइट पर अभी HTTPS नहीं है। प्रमाणपत्र पाने के लिए इसे चालू करें।",
    "siteRenewalExternal": "इस साइट का प्रमाणपत्र Certbot के प्रबंधन में नहीं है। प्रदाता से नवीनीकरण जाँचें।",
    "siteRenewalMissingConfig": "इस प्रमाणपत्र के लिए Certbot में नवीनीकरण फ़ाइल नहीं है। वैश्विक शेड्यूल बदलने से यह ठीक नहीं होगा।",
    "siteRenewalMissingCertificate": "इस साइट के लिए सेट प्रमाणपत्र फ़ाइल सर्वर पर नहीं है। नवीनीकरण से पहले HTTPS कॉन्फ़िगरेशन जाँचें।",
    "siteRenewalCertbotMissing": "इस सर्वर पर Certbot स्थापित नहीं है।",
    "siteRenewalSchedulerMissing": "प्रमाणपत्र Certbot में पंजीकृत है, लेकिन शेड्यूल या NGINX पुनः लोड पर ध्यान देना है।",
    "siteRenewalUnknown": "इस साइट का नवीनीकरण सत्यापित नहीं हो सका।",
    "siteRenewalScopeHelp": "Certbot की सेटिंग और परीक्षण इस सर्वर के सभी पंजीकृत प्रमाणपत्रों पर लागू होते हैं।",
    "siteRenewalTestAll": "सभी प्रमाणपत्र जाँचें"
  },
  "logs": {
    "labelSite": "साइट",
    "optionGlobal": "— वैश्विक —",
    "labelType": "प्रकार",
    "labelLines": "पंक्तियाँ",
    "btnRefresh": "ताज़ा करें",
    "labelAutoRefresh": "स्वचालित (5s)",
    "outputPlaceholder": "फ़िल्टर चुनें और «अपडेट करें» दबाएँ।"
  },
  "status": {
    "serviceControlHeading": "सेवा नियंत्रण",
    "btnStart": "शुरू करें",
    "btnStop": "रोकें",
    "btnRestart": "पुनः आरंभ करें",
    "btnReload": "पुनः लोड करें",
    "globalConfHeading": "nginx.conf वैश्विक",
    "btnEditConf": "संपादित करें (उन्नत)",
    "confLoading": "लोड हो रहा है…"
  },
  "balance": {
    "heading": "लोड बैलेंसिंग",
    "labelPublicDomain": "सार्वजनिक डोमेन",
    "labelBackendServers": "Backend सर्वर (App 1, App 2, …)",
    "btnAddServer": "+ सर्वर जोड़ें",
    "labelMethod": "विधि",
    "optionRoundRobin": "round-robin (समान)",
    "optionLeastConn": "least_conn (कम कनेक्शन)",
    "optionIpHash": "ip_hash (स्टिकी सेशन)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS बाध्य करें",
    "btnPreview": "पूर्वावलोकन",
    "btnCreate": "बैलेंसर बनाएँ",
    "previewHeading": "पूर्वावलोकन",
    "previewPlaceholder": "उत्पन्न कॉन्फ़िगरेशन देखने के लिए «पूर्वावलोकन» दबाएँ।",
    "descriptionPre": "कई सर्वरों या प्रक्रियाओं के बीच ट्रैफ़िक वितरित करता है। एक ब्लॉक बनाया जाता है",
    "descriptionMid": "और एक साइट जो करती है",
    "descriptionPost": "उसकी ओर।",
    "diagram": "उपयोगकर्ता → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "प्रदर्शन सुधारें",
    "compressionHeading": "संपीड़न और कैश",
    "labelGzip": "gzip संपीड़न",
    "labelGzipLevel": "gzip स्तर (1–9)",
    "labelSendfile": "स्टैटिक फ़ाइलें तेज़ी से परोसें (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (फ़ाइल डिस्क्रिप्टर)",
    "labelProxyCache": "Proxied प्रतिक्रियाओं का कैश (proxy_cache)",
    "labelCacheDays": "Proxied कैश वैधता (दिन)",
    "connectionsHeading": "कनेक्शन",
    "labelKeepalive": "keepalive_timeout (s)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto या एक संख्या",
    "labelWorkerConns": "worker_connections (प्रति worker समवर्तिता)",
    "workerConnsNote": "अनुमानित एक साथ कनेक्शन = worker_processes × worker_connections।",
    "btnApply": "लागू करें और सत्यापित करें",
    "descriptionPre": "प्रतिक्रियाएँ संपीड़ित करता है, स्थिर फ़ाइलें तेज़ी से परोसता है (sendfile + open_file_cache), कनेक्शन पुनः उपयोग करता है और अधिक समवर्ती कनेक्शन का समर्थन करता है। इसे लागू किया जाता है",
    "descriptionMid": "और सेटिंग्स में",
    "descriptionPost": "के साथ मान्य किया गया",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "नई साइट",
    "labelType": "प्रकार",
    "optionStatic": "स्टैटिक",
    "optionPhp": "PHP-FPM",
    "optionProxy": "रिवर्स प्रॉक्सी",
    "labelDomain": "डोमेन",
    "labelAliases": "Alias",
    "aliasesSuffix": "(स्पेस से अलग करें)",
    "labelDocRoot": "दस्तावेज़ मूल पथ",
    "labelPhpSocket": "PHP-FPM सॉकेट",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "WebSocket हेडर पास करें",
    "labelForceHttps": "HTTPS बाध्य करें",
    "labelExtraDirectives": "अतिरिक्त निर्देश",
    "extraDirectivesSuffix": "(वैकल्पिक)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "रद्द करें",
    "btnAdvanced": "उन्नत",
    "btnAdvancedTitle": "उत्पन्न कॉन्फ़िगरेशन लाइन दर लाइन संपादित करें",
    "btnSave": "सहेजें"
  },
  "advDialog": {
    "titleEdit": "कॉन्फ़िगरेशन संपादित करें",
    "labelFileName": "फ़ाइल का नाम",
    "btnCancel": "रद्द करें",
    "btnSave": "सहेजें और सत्यापित करें"
  },
  "httpsDialog": {
    "titleEnable": "HTTPS सक्षम करें",
    "labelSite": "साइट",
    "labelEmail": "ईमेल (Let's Encrypt)",
    "btnCancel": "रद्द करें",
    "btnSubmit": "जारी करें और लागू करें"
  },
  "labels": {
    "yes": "Sí",
    "no": "नहीं",
    "active": "सक्रिय",
    "inactive": "निष्क्रिय",
    "service": "सेवा",
    "running": "चालू",
    "stopped": "बंद",
    "version": "संस्करण",
    "activeSites": "सक्रिय साइटें",
    "ok": "OK",
    "error": "त्रुटि",
    "cfBannerMsg": "साइट बनाई गई। क्या {domain} को Cloudflare में इस सर्वर पर इंगित करें?"
  },
  "actions": {
    "cfBannerCreateDns": "DNS रिकॉर्ड बनाएँ",
    "cfBannerClose": "बंद करें"
  },
  "titles": {
    "editSite": "{name} संपादित करें",
    "editSiteAdv": "{name} संपादित करें (उन्नत)",
    "newSiteAdv": "नई साइट (उन्नत)",
    "editNginxConf": "nginx.conf संपादित करें"
  },
  "toasts": {
    "errorLoadSites": "साइटें लोड नहीं हो सकीं",
    "siteDisabled": "साइट अक्षम की गई",
    "siteEnabled": "साइट सक्षम की गई",
    "errorToggleSite": "स्थिति नहीं बदली जा सकी",
    "siteDeleted": "साइट हटाई गई",
    "errorDeleteSite": "साइट नहीं हटाई जा सकी",
    "errorLoadLogs": "लॉग्स नहीं पढ़े जा सके",
    "errorLoadStatus": "स्थिति प्राप्त नहीं हुई",
    "errorReadConf": "nginx.conf नहीं पढ़ा जा सका",
    "errorLoadPerf": "प्रदर्शन डेटा नहीं पढ़ा जा सका",
    "confSaved": "कॉन्फ़िगरेशन सहेजा और मान्य किया गया",
    "siteCreated": "साइट बनाई गई",
    "siteUpdated": "साइट अपडेट की गई",
    "errorPreview": "प्रीव्यू नहीं हो सका",
    "proxyCreated": "Reverse proxy बनाया गया",
    "issuingCert": "प्रमाणपत्र जारी हो रहा है… कुछ समय लग सकता है",
    "httpsEnabled": "HTTPS सक्षम किया गया",
    "svcActionDone": "«{action}» क्रिया पूरी हुई",
    "svcActionOk": "nginx: «{action}» क्रिया पूरी हुई",
    "svcActionFailed": "«{action}» क्रिया विफल रही",
    "lbCreated": "लोड बैलेंसर बनाया गया",
    "perfApplied": "प्रदर्शन लागू और मान्य किया गया"
  },
  "errors": {
    "errorReadSiteConf": "कॉन्फ़िगरेशन नहीं पढ़ा जा सका",
    "indicateDomainFirst": "आगे बढ़ने से पहले डोमेन बताएं",
    "domainRequired": "डोमेन आवश्यक है",
    "errorSaveSite": "साइट सहेजने में त्रुटि",
    "indicateFileName": "फ़ाइल का नाम दर्ज करें",
    "nginxTestFailedSave": "nginx -t विफल हुआ या सहेजा नहीं जा सका",
    "domainAndUpstreamRequired": "डोमेन और कम से कम एक upstream आवश्यक है",
    "errorCreateProxy": "प्रॉक्सी नहीं बनाई जा सकी",
    "siteAndEmailRequired": "साइट और ईमेल आवश्यक हैं",
    "errorIssueCert": "प्रमाणपत्र जारी नहीं हो सका",
    "domainAndTwoServersRequired": "डोमेन और कम से कम 2 बैकएंड सर्वर दर्ज करें",
    "errorCreateLb": "लोड बैलेंसर नहीं बनाया जा सका",
    "nginxTestFailedApply": "nginx -t विफल हुआ या लागू नहीं हो सका"
  },
  "confirm": {
    "deleteSiteTitle": "साइट हटाएं",
    "deleteSiteBody": "Server block \"{name}\" और उसका symlink हटा दिया जाएगा। यह क्रिया पूर्ववत नहीं की जा सकती।",
    "svcActionBody": "nginx सेवा पर «{action}» चलाएं?"
  },
  "empty": {
    "logsEmpty": "(खाली)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "साइट",
        "domains": "डोमेन",
        "kind": "प्रकार",
        "target": "Root / Proxy",
        "ssl": "SSL",
        "renewal": "HTTPS नवीनीकरण",
        "estado": "स्थिति"
      },
      "filters": {
        "searchSite": "साइट खोजें…",
        "estado": "स्थिति",
        "estadoActivo": "सक्रिय",
        "estadoInactivo": "निष्क्रिय",
        "kind": "प्रकार"
      },
      "rowActions": {
        "edit": "संपादित करें",
        "toggle": "सक्षम / अक्षम करें",
        "ssl": "HTTPS सक्षम करें",
        "renewal": "HTTPS नवीनीकरण देखें",
        "delete": "हटाएं"
      },
      "badges": {
        "estadoActivo": "सक्रिय",
        "estadoInactivo": "निष्क्रिय",
        "sslYes": "हाँ",
        "sslNo": "नहीं",
        "renewalActive": "सक्रिय",
        "renewalAttention": "ध्यान देने की आवश्यकता",
        "renewalExternal": "बाहरी",
        "renewalNoHttps": "HTTPS नहीं",
        "renewalUnknown": "अनुपलब्ध"
      }
    },
    "upstreams": {
      "columns": {
        "name": "नाम",
        "kind": "प्रकार",
        "servers": "सर्वर",
        "ssl": "HTTPS",
        "file": "फ़ाइल"
      },
      "filters": {
        "search": "डोमेन, सर्वर या फ़ाइल खोजें…"
      },
      "badges": {
        "direct": "सीधा",
        "pool": "समूह",
        "other": "अन्य"
      }
    }
  }
} as const;

export default nginx;
