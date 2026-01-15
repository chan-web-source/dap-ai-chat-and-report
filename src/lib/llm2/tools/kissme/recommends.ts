import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import _shuffle from 'lodash/shuffle'
import _chunk from 'lodash/chunk'
import llm2 from '@/lib/analyze/llm2'

import { getProducts } from './_products'

import { getAgentInfo } from './_config'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'recommends',
      description: '根據用戶的狀況提供護膚建議和產品推薦，使用前必須先查詢天氣和詢問膚況。',
      parameters: {
        type: 'object',
        properties: {
          weatherDesc: {
            type: 'string',
            description: '當地天氣描述，可能包含濕度、溫度等資訊。'
          },
          MinT: {
            type: 'number',
            description: '當地最低溫度，單位為攝氏度。'
          },
          MaxT: {
            type: 'number',
            description: '當地最高溫度，單位為攝氏度。'
          },
          PoP: {
            type: 'number',
            description: '降雨機率，範圍從0到100，表示百分比。'
          },
          skinCondition: {
            type: 'string',
            description: '用戶膚質，僅可為：油肌、混合肌、敏感肌、乾肌，或留空表示未提供。',
            enum: ['油肌', '混合肌', '敏感肌', '乾肌', '']
          },
          context: {
            type: 'string',
            description: '額外的上下文描述，可能包含用戶的生活習慣、位址等等在對話中獲得的資訊。'
          },
          // 使用者的需求
          request: {
            type: 'string',
            description: '用戶提出的需求，例如「保濕」、「控油」、「舒緩」、「保濕」等。'
          }
        },
        required: ['weatherDesc', 'skinCondition', 'context'],
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params, ctx) => {
  const agentId = ctx.datas.agentId || 'kissme/main'
  const products = await getProducts({
    maxT: params.MaxT,
    minT: params.MinT,
    pop: params.PoP,
    skinCondition: params.skinCondition
  }).map((p) => {
    return {
      產品名稱: p.name,
      品項: p.categories,
      關鍵字: p.keywords,
      成分: p.ingredients,
      url: p.url,
      產品描述: p.description,
      推薦說法: p.salesPitch,
      '適合濕度(上限)': p.popMax,
      '適合濕度(下限)': p.popMin,
      '適合溫度(上限)': p.maxT,
      '適合溫度(下限)': p.minT,
      適合膚質: p.skinType,
      適合膚況: p.skinState
    }
  })
  console.log('用戶需求:', params.request || '(未提供)')
  console.log('推薦產品數量:', products.length)

  type Product = (typeof products)[number]

  const aSettings = await getAgentInfo(agentId).then((info) => info.settings || {})
  const modelOpts = {
    model: aSettings['kissme/tool/model'] || 'gpt-4.1',
    max_tokens: aSettings['kissme/tool/max_tokens'] || undefined,
    temperature: aSettings['kissme/tool/temperature'] || 0.4,
    top_p: aSettings['kissme/tool/top_p'] || 0.6
  }

  const generateRecommends = async (products: Array<Product>, i: number) => {
    const res = await llm2.chatCompletion({
      provider: 'openai',
      messages: [
        {
          role: 'system',
          content: '你是一個護膚專家，根據當地天氣和用戶狀況提供護膚建議。'
        },
        {
          role: 'user',
          content:
            '' +
            '以下是我的情況：\n' +
            `互動資訊：${JSON.stringify({ context: params.context })}\n` +
            `當地天氣：${JSON.stringify({
              weatherDesc: params.weatherDesc,
              MinT: params.MinT,
              MaxT: params.MaxT,
              PoP: params.PoP
            })}\n\n` +
            `我的膚質：${params.skinCondition || '未提供'}\n\n` +
            '用戶需求：' +
            (params.request || '(未提供)') +
            '\n\n' +
            `這邊是產品列表：${JSON.stringify(products)}\n\n` +
            '回應規則：\n' +
            '- 推薦0~3個產品，然後附帶上簡短原因。\n' +
            '- 名稱必須完全相同\n' +
            '- 如果都不適合也請按照格式回應，然後回答原因。\n' +
            '- 回應請使用JSON格式\n' +
            '回應格式： { "reason": "簡短原因", "recommends": ["產品名1", "產品名2"] }'
        }
      ],
      modelOptions: modelOpts,
      json: true,
      tools: []
    })
    console.log(`kissme recommends #${i}`, res.output)
    return res.output
  }
  const groupSize = 7 // 每組最多N個產品
  const maxCount = 4 // 最多生成N組推薦
  const mProducts = _chunk(_shuffle(products), groupSize)
  const promises = mProducts.slice(0, maxCount).map((products, i) => {
    return generateRecommends(products, i).then((output) => {
      return tryParseJSON(output) as { recommends: string[]; reason: string } | null
    })
  })

  const fProductNames = new Map<string, Product>()
  const shortName = (name: string) => {
    return name.replace(/\s+/g, '').toLowerCase()
  }
  for (const product of products) {
    fProductNames.set(shortName(product['產品名稱']), product)
  }
  const existProducts = new Set()

  // 過濾掉不在產品列表中的產品
  // 過濾掉重複的產品名稱
  const recommendResults = (await Promise.all(promises))
    .filter((d) => d)
    .flatMap((data) => {
      return data.recommends
    })
    .map((prodName) => {
      return fProductNames.get(shortName(prodName))
    })
    .filter((prod) => {
      if (!prod) {
        return false
      }
      const name = prod['產品名稱'].replace(/\s+/g, '').toLowerCase()
      // 過濾掉重複的產品名稱
      if (existProducts.has(name)) {
        return false
      }
      existProducts.add(name)
      return true
    })

  const results = {
    recommends: recommendResults,
    reason: ''
  }

  if (recommendResults.length === 0) {
    return {
      results,
      content: '沒有找到適合的產品推薦，請依據使用者的內容反過來詢問更詳細的條件。'
    }
  }

  const res = await llm2.chatCompletion({
    provider: 'openai',
    messages: [
      {
        role: 'system',
        content:
          '你是一位專業的護膚顧問。以下是多組根據天氣、膚質與產品資料產生的推薦結果，請你綜合這些資訊，進行合併與篩選，挑選出最適合用戶的1~3項產品，並說明推薦原因。'
      },
      {
        role: 'user',
        content:
          '\n\n' +
          `相關產品資訊：${JSON.stringify(recommendResults)}\n\n` +
          `我的情況：${JSON.stringify({ context: params.context })}\n\n` +
          `當地天氣：${JSON.stringify({
            weatherDesc: params.weatherDesc,
            MinT: params.MinT,
            MaxT: params.MaxT,
            PoP: params.PoP
          })}` +
          '用戶需求：' +
          (params.request || '(未提供)') +
          '\n\n' +
          '請遵循以下規則：\n' +
          '- 綜合所有推薦結果，避免重複，挑選最適合的2~4項產品。\n' +
          '- 說明為什麼這些產品最適合用戶目前的情況。\n' +
          '- 回應請使用JSON格式，格式如下： { "reason": "推薦原因", "recommends": ["產品1 名稱", "產品2 名稱"], "urls": ["產品1 url", "產品2 url"] }\n' +
          '\n' +
          '請根據上述資訊，給出最終的產品推薦與說明。'
      }
    ],
    modelOptions: modelOpts,
    json: true,
    tools: []
  })
  console.log('final recommends:', res.output)
  const finalResults = tryParseJSON(res.output)
  results.recommends = finalResults?.recommends || []
  results.reason = finalResults?.reason || '沒有提供推薦原因。'
  return {
    results,
    content: res.output
  }
}

function tryParseJSON(str: string): Record<string, any> | null {
  try {
    return JSON.parse(str)
  } catch (e) {
    return null
  }
}
