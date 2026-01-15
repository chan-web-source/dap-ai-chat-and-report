import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import _shuffle from 'lodash/shuffle'
import _chunk from 'lodash/chunk'
import llm2 from '@/lib/analyze/llm2'

import { getProducts } from './_products'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'list_products',
      description:
        '針對產品的介紹，提供基本的產品列表，可以實現簡單的分頁功能，每一頁有1~10個產品。',
      parameters: {
        type: 'object',
        properties: {
          page: {
            type: 'integer',
            description: '頁碼，從1開始，默認為1',
            default: 1
          }
        },
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params: Record<string, any>) => {
  const products = await getProducts().map((p) => {
    return {
      產品名稱: p.name,
      品項: p.categories,
      url: p.url,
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
  const page = params.page || 1
  const pageSize = 10 // 每頁顯示的產品數量
  const startIndex = (page - 1) * pageSize
  const endIndex = startIndex + pageSize
  const pageItems = products.slice(startIndex, endIndex)
  const totalPages = Math.ceil(products.length / pageSize)

  return {
    results: {
      products: pageItems
    },
    content: `產品資訊 - 第${page}頁：\n ${JSON.stringify(
      pageItems
    )}\n\n全部共有 ${totalPages} 頁，每頁 ${pageSize} 個產品。`
  }
}
