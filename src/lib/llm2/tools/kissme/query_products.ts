import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import _shuffle from 'lodash/shuffle'
import _chunk from 'lodash/chunk'
import _uniqBy from 'lodash/uniqBy'
import llm2 from '@/lib/analyze/llm2'

import { singleLine } from '@/lib/analyze/llm2/utils'

import { getProducts } from './_products'

import { getAgentInfo } from './_config'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'query_products',
      description: '根據使用者提供的條件尋找相關的產品。',
      parameters: {
        type: 'object',
        properties: {
          name: {
            type: 'string',
            description:
              '提及的產品名稱，可能是 user 或 ai 直接提及的產品名稱，比如 XXX面膜、XXX柔膚水等。'
          },
          condition: {
            type: 'string',
            description:
              '用戶提供的產品查詢條件，例如「面膜」、「柔膚水」等等分類或是，有關產品的描述。'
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
  const products = await getProducts().map((p) => {
    return {
      產品名稱: p.name,
      品項: p.categories,
      成分: p.ingredients,
      網址: p.url,
      關鍵字: p.keywords,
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
  type Product = (typeof products)[number]

  const aSettings = await getAgentInfo(agentId).then((info) => info.settings || {})
  const modelOpts = {
    model: aSettings['kissme/tool/model'] || 'gpt-4.1',
    max_tokens: aSettings['kissme/tool/max_tokens'] || undefined,
    temperature: aSettings['kissme/tool/temperature'] || 0.2,
    top_p: aSettings['kissme/tool/top_p'] || 0.5
  }

  // 根據名字尋找
  const findProducts = async (products: Array<Product>, i: number) => {
    const prodNames = products.map((item, i) => {
      return { id: i, name: item['產品名稱'], keywords: item['關鍵字'], ingredients: item['主要成分'] }
    })
    const res = await llm2.chatCompletion({
      provider: 'openai',
      messages: [
        {
          role: 'system',
          content: '你是一個搜尋機器人，根據產品名稱在產品列表中搜尋相關產品。'
        },
        {
          role: 'user',
          content:
            '' +
            `此處是所有的產品的列表： ${JSON.stringify(prodNames)}` +
            '\n\n' +
            '尋找的條件：\n' +
            `  主要條件：${singleLine(params.condition || '')}` +
            `  類似名稱：${singleLine(params.name || '')}` +
            '\n\n' +
            '請幫我從產品列表中找出符合條件的產品，並且回傳產品的 id。\n' +
            '\n\n' +
            '回應規則：\n' +
            '- 回傳時必須回傳產品列表中的相同的 id。\n' +
            '- 回應使用JSON格式\n' +
            '回應格式： { "items": ["產品id", "產品id"] }'
        }
      ],
      modelOptions: modelOpts,
      json: true
    })
    const obj = JSON.parse(res.output.trim() || 'null')
    // 根據指定的 id 找到產品的原始資料
    if (obj && Array.isArray(obj.items)) {
      const list = obj.items as string[]
      const items = list
        .map((id) => {
          return products[parseInt(id)]
        })
        .filter((d) => d)
      return items
    }
    return []
  }
  const groupSize = 20 // 每組最多N個產品
  const maxCount = 5 // 最多生成N組推薦
  const mProducts = _chunk(_shuffle(products), groupSize) // 將產品隨機分組，每組最多groupSize個產品
  const promises = mProducts.slice(0, maxCount).map((products, i) => {
    return findProducts(products, i)
  })
  const foundProducts = (await Promise.all(promises)).flat()
  const results = _uniqBy(foundProducts, (item) => item['產品名稱']) // 去除重複的產品

  if (results.length === 0) {
    return {
      results,
      content: '沒有找到符合條件的產品，請依據使用者的內容反過來詢問更詳細的條件。'
    }
  }

  const finalItems = results.slice(0, 7) // 最多返回7個產品

  return {
    results: {
      products: finalItems
    },
    content: [
      `相關產品資訊： ${JSON.stringify(finalItems)}`,
      '',
      '以上是相關的產品資訊，請務必在回答時正確描述產品名稱和資訊。'
    ].join('\n')
  }
}
