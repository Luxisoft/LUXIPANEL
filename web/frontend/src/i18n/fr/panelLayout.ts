const panelLayout = {
  "community": {
    "branchRefreshed": "La branche a changé. Les dernières nouveautés sont affichées ; consultez-les avant de mettre à jour.",
    "updateAssistantActive": "Une tâche de l’assistant est en cours. Attendez sa fin avant de mettre à jour.",
    "updatePublicationPending": "Le panneau envoie les modifications terminées. Attendez la confirmation, puis réessayez la mise à jour.",
    "updateContributionReview": "Une tâche interrompue ou une contribution bloquée contient des modifications en attente. Consultez Contributions automatiques et terminez sa récupération avant de mettre à jour.",
    "updateCheckoutSync": "Le panneau synchronise les modifications confirmées. Vérifiez à nouveau les mises à jour dans quelques instants.",
    "localChangesBlocked": "Des modifications locales doivent encore être intégrées. La mise à jour n’a pas démarré afin de les préserver.",
    "branchNotesUnavailable": "La description publique de ces nouveautés n’est pas encore disponible.",
    "branchNotesPartial": "Certains changements n’ont pas encore de notes explicatives.",
    "branches": "Branche",
    "releases": "Versions publiées",
    "branchChanges": "Modifications de la branche",
    "branchUpdate": "Mettre à jour depuis {branch}",
    "branchCurrent": "Cette révision est déjà installée.",
    "branchUnavailable": "Cette branche ne contient pas une installation complète du panneau.",
    "branchPreview": "Les branches peuvent contenir des modifications en développement. Cliquez sur Mettre à jour pour installer.",
    "colorHelp": "Signification des couleurs",
    "releaseColorHelp": "Vert : nouvelle version publiée de LUXIPANEL.",
    "branchColorHelp": "{branch} : nouvelles modifications disponibles.",
    "installedRevision": "Révision installée",
    "selectedRevision": "Révision sélectionnée",
    "noBranchChanges": "Aucune nouvelle modification par rapport au code local.",
    "unregisteredRevision": "Code local sans révision installée enregistrée",
    "branchLoadError": "Impossible de consulter les modifications de cette branche.",
    "notesTab": "Notes",
    "activityTab": "Activité",
    "contributors": "Contributeurs",
    "contributorsUnavailable": "Impossible de charger les contributeurs.",
    "translationInsufficientBalance": "Le crédit API du fournisseur IA est insuffisant pour traduire. Le texte original est affiché.",
    "newBadge": "nouveau",
    "updateTo": "Mettre à jour vers {version}",
    "title": "Communauté et versions",
    "comments": "Commentaires",
    "read": "Marquer comme lu",
    "empty": "Aucune nouveauté",
    "notes": "Notes de version",
    "update": "Mettre à jour",
    "updating": "Mise à jour…",
    "installed": "Installée",
    "version": "Version",
    "openGithub": "Ouvrir sur GitHub",
    "close": "Fermer",
    "newVersion": "Nouvelle version disponible",
    "translating": "Traduction par IA…",
    "showOriginal": "Voir l’original",
    "showTranslation": "Voir la traduction",
    "translationUnavailable": "La traduction IA est indisponible. Le texte original est affiché.",
    "allComments": "Voir tous les commentaires sur GitHub",
    "activity": "Activité de la communauté",
    "loading": "Chargement…",
    "loadError": "Impossible de charger ces informations."
},
  "groups": {
    "main": "Principal",
    "system": "Système",
    "admin": "Administration",
    "tools": "Outils",
    "modules": "Modules"
  },
  "nav": {
    "monitor": "Moniteur",
    "files": "Fichiers",
    "firewall": "Pare-feu",
    "bitninja": "BitNinja",
    "users": "Utilisateurs",
    "assistant": "Agents IA",
    "terminal": "Terminal",
    "modules": "Modules",
    "githubStore": "GitHub",
    "settings": "Paramètres",
    "mail": "Messagerie",
    "dns": "NGINX",
    "backups": "Sauvegardes",
    "cron": "Cron",
    "databases": "Bases de données",
    "obsidian": "Obsidian",
    "cloudflare": "Cloudflare",
    "serverAlerts": "Notifications",
    "ssl": "SSL",
    "webhooks": "Webhooks",
    "hosting": "Hébergement",
    "openclaw": "OpenClaw",
    "preferences": "Mes préférences",
    "moduleDev": "Dev de modules",
    "expo": "Expo",
    "codebaseGraph": "Graphe du Code"
  },
  "actions": {
    "closeSession": "Déconnexion",
    "closingSession": "Déconnexion en cours…",
    "openMenu": "Ouvrir le menu",
    "openHistory": "Ouvrir l’historique",
    "openCommandPalette": "Ouvrir la palette de commandes",
    "search": "Rechercher...",
    "settings": "Configuration",
    "switchTheme": "Changer de thème",
    "notifications": "Notifications",
    "chat": "Messages",
    "navigate": "Naviguer",
    "open": "Ouvrir",
    "close": "Fermer",
    "toggleFilesEditor": "Éditeur de fichiers",
    "noResults": "Aucun résultat pour",
    "lightMode": "Passer au mode clair",
    "darkMode": "Passer au mode sombre"
  },
  "superSearch": {
    "placeholder": "Rechercher dans LUXIPANEL… (vues, réglages, actions)",
    "triggerLabel": "Rechercher dans LUXIPANEL",
    "recent": "Récents",
    "suggestions": "Suggestions",
    "aiSuggested": "Suggéré par l’IA",
    "noResults": "Aucun résultat",
    "hint": "Écrivez ce que vous voulez faire : « modifier les utilisateurs », « créer un compte mail », « mode sombre »…",
    "kinds": {
      "view": "Vue",
      "subview": "Page",
      "tab": "Onglet",
      "drawer-section": "Section",
      "action": "Action"
    },
    "groups": {
      "actions": "Actions",
      "views": "Vues"
    }
  },
  "clock": {
    "serverTimeTitle": "Heure du serveur"
  },
  "serverSwitcher": {
    "label": "Changer de serveur",
    "title": "Changer de serveur",
    "currentOption": "{server} (changer)",
    "connectingTitle": "Connexion au serveur...",
    "connectingStatus": "Préparation d'une nouvelle session de connexion.",
    "changeServer": "Changer de serveur…",
    "localOption": "Local (cette machine)",
    "manageServers": "Gérer les serveurs...",
    "viewServers": "Afficher les serveurs…",
    "noOtherServers": "Aucun autre serveur actif",
    "sshKeyFallback": "Clé {n}",
    "chooseSshKey": "Choisir la clé SSH",
    "chooseSshKeyHelp": "Plus d'un utilisateur est configuré pour ce serveur. Sélectionnez celui avec lequel vous connecter.",
    "cancel": "Annuler",
    "openingConnection": "Ouverture de la connexion sécurisée avec le nouveau serveur…",
    "unknownError": "Erreur inconnue",
    "switchFailedStatus": "Impossible de changer de serveur ({detail}).",
    "switchFailedAlert": "Impossible d'établir la connexion avec le nouveau serveur : {detail}",
    "connectionErrorTitle": "Erreur de connexion",
    "unsavedTitle": "Modifications non enregistrées",
    "unsavedMessage": "Des modifications ne sont pas enregistrées. Elles seront perdues si vous changez de serveur.",
    "unsavedConfirm": "Changer de serveur",
    "unsavedCancel": "Continuer la modification",
    "newVersion": "Une nouvelle version du panneau est disponible. Enregistrez vos modifications avant de mettre à jour.",
    "newVersionReload": "Mettre à jour",
    "returnButton": "Retour",
    "returnTitle": "Revenir au serveur local"
  },
  "notificationsPanel": {
    "title": "Notifications",
    "subtitle": "Messages du système, modules et IA",
    "markAllTitle": "Tout marquer comme lu",
    "filters": {
      "all": "Tout",
      "system": "Système",
      "module": "Modules",
      "ai": "IA",
      "security": "Sécurité",
      "user": "Chat"
    },
    "loading": "Chargement...",
    "clearAll": "Vider",
    "connecting": "Connexion...",
    "live": "En direct",
    "retrying": "Nouvelle tentative...",
    "disconnected": "Déconnecté",
    "errorLoad": "Impossible de charger les notifications.",
    "empty": "Aucune notification.",
    "emptyFiltered": "Aucune notification dans ce filtre.",
    "dismiss": "Supprimer la notification",
    "sources": {
      "system": "Système",
      "module": "Module",
      "ai": "IA",
      "security": "Sécurité",
      "user": "Chat"
    },
    "severity": {
      "info": "Info",
      "success": "Succès",
      "warning": "Avertissement",
      "error": "Erreur"
    },
    "relative": {
      "now": "à l'instant",
      "min": "il y a {n} min",
      "h": "il y a {n} h",
      "d": "il y a {n} j",
      "mo": "il y a {n} mois",
      "y": "il y a {n} ans"
    }
  },
  "chatPanel": {
    "title": "Messages",
    "newConversation": "Nouvelle conversation",
    "seeMore": "Voir plus",
    "loading": "Chargement...",
    "empty": "Vous n'avez encore aucune conversation.",
    "errorLoad": "Impossible de charger les discussions.",
    "connecting": "Connexion...",
    "live": "En direct",
    "retrying": "Nouvelle tentative...",
    "disconnected": "Déconnecté",
    "you": "Vous",
    "attachment": "Pièce jointe",
    "newMessage": "Nouveau message",
    "newMessageIn": "Nouveau message dans {title}",
    "unknownUser": "Utilisateur",
    "callIncoming": "Appel entrant",
    "callIncomingHint": "Audio avec traduction en temps réel",
    "callAccept": "Accepter",
    "callReject": "Refuser"
  },
  "commandSub": {
    "main": "Principal",
    "system": "Système",
    "admin": "Administration",
    "tools": "Outils",
    "account": "Compte",
    "action": "Action"
  },
  "defaultUser": "Utilisateur",
  "logoAlt": "LUXIPANEL",
  "searchEntries": {
    "view.chat": "Chat interne",
    "chat.action.new-conversation": "Nouvelle conversation",
    "chat.media": "Multimédia de la conversation",
    "chat.call": "Appeler",
    "chat.settings": "Réglages de messagerie",
    "chat.settings.general": "Chat · Général",
    "chat.settings.presence": "Chat · Présence",
    "chat.settings.calls": "Chat · Appels",
    "chat.settings.appearance": "Chat · Apparence",
    "chat.settings.groups": "Chat · Groupes",
    "users.tab.users": "Utilisateurs",
    "users.tab.roles": "Rôles",
    "users.action.new-user": "Nouvel utilisateur",
    "users.action.new-role": "Nouveau rôle",
    "mail.tab.emails": "Comptes",
    "mail.action.new-account": "Nouveau compte de messagerie",
    "mail.tab.spam": "Filtres anti-spam",
    "mail.tab.track": "Suivi de distribution",
    "mail.tab.global-filters": "Filtres globaux",
    "mail.settings.routing": "Routage des emails",
    "mail.settings.domain-redirect": "Redirections de domaine",
    "mail.settings.default-address": "Adresse par défaut",
    "mail.settings.archive": "Archivage des courriels",
    "mail.settings.encryption": "Chiffrement",
    "mail.settings.outbound": "Courrier sortant",
    "mail.subview.compose": "Rédiger",
    "nginx.action.new-site": "Nouveau site",
    "nginx.action.https": "Activer HTTPS / certificat SSL",
    "nginx.action.proxy": "Destination du proxy inverse",
    "nginx.action.edit-conf": "Éditer nginx.conf",
    "firewall.action.new-rule": "Nouvelle règle",
    "firewall.action.ban-ip": "Bannir l'IP",
    "firewall.action.audit": "Audit de sécurité",
    "backups.action.now": "Sauvegarder maintenant",
    "backups.action.new-storage": "Nouveau stockage",
    "backups.action.new-schedule": "Nouvelle programmation",
    "cron.action.new-agent": "Nouvelle tâche IA",
    "databases.tab.rows": "Lignes",
    "databases.tab.structure": "Structure",
    "databases.tab.console": "Console SQL",
    "cloudflare.tab.dns": "DNS",
    "cloudflare.tab.cache": "Cache",
    "cloudflare.tab.security": "Sécurité",
    "cloudflare.tab.access": "Accès",
    "cloudflare.tab.config": "Paramètres",
    "webhooks.tab.receive": "Recevoir",
    "webhooks.tab.mailhook": "Mailhook",
    "webhooks.tab.response": "Réponse webhook",
    "webhooks.tab.webhooks": "Webhooks sortants",
    "webhooks.tab.keys": "clés API",
    "webhooks.tab.discovered": "Détectés",
    "server-alerts.tab.prefs": "Préférences",
    "server-alerts.tab.send": "Envoyer",
    "server-alerts.tab.scheduled": "Planifiées",
    "server-alerts.tab.rules": "Règles d'alerte",
    "repository-store.tab.saved": "Enregistrés",
    "repository-store.tab.cloned": "Clonés",
    "repository-store.tab.update": "Mises à jour",
    "modules.tab.installed": "Installés",
    "modules.tab.integrations": "Intégrations",
    "settings.tab.general": "Général",
    "settings.tab.layout": "Design et identité visuelle",
    "settings.tab.security": "Sécurité",
    "settings.tab.credentials": "Identifiants",
    "settings.credentials.elevenlabs": "Identifiant ElevenLabs",
    "settings.credentials.tolqia": "Jeton API Tolqia",
    "settings.tab.servers": "Serveurs",
    "settings.tab.modules": "Modules et cache",
    "settings.tab.system": "Système",
    "preferences.section.profile": "Profil",
    "preferences.section.password": "Changer le mot de passe",
    "preferences.section.passkeys": "Passkeys",
    "preferences.section.2fa": "Authentification à deux facteurs (2FA)",
    "preferences.section.audit": "Journal d’activité",
    "assistant.settings.general": "Général",
    "assistant.settings.agentes": "Agents",
    "assistant.settings.providers": "Fournisseurs",
    "assistant.settings.modules": "Modules et outils",
    "assistant.settings.stats": "Utilisation et coûts",
    "assistant.settings.access": "Accès et autorisations",
    "assistant.action.new-conversation": "Nouvelle conversation IA",
    "assistant.action.new-project": "Nouveau projet",
    "action.theme-dark": "Passer au mode sombre",
    "action.theme-light": "Passer au mode clair",
    "action.language": "Changer de langue",
    "action.server-switcher": "Changer de serveur",
    "action.sidebar-toggle": "Réduire ou développer le menu",
    "action.logout": "Déconnexion"
  },
  "workspaceViews": {
    "assistant": {
      "chat": "Conversations"
    },
    "users": {
      "users": "Utilisateurs",
      "roles": "Groupes"
    },
    "monitor": {
      "history": "Historique",
      "processes": "Processus"
    },
    "files": {
      "browser": "Explorateur",
      "editor": "Éditeur"
    },
    "firewall": {
      "audit": "Audit",
      "rules": "Règles UFW",
      "fail2ban": "Fail2ban"
    },
    "bitninja": {
      "status": "État",
      "components": "Composants",
      "logs": "Enregistrement"
    },
    "mail": {
      "emails": "E-mails",
      "spam-filters": "Filtres antispam",
      "track-delivery": "Distribution",
      "global-filters": "Filtres"
    },
    "dns": {
      "overview": "Vue d’ensemble",
      "sites": "Sites",
      "proxy": "Trafic",
      "perf": "Performances",
      "logs": "Journaux",
      "status": "Service"
    },
    "nginx": {
      "overview": "Vue d’ensemble",
      "sites": "Sites",
      "proxy": "Trafic",
      "perf": "Performances",
      "logs": "Journaux",
      "status": "Service"
    },
    "backups": {
      "overview": "État",
      "schedules": "Planifications",
      "history": "Historique"
    },
    "cron": {
      "jobs": "Tâches",
      "agents": "Agents IA"
    },
    "databases": {
      "databases": "Bases de données",
      "tables": "Tables",
      "console": "Console SQL"
    },
    "obsidian": {
      "vaults": "Coffres et notes",
      "editor": "Éditeur"
    },
    "cloudflare": {
      "dns": "DNS",
      "cache": "Cache",
      "security": "Sécurité",
      "access": "Accès",
      "config": "Configuration"
    },
    "server-alerts": {
      "prefs": "Préférences",
      "send": "Envoyer",
      "scheduled": "Planifiées",
      "rules": "Règles",
      "history": "Historique"
    },
    "expo": {
      "account": "Compte",
      "projects": "Projets",
      "builds": "Compilations",
      "store": "Boutiques",
      "environment": "Variables"
    },
    "module-dev": {
      "my-modules": "Mes modules",
      "project-map": "Carte du projet"
    },
    "terminal": {
      "terminal": "Terminal"
    },
    "repository-store": {
      "all": "Parcourir",
      "saved": "Enregistrés",
      "cloned": "Clonés",
      "update": "Mises à jour"
    },
    "webhooks": {
      "receive": "Recevoir",
      "webhooks": "Webhooks",
      "keys": "Clés",
      "discovered": "Détectés"
    },
    "openclaw": {
      "assistant": "Assistant"
    },
    "hosting": {
      "accounts": "Comptes",
      "new": "Nouveau compte"
    },
    "codebase-graph": {
      "graph": "Graphe visuel",
      "symbols": "Symboles"
    },
    "preferences": {
      "profile": "Profil",
      "security": "Sécurité",
      "audit": "Activité"
    },
    "settings": {
      "settings": "Configuration"
    },
    "modules": {
      "catalog": "Catalogue"
    },
    "chat": {
      "chat": "Chat"
    },
    "_default": {
      "overview": "Vue d’ensemble"
    }
  },
  "workspace": {
    "closeModuleBackToChat": "Fermer le module et revenir au chat",
    "module": "Module",
    "loadingModule": "Chargement du module…",
    "moduleFrameTitle": "Module LUXIPANEL",
    "loadingSettings": "Chargement des paramètres…",
    "closeHistory": "Fermer l’historique"
  }
} as const;

export default panelLayout;
