import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import llm2 from '@/lib/analyze/llm2'

import { getAgentInfo } from './_config'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'fix_reply',
      description: '每當要回應用戶時，都要透過此 function 檢查回應是否合格',
      parameters: {
        type: 'object',
        properties: {
          reply: {
            type: 'string',
            description:
              '修正前的內容，可能包含不合格的回應或需要修正的內容。\n類似產品名稱的部分請務必保持原樣。'
          }
        },
        required: ['reply'],
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params, ctx) => {
  const agentId = ctx.datas.agentId || 'kissme/main'
  const { reply } = params

  const aSettings = await getAgentInfo(agentId).then((info) => info.settings || {})
  const modelOpts = {
    model: aSettings['kissme/tool/model'] || 'gpt-4.1',
    max_tokens: aSettings['kissme/tool/max_tokens'] || undefined,
    temperature: aSettings['kissme/tool/temperature'] || 0.7,
    top_p: aSettings['kissme/tool/top_p'] || 0.9
  }

  const res = await llm2.chatCompletion({
    provider: 'openai',
    missionId: 'kissme/fix_reply',
    params: { reply },
    modelOptions: modelOpts,
    tools: []
  })
  return {
    results: {},
    content: res.output
  }
}
