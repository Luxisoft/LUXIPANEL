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
    "title": "NGINX 設定",
    "button": "設定",
    "description": "表と AI 診断の設定です。",
    "sites": "サイト",
    "upstreams": "トラフィックプール",
    "ai": "AI アシスタント",
    "pagination": "ページ分割",
    "sitesPageSize": "サイト一覧の 1 ページあたりの行数です。",
    "upstreamsPageSize": "トラフィックプール一覧の 1 ページあたりの行数です。",
    "actions": "表示する操作",
    "actionsHelp": "各行のメニューに表示する操作を選びます。表示のみが変わります。",
    "aiHelp": "アシスタントは機密情報を除いた限定的な診断情報を読み、次の手順を提案します。このボタンから変更を適用することはありません。",
    "submitMode": "診断を開くとき",
    "auto": "質問を送信",
    "prefill": "確認用に準備",
    "logLines": "ログの最大行数",
    "privacy": "ログの抜粋がアシスタントに届く前に、機密ヘッダー、クエリ値、IP アドレスを隠します。"
  },
  "overview": {
    "eyebrow": "サービスの確認",
    "heading": "NGINX の概要",
    "description": "NGINX の稼働状態、設定の有効性、次に取るべき対応を確認します。",
    "diagnose": "AI で診断",
    "loading": "NGINX を確認中…",
    "openSites": "サイトを見る",
    "siteDiagnosis": "サイトを調査",
    "siteDiagnosisHelp": "サイトを選択し、アシスタントで設定と最近のエラーを調べます。",
    "aiUnavailable": "診断を使うには AI エージェントと NGINX 読み取りツールを有効にしてください。",
    "customSiteReadOnly": "このサイトには独自のディレクティブがあります。安全に編集するには管理者に依頼してください。",
    "selectSite": "ログを読むサイトを選択してください。",
    "checking": "設定を確認中…",
    "aiOverviewPrompt": "接続中のサーバーで nginx.status と nginx.list_sites を使って NGINX を調べてください。許可されていれば nginx.test_config を実行し、最近のエラーを読んでください。根拠を説明し、問題の優先順位と変更を適用しない手順を提案してください。",
    "aiSitePrompt": "接続中のサーバーの NGINX サイト {site} を診断してください。site={site} と lines={lines} で nginx.inspect_site と nginx.tail_error_log を使い、根拠と変更を適用しない手順を示してください。",
    "aiLogsPrompt": "{site} の NGINX {type} ログの末尾 {lines} 行を分析してください。{tool} を使い、考えられる原因と変更を適用しない手順を示してください。",
    "aiGlobalSite": "全体（site パラメーターを省略）"
  },
  "tabs": {
    "overview": "概要",
    "sitesHttps": "サイトと HTTPS",
    "traffic": "トラフィック",
    "service": "サービス",
    "sites": "サイト",
    "reverseProxy": "リバースProxy",
    "balance": "負荷分散",
    "performance": "パフォーマンス",
    "ssl": "SSL/TLS",
    "logs": "ログ",
    "status": "ステータス"
  },
  "sites": {
    "heading": "NGINXサイト",
    "btnNewSite": "新規サイト",
    "tableTitle": "サイト",
    "descriptionPre": "サーバーブロック：",
    "descriptionMid": "。編集内容は",
    "descriptionPost": "で検証後にリロードされます。"
  },
  "proxy": {
    "formHeading": "新規リバースProxy",
    "formDescription": "複数のアップストリームを指定するとプールと負荷分散が生成されます。",
    "labelDomain": "ドメイン",
    "labelUpstreams": "アップストリーム",
    "btnAddUpstream": "+ アップストリームを追加",
    "labelBalance": "負荷分散",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPSを強制",
    "btnPreview": "プレビュー",
    "btnCreate": "作成"
  },
  "ssl": {
    "heading": "SSL/TLS証明書",
    "description": "SSLモジュール経由のLet's Encrypt。「HTTPSを有効化」で証明書を発行し、TLSディレクティブをサイトに注入します。",
    "btnEnableHttps": "サイトでHTTPSを有効化",
    "certInfoPre": "証明書はサイトごとにLet's Encryptで発行されます（",
    "certInfoMid": "ボタン、またはタブの行アクション",
    "certInfoPost": "）。サーバー上のcertbotタイマーにより自動更新されます。",
    "renewalTitle": "自動更新",
    "renewalChecking": "更新を確認中…",
    "renewalActive": "自動更新が有効です。更新後に NGINX が再読み込みされます。",
    "renewalMissing": "このサーバーでは自動更新がまだ有効ではありません。",
    "renewalMissingHook": "更新ジョブは有効ですが、その後の NGINX 再読み込みが設定されていません。",
    "renewalMissingScheduler": "NGINX の再読み込みは準備済みですが、更新が予定されていません。",
    "renewalNoCertbot": "このサーバーに Certbot がインストールされていません。",
    "renewalConfigure": "更新を設定",
    "renewalTest": "更新をテスト",
    "renewalConfiguring": "更新を設定中…",
    "renewalTesting": "更新をテスト中…",
    "renewalConfigured": "自動更新を設定しました。",
    "renewalFailed": "更新の確認または設定ができませんでした。",
    "renewalTestSuccess": "更新テストに成功しました。",
    "renewalTestFailed": "更新テストに失敗しました。",
    "renewalWarning": "自動更新を確認する必要があります。",
    "siteRenewalTitle": "サイトの HTTPS 証明書更新",
    "siteRenewalActive": "このサイトの証明書では自動更新が有効です。",
    "siteRenewalNoHttps": "このサイトはまだ HTTPS に対応していません。証明書を発行するには有効にしてください。",
    "siteRenewalExternal": "このサイトの証明書は Certbot の管理外です。発行元で更新を確認してください。",
    "siteRenewalMissingConfig": "この証明書の更新ファイルが Certbot にありません。全体のスケジュール設定だけでは修正できません。",
    "siteRenewalMissingCertificate": "このサイトに設定された証明書ファイルがサーバーにありません。更新前に HTTPS 設定を確認してください。",
    "siteRenewalCertbotMissing": "このサーバーに Certbot がインストールされていません。",
    "siteRenewalSchedulerMissing": "証明書は Certbot に登録されていますが、スケジュールまたは NGINX の再読み込みを確認する必要があります。",
    "siteRenewalUnknown": "このサイトの更新を確認できませんでした。",
    "siteRenewalScopeHelp": "Certbot の設定とテストは、このサーバーに登録されたすべての証明書に適用されます。",
    "siteRenewalTestAll": "すべての証明書をテスト"
  },
  "logs": {
    "labelSite": "サイト",
    "optionGlobal": "— グローバル —",
    "labelType": "種類",
    "labelLines": "行数",
    "btnRefresh": "更新",
    "labelAutoRefresh": "自動（5秒）",
    "outputPlaceholder": "フィルターを選択して「更新」をクリックしてください。"
  },
  "status": {
    "serviceControlHeading": "サービス制御",
    "btnStart": "開始",
    "btnStop": "停止",
    "btnRestart": "再起動",
    "btnReload": "リロード",
    "globalConfHeading": "グローバルnginx.conf",
    "btnEditConf": "編集（上級者向け）",
    "confLoading": "読み込み中…"
  },
  "balance": {
    "heading": "負荷分散",
    "labelPublicDomain": "公開ドメイン",
    "labelBackendServers": "バックエンドサーバー（App 1、App 2、…）",
    "btnAddServer": "+ サーバーを追加",
    "labelMethod": "方式",
    "optionRoundRobin": "ラウンドロビン（均等分散）",
    "optionLeastConn": "最小コネクション",
    "optionIpHash": "IPハッシュ（スティッキーセッション）",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPSを強制",
    "btnPreview": "プレビュー",
    "btnCreate": "バランサーを作成",
    "previewHeading": "プレビュー",
    "previewPlaceholder": "「プレビュー」をクリックして生成された設定を確認します。",
    "descriptionPre": "複数のサーバーまたはプロセスにトラフィックを分散します。",
    "descriptionMid": "ブロックと、それに対して",
    "descriptionPost": "するサイトが生成されます。",
    "diagram": "ユーザー → Nginx ┬→ App 1\n                └→ App 2\n                └→ App 3"
  },
  "performance": {
    "heading": "パフォーマンスの改善",
    "compressionHeading": "圧縮とキャッシュ",
    "labelGzip": "gzip圧縮",
    "labelGzipLevel": "gzipレベル（1〜9）",
    "labelSendfile": "静的ファイルを高速配信（sendfile、tcp_nopush）",
    "labelOpenFileCache": "open_file_cache（ファイルディスクリプタ）",
    "labelProxyCache": "プロキシされたレスポンスのキャッシュ（proxy_cache）",
    "labelCacheDays": "プロキシキャッシュの有効期間（日）",
    "connectionsHeading": "接続",
    "labelKeepalive": "keepalive_timeout（秒）",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "autoまたは数値",
    "labelWorkerConns": "worker_connections（ワーカーあたりの同時接続数）",
    "workerConnsNote": "最大同時接続数 ≈ worker_processes × worker_connections",
    "btnApply": "適用して検証",
    "descriptionPre": "レスポンスを圧縮し、静的ファイルを高速配信（sendfile + open_file_cache）、接続の再利用と同時接続数の向上を実現します。",
    "descriptionMid": "および",
    "descriptionPost": "の設定で適用され、",
    "descriptionFinal": "で検証されます。"
  },
  "siteDialog": {
    "titleNew": "新規サイト",
    "labelType": "種類",
    "optionStatic": "静的",
    "optionPhp": "PHP-FPM",
    "optionProxy": "リバースProxy",
    "labelDomain": "ドメイン",
    "labelAliases": "エイリアス",
    "aliasesSuffix": "（スペース区切り）",
    "labelDocRoot": "ドキュメントルート",
    "labelPhpSocket": "PHP-FPMソケット",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "WebSocketヘッダーを渡す",
    "labelForceHttps": "HTTPSを強制",
    "labelExtraDirectives": "追加ディレクティブ",
    "extraDirectivesSuffix": "（任意）",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "キャンセル",
    "btnAdvanced": "詳細設定",
    "btnAdvancedTitle": "生成された設定を1行ずつ編集する",
    "btnSave": "保存"
  },
  "advDialog": {
    "titleEdit": "設定を編集",
    "labelFileName": "ファイル名",
    "btnCancel": "キャンセル",
    "btnSave": "保存して検証"
  },
  "httpsDialog": {
    "titleEnable": "HTTPSを有効にする",
    "labelSite": "サイト",
    "labelEmail": "メール（Let's Encrypt）",
    "btnCancel": "キャンセル",
    "btnSubmit": "発行して適用"
  },
  "labels": {
    "yes": "はい",
    "no": "いいえ",
    "active": "有効",
    "inactive": "無効",
    "service": "サービス",
    "running": "稼働中",
    "stopped": "停止中",
    "version": "バージョン",
    "activeSites": "有効なサイト",
    "ok": "OK",
    "error": "エラー",
    "cfBannerMsg": "サイトを作成しました。CloudflareでDNSを{domain}このサーバーに向けますか？"
  },
  "actions": {
    "cfBannerCreateDns": "DNSレコードを作成",
    "cfBannerClose": "閉じる"
  },
  "titles": {
    "editSite": "{name}を編集",
    "editSiteAdv": "{name}を編集（詳細）",
    "newSiteAdv": "新規サイト（詳細）",
    "editNginxConf": "nginx.confを編集"
  },
  "toasts": {
    "errorLoadSites": "サイトを読み込めませんでした",
    "siteDisabled": "サイトを無効にしました",
    "siteEnabled": "サイトを有効にしました",
    "errorToggleSite": "状態を変更できませんでした",
    "siteDeleted": "サイトを削除しました",
    "errorDeleteSite": "削除できませんでした",
    "errorLoadLogs": "ログを読み込めませんでした",
    "errorLoadStatus": "状態を取得できませんでした",
    "errorReadConf": "nginx.confを読み込めませんでした",
    "errorLoadPerf": "パフォーマンス情報を読み込めませんでした",
    "confSaved": "設定を保存し検証しました",
    "siteCreated": "サイトを作成しました",
    "siteUpdated": "サイトを更新しました",
    "errorPreview": "プレビューできませんでした",
    "proxyCreated": "リバースプロキシを作成しました",
    "issuingCert": "証明書を発行中… しばらくお待ちください",
    "httpsEnabled": "HTTPS が有効になりました",
    "svcActionDone": "「{action}」操作が完了しました",
    "svcActionOk": "nginx:「{action}」操作が完了しました",
    "svcActionFailed": "「{action}」操作に失敗しました",
    "lbCreated": "ロードバランサーを作成しました",
    "perfApplied": "パフォーマンス設定を適用・検証しました"
  },
  "errors": {
    "errorReadSiteConf": "設定を読み込めませんでした",
    "indicateDomainFirst": "詳細設定に進む前にドメインを指定してください",
    "domainRequired": "ドメインは必須です",
    "errorSaveSite": "サイトの保存中にエラーが発生しました",
    "indicateFileName": "ファイル名を入力してください",
    "nginxTestFailedSave": "nginx -t が失敗したか保存できませんでした",
    "domainAndUpstreamRequired": "ドメインと少なくとも1つのアップストリームが必要です",
    "errorCreateProxy": "プロキシを作成できませんでした",
    "siteAndEmailRequired": "サイトとメールアドレスが必要です",
    "errorIssueCert": "証明書を発行できませんでした",
    "domainAndTwoServersRequired": "ドメインと少なくとも2つのバックエンドサーバーを指定してください",
    "errorCreateLb": "ロードバランサーを作成できませんでした",
    "nginxTestFailedApply": "nginx -t が失敗したか適用できませんでした"
  },
  "confirm": {
    "deleteSiteTitle": "サイトを削除",
    "deleteSiteBody": "サーバーブロック「{name}」とそのシンボリックリンクが削除されます。この操作は元に戻せません。",
    "svcActionBody": "NGINXサービスに「{action}」を実行しますか？"
  },
  "empty": {
    "logsEmpty": "(空)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "サイト",
        "domains": "ドメイン",
        "kind": "種類",
        "target": "ルート / プロキシ",
        "ssl": "SSL",
        "renewal": "HTTPS 更新",
        "estado": "状態"
      },
      "filters": {
        "searchSite": "サイトを検索…",
        "estado": "状態",
        "estadoActivo": "有効",
        "estadoInactivo": "無効",
        "kind": "種類"
      },
      "rowActions": {
        "edit": "編集",
        "toggle": "有効化 / 無効化",
        "ssl": "HTTPSを有効にする",
        "renewal": "HTTPS 更新を表示",
        "delete": "削除"
      },
      "badges": {
        "estadoActivo": "有効",
        "estadoInactivo": "無効",
        "sslYes": "はい",
        "sslNo": "いいえ",
        "renewalActive": "有効",
        "renewalAttention": "要確認",
        "renewalExternal": "外部",
        "renewalNoHttps": "HTTPS なし",
        "renewalUnknown": "利用不可"
      }
    },
    "upstreams": {
      "columns": {
        "name": "名前",
        "kind": "種類",
        "servers": "サーバー",
        "ssl": "HTTPS",
        "file": "ファイル"
      },
      "filters": {
        "search": "ドメイン、サーバー、ファイルを検索…"
      },
      "badges": {
        "direct": "直接",
        "pool": "グループ",
        "other": "その他"
      }
    }
  }
} as const;

export default nginx;
