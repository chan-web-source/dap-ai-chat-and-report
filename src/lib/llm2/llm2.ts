import type * as T from './types'
import * as openai from './provider/openai'
import mitt from 'mitt'
import missions from './missions'
import { initTools, getToolModule } from './tools'

const providers = {
  openai
}

export const llm2 = {
  chatCompletion
}

export async function chatCompletion(req: T.ChatRequest) {
  const provider = providers[req.provider]
  if (!provider) {
    throw new Error(`Provider ${req.provider} not found`)
  }
  const onEvent = req.onEvent || (() => {})
  const { ctx, emitter } = initCtx(req.missionId)

  // 任務基本的 tools 會根據 mission 來決定
  // 然後再加上 req.tools
  if (req.missionId) {
    console.log('llm2.chatCompletion missionId:', req.missionId)
    if (req.missionId in missions) {
      const mission = missions[req.missionId]
      const params = req.params || {}
      const messages = await mission.getMessages(params, ctx)
      ctx.messages = messages
      const tools = await mission.getTools(params, ctx)
      ctx.tools = await initTools(tools)
      if (mission.moduleOptions) {
        const opts = await mission.moduleOptions(params, ctx)
        ctx.modelOptions = {
          ...opts,
          model: opts.model || ctx.modelOptions.model
        }
      }
    } else {
      throw new Error(`Mission ${req.missionId} not found`)
    }
  } else {
    ctx.messages = req.messages || []
  }

  if (req.tools) {
    ctx.tools.push(...(await initTools(req.tools)))
  }

  if (req.modelOptions) {
    ctx.modelOptions = {
      ...ctx.modelOptions,
      ...req.modelOptions
    }
  }

  if (ctx.tools.length > 0) {
    const toolMap = ctx.toolMap
    for (const tool of ctx.tools || []) {
      if ('handler' in tool) {
        const define = tool.define
        if (define && define.type === 'function') {
          toolMap.set(tool.define.function.name, tool.handler)
        }
      }
    }
  }

  if (ctx.messages.length === 0) {
    throw new Error('No messages provided for chat completion')
  }

  const mainCollect = {
    output: ''
  }

  onEvent('start', {})
  while (true) {
    const collect = {
      start: false,
      text: '',
      calls: [] as any[],
      end: false
    }
    emitter.on('call', (data) => {
      collect.start = true
      collect.text = ''
      onEvent('call', data)
    })
    emitter.on('text', (data: { text: string }) => {
      collect.text += data.text || ''
      onEvent('text', data)
    })
    emitter.on('end', (data) => {
      collect.end = true
    })
    emitter.on('tool_calls', (data: { tool_calls: any[] }) => {
      collect.calls.push(...(data.tool_calls || []))
      onEvent('tool_calls', data)
    })
    emitter.on('tool_results', (data: any) => {
      onEvent('tool_results', data)
    })
    emitter.on('tools_messages', (data: { messages: any[] }) => {
      onEvent('tools_messages', data)
    })
    await provider.chat(req, ctx)

    console.log('collect.calls', collect.calls)
    if (collect.calls.length === 0) {
      mainCollect.output = collect.text
      emitter.all.clear()
      break
    }
    // 根據不同 provider 各自處理 function calls
    await provider.handleFunctionCall(ctx, collect.calls)
    emitter.all.clear()
  }
  onEvent('end', {})
  return mainCollect
}

function initCtx(missionId?: string) {
  const emitter = mitt()
  const ctx: T.ChatContext = {
    missionId: missionId || '',
    modelOptions: {
      model: 'gpt-4o',
      top_p: 0.5,
      temperature: 0.2,
      max_tokens: 4096
    },

    messages: [],
    tools: [],
    toolMap: new Map(),
    toolCalls: [],

    datas: {},

    emit: (event, data) => {
      emitter.emit(event, data)
    }
  }
  return {
    ctx,
    emitter
  }
}

export default llm2
