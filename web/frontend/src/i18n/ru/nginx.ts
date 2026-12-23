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
    "title": "Настройки NGINX",
    "button": "Настройки",
    "description": "Настройки таблицы и диагностики ИИ.",
    "sites": "Сайты",
    "upstreams": "Пулы трафика",
    "ai": "ИИ-ассистент",
    "pagination": "Пагинация",
    "sitesPageSize": "Число строк на странице таблицы сайтов.",
    "upstreamsPageSize": "Число строк на странице таблицы пулов трафика.",
    "actions": "Видимые действия",
    "actionsHelp": "Выберите действия в меню каждой строки. Это меняет только отображение.",
    "aiHelp": "Ассистент читает ограниченный, очищенный диагностический фрагмент и предлагает дальнейшие шаги. Кнопки не применяют изменения.",
    "submitMode": "При открытии диагностики",
    "auto": "Отправить запрос",
    "prefill": "Подготовить для проверки",
    "logLines": "Максимум строк журнала",
    "privacy": "Перед передачей фрагментов журнала ассистенту скрываются конфиденциальные заголовки, значения запросов и IP-адреса."
  },
  "overview": {
    "eyebrow": "ПРОВЕРКА СЛУЖБЫ",
    "heading": "NGINX с первого взгляда",
    "description": "Проверьте, запущен ли NGINX, корректны ли его настройки и что делать дальше.",
    "diagnose": "Диагностика с ИИ",
    "loading": "Проверка NGINX…",
    "openSites": "Открыть сайты",
    "siteDiagnosis": "Исследовать сайт",
    "siteDiagnosisHelp": "Выберите сайт, чтобы проверить его настройки и последние ошибки с помощью ассистента.",
    "aiUnavailable": "Для диагностики включите ИИ-агентов и инструменты чтения NGINX.",
    "customSiteReadOnly": "У этого сайта есть пользовательские директивы. Попросите администратора изменить их безопасно.",
    "selectSite": "Выберите сайт для чтения его журналов.",
    "checking": "Проверка конфигурации…",
    "aiOverviewPrompt": "Проверьте NGINX на подключённом сервере с помощью nginx.status и nginx.list_sites. Если разрешено, запустите nginx.test_config и прочитайте последние ошибки. Объясните факты, расставьте приоритеты и предложите шаги без внесения изменений.",
    "aiSitePrompt": "Диагностируйте сайт NGINX {site} на подключённом сервере. Используйте nginx.inspect_site и nginx.tail_error_log с site={site} и lines={lines}. Объясните факты и предложите шаги без внесения изменений.",
    "aiLogsPrompt": "Проанализируйте последние {lines} строк журнала NGINX типа {type} для {site}. Используйте {tool}; объясните возможные причины и предложите шаги без внесения изменений.",
    "aiGlobalSite": "общий (без параметра site)"
  },
  "tabs": {
    "overview": "Обзор",
    "sitesHttps": "Сайты и HTTPS",
    "traffic": "Трафик",
    "service": "Служба",
    "sites": "Сайты",
    "reverseProxy": "Обратный прокси",
    "balance": "Балансировка",
    "performance": "Производительность",
    "ssl": "SSL/TLS",
    "logs": "Журналы",
    "status": "Состояние"
  },
  "sites": {
    "heading": "Сайты NGINX",
    "btnNewSite": "Новый сайт",
    "tableTitle": "сайты",
    "descriptionPre": "Server blocks в",
    "descriptionMid": ". Редактирование проверяет через",
    "descriptionPost": "перед перезагрузкой."
  },
  "proxy": {
    "formHeading": "Новый reverse proxy",
    "formDescription": "При нескольких upstreams создаётся пул с балансировкой.",
    "labelDomain": "Домен",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ Добавить upstream",
    "labelBalance": "Балансировка",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Принудительный HTTPS",
    "btnPreview": "Предпросмотр",
    "btnCreate": "Создать"
  },
  "ssl": {
    "heading": "SSL/TLS-сертификаты",
    "description": "Let's Encrypt через модуль SSL. «Включить HTTPS» выдаёт сертификат и добавляет TLS-директивы на сайт.",
    "btnEnableHttps": "Включить HTTPS на сайте",
    "certInfoPre": "Сертификат выпускается через Let's Encrypt для каждого сайта (кнопка",
    "certInfoMid": "или действие в строке на вкладке",
    "certInfoPost": "и автоматически обновляется таймером certbot на сервере.",
    "renewalTitle": "Автоматическое продление",
    "renewalChecking": "Проверка продления…",
    "renewalActive": "Автоматическое продление активно. После продления NGINX перезагружается.",
    "renewalMissing": "Автоматическое продление на этом сервере ещё не включено.",
    "renewalMissingHook": "Задание продления активно, но последующая перезагрузка NGINX не настроена.",
    "renewalMissingScheduler": "Перезагрузка NGINX настроена, но продление не запланировано.",
    "renewalNoCertbot": "Certbot не установлен на этом сервере.",
    "renewalConfigure": "Настроить продление",
    "renewalTest": "Проверить продление",
    "renewalConfiguring": "Настройка продления…",
    "renewalTesting": "Проверка продления…",
    "renewalConfigured": "Автоматическое продление настроено.",
    "renewalFailed": "Не удалось проверить или настроить продление.",
    "renewalTestSuccess": "Тест продления пройден.",
    "renewalTestFailed": "Тест продления не пройден.",
    "renewalWarning": "Автоматическое продление требует внимания.",
    "siteRenewalTitle": "Продление HTTPS для сайта",
    "siteRenewalActive": "У сертификата этого сайта активно автоматическое продление.",
    "siteRenewalNoHttps": "На этом сайте ещё нет HTTPS. Включите его, чтобы выпустить сертификат.",
    "siteRenewalExternal": "Этот сайт использует сертификат не под управлением Certbot. Проверьте продление у провайдера.",
    "siteRenewalMissingConfig": "Для этого сертификата в Certbot нет файла продления. Настройка общего расписания не решит проблему.",
    "siteRenewalMissingCertificate": "Файл сертификата, указанный для этого сайта, отсутствует на сервере. Проверьте настройки HTTPS перед продлением.",
    "siteRenewalCertbotMissing": "Certbot не установлен на этом сервере.",
    "siteRenewalSchedulerMissing": "Сертификат зарегистрирован в Certbot, но расписание или перезагрузка NGINX требуют внимания.",
    "siteRenewalUnknown": "Не удалось проверить продление для этого сайта.",
    "siteRenewalScopeHelp": "Настройки Certbot и тест относятся ко всем зарегистрированным сертификатам на этом сервере.",
    "siteRenewalTestAll": "Проверить все сертификаты"
  },
  "logs": {
    "labelSite": "Сайт",
    "optionGlobal": "— Глобальный —",
    "labelType": "Тип",
    "labelLines": "Строки",
    "btnRefresh": "Обновить",
    "labelAutoRefresh": "Авто (5 с)",
    "outputPlaceholder": "Выберите фильтры и нажмите «Обновить»."
  },
  "status": {
    "serviceControlHeading": "Управление сервисом",
    "btnStart": "Запустить",
    "btnStop": "Остановить",
    "btnRestart": "Перезапустить",
    "btnReload": "Перезагрузить",
    "globalConfHeading": "nginx.conf глобальный",
    "btnEditConf": "Редактировать (расширенный)",
    "confLoading": "Загрузка…"
  },
  "balance": {
    "heading": "Балансировка нагрузки",
    "labelPublicDomain": "Публичный домен",
    "labelBackendServers": "Серверы backend (App 1, App 2, …)",
    "btnAddServer": "+ Добавить сервер",
    "labelMethod": "Метод",
    "optionRoundRobin": "round-robin (равномерное)",
    "optionLeastConn": "least_conn (меньше соединений)",
    "optionIpHash": "ip_hash (залипающая сессия)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "Принудительный HTTPS",
    "btnPreview": "Предпросмотр",
    "btnCreate": "Создать балансировщик",
    "previewHeading": "Предпросмотр",
    "previewPlaceholder": "Нажмите «Предпросмотр», чтобы увидеть сгенерированную конфигурацию.",
    "descriptionPre": "Распределяет трафик между несколькими серверами или процессами. Генерируется блок",
    "descriptionMid": "и сайт, выполняющий",
    "descriptionPost": "к нему.",
    "diagram": "Пользователь → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "Повышение производительности",
    "compressionHeading": "Сжатие и кэш",
    "labelGzip": "Сжатие gzip",
    "labelGzipLevel": "Уровень gzip (1–9)",
    "labelSendfile": "Быстрая отдача статики (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (дескрипторы файлов)",
    "labelProxyCache": "Кэш проксированных ответов (proxy_cache)",
    "labelCacheDays": "Срок действия кэша proxy (дней)",
    "connectionsHeading": "Соединения",
    "labelKeepalive": "keepalive_timeout (с)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto или число",
    "labelWorkerConns": "worker_connections (параллельность на worker)",
    "workerConnsNote": "Примерное число одновременных соединений = worker_processes × worker_connections.",
    "btnApply": "Применить и проверить",
    "descriptionPre": "Сжимает ответы, быстро отдаёт статику (sendfile + open_file_cache), переиспользует соединения и поддерживает больше одновременных подключений. Применяется через",
    "descriptionMid": "и настройки в",
    "descriptionPost": ", проверяется с помощью",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "Новый сайт",
    "labelType": "Тип",
    "optionStatic": "Статический",
    "optionPhp": "PHP-FPM",
    "optionProxy": "Обратный прокси",
    "labelDomain": "Домен",
    "labelAliases": "Псевдонимы",
    "aliasesSuffix": "(через пробел)",
    "labelDocRoot": "Корень документов",
    "labelPhpSocket": "Сокет PHP-FPM",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "Передавать заголовки WebSocket",
    "labelForceHttps": "Принудительный HTTPS",
    "labelExtraDirectives": "Дополнительные директивы",
    "extraDirectivesSuffix": "(необязательно)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "Отмена",
    "btnAdvanced": "Расширенный",
    "btnAdvancedTitle": "Редактировать сгенерированную конфигурацию построчно",
    "btnSave": "Сохранить"
  },
  "advDialog": {
    "titleEdit": "Редактировать конфигурацию",
    "labelFileName": "Имя файла",
    "btnCancel": "Отмена",
    "btnSave": "Сохранить и проверить"
  },
  "httpsDialog": {
    "titleEnable": "Включить HTTPS",
    "labelSite": "Сайт",
    "labelEmail": "Email (Let's Encrypt)",
    "btnCancel": "Отмена",
    "btnSubmit": "Выпустить и применить"
  },
  "labels": {
    "yes": "Sí",
    "no": "Нет",
    "active": "Активен",
    "inactive": "Неактивен",
    "service": "Сервис",
    "running": "Работает",
    "stopped": "Остановлен",
    "version": "Версия",
    "activeSites": "Активные сайты",
    "ok": "OK",
    "error": "Ошибка",
    "cfBannerMsg": "Сайт создан. Направить {domain} на этот сервер в Cloudflare?"
  },
  "actions": {
    "cfBannerCreateDns": "Создать DNS-запись",
    "cfBannerClose": "Закрыть"
  },
  "titles": {
    "editSite": "Редактировать {name}",
    "editSiteAdv": "Редактировать {name} (расширенные)",
    "newSiteAdv": "Новый сайт (расширенные)",
    "editNginxConf": "Редактировать nginx.conf"
  },
  "toasts": {
    "errorLoadSites": "Не удалось загрузить сайты",
    "siteDisabled": "Сайт отключён",
    "siteEnabled": "Сайт включён",
    "errorToggleSite": "Не удалось изменить статус",
    "siteDeleted": "Сайт удалён",
    "errorDeleteSite": "Не удалось удалить сайт",
    "errorLoadLogs": "Не удалось прочитать логи",
    "errorLoadStatus": "Не удалось получить статус",
    "errorReadConf": "Не удалось прочитать nginx.conf",
    "errorLoadPerf": "Не удалось загрузить производительность",
    "confSaved": "Конфигурация сохранена и проверена",
    "siteCreated": "Сайт создан",
    "siteUpdated": "Сайт обновлён",
    "errorPreview": "Не удалось выполнить предпросмотр",
    "proxyCreated": "Reverse proxy создан",
    "issuingCert": "Выпускаем сертификат… это может занять время",
    "httpsEnabled": "HTTPS включён",
    "svcActionDone": "Действие «{action}» завершено",
    "svcActionOk": "nginx: действие «{action}» завершено",
    "svcActionFailed": "Ошибка при выполнении действия «{action}»",
    "lbCreated": "Балансировщик создан",
    "perfApplied": "Производительность применена и проверена"
  },
  "errors": {
    "errorReadSiteConf": "Не удалось прочитать конфигурацию",
    "indicateDomainFirst": "Укажите домен перед переходом к расширенным настройкам",
    "domainRequired": "Домен обязателен",
    "errorSaveSite": "Ошибка при сохранении сайта",
    "indicateFileName": "Укажите имя файла",
    "nginxTestFailedSave": "nginx -t завершился ошибкой или не удалось сохранить",
    "domainAndUpstreamRequired": "Домен и хотя бы один upstream обязательны",
    "errorCreateProxy": "Не удалось создать прокси",
    "siteAndEmailRequired": "Сайт и email обязательны",
    "errorIssueCert": "Не удалось выдать сертификат",
    "domainAndTwoServersRequired": "Укажите домен и минимум 2 бэкенд-сервера",
    "errorCreateLb": "Не удалось создать балансировщик",
    "nginxTestFailedApply": "nginx -t завершился ошибкой или не удалось применить"
  },
  "confirm": {
    "deleteSiteTitle": "Удалить сайт",
    "deleteSiteBody": "Server block \"{name}\" и его симлинк будут удалены. Это действие необратимо.",
    "svcActionBody": "Выполнить «{action}» для службы nginx?"
  },
  "empty": {
    "logsEmpty": "(пусто)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "Сайт",
        "domains": "Домены",
        "kind": "Тип",
        "target": "Root / Proxy",
        "ssl": "SSL",
        "renewal": "Продление HTTPS",
        "estado": "Статус"
      },
      "filters": {
        "searchSite": "Поиск сайта…",
        "estado": "Статус",
        "estadoActivo": "Активен",
        "estadoInactivo": "Неактивен",
        "kind": "Тип"
      },
      "rowActions": {
        "edit": "Редактировать",
        "toggle": "Включить / Отключить",
        "ssl": "Включить HTTPS",
        "renewal": "Просмотреть продление HTTPS",
        "delete": "Удалить"
      },
      "badges": {
        "estadoActivo": "Активен",
        "estadoInactivo": "Неактивен",
        "sslYes": "Да",
        "sslNo": "Нет",
        "renewalActive": "Активно",
        "renewalAttention": "Требует внимания",
        "renewalExternal": "Внешний",
        "renewalNoHttps": "Без HTTPS",
        "renewalUnknown": "Недоступно"
      }
    },
    "upstreams": {
      "columns": {
        "name": "Имя",
        "kind": "Тип",
        "servers": "Серверы",
        "ssl": "HTTPS",
        "file": "Файл"
      },
      "filters": {
        "search": "Поиск домена, сервера или файла…"
      },
      "badges": {
        "direct": "Прямой",
        "pool": "Группа",
        "other": "Другой"
      }
    }
  }
} as const;

export default nginx;
