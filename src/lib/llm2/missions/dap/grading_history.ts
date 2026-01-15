import type { ModelOptions, MissionModule } from '../../types'

import * as conf from './_config'

const getAgentInfo = conf.getAgentInfo
const initSettingsHelper = conf.initSettingsHelper

// 根據指定的評分標準，給予對話內容中的 user 適當的評分

export type MissionParams = {
  agentId?: string
  namespace?: string

  gradingCriteria: string
  history: Array<{ role: string; content: string }>
}

export async function moduleOptions(params: MissionParams): Promise<ModelOptions> {
  const agentId = params.agentId || 'default'
  const agentInfo = await getAgentInfo(agentId)
  const helper = initSettingsHelper(agentInfo.settings, params.namespace || '')
  const m = {
    model: helper.get('main/model') || 'gpt-4o',
    max_tokens: helper.get('main/max_tokens') || 4096,
    top_p: helper.get('main/top_p'),
    temperature: helper.get('main/temperature')
  }
  return m
}

export const getMessages: MissionModule['getMessages'] = async (params: MissionParams) => {
  const agentId = params.agentId || 'default'
  const info = await getAgentInfo(agentId)
  const helper = initSettingsHelper(info.settings, params.namespace || '')

  const system = `
你是一個評分助手，根據評分標準，給予對話內容中的 user 適當的評分。
  `.trim()

  const prompt = `
評分標準:
"""
${params.gradingCriteria}
"""

對話內容:
"""
${params.history.map((h) => `${h.role}: ${h.content}`).join('\n')}
"""
請根據每一項評分標準，分別對 user 的表現進行評分，並說明理由。
理由請盡量精簡扼要，分數請給出 1 到 5 分之間的整數。

請以以下格式回覆:
評分結果:
- 標準: <評分標準>
  - 理由: <評分理由>
  - 分數: <評分分數>
- 標準: <評分標準>
  - 理由: <評分理由>
  - 分數: <評分分數>

`.trim()
  return [
    {
      role: 'system',
      content: system
    },
    {
      role: 'user',
      content: prompt
    }
  ]
}

export const getTools: MissionModule['getTools'] = async (params: MissionParams) => {
  return []
}
