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
  roleName?: string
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

  const roleName = params.roleName || helper.get('roleName') || '<未命名角色>'

  const system = `
你是一個角色扮演生成器，根據使用者提供的指示和參考資料，幫助使用者創建一個詳細完整的角色設定。
  `.trim()

  const prompt = `
參考資料:
"""
${params.reference || '無'}
"""

${roleName ? '角色名稱: ' + roleName : ''}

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
