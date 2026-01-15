import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import _shuffle from 'lodash/shuffle'
import _chunk from 'lodash/chunk'
import llm2 from '@/lib/analyze/llm2'

import { getLocations } from './_locatoins'

import { getAgentInfo } from './_config'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'sales_location',
      description: '提供銷售地點資訊，可以回傳有銷售物品的地點。',
      parameters: {
        type: 'object',
        properties: {
          queryTime: {
            type: 'string',
            description:
              '如果用戶有提及要現在去，或是要什麼時候去，請填寫時間。格式為 YYYY-MM-DD HH:mm:ss，若沒有提及則可以不填。'
          },
          // 使用者的需求
          request: {
            type: 'string',
            description: '用戶提出的要求，例如「用戶位置、想查詢的位置、etc .」等等。'
          }
        },
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params, ctx) => {
  const agentId = ctx.datas.agentId || 'kissme/main'
  const locations = (await getLocations()).map((p) => {
    return {
      門市名稱: p.name,
      地址: p.address,
      開店時間: p.openingHours
    }
  })
  console.log('查詢銷售地點:', {
    time: params.queryTime || '(未提供)',
    request: params.request || '(未提供)'
  })

  type Location = (typeof locations)[number]

  const aSettings = await getAgentInfo(agentId).then((info) => info.settings || {})
  const modelOpts = {
    model: aSettings['kissme/tool/model'] || 'gpt-4.1',
    max_tokens: aSettings['kissme/tool/max_tokens'] || undefined,
    temperature: aSettings['kissme/tool/temperature'] || 0.4,
    top_p: aSettings['kissme/tool/top_p'] || 0.6
  }

  if (!params.request && !params.queryTime) {
    const locations = await getLocations().then((locations) => {
      return locations.map((loc) => {
        return {
          city: loc.city,
          location: loc.location
        }
      })
    })

    const set = new Set<string>()
    for (const loc of locations) {
      set.add(`${loc.city}-${loc.location}`)
    }

    return {
      results: {},
      content: [
        `目前有 ${locations.length} 個銷售地點。`,
        '',
        '分布在以下位置：',
        JSON.stringify([...set.values()])
      ].join('\n')
    }
  }

  const generateRecommends = async (locations: Array<Location>, i: number) => {
    const mLocations = locations.map((p, i) => {
      return {
        id: i + 1,
        門市名稱: p['門市名稱'],
        地址: p['地址'],
        開店時間: p['開店時間']
      }
    })
    const mLocationMap = new Map<number, Location>()
    for (const loc of mLocations) {
      mLocationMap.set(loc.id, locations[loc.id - 1])
    }
    const reqSection = params.request ? `需求條件：${params.request}` : ''
    const timeSection = params.queryTime ? `必須要該時間有開門：${params.queryTime}` : ''
    const noCondition = !reqSection && !timeSection
    if (noCondition) {
      return []
    }
    const res = await llm2.chatCompletion({
      provider: 'openai',
      messages: [
        {
          role: 'user',
          content: [
            '',
            '以下會列出要查詢的方式：',
            '"""',
            reqSection,
            timeSection,
            '"""',
            '',
            `這邊是銷售位置列表：${JSON.stringify(mLocations)}`,
            '',
            '回應規則：',
            '- 回傳符合條件的地點 ID 列表。',
            '- 如果沒有符合條件的地點，請回應空列表。',
            '- 回應請使用JSON格式',
            '',
            '回應格式： { "location_ids": ["id1", "id2"] }'
          ].join('\n')
        }
      ],
      modelOptions: modelOpts,
      json: true,
      tools: []
    })
    console.log(`kissme locations #${i}`, res.output)
    const resObj = tryParseJSON(res.output)
    if (!resObj || !Array.isArray(resObj.location_ids)) {
      return []
    }
    return resObj.location_ids
      .map((id) => {
        const loc = mLocationMap.get(parseInt(id))
        return loc!
      })
      .filter((d) => d)
  }
  const groupSize = 25 // 每組最多N個地點
  // const maxCount = 20 // 最多生成N組推薦
  const maxConcurrent = 3 // 最多同時處理N組

  // 生成 25 * N 組
  const cLocations = _chunk(_shuffle(locations), groupSize)

  const groups = _chunk(cLocations, maxConcurrent)

  const recommendResults: Array<Location> = []
  for (const group of groups) {
    const promises = group.map((locations, i) => {
      return generateRecommends(locations, i)
    })
    const results = await Promise.all(promises)
    recommendResults.push(...results.flat())
  }

  // 過濾掉不在產品列表中的產品
  // 過濾掉重複的產品名稱
  if (recommendResults.length === 0) {
    return {
      results: {},
      content: '沒有找到適合的銷售地點。'
    }
  }
  return {
    results: {},
    content: `符合條件的銷售地點：\n${JSON.stringify(recommendResults)}`
  }
}

function tryParseJSON(str: string): Record<string, any> | null {
  try {
    return JSON.parse(str)
  } catch (e) {
    return null
  }
}
