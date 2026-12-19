/**
 * LOCAL PATCH. In-memory, per-session "this folder may be written without
 * asking again" grants for path-scoped escalations (`write`, `edit`).
 *
 * A grant exists only in this process: it ends with the session or with the
 * DSH restart, is never persisted, and is created only by a HUMAN action (the
 * `/allow-session` and `/allow-folder` slash commands, which the model cannot
 * invoke). The match uses the tool-supplied target path, never the model's
 * justification text.
 * @module @deepseek-ai/dsh-user-approval/session-grants
 */

import { existsSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { win32 } from 'node:path'

/** Most recent path-scoped requests remembered per session, so a button click can name one by call id. */
const PENDING_LIMIT = 32

interface SessionState {
  /** Canonical, lowercase folder keys that are granted, with their display spelling. */
  readonly folders: Map<string, string>
  /** call id -> absolute file path of that request. */
  readonly pending: Map<string, string>
  latest: string | undefined
}

/**
 * Canonical comparison key for a local path: absolute, symlink/junction-resolved
 * for the nearest existing ancestor (the file itself may not exist yet), trailing
 * separators removed, lowercased (NTFS is case-insensitive).
 * @param path - any local Windows path.
 * @returns the key, or undefined when the path is not a plain local drive path.
 */
export function canonicalKey(path: string): string | undefined {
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
  let real: string
  try {
    real = realpathSync.native(existing)
  } catch {
    return undefined
  }
  return win32.join(real, ...tail).replace(/[\\/]+$/, '').toLowerCase()
}

function isInside(fileKey: string, folderKey: string): boolean {
  return fileKey.startsWith(`${folderKey}\\`)
}

/** Folders that must never be granted for a whole session. */
function refusedKeys(): string[] {
  const home = homedir()
  const fixed = [
    home,
    win32.join(home, 'Desktop'),
    win32.join(home, 'Documents'),
    win32.join(home, 'Downloads'),
    process.env.SystemRoot ?? 'C:\\Windows',
    process.env.ProgramFiles ?? 'C:\\Program Files',
    process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)',
  ]
  const extra = (process.env.DSH_GRANT_REFUSE ?? '').split(';').map(item => item.trim()).filter(item => item !== '')
  return [...fixed, ...extra].map(canonicalKey).filter((key): key is string => key !== undefined)
}

/**
 * Why a folder cannot be granted, or undefined when it can. A folder is refused
 * when it is a drive root, or when it equals or CONTAINS a protected location
 * (your profile, Desktop/Documents/Downloads, Windows, Program Files, and any
 * path in the `DSH_GRANT_REFUSE` list), because a grant covers everything below it.
 * @param folder - the folder to grant.
 * @returns a human-readable refusal, or undefined.
 */
export function refusal(folder: string): string | undefined {
  const key = canonicalKey(folder)
  if (key === undefined) return `not a local drive folder: ${folder}`
  if (/^[a-z]:$/.test(key)) return `refusing a drive root: ${folder}`
  for (const protectedKey of refusedKeys()) {
    if (key === protectedKey || isInside(protectedKey, key)) {
      return `refusing ${folder}: it is, or contains, a protected location (${protectedKey})`
    }
  }
  return undefined
}

/** Per-session folder grants keyed by the session object, so they die with it. */
export class SessionFolderGrants {
  private readonly sessions = new WeakMap<object, SessionState>()

  private state(session: object): SessionState {
    let state = this.sessions.get(session)
    if (state === undefined) {
      state = { folders: new Map(), pending: new Map(), latest: undefined }
      this.sessions.set(session, state)
    }
    return state
  }

  /**
   * Remember a path-scoped request so a later human action can grant its folder.
   * @param session - the requesting session.
   * @param callId - the tool call id, when the asker has one.
   * @param filePath - the absolute file the call mutates.
   */
  remember(session: object, callId: string | undefined, filePath: string): void {
    const state = this.state(session)
    state.latest = filePath
    if (callId === undefined) return
    state.pending.set(callId, filePath)
    if (state.pending.size > PENDING_LIMIT) {
      const oldest = state.pending.keys().next().value
      if (oldest !== undefined) state.pending.delete(oldest)
    }
  }

  /**
   * The file path a request named, or the most recent one when no call id is given.
   * @param session - the session.
   * @param callId - the call id, or undefined for the latest request.
   * @returns the remembered file path, if any.
   */
  fileFor(session: object, callId: string | undefined): string | undefined {
    const state = this.sessions.get(session)
    if (state === undefined) return undefined
    return callId === undefined || callId === '' ? state.latest : state.pending.get(callId)
  }

  /**
   * Grant a folder (and everything under it) for the rest of this session.
   * @param session - the session.
   * @param folder - the folder to grant.
   * @returns the granted folder's display path, or a refusal reason.
   */
  grant(session: object, folder: string): { ok: true; folder: string } | { ok: false; reason: string } {
    const reason = refusal(folder)
    if (reason !== undefined) return { ok: false, reason }
    const key = canonicalKey(folder) as string
    const display = win32.resolve(folder)
    this.state(session).folders.set(key, display)
    return { ok: true, folder: display }
  }

  /**
   * Whether a file is inside a granted folder of this session.
   * @param session - the session.
   * @param filePath - the absolute file about to be mutated.
   * @returns the covering folder's display path, or undefined.
   */
  covers(session: object, filePath: string): string | undefined {
    const state = this.sessions.get(session)
    if (state === undefined || state.folders.size === 0) return undefined
    const key = canonicalKey(filePath)
    if (key === undefined) return undefined
    for (const [folderKey, display] of state.folders) {
      if (isInside(key, folderKey)) return display
    }
    return undefined
  }

  /**
   * The folders currently granted to a session.
   * @param session - Session whose grants are listed.
   * @returns Granted folder paths.
   */
  list(session: object): string[] {
    return [...(this.sessions.get(session)?.folders.values() ?? [])]
  }

  /**
   * Remove every folder grant of a session.
   * @param session - Session whose grants are removed.
   * @returns Number of removed grants.
   */
  clear(session: object): number {
    const state = this.sessions.get(session)
    const count = state?.folders.size ?? 0
    state?.folders.clear()
    return count
  }
}
