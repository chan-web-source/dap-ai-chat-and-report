import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import { queryRecentWeatherString } from '@/lib/weather/govtw-weather'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'query_weather',
      description:
        '當需要查詢台灣的天氣時可以使用此 function，根據提供的地點，查詢天氣和濕度溫度等資訊。',
      parameters: {
        type: 'object',
        properties: {
          location: {
            type: 'string',
            description: '必須提供地點名稱，例如「台北市」或「高雄市」等。'
          }
        },
        required: ['location'],
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params, ctx) => {
  const { location } = params
  // 檢查地點是否有效
  if (!location || typeof location !== 'string') {
    return {
      results: null,
      content: '缺少地點參數，請先詢問用戶提供地點名稱。'
    }
  }
  const res = await queryRecentWeatherString(location).catch((err) => {
    return {
      error: err.message
    }
  })

  if ('error' in res) {
    return {
      results: null,
      content: `查詢失敗，錯誤訊息: ${res.error}`
    }
  }

  // 查詢天氣預報
  const texts = res.items.map((item) => {
    let text = ''
    if (item.Wx) {
      text += `天氣: ${item.Wx}, `
    }
    if (item.MaxT) {
      text += `最高溫度: ${item.MaxT}°C, `
    }
    if (item.MinT) {
      text += `最低溫度: ${item.MinT}°C, `
    }
    if (item.CI) {
      text += `舒適度: ${item.CI}, `
    }
    if (item.PoP) {
      text += `降雨機率: ${item.PoP}, `
    }
    if (text) {
      // 如果確定有資料再最前面把時間加上去
      text = `從 ${item.time} 開始: ${text}`
    }
    return _trimEnd(text, ', ')
  })
  const now = new Date().toISOString()
  return {
    results: res,
    content: [
      '當前時間: ' + now,
      '',
      '近期的天氣狀況如下: ',
      texts.join('\n')
    ].join('\n')
  }
}
