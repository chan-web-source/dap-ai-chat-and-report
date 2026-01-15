import fs from 'fs-extra'
import { ServiceError } from '@/lib/errors'
import * as Express from 'express'
import moment from 'moment'
/*
  @version 1.0.4
*/

export function delay(t) {
  return new Promise((resolve) => {
    setTimeout(resolve, t)
  })
}

interface askOptions {
  default?: string | number | null | undefined
  noTrim?: boolean
  upper?: boolean
  lower?: boolean
}

export async function ask(msg: string, opts: askOptions = {}) {
  const inquirer = require('inquirer')
  let { ans } = await inquirer.prompt([
    {
      name: 'ans',
      message: msg,
      type: 'input',
      default: opts.default
    }
  ])
  if (!opts.noTrim) {
    ans = ans.trim()
  }
  if (opts.lower) {
    ans = ans.toLowerCase()
  } else if (opts.upper) {
    ans = ans.toUpperCase()
  }
  return ans
}

/**
 * 轉換數值範圍
 *
 * @param vals 待轉換數值
 * @param oRange 原始的數值範圍 例： [0 ~ 1]
 * @param nRange 新的數值範圍 例： [-1 ~ 1]
 */
export function changeValuesRange(vals: number[], oRange: number[], nRange: number[]) {
  const oSize = oRange[1] - oRange[0]
  const nSize = nRange[1] - nRange[0]
  const oStart = oRange[0]
  const nStart = nRange[0]
  if (Number.isNaN(oSize) || Number.isNaN(nSize) || oSize < 0 || nSize < 0) {
    throw new Error('range 設定有誤')
  }
  const nVals = new Array(vals.length)
  for (let i = 0; i < vals.length; i += 1) {
    // 原始數值
    const ov = vals[i]
    // 確保數值在範圍內
    const nv = ov > oRange[1] ? oRange[1] : ov < oRange[0] ? oRange[0] : ov
    // 先正規化
    // e.g. -10 ~ +10 的 5， => size 20 中的 15 => 15/20 = 0.75
    const v = (nv - oStart) / oSize
    nVals[i] = v * nSize + nStart
  }
  return nVals
}

/**
 * 過濾掉符號 & 英文
 * 只留日韓中文字
 */
export function chineseStringFilter(text = '') {
  const reg =
    /[\u4E00-\u9FCC\u3400-\u4DB5\uFA0E\uFA0F\uFA11\uFA13\uFA14\uFA1F\uFA21\uFA23\uFA24\uFA27-\uFA29]|[\ud840-\ud868][\udc00-\udfff]|\ud869[\udc00-\uded6\udf00-\udfff]|[\ud86a-\ud86c][\udc00-\udfff]|\ud86d[\udc00-\udf34\udf40-\udfff]|\ud86e[\udc00-\udc1d]/gmu
  const m = text.match(reg)
  if (m) {
    return m.join('')
  }
  return ''
}

export function aoaToItems<T>(header: string[], aoa: T[][]) {
  return aoa
    .map((cols) => {
      if (!cols) {
        return null
      }
      const obj: { [x: string]: T } = {}
      for (let i = 0; i < header.length; i += 1) {
        const k = header[i]
        const v = cols[i]
        if (k) {
          obj[k] = v
        }
      }
      return obj
    })
    .filter((o) => o)
}

type DateLike = Date | string | number

export function parseDate(cDate: DateLike): Date | null {
  const date = new Date(cDate)
  if (isNaN(date.getTime())) return null
  return date
}

/**
 * 回傳當天的起始時間~結束時間
 */
export function getDayRange(cDate: DateLike) {
  const date = parseDate(cDate)
  if (!date) return null
  return {
    start: moment(date).utcOffset(480).startOf('day').toDate(),
    end: moment(date).utcOffset(480).endOf('day').toDate()
  }
}

/**
 * 指定段落的開頭的 regexp
 * 例如可將以下的文字分割成三段
 * ```
 * const reg = /[- ]{0,4}評分標準標題[\s]{0,2}[:：][\s]{0,2}[^:：\s]+/g
 * ```
 * ```
 * - 評分標準標題：問題描述的清晰度
 * - 屬於評分標準的哪一種：[貼切的舉例]
 * - 屬於該評分標準的詳細原因：學員清楚地描述了問題(事情的不確定性導致工作效率低下)，並提到了這種狀態對他們的工作效率的影響，然而，沒有詳細描述問題的來源和具體情境，僅僅提到了問題的一部分。
 *
 * - 評分標準標題：影響程度的量化
 * - 屬於評分標準的哪一種：[一點貼切的舉例]
 * - 屬於該評分標準的詳細原因：學員描述了問題對自己工作效率的影響，但沒有給出具體的量化分數，而只是表現出一些不滿和困擾。
 *
 * - 評分標準標題：分數解釋的合理性
 * - 屬於評分標準的哪一種：[無法評分]
 * - 屬於該評分標準的詳細原因：學員沒有給出評分分數，因此無法判斷分數解釋的合理性。
 * ```
 *
 */
