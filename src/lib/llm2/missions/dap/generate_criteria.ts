import type { ModelOptions, MissionModule } from '../../types'

import * as conf from './_config'

const getAgentInfo = conf.getAgentInfo
const initSettingsHelper = conf.initSettingsHelper

// 根據 reference 和 instruction 產生角色設定

export type MissionParams = {
  agentId?: string
  namespace?: string

  instructions?: string
  reference?: string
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
你是一個評分標準生成器，根據使用者提供的指示和參考資料，幫助使用者創建一個詳細完整的評分規則。
每個標準的分級為 1 到 5 分，5 分為最高分。
完整的評分規則包含:
- 評分標準名稱
- 評分標準描述
- 評分範例
  `.trim()

  const prompt = `
參考資料:
"""
${params.reference || '無'}
"""

${params.instructions}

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
