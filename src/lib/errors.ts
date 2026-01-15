export class ServiceError extends Error {
  name: string = 'ServiceError'
  code?: string
  payload?: Object
  httpErrCode: number = 500

  constructor(message = 'incorrect parameter', payload = undefined) {
    super(message)
    this.message = message
    if (payload) {
      this.setPayload(payload)
    }
  }

  setMessage(message: string) {
    this.message = message
    return this
  }

  setPayload(payload: Object) {
    this.payload = payload
    return this
  }

  setCode(code: string) {
    this.code = code
    return this
  }
}

/**
 * 參數錯誤時使用
 */
export class ParameterError extends ServiceError {
  name = 'ParameterError'
  code = 'INCORRECT_PARAMETER'
  httpErrCode = 400
  constructor(message = 'incorrect parameter', payload = undefined) {
    super(message, payload)
  }
}
export class NotFoundError extends ServiceError {
  name = 'NotFoundError'
  code = 'NOT_FOUND'
  httpErrCode = 404
  constructor(message = 'resource not found', payload = undefined) {
    super(message, payload)
  }
}
export class PermissionError extends ServiceError {
  name = 'PermissionError'
  code = 'NO_PERMISSION'
  httpErrCode = 403
  constructor(message = 'no permission', payload = undefined) {
    super(message, payload)
  }
}
