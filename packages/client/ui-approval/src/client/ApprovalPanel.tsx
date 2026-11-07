/** Composer adapter for one pending tool-approval waterfall. */
import type { ApprovalComposerProps } from './contract/slots.ts'

/**
 * LOCAL PATCH. Tools whose escalation names one exact file, so "this folder for
 * the session" is meaningful. Shell escalations are not listed: a command can
 * touch anything, so they keep the one-shot decision.
 */
const FILE_TOOLS = new Set(['write', 'edit'])

/**
 * Render the shared card using the tool approval's one-shot decision policy,
 * plus a per-folder session choice for the file tools.
 * @param props Selector-matched request and standard Slot props.
 * @returns The approval composer takeover.
 */
export function ApprovalPanel(props: ApprovalComposerProps) {
  const approval = props.matched
  const reason = approval.displayReason === undefined ? approval.reason : props.resolveReason(approval.displayReason)
  const callId = approval.callId
  const folderChoice = callId !== undefined && FILE_TOOLS.has(approval.toolName)
  return props.renderFactorySlot('conversation.approval.card', {
    requestKey: approval.key,
    title: reason ?? props.t('escalation', { toolName: approval.toolName }),
    ...(callId === undefined ? {} : { callId }),
    canAnswer: () => approval.answerable,
    onAllow: () => approval.answer('allowed-once'),
    onReject: () => approval.answer('rejected'),
    ...folderChoice
      ? {
        alwaysLabel: 'Allow this folder for session',
        // The grant is best effort: a failed command must not strand the user's approval of this call.
        onAlways: async () => {
          await props.grantSession(approval.sessionId, callId).catch((error: unknown) => {
            console.warn('approval: folder grant failed', error instanceof Error ? `${error.name}: ${error.message}` : String(error))
          })
          await approval.answer('allowed-once')
        },
      }
      : {},
  })
}
