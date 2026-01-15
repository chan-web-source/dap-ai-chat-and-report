/* eslint-disable no-use-before-define */
export type ProviderName = 'openai'

type MaybePromise<T> = T | Promise<T>

export type ModelOptions = {
  model?: string // 模型名稱
  max_tokens?: number // 最大 token 數量
  top_p?: number // nucleus sampling 的 p 值
  temperature?: number
}

export type TextMessage = {
  role: 'system' | 'user' | 'assistant' // 角色
  content: string // 內容
}

export type ToolCallRequestMessage = {
  role: 'assistant' // 角色
  toolCalls: any[]
}

export type ToolCallResponseMessage = {
  role: 'tool' // 角色
  toolCallId?: string
  content: string // 工具回應內容
}

export type ChatMessage = {
  role: 'system' | 'user' | 'assistant' // 角色
  content: string
}

export type ToolDefine = {
  type: 'function'
  function: {
    name: string
    description?: string
    /**
     * 範例：
     * ```
     *  parameters: {
     *    type: 'object',
     *    properties: {
     *      location: { type: 'string' },
     *      date: { type: 'string' }
     *    },
     *    required: ['location', 'date']
     *  }
     * ```
     */
    parameters?: any // 參數定義，用 JSON Schema 格式
  }
}

export type ToolInfo = {
  handler: string
  name: string
  description?: string
}

export type ToolModule = {
  getDefine?: () => ToolDefine
  call?: (
    params: Record<string, any>,
    ctx: ChatContext
  ) => Promise<{ results: any; content: string }>
}

export type ToolHandle = {
  handler: string // 工具處理函數名稱
  define?: ToolDefine
}

export type ToolCall = {
  name: string // 工具名稱
  parameters: Record<string, any> // 參數
}

export type ChatRequest = {
  provider: ProviderName // 支援的平台
  missionId?: string // 任務 ID
  messages?: Array<ChatMessage>
  params?: Record<string, any> // 任務內部的參數
  modelOptions?: ModelOptions // 模型選項
  tools?: ToolInfo[] // 可用的工具定義
  stop?: string[]

  files?: Array<{ name: string; path: string }>

  json?: boolean // 是否返回 JSON 格式的結果
  jsonSchema?: any

  onEvent?: (ev: string, data: any) => void // 事件回調
}

/**
 * ctx 中的 message 和 toolCalls 的格式會隨著 provider 的不同而有所差異
 */
export type ChatContext = {
  missionId: string // 任務 ID
  modelOptions: {
    model?: string // 模型名稱
    max_tokens?: number // 最大 token 數量
    top_p?: number // nucleus sampling 的 p 值
    temperature?: number // 溫度
  }

  messages: Array<any>
  tools: ToolHandle[] // 可用的工具定義
  toolMap: Map<string, string> // name <=> handler 的映射 ( handler 是工具模組的名稱(如:kissme/query_weather)，name 是工具定義的名稱(如:query_weather) )
  toolCalls: any[] // 工具調用列表
  emit: (event: string, data: any) => void // 事件發射器

  /**
   * 用於存儲上下文數據
   * 比如 openai 上傳檔案會保存ID在此處以便後續使用
   */
  datas: Record<string, any>
}

export type MissionModule = {
  moduleOptions: (
    params: any,
    ctx: ChatContext
  ) => MaybePromise<{ model?: string; temperature?: number; top_p?: number; max_tokens?: number }>
  getMessages: (params: any, ctx: ChatContext) => MaybePromise<ChatMessage[]>
  getTools: (params: any, ctx: ChatContext) => MaybePromise<ToolInfo[]>
}

export namespace StreamEvents {
  export type Start = {
    type: 'start'
  }
  export type UpdateMessage = {
    type: 'update_message'
    content: string // 更新的內容
  }
}

export type LLMProvider = {
  name: ProviderName // 提供者名稱
  chat: (req: ChatRequest) => Promise<any> // 聊天請求方法
}
