import type { ModelOptions, MissionModule } from '../../types'

import * as conf from './_config'
import mustache from 'mustache'

const getAgentInfo = conf.getAgentInfo
const initSettingsHelper = conf.initSettingsHelper

type Helper = ReturnType<typeof initSettingsHelper>

type GradingItem = {
  criteria: string
  description: string
  example: string
}

export type MissionParams = {
  agentId?: string
  namespace?: string
  system?: string

  history?: any[]
  hint?: string
  context?: string

  // 表示是否啟用 基於評分實現的情緒系統
  gradingEmotion?: {
    enable: boolean
    namespace?: string
  }

  lang?: string
}

export async function moduleOptions(params: MissionParams): Promise<ModelOptions> {
  const agentId = params.agentId || 'default'
  const agentInfo = await getAgentInfo(agentId)
  const helper = initSettingsHelper(agentInfo.settings, params.namespace || '')
  const m = {
    model: helper.get('main/model') || 'gpt-4.1',
    max_tokens: helper.get('main/max_tokens') || 4096,
    top_p: helper.get('main/top_p'),
    temperature: helper.get('main/temperature')
  }
  return m
}

export const getMessages: MissionModule['getMessages'] = async (params: MissionParams) => {
  const agentId = params.agentId || 'default'
  console.log('[aicoach] new-chat ask agentId:', agentId)
  const info = await getAgentInfo(agentId)
  const helper = initSettingsHelper(info.settings, params.namespace || '')
  const lang = conf.getLangPrompt(params.lang || 'zh-TW')

  const gradingEmotion = getGradingEmotionState(info.settings, params)

  const roleName = helper.get('roleName')
  const roleDesc = helper.get('roleDescription')
  const roleDetails = helper.get('roleDetails')

  const emotionSection = createSectionIfExist(
    {},
    () => gradingEmotion.enable,
    () => {
      const gradingInfoItems = gradingEmotion.gradingInfo.items || []

      const pre = [
        '此外，這邊還有個評分規則：',
        '"""',
        gradingInfoItems
          .map((g) => {
            return [
              `評分準則：${g.criteria}`,
              `評分說明：${g.description}`,
              `評分範例：${g.example}`
            ]
          })
          .join('\n'),
        '"""',
        '',
        '請根據這些評分結果，調整你的回應內容，以符合所需的情緒表現。',
        '',
        gradingEmotion.instruction
          ? `詳細可以參考以下指示：\n"""\n${gradingEmotion.instruction}\n"""`
          : ''
      ].join('\n')
      return pre
    }
  )

  const sys = `
# 角色設定

## 你的角色名稱: ${roleName}

## 角色描述：
"""
${roleDesc}
"""

## 角色說話方式：
"""
${roleDetails}
"""

${emotionSection}

請在 user 準備好之後開始扮演角色，然後用符合角色設定的方式跟用戶打招呼。
`

  const history = params.history || []

  const hintSection = createSectionIfExist(
    { hint: params.hint },
    () => !!params.hint,
    () => '提示：{{hint}}\n\n'
  )

  const contextSection = createSectionIfExist(
    { context: params.context },
    () => !!params.context,
    () => '以下是當前對話中的額外資訊：{{context}}\n\n'
  )

  const langBasicSection = createSectionIfExist(
    lang,
    () => !!lang.basic,
    () => `\n${lang.basic}`
  )
  const langAgentSection = createSectionIfExist(
    lang,
    () => !!lang.agent,
    () => ` ${lang.agent}`
  )

  const msg = [
    {
      role: 'system',
      content: sys
    },
    {
      role: 'assistant',
      content: `好的，請在準備好之後之後告訴我。\n我會開始扮演 ${info.agent.name}${langAgentSection}。`
    },
    {
      role: 'user',
      content: [contextSection, hintSection, '請開始扮演角色，進行開場。', langBasicSection].join(
        '\n'
      )
    },
    ...history
  ]
  return msg
}

export const getTools: MissionModule['getTools'] = async (params: MissionParams) => {
  return []
}

function createSectionIfExist(params: any, fn: (params: any) => boolean, getText: () => string) {
  if (!fn(params)) {
    return ''
  }
  return getText()
}

function getGradingEmotionState(settings: any, params: MissionParams) {
  const gradingHelper = initSettingsHelper(settings, params.gradingEmotion?.namespace || 'grading')
  const gradingInfo: { items: GradingItem[] } = gradingHelper.get('uploads/grading_info')
  const instruction: string = gradingHelper.get('generate/emotion_instructions')
  const enabledGradingEmotion =
    params.gradingEmotion?.enable &&
    gradingHelper.get('generate/emotion_instructions') &&
    gradingInfo?.items?.length

  if (!enabledGradingEmotion) {
    return {
      enable: false
    }
  }
  return {
    enable: !!instruction,
    instruction,
    gradingInfo
  }
}
