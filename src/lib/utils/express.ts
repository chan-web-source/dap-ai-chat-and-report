import type { Request, Response, NextFunction, RequestHandler, ErrorRequestHandler } from 'express'
import { ServiceError } from '../errors'
import { IncomingMessage } from 'http'
import { PassThrough } from 'stream'

/**
 * express 的 handler 用
 *
 * 取得當前的 host
 *
 * e.g. https://localhost:9090
 */
export function getCurrentHostFromRequest(req: Request) {
  return `${req.protocol}://${req.get('host')}`
}
/**
 * 改變 RequestHandler 的錯誤處理流程
 */
export function wp(cb: RequestHandler): RequestHandler {
  return async function (req, res, next) {
    try {
      await cb(req, res, next)
    } catch (e) {
      next(e)
    }
  }
}

export function fixMulterFileName(fields?: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { file, files } = req
    const checkFieldName = (field: string): boolean => {
      if (!fields) return true
      return fields.includes(field)
    }
    const fixName = (name: string): string => {
      // if (name.match(/\\\w/)) {
      //   return Buffer.from(name, 'latin1').toString('utf8')
      // }
      // return name
      return Buffer.from(name, 'latin1').toString('utf8')
    }
    if (file && checkFieldName(file.fieldname)) {
      file.originalname = fixName(file.originalname)
    }
    if (files && Array.isArray(files) && file && checkFieldName(file.fieldname)) {
      files.forEach((f) => {
        f.originalname = fixName(f.originalname)
      })
    }
    next()
  }
}

/**
 * 套用後 res 會多一個屬性 sse
 *
 * sse function 呼叫後可以 sse 的方式回傳資料
 *
 * 第一次呼叫後會送出 header 並且進入 text/event-stream 模式
 *
 * @returns
 */
export function sseMiddleware() {
  return (req, res, next) => {
    let prepare = false
    const prepareSSE = () => {
      res.header('cache-control', 'no-store')
      res.header('content-type', 'text/event-stream')
      res.flushHeaders()
      prepare = true
    }
    res.sse = (event: string, data: string | object) => {
      if (!prepare) {
        prepareSSE()
      }
      res.write(`event: ${event}\n`)
      let dataTxt = ''
      if (typeof data === 'string') {
        dataTxt = data
      } else {
        dataTxt = JSON.stringify(data)
      }
      res.write(`data: ${dataTxt}\n\n`)
    }
    next()
  }
}

export async function getErrorResponseData(response) {
  return new Promise((resolve, reject) => {
    if (response.data instanceof IncomingMessage) {
      const im: IncomingMessage = response.data
      const mStream = new PassThrough()
      const chunks = []
      mStream.on('data', (data) => {
        chunks.push(data)
      })
      mStream.on('end', () => {
        const buff = Buffer.concat(chunks)
        resolve(buff)
      })
      mStream.on('error', (err) => {
        reject(err)
      })
      im.pipe(mStream)
    } else {
      resolve(response.data)
    }
  })
}

export const expressErrorHandler: ErrorRequestHandler = async (err, req, res, next) => {
  console.log('[service] error handler')
  if (err?.message) {
    console.error(`[service] ${err.message}`)
  }
  const httpStatus = err.httpErrCode || 500
  if (!httpStatus || httpStatus >= 500) {
    if (err.response && err.response.data) {
      const d = err.response.data || {}
      console.error({
        type: 'HTTP_ERROR',
        message: err.message,
        reqHost: d.req?.host,
        reqUrl: d.req?.path,
        reqHeader: d.req?._header,
        reqData: d.config?.data,
        resData: (await getErrorResponseData(err.response)).toString()
      })
      // console.log(err.response)
    } else if (err.stack) {
      console.error(err.stack)
    } else {
      console.error(err)
    }
    res.status(500).json(new ServiceError())
  } else {
    try {
      res.status(httpStatus).json({
        name: err.name,
        code: err.code,
        message: err.message,
        payload: err.payload
      })
    } catch (e) {
      console.error(e)
    }
  }
}

export function getQueryInt(req: Request, key: string, defaultValue: number): number {
  const v = req.query[key]
  if (typeof v === 'string') {
    const n = parseInt(v, 10)
    if (!isNaN(n)) {
      return n
    }
  }
  return defaultValue
}
