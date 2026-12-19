/**
 * LOCAL PATCH. Opt-in allowlist for the Windows ACL sandbox rung.
 *
 * The rung edits real folder permissions (a standing write entry and a
 * delete-deny) on a workspace the first time a confined shell command runs in
 * `workspace-write`. When `DSH_ACL_ALLOWLIST` names a file, only workspaces
 * listed in it (or inside a listed folder) may be edited that way; any other
 * workspace runs its commands read-only instead and touches no permissions.
 * Unset, nothing changes from upstream behaviour.
 *
 * File format: one folder per line; blank lines and `#` comments are ignored.
 * The file is re-read on every check, so adding a folder needs no restart.
 * @module @deepseek-ai/dsh-sandbox-local/acl-allowlist
 */

import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { win32 } from 'node:path'

/** Canonical, lowercase comparison key for a local path (nearest existing ancestor resolved). */
function keyOf(path: string): string | undefined {
  const absolute = win32.resolve(path)
  if (!/^[a-z]:\\/i.test(absolute)) return undefined
  let existing = absolute
  const tail: string[] = []
  while (!existsSync(existing)) {
    const parent = win32.dirname(existing)
    if (parent === existing) return undefined
    tail.unshift(win32.basename(existing))
    existing = parent
  }
  try {
    return win32.join(realpathSync.native(existing), ...tail).replace(/[\\/]+$/, '').toLowerCase()
  } catch {
    return undefined
  }
}

/** Folders listed in the allowlist file, as comparison keys. A missing or unreadable file lists nothing. */
function listed(file: string): string[] {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return []
  }
  return text.split(/\r?\n/)
    .map(line => line.trim())
    .filter(line => line !== '' && !line.startsWith('#'))
    .map(line => keyOf(line.replace(/^"(.*)"$/, '$1')))
    .filter((key): key is string => key !== undefined)
}

/**
 * Whether the ACL rung may edit permissions on a workspace.
 * @param workspaceRoot - the policy's workspace root.
 * @param file - the allowlist file, or undefined when the feature is off.
 * @returns true when the feature is off, or the workspace is listed or inside a listed folder.
 */
export function aclWorkspacePermitted(workspaceRoot: string, file: string | undefined = process.env.DSH_ACL_ALLOWLIST): boolean {
  if (file === undefined || file === '') return true
  const key = keyOf(workspaceRoot)
  if (key === undefined) return false
  return listed(file).some(entry => key === entry || key.startsWith(`${entry}\\`))
}
