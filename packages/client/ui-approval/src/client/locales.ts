/** `approval` namespace dictionaries. */

/** Simplified Chinese dictionary and key-set source of truth. */
export const zh = {
  allowFolderSession: '在本次会话中允许此文件夹',
  waiting: '等待审批',
  'detail.aria': '审批详情',
  escalation: '工具 {toolName} 请求越权执行',
  reject: '拒绝',
  rejectCountdown: '拒绝 ({seconds}s)',
  allow: '允许',
  allowOnce: '允许一次',
  rememberChoice: '记住我的选择',
  rememberChoiceForApp: '记住对此应用的选择',
} satisfies Record<string, string>

/** Approval dictionary key union. */
export type ApprovalKey = keyof typeof zh

/** English dictionary, checked against the Chinese key set. */
export const en = {
  allowFolderSession: 'Allow this folder for session',
  waiting: 'Waiting for approval',
  'detail.aria': 'Approval details',
  escalation: 'Tool {toolName} requests privileged execution',
  reject: 'Reject',
  rejectCountdown: 'Reject ({seconds}s)',
  allow: 'Allow',
  allowOnce: 'Allow once',
  rememberChoice: 'Remember my choice',
  rememberChoiceForApp: 'Remember my choice for this app',
} satisfies Record<ApprovalKey, string>

/** Japanese copy, checked against the English keys. */
export const ja = {
  allowFolderSession: 'このセッションでこのフォルダーを許可',
  'waiting': '承認待ち',
  'detail.aria': '承認の詳細',
  'escalation': 'ツール {toolName} が特権実行を要求しています',
  'reject': '拒否',
  'rejectCountdown': '拒否 ({seconds}s)',
  'allow': '許可',
  'allowOnce': '1 回だけ許可',
  'rememberChoice': '選択を記憶する',
  'rememberChoiceForApp': 'このアプリの選択を記憶する',
} satisfies Record<keyof typeof en, string>

/** Spanish dictionary, checked against the English keys. */
export const es = {
  allowFolderSession: 'Permitir esta carpeta durante la sesión',
  waiting: 'Esperando aprobación',
  'detail.aria': 'Detalles de aprobación',
  escalation: 'La herramienta {toolName} solicita ejecución privilegiada',
  reject: 'Rechazar',
  rejectCountdown: 'Rechazar ({seconds}s)',
  allow: 'Permitir',
  allowOnce: 'permitir una vez',
  rememberChoice: 'Recordar mi elección',
  rememberChoiceForApp: 'Recordar mi elección para esta aplicación',
} satisfies Record<keyof typeof en, string>

/** French dictionary, checked against the English keys. */
export const fr = {
  allowFolderSession: 'Autoriser ce dossier pour la session',
  waiting: "En attente d'approbation",
  'detail.aria': "Détails de l'approbation",
  escalation: "L'outil {toolName} demande une exécution privilégiée",
  reject: 'Rejeter',
  rejectCountdown: 'Rejeter ({seconds}s)',
  allow: 'Autoriser',
  allowOnce: 'Autoriser une fois',
  rememberChoice: 'Mémoriser mon choix',
  rememberChoiceForApp: 'Mémoriser mon choix pour cette application',
} satisfies Record<keyof typeof en, string>

/** German dictionary, checked against the English keys. */
export const de = {
  allowFolderSession: 'Diesen Ordner für die Sitzung erlauben',
  waiting: 'Warten auf Genehmigung',
  'detail.aria': 'Einzelheiten zur Genehmigung',
  escalation: 'Tool {toolName} fordert privilegierte Ausführung an',
  reject: 'Ablehnen',
  rejectCountdown: 'Ablehnen ({seconds}s)',
  allow: 'Erlauben',
  allowOnce: 'Einmal zulassen',
  rememberChoice: 'Meine Auswahl merken',
  rememberChoiceForApp: 'Meine Auswahl für diese App merken',
} satisfies Record<keyof typeof en, string>

/** Russian dictionary, checked against the English keys. */
export const ru = {
  allowFolderSession: 'Разрешить эту папку на время сеанса',
  waiting: 'Ожидание одобрения',
  'detail.aria': 'Детали утверждения',
  escalation: 'Инструмент {toolName} запрашивает привилегированное выполнение',
  reject: 'Отклонить',
  rejectCountdown: 'Отклонить ({seconds}s)',
  allow: 'Разрешить',
  allowOnce: 'Разрешить один раз',
  rememberChoice: 'Запомнить мой выбор',
  rememberChoiceForApp: 'Запомнить мой выбор для этого приложения',
} satisfies Record<keyof typeof en, string>

/** Portuguese dictionary, checked against the English keys. */
export const pt = {
  allowFolderSession: 'Permitir esta pasta durante a sessão',
  waiting: 'Aguardando aprovação',
  'detail.aria': 'Detalhes de aprovação',
  escalation: 'A ferramenta {toolName} solicita execução privilegiada',
  reject: 'Rejeitar',
  rejectCountdown: 'Rejeitar ({seconds}s)',
  allow: 'Permitir',
  allowOnce: 'Permitir uma vez',
  rememberChoice: 'Lembrar minha escolha',
  rememberChoiceForApp: 'Lembrar minha escolha para este aplicativo',
} satisfies Record<keyof typeof en, string>
