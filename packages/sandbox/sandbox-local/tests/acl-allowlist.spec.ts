import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished } from 'vitest'
import { aclWorkspacePermitted } from '../src/acl-allowlist.ts'

function scratch(): string {
  const root = mkdtempSync(join(tmpdir(), 'dsh-allow-'))
  onTestFinished(() => { rmSync(root, { recursive: true, force: true }) })
  return root
}

describe('aclWorkspacePermitted', () => {
  it('is on for everything when no allowlist file is configured (upstream behaviour)', () => {
    expect(aclWorkspacePermitted('D:\\anything', undefined)).toBe(true)
    expect(aclWorkspacePermitted('D:\\anything', '')).toBe(true)
  })

  it('permits only listed workspaces, folders inside a listed folder, and ignores comments and blanks', () => {
    const root = scratch()
    const listedDir = join(root, 'Listed')
    mkdirSync(join(listedDir, 'child'), { recursive: true })
    mkdirSync(join(root, 'Listed2'), { recursive: true })
    mkdirSync(join(root, 'Other'), { recursive: true })
    const file = join(root, 'allow.txt')
    writeFileSync(file, `# a comment\n\n"${listedDir}"\n`)

    expect(aclWorkspacePermitted(listedDir, file)).toBe(true)
    expect(aclWorkspacePermitted(join(listedDir, 'child'), file)).toBe(true)
    expect(aclWorkspacePermitted(join(listedDir, 'child').toUpperCase(), file)).toBe(true)
    expect(aclWorkspacePermitted(join(root, 'Listed2'), file)).toBe(false)
    expect(aclWorkspacePermitted(join(root, 'Other'), file)).toBe(false)
    expect(aclWorkspacePermitted(join(listedDir, '..', 'Listed2'), file)).toBe(false)
  })

  it('permits nothing when the file is empty or missing', () => {
    const root = scratch()
    const empty = join(root, 'empty.txt')
    writeFileSync(empty, '')
    expect(aclWorkspacePermitted(root, empty)).toBe(false)
    expect(aclWorkspacePermitted(root, join(root, 'missing.txt'))).toBe(false)
  })

  it('re-reads the file each time, so adding a folder needs no restart', () => {
    const root = scratch()
    const file = join(root, 'allow.txt')
    writeFileSync(file, '')
    expect(aclWorkspacePermitted(root, file)).toBe(false)
    writeFileSync(file, `${root}\n`)
    expect(aclWorkspacePermitted(root, file)).toBe(true)
  })
})
