import '../../pre' // 確保 env 被載入
import jwt from 'jsonwebtoken'
import fs from 'fs-extra'
import path from 'path'
import { presetMap, keysDir } from './settings'

export const availablePresets = Object.keys(presetMap) as (keyof typeof presetMap)[]

type makeTokenOptions = {
  preset?: (typeof availablePresets)[number]
  privateKeyPath?: string
  privateKey?: string

  payload: Record<string, any>

  subject?: string
  expiresIn?: jwt.SignOptions['expiresIn']
  audience?: string
  notBefore?: jwt.SignOptions['notBefore']
  jwtid?: string

  /** 預設用 RS256 */
  alg?: jwt.VerifyOptions['algorithms'][number]
}

export async function makeToken(opts: makeTokenOptions) {
  let alg: typeof opts.alg = opts.alg || 'RS256'
  const getKeyPath = () => {
    const checkPreset = getPresetName(opts.preset || '')
    if (opts.preset && !checkPreset.valid) {
      throw new Error(`不支援的 preset: ${opts.preset}`)
    }
    if (opts.privateKeyPath) return opts.privateKeyPath
    if (checkPreset.valid) {
      alg = presetMap[checkPreset.preset].alg as typeof opts.alg
      // TODO 如果未來有支援其他演算法，這邊要改
      return path.join(keysDir, opts.preset, '/private.key')
    }
  }
  const getKey = async () => {
    if (opts.privateKey) return opts.privateKey
    const keyPath = getKeyPath()
    if (keyPath) return await fs.readFile(keyPath, 'utf8')
    return null
  }

  // 讀取私鑰
  const privateKey = await getKey()
  if (!privateKey) {
    throw new Error('密鑰缺失或讀取失敗')
  }
  if (!opts.payload) {
    throw new Error('請提供 payload')
  }

  // 生成 JWT
  const signOptions: jwt.SignOptions = { algorithm: alg }
  if (opts.expiresIn) {
    signOptions.expiresIn = opts.expiresIn
  }
  if (opts.audience) {
    signOptions.audience = opts.audience
  }
  if (opts.jwtid) {
    signOptions.jwtid = opts.jwtid
  }
  if (opts.notBefore) {
    signOptions.notBefore = opts.notBefore
  }
  if (opts.subject) {
    signOptions.subject = opts.subject
  }
  const token = jwt.sign(opts.payload, privateKey, signOptions)
  return token
}

export type verifyTokenOptions = {
  preset?: (typeof availablePresets)[number]
  publicKeyPath?: string
  publicKey?: string
  /** 預設用 RS256 */
  alg?: jwt.VerifyOptions['algorithms'][number]
}

export async function verifyToken(token: string, opts: verifyTokenOptions) {
  let alg: typeof opts.alg = opts.alg || 'RS256'
  const getKeyPath = () => {
    if (opts.preset && !availablePresets.includes(opts.preset)) {
      throw new Error(`不支援的 preset: ${opts.preset}`)
    }
    if (opts.publicKeyPath) return opts.publicKeyPath
    if (opts.preset) {
      alg = presetMap[opts.preset].alg as typeof opts.alg
      // TODO 如果未來有支援其他演算法，這邊要改
      return path.join(keysDir, opts.preset, '/public.key')
    }
  }
  const getKey = async () => {
    if (opts.publicKey) return opts.publicKey
    const keyPath = getKeyPath()
    if (keyPath) return await fs.readFile(keyPath, 'utf8')
    return null
  }
  const publicKey = await getKey()

  try {
    const nowSec = Math.floor(Date.now() / 1000)
    const decoded: any = jwt.verify(token, publicKey, {
      algorithms: [alg],
      ignoreExpiration: true,
      ignoreNotBefore: true,
      complete: true
    })

    let status = {
      valid: true,
      reason: '',
      message: ''
    }
    const updateError = (reason: string, msg: string) => {
      status = {
        valid: false,
        reason,
        message: msg
      }
    }
    const payload = decoded?.payload || {}
    if (status.valid && Number.isFinite(payload.exp)) {
      if (payload.exp < nowSec) {
        updateError('expired', 'JWT 已過期')
      }
    }
    if (status.valid && Number.isFinite(payload.nbf)) {
      if (payload.nbf > nowSec) {
        updateError('not_yet', 'JWT 尚未生效')
      }
    }
    return {
      valid: status.valid,
      header: decoded?.header || {},
      payload,
      reason: status.reason,
      message: status.message
    }
  } catch (err) {
    return {
      valid: false,
      payload: null,
      reason: 'unknown',
      message: '解析失敗',
      error: err
    }
  }
}

function getPresetName(name: string) {
  if (availablePresets.includes(name as any)) {
    return {
      valid: true,
      preset: name as (typeof availablePresets)[number]
    }
  }
  return {
    valid: false,
    preset: null
  }
}
