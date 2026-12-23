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
    "title": "إعدادات NGINX",
    "button": "الإعدادات",
    "description": "تفضيلات الجدول وتشخيص الذكاء الاصطناعي.",
    "sites": "المواقع",
    "upstreams": "مجموعات المرور",
    "ai": "مساعد الذكاء الاصطناعي",
    "pagination": "ترقيم الصفحات",
    "sitesPageSize": "عدد الصفوف في كل صفحة من جدول المواقع.",
    "upstreamsPageSize": "عدد الصفوف في كل صفحة من جدول مجمعات الحركة.",
    "actions": "الإجراءات الظاهرة",
    "actionsHelp": "اختر الإجراءات الظاهرة في قائمة كل صف. يتغير العرض فقط.",
    "aiHelp": "يقرأ المساعد مقتطفاً تشخيصياً محدوداً ومنقّحاً ويقترح الخطوات التالية. لا يطبّق تغييرات من هذه الأزرار.",
    "submitMode": "عند فتح التشخيص",
    "auto": "إرسال الطلب",
    "prefill": "تجهيزه للمراجعة",
    "logLines": "الحد الأقصى لأسطر السجل",
    "privacy": "تُخفى الترويسات الحساسة وقيم الاستعلام وعناوين IP قبل إرسال مقتطفات السجل إلى المساعد."
  },
  "overview": {
    "eyebrow": "فحص الخدمة",
    "heading": "NGINX بنظرة سريعة",
    "description": "تحقق من تشغيل NGINX وصحة إعداده وما ينبغي فعله بعد ذلك.",
    "diagnose": "التشخيص بالذكاء الاصطناعي",
    "loading": "جارٍ فحص NGINX…",
    "openSites": "عرض المواقع",
    "siteDiagnosis": "فحص موقع",
    "siteDiagnosisHelp": "اختر موقعاً لفحص إعداداته وأخطائه الأخيرة باستخدام المساعد.",
    "aiUnavailable": "فعّل وكلاء الذكاء الاصطناعي وأدوات قراءة NGINX لاستخدام التشخيص.",
    "customSiteReadOnly": "يحتوي هذا الموقع على توجيهات مخصصة. اطلب من مسؤول تعديله بأمان.",
    "selectSite": "اختر موقعاً لقراءة سجلاته.",
    "checking": "جارٍ فحص الإعداد…",
    "aiOverviewPrompt": "افحص NGINX على الخادم المتصل باستخدام nginx.status وnginx.list_sites. إذا سُمح، شغّل nginx.test_config واقرأ الأخطاء الأخيرة. اشرح الأدلة ورتّب المشكلات واقترح خطوات دون تطبيق تغييرات.",
    "aiSitePrompt": "شخّص موقع NGINX ‏{site} على الخادم المتصل. استخدم nginx.inspect_site وnginx.tail_error_log مع site={site} وlines={lines}. اشرح الأدلة واقترح خطوات دون تطبيق تغييرات.",
    "aiLogsPrompt": "حلّل آخر {lines} سطراً من سجل NGINX من نوع {type} للموقع {site}. استخدم {tool}؛ اشرح الأسباب المحتملة واقترح خطوات دون تطبيق تغييرات.",
    "aiGlobalSite": "عام (احذف المعامل site)"
  },
  "tabs": {
    "overview": "نظرة عامة",
    "sitesHttps": "المواقع و HTTPS",
    "traffic": "المرور",
    "service": "الخدمة",
    "sites": "المواقع",
    "reverseProxy": "وكيل عكسي",
    "balance": "موازنة الحمل",
    "performance": "الأداء",
    "ssl": "SSL/TLS",
    "logs": "السجلات",
    "status": "الحالة"
  },
  "sites": {
    "heading": "مواقع NGINX",
    "btnNewSite": "موقع جديد",
    "tableTitle": "المواقع",
    "descriptionPre": "Server blocks في",
    "descriptionMid": ". التعديل يتحقق عبر",
    "descriptionPost": "قبل إعادة التحميل."
  },
  "proxy": {
    "formHeading": "Reverse proxy جديد",
    "formDescription": "مع عدة upstreams يتم إنشاء pool مع موازنة الحمل.",
    "labelDomain": "النطاق",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ إضافة upstream",
    "labelBalance": "موازنة الحمل",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "إجبار HTTPS",
    "btnPreview": "معاينة",
    "btnCreate": "إنشاء"
  },
  "ssl": {
    "heading": "شهادات SSL/TLS",
    "description": "Let's Encrypt عبر وحدة SSL. «تفعيل HTTPS» يُصدر الشهادة ويُضمّن توجيهات TLS في الموقع.",
    "btnEnableHttps": "تفعيل HTTPS على موقع",
    "certInfoPre": "يُصدَر الشهادة عبر Let's Encrypt لكل موقع (زر",
    "certInfoMid": "أو إجراء الصف في تبويب",
    "certInfoPost": "وتُجدَّد تلقائياً بواسطة مؤقت certbot على الخادم.",
    "renewalTitle": "التجديد التلقائي",
    "renewalChecking": "جارٍ فحص التجديد…",
    "renewalActive": "التجديد التلقائي نشط. يُعاد تحميل NGINX بعد التجديد.",
    "renewalMissing": "التجديد التلقائي غير نشط على هذا الخادم بعد.",
    "renewalMissingHook": "مهمة التجديد نشطة، لكن إعادة تحميل NGINX بعدها غير مضبوطة.",
    "renewalMissingScheduler": "إعادة تحميل NGINX جاهزة، لكن التجديد غير مجدول.",
    "renewalNoCertbot": "Certbot غير مثبت على هذا الخادم.",
    "renewalConfigure": "إعداد التجديد",
    "renewalTest": "اختبار التجديد",
    "renewalConfiguring": "جارٍ إعداد التجديد…",
    "renewalTesting": "جارٍ اختبار التجديد…",
    "renewalConfigured": "تم إعداد التجديد التلقائي.",
    "renewalFailed": "تعذّر فحص التجديد أو إعداده.",
    "renewalTestSuccess": "نجح اختبار التجديد.",
    "renewalTestFailed": "فشل اختبار التجديد.",
    "renewalWarning": "يحتاج التجديد التلقائي إلى مراجعة.",
    "siteRenewalTitle": "تجديد HTTPS للموقع",
    "siteRenewalActive": "شهادة هذا الموقع لها تجديد تلقائي نشط.",
    "siteRenewalNoHttps": "لا يستخدم هذا الموقع HTTPS بعد. فعّله لإصدار شهادة.",
    "siteRenewalExternal": "يستخدم هذا الموقع شهادة لا يديرها Certbot. تحقّق من التجديد لدى مزودها.",
    "siteRenewalMissingConfig": "لا يملك Certbot ملف تجديد لهذه الشهادة. لن يصلحها ضبط الجدولة العامة.",
    "siteRenewalMissingCertificate": "ملف الشهادة المضبوط لهذا الموقع غير موجود على الخادم. افحص إعداد HTTPS قبل التجديد.",
    "siteRenewalCertbotMissing": "Certbot غير مثبت على هذا الخادم.",
    "siteRenewalSchedulerMissing": "الشهادة مسجلة في Certbot، لكن الجدولة أو إعادة تحميل NGINX تحتاج إلى مراجعة.",
    "siteRenewalUnknown": "تعذّر التحقق من التجديد لهذا الموقع.",
    "siteRenewalScopeHelp": "تسري إعدادات Certbot والاختبار على جميع الشهادات المسجلة في هذا الخادم.",
    "siteRenewalTestAll": "اختبار جميع الشهادات"
  },
  "logs": {
    "labelSite": "الموقع",
    "optionGlobal": "— عام —",
    "labelType": "النوع",
    "labelLines": "الأسطر",
    "btnRefresh": "تحديث",
    "labelAutoRefresh": "تلقائي (5 ث)",
    "outputPlaceholder": "اختر الفلاتر واضغط «تحديث»."
  },
  "status": {
    "serviceControlHeading": "التحكم في الخدمة",
    "btnStart": "تشغيل",
    "btnStop": "إيقاف",
    "btnRestart": "إعادة التشغيل",
    "btnReload": "إعادة التحميل",
    "globalConfHeading": "nginx.conf العام",
    "btnEditConf": "تعديل (متقدم)",
    "confLoading": "جارٍ التحميل…"
  },
  "balance": {
    "heading": "موازنة الحمل",
    "labelPublicDomain": "النطاق العام",
    "labelBackendServers": "خوادم Backend (التطبيق 1، التطبيق 2، …)",
    "btnAddServer": "+ إضافة خادم",
    "labelMethod": "الطريقة",
    "optionRoundRobin": "round-robin (متوازن)",
    "optionLeastConn": "least_conn (أقل اتصالات)",
    "optionIpHash": "ip_hash (جلسة ثابتة)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "إجبار HTTPS",
    "btnPreview": "معاينة",
    "btnCreate": "إنشاء موازن",
    "previewHeading": "معاينة",
    "previewPlaceholder": "اضغط «معاينة» لرؤية الإعداد المُولَّد.",
    "descriptionPre": "يوزّع حركة المرور بين عدة خوادم أو عمليات. يُنشأ كتلة",
    "descriptionMid": "وموقع يقوم بـ",
    "descriptionPost": "نحوه.",
    "diagram": "المستخدم → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "تحسين الأداء",
    "compressionHeading": "الضغط والتخزين المؤقت",
    "labelGzip": "ضغط gzip",
    "labelGzipLevel": "مستوى gzip (1–9)",
    "labelSendfile": "تقديم الملفات الثابتة بسرعة (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (واصفات الملفات)",
    "labelProxyCache": "تخزين مؤقت للاستجابات عبر proxy (proxy_cache)",
    "labelCacheDays": "مدة صلاحية التخزين المؤقت عبر proxy (أيام)",
    "connectionsHeading": "الاتصالات",
    "labelKeepalive": "keepalive_timeout (ث)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto أو رقم",
    "labelWorkerConns": "worker_connections (التزامن لكل عامل)",
    "workerConnsNote": "الاتصالات المتزامنة التقريبية = worker_processes × worker_connections.",
    "btnApply": "تطبيق والتحقق",
    "descriptionPre": "يضغط الاستجابات، ويقدّم الملفات الثابتة بسرعة (sendfile + open_file_cache)، ويُعيد استخدام الاتصالات ويدعم مزيدًا من الاتصالات المتزامنة. يُطبَّق عبر",
    "descriptionMid": "وإعدادات في",
    "descriptionPost": "، مع التحقق بـ",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "موقع جديد",
    "labelType": "النوع",
    "optionStatic": "ثابت",
    "optionPhp": "PHP-FPM",
    "optionProxy": "وكيل عكسي",
    "labelDomain": "النطاق",
    "labelAliases": "الأسماء البديلة",
    "aliasesSuffix": "(مفصولة بمسافة)",
    "labelDocRoot": "جذر المستندات",
    "labelPhpSocket": "مقبس PHP-FPM",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "تمرير ترويسات WebSocket",
    "labelForceHttps": "إجبار HTTPS",
    "labelExtraDirectives": "توجيهات إضافية",
    "extraDirectivesSuffix": "(اختياري)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "إلغاء",
    "btnAdvanced": "متقدم",
    "btnAdvancedTitle": "تعديل الإعداد المُنشأ سطراً بسطر",
    "btnSave": "حفظ"
  },
  "advDialog": {
    "titleEdit": "تعديل الإعداد",
    "labelFileName": "اسم الملف",
    "btnCancel": "إلغاء",
    "btnSave": "حفظ والتحقق"
  },
  "httpsDialog": {
    "titleEnable": "تفعيل HTTPS",
    "labelSite": "الموقع",
    "labelEmail": "البريد الإلكتروني (Let's Encrypt)",
    "btnCancel": "إلغاء",
    "btnSubmit": "إصدار وتطبيق"
  },
  "labels": {
    "yes": "Sí",
    "no": "لا",
    "active": "نشط",
    "inactive": "غير نشط",
    "service": "الخدمة",
    "running": "يعمل",
    "stopped": "متوقف",
    "version": "الإصدار",
    "activeSites": "المواقع النشطة",
    "ok": "OK",
    "error": "خطأ",
    "cfBannerMsg": "تم إنشاء الموقع. هل تريد توجيه {domain} إلى هذا الخادم في Cloudflare؟"
  },
  "actions": {
    "cfBannerCreateDns": "إنشاء سجل DNS",
    "cfBannerClose": "إغلاق"
  },
  "titles": {
    "editSite": "تعديل {name}",
    "editSiteAdv": "تعديل {name} (متقدم)",
    "newSiteAdv": "موقع جديد (متقدم)",
    "editNginxConf": "تعديل nginx.conf"
  },
  "toasts": {
    "errorLoadSites": "تعذّر تحميل المواقع",
    "siteDisabled": "تم تعطيل الموقع",
    "siteEnabled": "تم تفعيل الموقع",
    "errorToggleSite": "تعذّر تغيير الحالة",
    "siteDeleted": "تم حذف الموقع",
    "errorDeleteSite": "تعذّر حذف الموقع",
    "errorLoadLogs": "تعذّر قراءة السجلات",
    "errorLoadStatus": "تعذّر الحصول على الحالة",
    "errorReadConf": "تعذّر قراءة nginx.conf",
    "errorLoadPerf": "تعذّر قراءة بيانات الأداء",
    "confSaved": "تم حفظ الإعدادات والتحقق منها",
    "siteCreated": "تم إنشاء الموقع",
    "siteUpdated": "تم تحديث الموقع",
    "errorPreview": "تعذّر المعاينة",
    "proxyCreated": "تم إنشاء الـ Reverse proxy",
    "issuingCert": "جارٍ إصدار الشهادة… قد يستغرق وقتاً",
    "httpsEnabled": "تم تفعيل HTTPS",
    "svcActionDone": "اكتمل إجراء «{action}»",
    "svcActionOk": "nginx: اكتمل إجراء «{action}»",
    "svcActionFailed": "فشل إجراء «{action}»",
    "lbCreated": "تم إنشاء موازن التحميل",
    "perfApplied": "تم تطبيق إعدادات الأداء والتحقق منها"
  },
  "errors": {
    "errorReadSiteConf": "تعذّر قراءة الإعدادات",
    "indicateDomainFirst": "حدّد النطاق قبل الانتقال إلى الخيارات المتقدمة",
    "domainRequired": "النطاق مطلوب",
    "errorSaveSite": "خطأ أثناء حفظ الموقع",
    "indicateFileName": "حدّد اسم الملف",
    "nginxTestFailedSave": "فشل nginx -t أو تعذّر الحفظ",
    "domainAndUpstreamRequired": "النطاق وupstream واحد على الأقل إلزاميان",
    "errorCreateProxy": "تعذّر إنشاء الوكيل",
    "siteAndEmailRequired": "الموقع والبريد الإلكتروني إلزاميان",
    "errorIssueCert": "تعذّر إصدار الشهادة",
    "domainAndTwoServersRequired": "حدّد النطاق وخادمَي backend على الأقل",
    "errorCreateLb": "تعذّر إنشاء موازن الحمل",
    "nginxTestFailedApply": "فشل nginx -t أو تعذّر التطبيق"
  },
  "confirm": {
    "deleteSiteTitle": "حذف الموقع",
    "deleteSiteBody": "سيُحذف server block «{name}» والرابط الرمزي الخاص به. لا يمكن التراجع عن هذا الإجراء.",
    "svcActionBody": "تنفيذ «{action}» على خدمة nginx؟"
  },
  "empty": {
    "logsEmpty": "(فارغ)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "الموقع",
        "domains": "النطاقات",
        "kind": "النوع",
        "target": "الجذر / الوكيل",
        "ssl": "SSL",
        "renewal": "تجديد HTTPS",
        "estado": "الحالة"
      },
      "filters": {
        "searchSite": "البحث عن موقع…",
        "estado": "الحالة",
        "estadoActivo": "نشط",
        "estadoInactivo": "غير نشط",
        "kind": "النوع"
      },
      "rowActions": {
        "edit": "تعديل",
        "toggle": "تفعيل / تعطيل",
        "ssl": "تفعيل HTTPS",
        "renewal": "عرض تجديد HTTPS",
        "delete": "حذف"
      },
      "badges": {
        "estadoActivo": "نشط",
        "estadoInactivo": "غير نشط",
        "sslYes": "نعم",
        "sslNo": "لا",
        "renewalActive": "نشط",
        "renewalAttention": "تحتاج إلى مراجعة",
        "renewalExternal": "خارجية",
        "renewalNoHttps": "بلا HTTPS",
        "renewalUnknown": "غير متاح"
      }
    },
    "upstreams": {
      "columns": {
        "name": "الاسم",
        "kind": "النوع",
        "servers": "الخوادم",
        "ssl": "HTTPS",
        "file": "ملف"
      },
      "filters": {
        "search": "البحث عن نطاق أو خادم أو ملف…"
      },
      "badges": {
        "direct": "مباشر",
        "pool": "مجموعة",
        "other": "أخرى"
      }
    }
  }
} as const;

export default nginx;
