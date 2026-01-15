import type * as T from '../types'
import * as tools from '../tools'

export function callTool(handlerId: string, req: T.ToolCall, ctx: T.ChatContext) {
  return tools.callTool(handlerId, req.parameters, ctx)
}
export function toolExists(toolId: string): boolean {
  return tools.toolExists(toolId)
}
