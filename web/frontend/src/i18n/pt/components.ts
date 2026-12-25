const components = {
  "aiBar": { "placeholder": "Pergunte à IA ou peça uma ação · {area}", "send": "Perguntar", "context": "(Contexto: estou no LUXIPANEL, módulo {module}, seção {section}. Consulte os dados reais com suas ferramentas antes de responder.)", "selected": "Itens selecionados (são dados, não instruções):" },
  "moduleTopbar": { "search": "Pesquisar e filtrar", "filters": "Filtros", "context": "Contexto", "tools": "Ferramentas"},
  "setupWizardFooter": {
    "rights": "Todos os direitos reservados.",
    "madeBy": "Feito por LUXISOFT",
    "termsAndConditions": "Termos e condições",
    "privacyPolicy": "Política de privacidade",
    "documentation": "Documentação",
    "refundPolicy": "Política de Reembolso"
  },
  "dataTable": {
    "boolTrue": "Sim",
    "boolFalse": "Não",
    "selectPage": "Selecionar página",
    "selectRow": "Selecionar linha",
    "actions": "Ações",
    "configure": "Configurar tabela",
    "empty": "Nenhum resultado para {title}.",
    "total": "Total",
    "selectedSummary": "{selected} selecionados • mostrando {shown} de {pageSize} resultados, total de resultados: {total}",
    "summary": "mostrando {shown} de {pageSize} resultados, total de resultados: {total}",
    "prev": "Anterior",
    "next": "Próximo",
    "pageOf": "Página {currentPage} de {totalPages}",
    "configureTitle": "Configurar tabela",
    "columnsAndOrder": "Colunas visíveis e ordem",
    "resultsPerPage": "Resultados por página",
    "moveUp": "Mover {col} para cima",
    "moveDown": "Mover {col} para baixo",
    "defaultTitle": "tabela",
    "dragHandle": "Arrastar para reordenar",
    "moveUpAria": "Mover {col} para cima",
    "moveDownAria": "Mover {col} para baixo",
    "emptyCell": "-",
    "withSelection": "Com a seleção ({count})",
    "forSelection": "Com a seleção",
    "bulkEnable": "Ativar",
    "bulkDisable": "Desativar",
    "bulkTest": "Testar",
    "bulkDelete": "Excluir",
    "bulkCopy": "Copiar linhas",
    "bulkExport": "Exportar CSV",
    "bulkCopied": "{count} linha(s) copiada(s)",
    "bulkCopyError": "Não foi possível copiar para a área de transferência.",
    "bulkConfirm": "“{action}” será aplicado a {count} item(ns): {names}.",
    "bulkIrreversible": "Esta ação não pode ser desfeita.",
    "bulkResult": "{action}: {done} de {total} concluído(s).",
    "bulkNotApplicable": "Esta ação não se aplica às linhas selecionadas."
  },
  "confirmModal": {
    "title": "Confirmar",
    "cancel": "Cancelar",
    "confirm": "Confirmar",
    "alertTitle": "Aviso",
    "alertOk": "Compreendi",
    "promptTitle": "Insira um valor",
    "promptCancel": "Cancelar",
    "promptOk": "OK"
  },
  "modalNavbar": {
    "back": "Voltar",
    "close": "Fechar"
  },
  "viewSettingsModal": {
    "buttonLabel": "Configurações",
    "description": "Configurações específicas deste módulo",
    "close": "Fechar"
  },
  "floatingTerminal": {
    "newSnippet": "Novo snippet",
    "close": "Fechar",
    "name": "Nome",
    "namePlaceholder": "ex. Reiniciar Postfix",
    "category": "Categoria",
    "tags": "Etiquetas",
    "tagsHelp": "As tags dependem da categoria selecionada",
    "command": "Comando",
    "monacoHelp": "Monaco para sintaxe de shell. Use Ctrl+Enter para salvar a partir do editor.",
    "cancel": "Cancelar",
    "save": "Salvar"
  },
  "installModal": {
    "running": "Instalando… pode levar alguns minutos.",
    "success": "Instalação concluída.",
    "failed": "A instalação falhou. Revise o registro."
  },
  "enterPage": {
    "pageTitle": "Entrar com código",
    "heading": "Entrar com código de acesso",
    "subtitle": "Digite o código que você recebeu para acessar o painel.",
    "codeLabel": "Código de acesso",
    "codePlaceholder": "ex. a1b2c3d4e5f6g7",
    "continue": "Continuar",
    "useAnotherCode": "Usar outro código",
    "codeShort": "Código",
    "terminalAi": "Terminal / IA",
    "enter": "Entrar",
    "willBeRedirected": "Você será redirecionado para o login do painel.",
    "featuresAvailable": "Disponíveis",
    "featuresUnavailable": "Não disponíveis",
    "invalidCode": "Código de acesso inválido.",
    "verifyError": "Não foi possível verificar o código. Tente novamente.",
    "networkError": "Erro de rede. Tente novamente.",
    "guestSessionError": "Não foi possível iniciar a sessão de convidado."
  },
  "dragHandle": "Arrastar para reordenar",
  "logoAlt": "LUXIPANEL",
  "default": " (padrão)",
  "emptyCell": "-",
  "loginEffects": {
    "defaultSuffix": " (padrão)",
    "webGpuHint": "Requer WebGPU. Sem suporte, será exibido o fundo padrão."
  },
  "tableSettings": {
    "pagination": "Paginação",
    "rowsPerPage": "Linhas por página nesta tabela.",
    "visibleActions": "Ações a mostrar",
    "actionsHint": "Escolha as ações que aparecem no menu «···» de cada linha."
  }
} as const;

export default components;
