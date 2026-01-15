import _ from 'lodash'

type EventNames = 'data' | 'unknown' | 'error'
interface EventData {
  id?: string
  event?: string
  data?: string
  _comment?: string
  [x: string]: string
}
interface readEventStreamOptions {
  // keywords?: string[]
  onEvent: {
    (evName: string, evData: EventData): void
    (evName: EventNames, evData: EventData): void
  }
}

const showInfo = false

/**
 *
 * 規範： https://html.spec.whatwg.org/multipage/server-sent-events.html#dispatchMessage
 *
 * 注1: evName 會隨著 event 的名稱而改變，例如 event: 'MESSAGE' 時，evName = 'MESSAGE' ，如果沒指定則為 'data'
 * 注2: 一個 event 可能會有多行資料，但是每一行的資料都會被視為同一個 event
 *
 *
 * @param opts - The options for reading the event stream.
 * @param opts.onEvent - A callback function that is called when an event is detected.
 * @example
 * ```typescript
 * const handle = readEventStream({
 *   onEvent(ev, evData) {
 *     console.log('[EVENT]', ev)
 *     const text = (evData.data || '') as string
 *     if (ev === 'data') {
 *       console.log({
 *         ...evData,
 *         data: shortText(text)
 *       })
 *     } else if (ev === 'error') {
 *       console.error(evData)
 *     } else {
 *       console.log({
 *         ...evData,
 *         data: shortText(text)
 *       })
 *     }
 *   }
 * })
 * ```
 *
 * @returns An object with methods to add text to the stream, end the stream, and clear the stream.
 */
export function readEventStream(opts: readEventStreamOptions) {
  // const keywordSet = new Set(opts.keywords || [])
  const emit = opts.onEvent
  let allText = ''
  const emptyEventItem = () => ({ comment: '' })
  let item: any = emptyEventItem()
  const checkEvent = (line: string, keep = false) => {
    const t = line.trim()
    const m = t.match(/^\s*([^:：]+)\s*[:：](.*)/)
    if (m) {
      // 如果是標準格式 [key]: [value]
      const evName = m[1].trim().toLowerCase()
      const data = (m[2] || '').trim()
      if (evName) {
        item[evName] = item[evName] || ''
        item[evName] += data || ''
      }
      if (!keep) {
        emit(item.event || 'data', item)
        item = emptyEventItem()
      }
    } else if (t.match(/^\s*:/)) {
      // 如果是 comment
      item.comment += t.replace(/^\s*:/, '')
      if (!keep) {
        emit(item.event || 'data', item)
        item = emptyEventItem()
      }
    } else {
      // 不合格式的一行資料
      emit('unknown', { data: t })
    }
  }
  const check1 = () => {
    try {
      const lines = allText.split(/\n+/)
      if (lines.length > 1) {
        for (let i = 0; i < lines.length - 2; i++) {
          const line = lines[i]
          const nText = allText.replace(line, '').replace(/^\s+/, '')
          allText = nText

          checkEvent(line)
        }
        // 當前事件結尾必須要有換行才 emit 當前事件
        const last2 = lines[lines.length - 2]
        const last1 = lines[lines.length - 1]
        if (last2 && !last1) {
          const line = last2
          const nText = allText.replace(line, '').replace(/^\s+/, '')
          allText = nText

          checkEvent(last2)
        }
      }
    } catch (e) {
      emit('error', e)
      allText = ''
    }
  }
  const check2 = (final: boolean) => {
    try {
      const reg = /([\n]+)/g
      let m = null
      while ((m = reg.exec(allText))) {
        const space = m[1]
        // const sp = m.index + space.length

        const line = allText.substring(0, m.index)
        const nText = allText.substring(m.index + space.length)
        if (showInfo) {
          console.log(
            '--left:',
            line.length <= 20
              ? JSON.stringify(line)
              : JSON.stringify(
                [line.substring(0, 10), '......', line.substring(line.length - 10)].join('')
              )
          )
          console.log('--right:', JSON.stringify(nText))
        }
        allText = nText
        if (line) {
          checkEvent(line)
        }
      }
      if (final && allText) {
        checkEvent(allText)
      }
    } catch (e) {
      emit('error', e)
    }
  }
  const check3 = (final: boolean) => {
    try {
      // 一般情況下要換行後面有字才視為當前事件已經結束
      // 若 final = true 則一律視為已經結束
      const reg = /\n([^\n]+)/g
      while (reg.exec(allText)) {
        // const sp = m.index + space.length

        const m2 = allText.match(/(\n+)/)
        const space = m2[1]
        const line = allText.substring(0, m2.index)
        const nText = allText.substring(m2.index + space.length)
        if (showInfo) {
          console.log('--left :', space.length, JSON.stringify(space), longText(line))
          console.log('--right:', JSON.stringify(nText))
        }
        allText = nText
        if (line) {
          checkEvent(line, space.length === 1)
        }
      }
      if (final && allText) {
        checkEvent(allText, false)
      }
    } catch (e) {
      emit('error', e)
    }
  }
  const check = (final = false) => {
    check3(final)
  }
  return {
    addText(text: string) {
      allText += text
      if (text.includes('\n')) {
        check()
      }
    },
    end() {
      check(true)
    },
    clear() {
      allText = ''
    }
  }
}

function tryJSON() {}

function longText(line: string) {
  return line.length <= 20
    ? JSON.stringify(line)
    : JSON.stringify([line.substring(0, 10), '......', line.substring(line.length - 10)].join(''))
}