export function splitSection(reg: RegExp, text: string) {
  let m: ReturnType<typeof reg.exec>
  const sections: string[] = []
  let start = -1
  while ((m = reg.exec(text))) {
    if (start !== -1) {
      sections.push(text.substring(start, m.index))
    }
    start = m.index
  }
  if (start !== -1) {
    sections.push(text.substring(start))
  } else {
    sections.push(text)
  }

  return sections
}

export function shortText(text: string, len: number = 20) {
  if (!text) return ''
  if (text.length > len) {
    return `${text.substring(0, len)}...`
  }
  return text
}

/**
 * v1.2
 */
export function handleInputList(
  inputList: Array<{ role: 'user' | 'assistant'; content: string }>,
  opts: { userOnly?: boolean } = {}
) {
  if (!inputList) inputList = []
  let list = [...inputList]
  if (opts.userOnly) {
    list = list.filter((m) => m.role === 'user')
  }

  const roleMap = {
    assistant: 'AI引導',
    user: '用戶回答'
  }
  return {
    getList() {
      return list
    },
    clone() {
      return handleInputList(list, opts)
    },
    userOnly() {
      list = list.filter((m) => m.role === 'user')
      return this
    },
    splice(start, deleteCount) {
      list.splice(start, deleteCount)
      return this
    },
    /** start 預設也是從0開始算 */
    spliceLast(start, deleteCount) {
      if (start < 0) start = 0
      if (deleteCount < 0) deleteCount = 0
      // ;[1, 2, 3, 4, 5]
      const startIndex = list.length - 1 - start
      const bEndIndex = startIndex + 1
      /** 前段結尾的位置 */
      let fEnd = bEndIndex - deleteCount
      if (fEnd < 0) {
        fEnd = 0
      }
      list = [...list.slice(0, fEnd), ...list.slice(bEndIndex, list.length)]

      return this
    },
    len() {
      return list.length
    },
    get(index) {
      return list[index]
    },
    getContent(index) {
      return list[index]?.content || ''
    },
    last(index = null) {
      if (index == null) index = list.length
      return list[list.length - index]
    },
    lastContent(index = null) {
      if (index == null) index = list.length
      return list[list.length - index]?.content || ''
    },
    toLines() {
      return list.map((m) => m.content).join('\n')
    },
    /**
     * 1.1 加入
     */
    toPlayLogs() {
      return list
        .filter((m) => {
          return m && roleMap[m.role] && m.content
        })
        .map((m) => {
          return `${roleMap[m.role]}: ${m.content}`
        })
        .join('\n\n')
    }
  }
}

export function matchAll(reg: RegExp, text: string) {
  const mReg = new RegExp(reg.source, 'g')
  let m: ReturnType<typeof mReg.exec>
  const matched: Array<typeof m> = []
  while ((m = mReg.exec(text))) {
    matched.push(m)
  }
  return matched
}

/**
 * 注意：遇到錯誤會直接拋出，而不是繼續嘗試。
 */
export function retryUntilSync<T>(
  cb: () => T,
  check: (resultls: T) => boolean,
  opts: { maxRetry?: number } = {}
): T {
  const maxRetry = opts.maxRetry || 3
  for (let i = 0; i < maxRetry; i += 1) {
    const res = cb()
    if (check(res)) {
      return res
    }
  }
  const err = new ServiceError('retryUntilSync: retry over max times')
  err.code = 'RETRY_EXCEED'
  throw err
}

/**
 * 注意：遇到錯誤會直接拋出，而不是繼續嘗試。
 */
export async function retryUntil<T>(
  cb: () => Promise<T> | T,
  check: (results: T) => Promise<boolean> | boolean,
  opts: { maxRetry?: number; delay?: number } = {}
): Promise<T> {
  const maxRetry = opts.maxRetry || 3
  const delayTime = opts.delay || 0

  for (let i = 0; i < maxRetry; i += 1) {
    const res = await cb()
    if (await check(res)) {
      return res
    }
    if (delayTime) {
      await delay(delayTime)
    }
  }
  const err = new ServiceError('retryUntilSync: retry over max times')
  err.code = 'RETRY_EXCEED'
  throw err
}
