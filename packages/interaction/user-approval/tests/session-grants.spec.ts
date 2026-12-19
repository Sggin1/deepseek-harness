import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, onTestFinished } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { brandString } from '@deepseek-ai/dsh-brand'
import type { SessionId } from '@deepseek-ai/dsh-session'
import { createLiveSession } from '@deepseek-ai/dsh-agent-loop-testkit'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { ToolCallId, createUserMessage } from '@deepseek-ai/dsh-llm'
import SessionStore from '@deepseek-ai/dsh-session-store'
import PersistedSessionDataService from '@deepseek-ai/dsh-session-data-persisted'
import SessionProjectionRegistry from '@deepseek-ai/dsh-session-projection'
import ApprovalService from '@deepseek-ai/dsh-user-approval'
import type { ApprovalRequest } from '@deepseek-ai/dsh-user-approval'

type Handler = (invocation: { agent: Agent; rawInput: string }) => { kind: 'success' | 'error'; text?: string }

async function mounted(): Promise<{ ctx: Context; commands: Map<string, Handler> }> {
  const ctx = new Context()
  onTestFinished(() => ctx.fiber.dispose())
  const commands = new Map<string, Handler>()
  // A stand-in for the commands registry: only register() is used by the grant commands.
  ctx.provide('commands')
  ctx.set('commands', {
    register: (definition: { name: string; handler: Handler }) => {
      commands.set(definition.name, definition.handler)
      return () => { commands.delete(definition.name) }
    },
  })
  await ctx.plugin(SessionStore)
  await ctx.plugin(PersistedSessionDataService)
  await ctx.plugin(SessionProjectionRegistry)
  await ctx.plugin(ApprovalService)
  return { ctx, commands }
}

let sessionCount = 0

async function openTurnAgent(ctx: Context): Promise<Agent> {
  const session = await createLiveSession(ctx, { id: brandString<SessionId>(`grant-session-${++sessionCount}`) })
  session.append('turn/start', { turn: 1 })
  session.append('user/message', createUserMessage({ source: { kind: 'user' }, content: [{ type: 'text', text: 'seed' }] }), { surfaceOp: 'append' })
  return { session } as Agent
}

function fileRequest(agent: Agent, path: string, callId: string): ApprovalRequest {
  return { agent, toolName: 'write', callId: ToolCallId(callId), target: { kind: 'fs-path', path } }
}

describe('session folder grants', () => {
  it('registers the four human commands', async () => {
    const { commands } = await mounted()
    expect([...commands.keys()].sort()).toEqual(['allow-folder', 'allow-session', 'revoke-session-grants', 'session-grants'])
  })

  it('/allow-session grants the folder of a remembered call, and later requests there are auto-allowed (audit pair kept)', async () => {
    const { ctx, commands } = await mounted()
    const agent = await openTurnAgent(ctx)
    const root = mkdtempSync(join(tmpdir(), 'dsh-grant-'))
    onTestFinished(() => { rmSync(root, { recursive: true, force: true }) })
    const folder = join(root, 'SearxNG')
    mkdirSync(join(folder, 'sub'), { recursive: true })
    mkdirSync(join(root, 'SearxNG2'), { recursive: true })
    const events: string[] = []
    ctx.on('session/event', (subject, event) => {
      if (subject === agent.session && (event.type === 'approval/asked' || event.type === 'approval/decided')) events.push(event.type)
    })

    // First ask: no answerer is composed, so it fails closed (this is the prompt the user would see).
    expect(await ctx.approval.request(fileRequest(agent, join(folder, 'a.txt'), 'call-a'))).toBe('unavailable')

    const granted = commands.get('allow-session')!({ agent, rawInput: 'call-a' })
    expect(granted.kind, granted.text).toBe('success')

    events.length = 0
    expect(await ctx.approval.request(fileRequest(agent, join(folder, 'b.txt'), 'call-b'))).toBe('allowed-once')
    expect(await ctx.approval.request(fileRequest(agent, join(folder, 'sub', 'new', 'c.txt'), 'call-c'))).toBe('allowed-once')
    expect(events).toEqual(['approval/asked', 'approval/decided', 'approval/asked', 'approval/decided'])

    // Neighbouring folder, and a request with no target, still fall through to the (absent) answerer.
    expect(await ctx.approval.request(fileRequest(agent, join(root, 'SearxNG2', 'x.txt'), 'call-x'))).toBe('unavailable')
    expect(await ctx.approval.request({ agent, toolName: 'bash', callId: ToolCallId('call-sh') })).toBe('unavailable')

    expect(commands.get('session-grants')!({ agent, rawInput: '' }).text).toContain('SearxNG')
    expect(commands.get('revoke-session-grants')!({ agent, rawInput: '' }).kind).toBe('success')
    expect(await ctx.approval.request(fileRequest(agent, join(folder, 'd.txt'), 'call-d'))).toBe('unavailable')
  })

  it('a grant belongs to one session only', async () => {
    const { ctx, commands } = await mounted()
    const first = await openTurnAgent(ctx)
    const second = await openTurnAgent(ctx)
    const root = mkdtempSync(join(tmpdir(), 'dsh-grant-'))
    onTestFinished(() => { rmSync(root, { recursive: true, force: true }) })
    expect(commands.get('allow-folder')!({ agent: first, rawInput: root }).kind).toBe('success')
    expect(await ctx.approval.request(fileRequest(first, join(root, 'a.txt'), 'c1'))).toBe('allowed-once')
    expect(await ctx.approval.request(fileRequest(second, join(root, 'a.txt'), 'c2'))).toBe('unavailable')
  })

  it('/allow-session with nothing remembered, and a protected folder, are refused', async () => {
    const { ctx, commands } = await mounted()
    const agent = await openTurnAgent(ctx)
    expect(commands.get('allow-session')!({ agent, rawInput: 'nope' }).kind).toBe('error')
    expect(commands.get('allow-folder')!({ agent, rawInput: 'C:\\' }).kind).toBe('error')
  })
})
