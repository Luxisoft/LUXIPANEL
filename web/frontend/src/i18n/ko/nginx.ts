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
    "title": "NGINX 설정",
    "button": "설정",
    "description": "표와 AI 진단 환경 설정입니다.",
    "sites": "사이트",
    "upstreams": "트래픽 풀",
    "ai": "AI 도우미",
    "pagination": "페이지 크기",
    "sitesPageSize": "사이트 표의 페이지당 행 수입니다.",
    "upstreamsPageSize": "트래픽 풀 표의 페이지당 행 수입니다.",
    "actions": "표시할 작업",
    "actionsHelp": "각 행 메뉴에 표시할 작업을 선택하세요. 보기만 변경됩니다.",
    "aiHelp": "도우미는 민감한 정보를 제거한 제한적인 진단 내용을 읽고 다음 단계를 제안합니다. 이 버튼으로 변경 사항을 적용하지 않습니다.",
    "submitMode": "진단을 열 때",
    "auto": "요청 보내기",
    "prefill": "검토할 내용 준비",
    "logLines": "최대 로그 줄 수",
    "privacy": "로그 일부를 도우미에게 보내기 전에 민감한 헤더, 쿼리 값, IP 주소를 숨깁니다."
  },
  "overview": {
    "eyebrow": "서비스 확인",
    "heading": "NGINX 한눈에 보기",
    "description": "NGINX가 실행 중인지, 설정이 유효한지, 다음에 무엇을 해야 하는지 확인합니다.",
    "diagnose": "AI로 진단",
    "loading": "NGINX 확인 중…",
    "openSites": "사이트 보기",
    "siteDiagnosis": "사이트 조사",
    "siteDiagnosisHelp": "사이트를 선택해 도우미로 설정과 최근 오류를 조사합니다.",
    "aiUnavailable": "진단을 사용하려면 AI 에이전트와 NGINX 읽기 도구를 활성화하세요.",
    "customSiteReadOnly": "이 사이트에는 사용자 지정 지시문이 있습니다. 안전한 편집은 관리자에게 요청하세요.",
    "selectSite": "로그를 읽을 사이트를 선택하세요.",
    "checking": "설정 확인 중…",
    "aiOverviewPrompt": "연결된 서버에서 nginx.status와 nginx.list_sites로 NGINX를 확인하세요. 허용되면 nginx.test_config를 실행하고 최근 오류를 읽으세요. 근거를 설명하고 문제의 우선순위를 정한 후 변경하지 않고 단계를 제안하세요.",
    "aiSitePrompt": "연결된 서버의 NGINX 사이트 {site}를 진단하세요. site={site}와 lines={lines}로 nginx.inspect_site 및 nginx.tail_error_log를 사용하세요. 근거와 변경하지 않는 단계를 제안하세요.",
    "aiLogsPrompt": "{site}의 NGINX {type} 로그 마지막 {lines}줄을 분석하세요. {tool}을 사용해 가능한 원인과 변경하지 않는 단계를 제안하세요.",
    "aiGlobalSite": "전체(site 매개변수 생략)"
  },
  "tabs": {
    "overview": "개요",
    "sitesHttps": "사이트와 HTTPS",
    "traffic": "트래픽",
    "service": "서비스",
    "sites": "사이트",
    "reverseProxy": "리버스 프록시",
    "balance": "부하 분산",
    "performance": "성능",
    "ssl": "SSL/TLS",
    "logs": "로그",
    "status": "상태"
  },
  "sites": {
    "heading": "NGINX 사이트",
    "btnNewSite": "새 사이트",
    "tableTitle": "사이트",
    "descriptionPre": "Server blocks 위치:",
    "descriptionMid": ". 편집 시",
    "descriptionPost": "로 유효성 검사 후 재로드됩니다."
  },
  "proxy": {
    "formHeading": "새 reverse proxy",
    "formDescription": "여러 upstream이 있으면 부하 분산 풀이 생성됩니다.",
    "labelDomain": "도메인",
    "labelUpstreams": "Upstreams",
    "btnAddUpstream": "+ upstream 추가",
    "labelBalance": "부하 분산",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS 강제",
    "btnPreview": "미리보기",
    "btnCreate": "생성"
  },
  "ssl": {
    "heading": "SSL/TLS 인증서",
    "description": "SSL 모듈을 통한 Let's Encrypt. «HTTPS 활성화»는 인증서를 발급하고 사이트에 TLS 지시문을 삽입합니다.",
    "btnEnableHttps": "사이트에 HTTPS 활성화",
    "certInfoPre": "인증서는 사이트별로 Let's Encrypt를 통해 발급됩니다 (버튼",
    "certInfoMid": "또는 탭의 행 작업",
    "certInfoPost": "서버의 certbot 타이머에 의해 자동으로 갱신됩니다.",
    "renewalTitle": "자동 갱신",
    "renewalChecking": "갱신 확인 중…",
    "renewalActive": "자동 갱신이 활성화되었습니다. 갱신 후 NGINX를 다시 불러옵니다.",
    "renewalMissing": "이 서버에는 아직 자동 갱신이 활성화되지 않았습니다.",
    "renewalMissingHook": "갱신 작업은 활성화되었지만 NGINX 다시 불러오기가 설정되지 않았습니다.",
    "renewalMissingScheduler": "NGINX 다시 불러오기는 준비되었지만 갱신 일정이 없습니다.",
    "renewalNoCertbot": "이 서버에 Certbot이 설치되지 않았습니다.",
    "renewalConfigure": "갱신 설정",
    "renewalTest": "갱신 테스트",
    "renewalConfiguring": "갱신 설정 중…",
    "renewalTesting": "갱신 테스트 중…",
    "renewalConfigured": "자동 갱신을 설정했습니다.",
    "renewalFailed": "갱신을 확인하거나 설정할 수 없습니다.",
    "renewalTestSuccess": "갱신 테스트에 성공했습니다.",
    "renewalTestFailed": "갱신 테스트에 실패했습니다.",
    "renewalWarning": "자동 갱신에 주의가 필요합니다.",
    "siteRenewalTitle": "사이트 HTTPS 갱신",
    "siteRenewalActive": "이 사이트의 인증서는 자동 갱신이 활성화되어 있습니다.",
    "siteRenewalNoHttps": "이 사이트에는 아직 HTTPS가 없습니다. 인증서를 발급하려면 활성화하세요.",
    "siteRenewalExternal": "이 사이트는 Certbot이 관리하지 않는 인증서를 사용합니다. 공급자에게 갱신을 확인하세요.",
    "siteRenewalMissingConfig": "이 인증서의 갱신 파일이 Certbot에 없습니다. 전체 일정 설정으로 해결할 수 없습니다.",
    "siteRenewalMissingCertificate": "이 사이트에 설정된 인증서 파일이 서버에 없습니다. 갱신하기 전에 HTTPS 설정을 확인하세요.",
    "siteRenewalCertbotMissing": "이 서버에 Certbot이 설치되지 않았습니다.",
    "siteRenewalSchedulerMissing": "인증서가 Certbot에 등록되었지만 일정이나 NGINX 다시 불러오기에 주의가 필요합니다.",
    "siteRenewalUnknown": "이 사이트의 갱신을 확인할 수 없습니다.",
    "siteRenewalScopeHelp": "Certbot 설정과 테스트는 이 서버에 등록된 모든 인증서에 적용됩니다.",
    "siteRenewalTestAll": "모든 인증서 테스트"
  },
  "logs": {
    "labelSite": "사이트",
    "optionGlobal": "— 전역 —",
    "labelType": "유형",
    "labelLines": "줄 수",
    "btnRefresh": "새로 고침",
    "labelAutoRefresh": "자동 (5초)",
    "outputPlaceholder": "필터를 선택하고 «새로 고침»을 누르세요."
  },
  "status": {
    "serviceControlHeading": "서비스 제어",
    "btnStart": "시작",
    "btnStop": "중지",
    "btnRestart": "재시작",
    "btnReload": "다시 로드",
    "globalConfHeading": "전역 nginx.conf",
    "btnEditConf": "편집 (고급)",
    "confLoading": "불러오는 중…"
  },
  "balance": {
    "heading": "부하 분산",
    "labelPublicDomain": "공개 도메인",
    "labelBackendServers": "백엔드 서버 (앱 1, 앱 2, …)",
    "btnAddServer": "+ 서버 추가",
    "labelMethod": "방법",
    "optionRoundRobin": "round-robin (균등)",
    "optionLeastConn": "least_conn (최소 연결)",
    "optionIpHash": "ip_hash (고정 세션)",
    "labelWebSocket": "WebSocket",
    "labelForceHttps": "HTTPS 강제",
    "btnPreview": "미리보기",
    "btnCreate": "부하 분산기 생성",
    "previewHeading": "미리보기",
    "previewPlaceholder": "«미리보기»를 눌러 생성된 구성을 확인하세요.",
    "descriptionPre": "여러 서버 또는 프로세스 간에 트래픽을 분산합니다. 블록이 생성됩니다",
    "descriptionMid": "및 다음을 수행하는 사이트",
    "descriptionPost": "으로 향합니다.",
    "diagram": "사용자 → Nginx ┬→ 앱 1\n                └→ 앱 2\n                └→ 앱 3"
  },
  "performance": {
    "heading": "성능 개선",
    "compressionHeading": "압축 및 캐시",
    "labelGzip": "gzip 압축",
    "labelGzipLevel": "gzip 레벨 (1–9)",
    "labelSendfile": "정적 파일 빠른 제공 (sendfile, tcp_nopush)",
    "labelOpenFileCache": "open_file_cache (파일 디스크립터)",
    "labelProxyCache": "프록시 응답 캐시 (proxy_cache)",
    "labelCacheDays": "프록시 캐시 유효 기간 (일)",
    "connectionsHeading": "연결",
    "labelKeepalive": "keepalive_timeout (초)",
    "labelWorkers": "worker_processes",
    "placeholderWorkers": "auto 또는 숫자",
    "labelWorkerConns": "worker_connections (워커당 동시 처리 수)",
    "workerConnsNote": "동시 연결 수 ≈ worker_processes × worker_connections.",
    "btnApply": "적용 및 검증",
    "descriptionPre": "응답을 압축하고, 정적 파일을 빠르게 제공하며(sendfile + open_file_cache), 연결을 재사용하고 더 많은 동시 연결을 지원합니다. 다음을 통해 적용됩니다:",
    "descriptionMid": "및 설정",
    "descriptionPost": ", 다음으로 검증됨",
    "descriptionFinal": "."
  },
  "siteDialog": {
    "titleNew": "새 사이트",
    "labelType": "유형",
    "optionStatic": "정적",
    "optionPhp": "PHP-FPM",
    "optionProxy": "리버스 프록시",
    "labelDomain": "도메인",
    "labelAliases": "별칭",
    "aliasesSuffix": "(공백으로 구분)",
    "labelDocRoot": "문서 루트",
    "labelPhpSocket": "PHP-FPM 소켓",
    "labelProxyPass": "proxy_pass",
    "placeholderProxyPass": "http://127.0.0.1:3000",
    "labelPassWsHeaders": "WebSocket 헤더 전달",
    "labelForceHttps": "HTTPS 강제",
    "labelExtraDirectives": "추가 지시문",
    "extraDirectivesSuffix": "(선택사항)",
    "placeholderExtraDirectives": "client_max_body_size 50m;",
    "btnCancel": "취소",
    "btnAdvanced": "고급",
    "btnAdvancedTitle": "생성된 구성을 줄 단위로 편집",
    "btnSave": "저장"
  },
  "advDialog": {
    "titleEdit": "설정 편집",
    "labelFileName": "파일 이름",
    "btnCancel": "취소",
    "btnSave": "저장 및 검증"
  },
  "httpsDialog": {
    "titleEnable": "HTTPS 활성화",
    "labelSite": "사이트",
    "labelEmail": "이메일 (Let's Encrypt)",
    "btnCancel": "취소",
    "btnSubmit": "발급 및 적용"
  },
  "labels": {
    "yes": "Sí",
    "no": "아니요",
    "active": "활성",
    "inactive": "비활성",
    "service": "서비스",
    "running": "실행 중",
    "stopped": "중지됨",
    "version": "버전",
    "activeSites": "활성 사이트",
    "ok": "OK",
    "error": "오류",
    "cfBannerMsg": "사이트가 생성되었습니다. Cloudflare에서 {domain}을(를) 이 서버로 연결하시겠습니까?"
  },
  "actions": {
    "cfBannerCreateDns": "DNS 레코드 생성",
    "cfBannerClose": "닫기"
  },
  "titles": {
    "editSite": "{name} 편집",
    "editSiteAdv": "{name} 편집 (고급)",
    "newSiteAdv": "새 사이트 (고급)",
    "editNginxConf": "nginx.conf 편집"
  },
  "toasts": {
    "errorLoadSites": "사이트를 불러올 수 없습니다",
    "siteDisabled": "사이트 비활성화됨",
    "siteEnabled": "사이트 활성화됨",
    "errorToggleSite": "상태를 변경할 수 없습니다",
    "siteDeleted": "사이트 삭제됨",
    "errorDeleteSite": "삭제할 수 없습니다",
    "errorLoadLogs": "로그를 읽을 수 없습니다",
    "errorLoadStatus": "상태를 가져올 수 없습니다",
    "errorReadConf": "nginx.conf를 읽을 수 없습니다",
    "errorLoadPerf": "성능 정보를 읽을 수 없습니다",
    "confSaved": "구성이 저장되고 검증되었습니다",
    "siteCreated": "사이트 생성됨",
    "siteUpdated": "사이트 업데이트됨",
    "errorPreview": "미리보기를 할 수 없습니다",
    "proxyCreated": "리버스 프록시 생성됨",
    "issuingCert": "인증서 발급 중… 잠시 기다려주세요",
    "httpsEnabled": "HTTPS 활성화됨",
    "svcActionDone": "‘{action}’ 작업이 완료되었습니다",
    "svcActionOk": "nginx: ‘{action}’ 작업이 완료되었습니다",
    "svcActionFailed": "‘{action}’ 작업에 실패했습니다",
    "lbCreated": "로드 밸런서 생성됨",
    "perfApplied": "성능 설정이 적용되고 검증되었습니다"
  },
  "errors": {
    "errorReadSiteConf": "구성을 읽을 수 없습니다",
    "indicateDomainFirst": "고급 설정으로 가기 전에 도메인을 입력하세요",
    "domainRequired": "도메인은 필수입니다",
    "errorSaveSite": "사이트 저장 중 오류 발생",
    "indicateFileName": "파일 이름을 입력하세요",
    "nginxTestFailedSave": "nginx -t 실패 또는 저장할 수 없음",
    "domainAndUpstreamRequired": "도메인과 업스트림이 하나 이상 필요합니다",
    "errorCreateProxy": "프록시를 생성할 수 없습니다",
    "siteAndEmailRequired": "사이트와 이메일이 필요합니다",
    "errorIssueCert": "인증서를 발급할 수 없습니다",
    "domainAndTwoServersRequired": "도메인과 백엔드 서버 2개 이상을 입력하세요",
    "errorCreateLb": "로드 밸런서를 생성할 수 없습니다",
    "nginxTestFailedApply": "nginx -t 실패 또는 적용할 수 없음"
  },
  "confirm": {
    "deleteSiteTitle": "사이트 삭제",
    "deleteSiteBody": "서버 블록 \"{name}\"과 해당 심링크가 삭제됩니다. 이 작업은 되돌릴 수 없습니다.",
    "svcActionBody": "nginx 서비스에 «{action}»을(를) 실행하시겠습니까?"
  },
  "empty": {
    "logsEmpty": "(비어 있음)"
  },
  "table": {
    "sites": {
      "columns": {
        "name": "사이트",
        "domains": "도메인",
        "kind": "유형",
        "target": "루트 / 프록시",
        "ssl": "SSL",
        "renewal": "HTTPS 갱신",
        "estado": "상태"
      },
      "filters": {
        "searchSite": "사이트 검색…",
        "estado": "상태",
        "estadoActivo": "활성",
        "estadoInactivo": "비활성",
        "kind": "유형"
      },
      "rowActions": {
        "edit": "편집",
        "toggle": "활성화 / 비활성화",
        "ssl": "HTTPS 활성화",
        "renewal": "HTTPS 갱신 보기",
        "delete": "삭제"
      },
      "badges": {
        "estadoActivo": "활성",
        "estadoInactivo": "비활성",
        "sslYes": "예",
        "sslNo": "아니오",
        "renewalActive": "활성",
        "renewalAttention": "주의 필요",
        "renewalExternal": "외부",
        "renewalNoHttps": "HTTPS 없음",
        "renewalUnknown": "사용할 수 없음"
      }
    },
    "upstreams": {
      "columns": {
        "name": "이름",
        "kind": "유형",
        "servers": "서버",
        "ssl": "HTTPS",
        "file": "파일"
      },
      "filters": {
        "search": "도메인, 서버 또는 파일 검색…"
      },
      "badges": {
        "direct": "직접",
        "pool": "그룹",
        "other": "기타"
      }
    }
  }
} as const;

export default nginx;
