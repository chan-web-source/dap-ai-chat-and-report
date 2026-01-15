import type * as T from '../../types'
import axios from 'axios'
import _trimEnd from 'lodash/trimEnd'
import _shuffle from 'lodash/shuffle'
import _chunk from 'lodash/chunk'
import llm2 from '@/lib/analyze/llm2'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'tour_guide',
      description: '可以針對當前位置和目的地，給出相應的導覽資訊。',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'string',
            description: '用戶當前位置，如果不知道，需要先詢問用戶。'
          },
          target: {
            type: 'string',
            description: '用戶想要前往的目的地，如果不知道，需要先詢問用戶。'
          }
        },
        required: ['location', 'target'],
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params: Record<string, any>) => {
  const { location, target } = params

  const res = await callTourApi(location, target).catch((err) => {
    console.error('Error calling tour API:', err, { params: { location, target } })
    return {
      output: '無法獲取導覽資訊，請稍後再試。'
    }
  })

  return {
    results: {},
    content: res.output
  }
}

async function callTourApi(location: string, target: string) {
  const res = await axios.post(
    'https://voiss-n8n.zeabur.app/webhook/c62baba5-7c75-4cb8-95cb-4fd8bac84d26',
    {
      place: location,
      target
    }
  )
  if (res.status !== 200) {
    throw new Error('無法獲取導覽資訊，請稍後再試。')
  }
  return {
    output: res.data?.output || ''
  }
}
