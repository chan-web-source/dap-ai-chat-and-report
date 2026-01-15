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
      name: 'get_course_info',
      description:
        '提供用戶要找的課程資訊，根據用戶的描述或是要尋找的條件，返回符合條件的課程資訊。',
      parameters: {
        type: 'object',
        properties: {
          ask: {
            type: 'string',
            description: '用戶要找的課程的描述或是要尋找的條件，例如：第一章的課程名稱、第一章跟第二章的差別是什麼等等......'
          }
        },
        additionalProperties: false
      }
    },
    strict: true
  }
}

export const call: T.ToolModule['call'] = async (params: Record<string, any>) => {
  const info = await getCourseInfo()
  const courses = info.datas
  type Course = (typeof info.datas)[0]

  const chunkSize = 5 // 每次檢查的課程數量

  // 根據名字尋找
  const findCourses = async (courses: Array<Course>, i: number) => {
    const courseInfos = courses.map((item, i) => {
      return { id: i, 目次: item['目次'], 章節標題: item['章節標題'], 章節摘要: item['摘要'] }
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
          content: [
            `此處是部分的章節列表： ${JSON.stringify(courseInfos)}`,
            '',
            '尋找的條件：',
            `  ${params.ask || ''}`,
            '',
            '請幫我從列表中找出符合條件的章節，並且回傳其 id。',
            '',
            '回應規則：',
            '- 回傳時必須回傳列表中的相同的 id。',
            '- 回應使用JSON格式',
            '- 如果沒有符合條件的章節，items 請回傳空列表。',
            '',
            '回應格式： { "items": [章節id", 章節id] }'
          ].join('\n')
        }
      ],
      modelOptions: {
        model: 'gpt-4o',
        temperature: 0.2,
        top_p: 0.5
      },
      jsonSchema: {
        name: 'course_ids',
        description: '符合條件的課程 id 列表',
        schema: {
          type: 'object',
          properties: {
            items: {
              type: 'array',
              items: { type: 'number' }
            }
          },
          required: ['items'],
          additionalProperties: false
        },
        strict: true
      }
    })

    const obj = JSON.parse(res.output.trim() || 'null')
    if (!obj || !Array.isArray(obj.items)) {
      console.error('[annjocare] get_course_info 無法解析回應，請檢查回應格式是否正確。', {
        output: res.output
      })
      return []
    }
    const items = obj.items as number[]
    const foundCourses = items.map((id) => {
      return courses[id]
    })
    return foundCourses
  }

  const foundCourses = (
    await Promise.all(
      _chunk(courses, chunkSize).map((cCourses, i) => {
        return findCourses(cCourses, i)
      })
    )
  )
    .flat()
    .slice(0, 8)

  const resultsText = foundCourses.map((c) => {
    return {
      目次: c['目次'],
      章節標題: c['章節標題'],
      學習知識點: c['學習知識點'],
      章節目標: c['章節目標'],
      章節摘要: _trimEnd(c['摘要'], '。')
    }
  })

  return {
    results: {
      courses: foundCourses
    },
    content: [
      `找到 ${foundCourses.length} 筆資料符合條件：`,
      '',
      '資料如下：',
      JSON.stringify(resultsText)
    ].join('\n')
  }
}
