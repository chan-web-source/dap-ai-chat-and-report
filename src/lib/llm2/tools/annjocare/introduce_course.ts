import type * as T from '../../types'
import _trimEnd from 'lodash/trimEnd'
import _shuffle from 'lodash/shuffle'
import _chunk from 'lodash/chunk'
import llm2 from '@/lib/analyze/llm2'

import { getCourseInfo } from './_datas'

// 這是一個 llm 的 tool
// 其中 call 函數會被 llm 調用

export function getDefine() {
  return {
    type: 'function' as const,
    function: {
      name: 'introduce_course',
      description:
        '當用戶只是要問大概的課程情況，或是想要知道目錄時可以使用此工具，此工具將返回課程的目錄和章節標題等資訊。',
      parameters: {
        type: 'object',
        properties: {},
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params: Record<string, any>) => {
  const info = await getCourseInfo()
  const courses = info.datas

  const resultsText = courses.map((c) => {
    return {
      目次: c['目次'],
      章節標題: c['章節標題']
    }
  })

  return {
    results: {
      courses: resultsText
    },
    content: ['', '資料如下：', JSON.stringify(resultsText)].join('\n')
  }
}
