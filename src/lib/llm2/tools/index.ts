import type * as T from '../types'
import * as kissmeQueryWeather from './kissme/query_weather'
import * as kissmeRecommends from './kissme/recommends'
import * as kissmeFixReply from './kissme/fix_reply'
import * as kissmeQueryProducts from './kissme/query_products'
import * as kissmeListProducts from './kissme/list_products'
import * as kissmeSalesLocation from './kissme/sales_location'

import * as annjocareGetCourseInfo from './annjocare/get_course_info'
import * as annjocareIntroduceCourse from './annjocare/introduce_course'

import * as commonTourGuide from './common/tour_guide'

type ToolModule = T.ToolModule

export const tools: { [x: string]: ToolModule } = {
  'kissme/query_weather': kissmeQueryWeather,
  'kissme/fix_reply': kissmeFixReply,
  'kissme/recommends': kissmeRecommends,
  'kissme/query_products': kissmeQueryProducts,
  'kissme/list_products': kissmeListProducts,
  'kissme/sales_location': kissmeSalesLocation,
  // 'kissme/recommends': kissmeRecommends

  'annjocare/get_course_info': annjocareGetCourseInfo,
  'annjocare/introduce_course': annjocareIntroduceCourse,

  'common/tour_guide': commonTourGuide
}

export function getToolModule(toolId: string): ToolModule | null {
  return tools[toolId] || null
}

export async function initTools(list: Array<T.ToolInfo>): Promise<Array<T.ToolHandle>> {
  return list
    .map((info) => {
      console.log('info:', info)
      if ('handler' in info) {
        const toolModule = getToolModule(info.handler)
        // console.log('toolModule:', toolModule)
        if (!toolModule || !toolModule.getDefine) {
          console.warn(`tools(${info.handler}) not found`)
          return null! // 後續用會自動過濾掉 null
        }
        const define = toolModule.getDefine()
        const mergedDefine = {
          type: 'function' as const,
          function: {
            name: define.function.name || '',
            description: define.function.description || '',
            parameters: define.function.parameters || {}
          }
        }
        if (info.description) {
          mergedDefine.function.description = info.description
        }
        return {
          handler: info.handler,
          define: mergedDefine
        }
      }
      return null!
    })
    .filter((d) => d)
}

export async function callTool(toolId: string, params: Record<string, any>, ctx: T.ChatContext) {
  const toolModule = tools[toolId]
  if (!toolModule || !toolModule.call) {
    throw new Error(`Tool ${toolId} not found or not callable`)
  }
  console.log('Calling tool:', toolId, params)
  return await toolModule.call(params, ctx)
}

export function toolExists(toolId: string): boolean {
  return toolId in tools
}
