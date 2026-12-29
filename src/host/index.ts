import { userInfo } from 'node:os'
import type { HostConnectionRpc } from '@deepseek-ai/dsh-client-connection'
import type { ToolDefinition } from '@deepseek-ai/dsh-tools'
import { CHANNEL } from '../shared/channel.ts'
import { InputError, modes, type Mode } from '../shared/rules.ts'
import { pluginDirectory, SweepService } from './service.ts'
import { harnessModel } from './model.ts'
import { Store } from './store.ts'

export const name = 'dsh-minesweeper'
export const inject = ['connection', 'webServer', 'profileContext']
type Agent = { session: { id: string } }
type Decision = { kind: string; messages: { source: { kind: string; principal?: { kind: string } } }[] }
type Scope = Parameters<typeof harnessModel>[0] & {
  tools: { register(definition: ToolDefinition): () => void }
  on(
    name: 'agent/pre-step',
    handler: (request: { agent: Agent; turn: number }, next: () => Promise<Decision>) => Promise<Decision>,
  ): void
  effect(setup: () => () => void | Promise<void>): void
}
type Host = Pick<Scope, 'effect'> & {
  connection: { rpc: HostConnectionRpc }
  profileContext: { name: string; home: string }
  inject(keys: string[], install: (ctx: Scope) => void): void
}

export function installTools(ctx: Scope, service: SweepService) {
  // The Web profile has one owner. Never lend that owner's history to a shared viewer turn.
  const turns = new Map<string, { turn: number; owner: boolean }>()
  ctx.on('agent/pre-step', async ({ agent, turn }, next) => {
    const decision = await next()
    if (decision.kind === 'enter') {
      const id = agent.session.id,
        prev = turns.get(id)
      const users = decision.messages.filter((m) => m.source.kind === 'user')
      const owner = users.every((m) => !m.source.principal || m.source.principal.kind === 'owner')
      turns.set(id, { turn, owner: owner && (prev?.turn === turn ? prev.owner : users.length > 0) })
    }
    return decision
  })
  ctx.tools.register({
    name: 'minesweeper_history',
    description:
      '当前用户的扫雷助手。review 复盘上一局，speed 查看最近通关速度，practice 重新练习上次错旗。只查询已结束的正式对局。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      required: ['action'],
      properties: {
        action: { type: 'string', enum: ['review', 'speed', 'practice'] },
        mode: {
          type: 'string',
          enum: modes,
          description: '初级 easy，中级 normal，高级 hard。省略时按最近一局。',
        },
      },
    },
    output: { schema: { type: 'string' }, render: (_args, value) => [{ type: 'text', text: String(value) }] },
    async execute(args, exec) {
      const key = (exec.agent as Agent | undefined)?.session?.id
      if (!key || !turns.get(key)?.owner || exec.host) return '仅支持所有者在本地会话中查询。'
      const { action, mode } = (args ?? {}) as { action: string; mode?: Mode }
      if (!['review', 'speed', 'practice'].includes(action) || (mode !== undefined && !modes.includes(mode)))
        return '操作或难度无效。'
      return service.tool(action, mode, exec.signal)
    },
  })
  service.hasTools = true
  ctx.effect(() => () => {
    service.hasTools = false
    turns.clear()
  })
}

export function apply(ctx: Host) {
  const { home, name: profile } = ctx.profileContext
  const os = userInfo()
  const service = new SweepService(new Store(pluginDirectory(home, profile, os.username + '@' + os.homedir)))
  ctx.effect(() => () => service.close())
  ctx.inject(['llm', 'agentDefaultModel'], (scope) => {
    service.model = harnessModel(scope)
    scope.effect(() => () => {
      service.model = undefined
    })
  })
  ctx.inject(['tools'], (scope) => installTools(scope, service))
  ctx.connection.rpc.handle(CHANNEL, async (method, data, signal, peer) => {
    if (peer.principal.kind !== 'owner')
      return { ok: false, error: { code: 'forbidden', message: '仅限当前 DSH 所有者使用', details: {} } }
    try {
      return { ok: true, value: await service.request(method, data, signal) }
    } catch (error) {
      return {
        ok: false,
        error: {
          code: 'minesweeper/error',
          details: {},
          message:
            error instanceof InputError ? error.message : '操作失败，请检查数据目录权限和磁盘空间后重试。',
        },
      }
    }
  })
}
