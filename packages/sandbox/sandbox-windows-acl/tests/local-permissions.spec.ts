/** Local Windows permission controls exercised on disposable directories. */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Context } from '@deepseek-ai/cordis'
import { LocalSandboxProvider } from '@deepseek-ai/dsh-sandbox-local'
import { SessionId } from '@deepseek-ai/dsh-session'
import { describe, expect, it, vi } from 'vitest'

const runner = fileURLToPath(new URL('../src/runner.ts', import.meta.url))

function acl(path: string): string {
  const result = spawnSync('icacls.exe', [path], { encoding: 'utf8', timeout: 10000 })
  expect(result.error).toBeUndefined()
  expect(result.status, result.stderr).toBe(0)
  return result.stdout
}

describe.skipIf(process.platform !== 'win32')('local Windows permission controls', () => {
  it.each([false, true])('keeps labels unchanged and confines writes with session=%s', async (withSession) => {
    const root = mkdtempSync(join(tmpdir(), 'dsh-local-perms-'))
    const workspace = join(root, 'workspace')
    mkdirSync(workspace)
    const allowlist = join(root, 'allow.txt')
    writeFileSync(allowlist, workspace)
    vi.stubEnv('DSH_ACL_LABELS', 'off')
    vi.stubEnv('DSH_ACL_ALLOWLIST', allowlist)
    const ctx = new Context()
    try {
      await ctx.plugin(LocalSandboxProvider, {})
      const sandbox = ctx.sandbox as LocalSandboxProvider
      sandbox.internals = { platform: 'win32', windowsAclRunnerArgs: [process.execPath, '--import', 'tsx/esm', runner] }
      const inside = join(workspace, 'inside.txt')
      const outside = join(root, 'outside.txt')
      const script = 'const fs = require("node:fs"); fs.writeFileSync(process.argv[1], "ok"); try { fs.writeFileSync(process.argv[2], "escape"); process.exitCode = 9 } catch (error) { if (!["EACCES", "EPERM"].includes(error.code)) throw error }'
      const confined = await sandbox.confine([process.execPath, '-e', script, inside, outside], {
        mode: 'workspace-write', workspaceRoot: workspace,
        ...(withSession ? { sessionId: SessionId('permission-check') } : {}),
      })
      expect(confined.argv).toContain('--no-low-integrity')
      const result = spawnSync(confined.argv[0]!, confined.argv.slice(1), {
        encoding: 'utf8', timeout: 30000,
        env: Object.fromEntries(Object.entries(process.env).filter(([key]) => key !== 'DSH_ACL_LABELS')),
      })
      expect(result.error).toBeUndefined()
      expect(result.signal).toBeNull()
      expect(result.status, result.stderr).toBe(0)
      expect(readFileSync(inside, 'utf8')).toBe('ok')
      expect(existsSync(outside)).toBe(false)
      expect(acl(workspace)).not.toMatch(/Low Mandatory Level|S-1-16-4096/)
    } finally {
      try { await ctx.fiber.dispose() } finally {
        vi.unstubAllEnvs()
        rmSync(root, { recursive: true, force: true, maxRetries: 3 })
      }
    }
  })

  it('leaves an unlisted workspace ACL unchanged and denies a shell write', async () => {
    const root = mkdtempSync(join(tmpdir(), 'dsh-unlisted-perms-'))
    const workspace = join(root, 'workspace')
    mkdirSync(workspace)
    vi.stubEnv('DSH_ACL_LABELS', 'off')
    vi.stubEnv('DSH_ACL_ALLOWLIST', join(root, 'missing-allowlist'))
    const before = acl(workspace)
    const ctx = new Context()
    try {
      await ctx.plugin(LocalSandboxProvider, {})
      const sandbox = ctx.sandbox as LocalSandboxProvider
      sandbox.internals = { platform: 'win32', windowsAclRunnerArgs: [process.execPath, '--import', 'tsx/esm', runner] }
      const target = join(workspace, 'denied.txt')
      const script = 'try { require("node:fs").writeFileSync(process.argv[1], "escape"); process.exitCode = 9 } catch (error) { if (!["EACCES", "EPERM"].includes(error.code)) throw error }'
      const confined = await sandbox.confine([process.execPath, '-e', script, target], {
        mode: 'workspace-write', workspaceRoot: workspace, sessionId: SessionId('unlisted-check'),
      })
      expect(confined.argv[confined.argv.indexOf('--mode') + 1]).toBe('read-only')
      expect(confined.argv).not.toContain('--write-sid')
      const result = spawnSync(confined.argv[0]!, confined.argv.slice(1), { encoding: 'utf8', timeout: 30000 })
      expect(result.error).toBeUndefined()
      expect(result.signal).toBeNull()
      expect(result.status, result.stderr).toBe(0)
      expect(existsSync(target)).toBe(false)
      expect(acl(workspace)).toBe(before)
    } finally {
      try { await ctx.fiber.dispose() } finally {
        vi.unstubAllEnvs()
        rmSync(root, { recursive: true, force: true, maxRetries: 3 })
      }
    }
  })
})
