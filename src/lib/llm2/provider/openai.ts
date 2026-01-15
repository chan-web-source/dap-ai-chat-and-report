import type * as T from '../types'

import { OpenAI } from 'openai'
import { callTool } from './utils'
import fs from 'fs'

type OpenAIToolCall = {
  id?: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

function getClient(missionId: string | undefined) {
  missionId = missionId || ''
  return new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    organization: process.env.OPENAI_ORG_ID || ''
  })
}

export async function chat(req: T.ChatRequest, ctx: T.ChatContext) {
  const openai = getClient(req.missionId)
  // 生成 map  key=handlerId, value=toolDefine
  const tools = ctx.tools.map((tool) => tool.define!)
  // console.log('emit tools:', JSON.stringify(tools, null, 2))
  const toolChoice = tools.length > 0 ? 'auto' : undefined
  const getResponseFormatArg = () => {
    if (req.jsonSchema) {
      return {
        type: 'json_schema' as const,
        json_schema: req.jsonSchema
      }
    }
    if (req.json) {
      return { type: 'json_object' as const }
    }
    return undefined
  }
  const responseFormat = getResponseFormatArg()
  const fileIds: string[] = []
  if (req.files && req.files.length > 0) {
    console.log('[llm2] openai upload tmp filees:', req.files.length)
    const tasks = req.files.map((file) => {
      console.log('[llm2] openai upload tmp file:', file.name, file.path)
      return {
        name: file.name,
        path: file.path,
        upload: openai.files.create({
          file: fs.createReadStream(file.path),
          purpose: 'assistants'
        })
      }
    })
    for (const task of tasks) {
      const res = await task.upload
      fileIds.push(res.id)
      console.log('[llm2] openai tmp file uploaded:', res.id, task.name)
    }
  }
  ctx.datas.fileIds = fileIds

  const finalMsg = ctx.messages ? [...ctx.messages] : []
  if (fileIds.length > 0) {
    // 如果有要上傳檔案
    // 插入在 user message 之前
    const fileMessages = fileIds.map((id) => {
      return { type: 'file' as const, file: { file_id: id } }
    })
    let inserted = false
    for (let i = finalMsg.length - 1; i >= 0; i--) {
      if (finalMsg[i].role === 'user') {
        // 在 user message 前插入檔案訊息
        inserted = true
        finalMsg.splice(i, 0, ...fileMessages)
        break
      }
    }
    if (!inserted) {
      // 如果沒有 user message，則插入在最後面
      finalMsg.push(...fileMessages)
    }
  }

  // console.log('DEV tools:', JSON.stringify(tools))

  const moduleOptions = {
    model: ctx.modelOptions.model || 'gpt-4o',

    max_tokens: ctx.modelOptions.max_tokens,
    temperature: ctx.modelOptions.temperature,
    top_p: ctx.modelOptions.top_p
  }

  ctx.emit('call', {
    moduleOptions
  })
  const stream = await openai.chat.completions.create({
    messages: ctx.messages,
    ...moduleOptions,
    stream: true,
    tools,
    tool_choice: toolChoice,
    response_format: responseFormat,
    stop: req.stop
  })
  const collect = {
    tool_calls: [] as OpenAIToolCall[]
  }
  for await (const chunk of stream) {
    const ch = chunk.choices[0]
    if (ch?.delta) {
      if (ch.delta.content) {
        // 只 emit 最終結果
        ctx.emit('text', { text: ch.delta.content || '' })
      }
      if ('tool_calls' in ch.delta) {
        for (const toolCall of ch.delta.tool_calls || []) {
          const { index, id } = toolCall
          const argStr = toolCall.function.arguments
          if (id) {
            collect.tool_calls[index] = toolCall as OpenAIToolCall
          }
          // console.log('argStr:', argStr)
          if (argStr) {
            collect.tool_calls[index].function.arguments += argStr
          }
        }
      }
    }
  }
  if (collect.tool_calls.length > 0) {
    ctx.emit('tool_calls', { tool_calls: collect.tool_calls })
  }
  ctx.emit('end', {})
}

export async function handleFunctionCall(ctx: T.ChatContext, toolCalls: any[]): Promise<any> {
  const toolCallMessages = [] as any[]
  toolCallMessages.push({
    role: 'assistant',
    tool_calls: toolCalls
  })
  // ctx.messages.push({
  //   role: 'assistant',
  //   tool_calls: toolCalls
  // })
  const calls = toolCalls.map((call) => {
    const toolCall: T.ToolCall = {
      name: call.function.name,
      parameters: JSON.parse(call.function.arguments)
    }
    const id = ctx.toolMap.get(toolCall.name) || toolCall.name

    console.log('toolCall:', toolCall)
    return {
      id: call.id,
      name: call.function.name,
      promise: callTool(id, toolCall, ctx)
    }
  })
  for (const call of calls) {
    const res = await call.promise.catch((err) => {
      console.error('Tool call error:', err)
      return {
        results: null,
        content: `${err.message || 'tool 調用失敗'}`
      }
    })
    console.log('emit tool_results')
    ctx.emit('tool_results', {
      id: call.id,
      name: call.name,
      tool_name: call.name,
      data: res.results,
      content: res.content
    })
    // console.log('tool call result:', res.content)
    toolCallMessages.push({
      role: 'tool',
      tool_call_id: call.id,
      content: res.content || ''
    })
  }
  ctx.emit('tools_messages', {
    messages: toolCallMessages
  })
  ctx.messages.push(...toolCallMessages)
}

export async function beforeEnd(ctx: T.ChatContext): Promise<void> {
  const openai = getClient(ctx.missionId)
  // 處理臨時上傳的檔案
  if (Array.isArray(ctx.datas.fileIds)) {
    const fileIds = ctx.datas.fileIds || []
    for (const fileId of fileIds) {
      await openai.files.delete(fileId).catch((err) => {
        console.error('[llm2] clear tmp file failed.', err)
      })
    }
  }
}
