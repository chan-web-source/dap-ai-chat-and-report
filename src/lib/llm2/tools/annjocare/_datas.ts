import * as newChat from '@/projects/aicoach/new-chat'

export async function getCourseInfo() {
  const item = await newChat.settings.getAgentSetting('annjocare', 'annjocare/course_info')
  return parseCourseInfoText(item?.data || '')
}

/**
 * 前端也有一個一樣的 function 記得兩邊要同步。
 * @param text
 * @returns
 */
function parseCourseInfoText(text: string) {
  const chapterSections = text.split('=====').filter((line) => line.trim() !== '')
  const chapters = chapterSections.map((section) => {
    const lines = section.split('\n')
    const titles = ['目次', '章節標題', '章節目標', '金句', '學習知識點', '摘要', '模擬對話']
    const titleRegex = new RegExp(`^(${titles.join('|')})[:：]`)
    const results = {
      目次: '',
      章節標題: '',
      章節目標: '',
      金句: '',
      學習知識點: '',
      摘要: '',
      模擬對話: ''
    }
    const state = {
      current: '章節標題' as keyof typeof results
    }
    lines.forEach((line) => {
      const match = line.match(titleRegex)
      if (match) {
        state.current = match[1] as any
        results[state.current] = line.replace(match[0], '')
      } else if (state.current) {
        results[state.current] += line + '\n'
      }
    })
    for (const key in results) {
      const k = key as keyof typeof results
      results[k] = results[k].trim()
    }
    return results
  })

  return {
    章節數: chapters.length,
    datas: chapters.map((c, i) => {
      return {
        目次: c['目次'],
        章節標題: c['章節標題'],
        章節目標: c['章節目標'],
        金句: c['金句'],
        學習知識點: c['學習知識點'],
        摘要: c['摘要'],
        模擬對話: c['模擬對話']
      }
    })
  }
}
