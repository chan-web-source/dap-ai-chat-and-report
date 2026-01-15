import { trim } from 'lodash'
import * as api from '@/lib/dap/api'

export function getDefaultAgent() {
  return {
    id: 'default',
    name: 'AI 助理',
    description: '基本的 agent，提供通用的 AI 助理功能。',
    created_at: new Date().toISOString()
  }
}

export function getDefaultAgentSettings() {
  return {
    systemPrompt: '你是一個 AI 助理，請協助使用者解決問題。'
  }
}

export async function getAgentInfo(agentId: string) {
  if (agentId === 'default') {
    const agent = getDefaultAgent()
    const settings = getDefaultAgentSettings()
    return { agent, settings }
  }
  const agent = await api.getAgent(agentId)
  if (!agent) {
    throw new Error(`Agent with id ${agentId} not found`)
  }
  const settings = await api.getMixedSettings(agentId)

  return {
    agent,
    settings
  }
}

export function initSettingsHelper(settings: any, namespace: string) {
  settings = settings || {}
  const mNamespace = trim(namespace || '', '/\\ ').trim()
  return {
    get: (key: string) => {
      return settings[`${mNamespace}/${key}`]
    }
  }
}

export function getLangPrompt(oLang: string | undefined) {
  let lang = (oLang || 'zh-TW').trim()

  const langAlias: { [originalLang: string]: string } = {
    zh: 'zh-TW',
    'zh-Hant': 'zh-TW',
    'zh-Hant-TW': 'zh-TW',
    'zh-TW': 'zh-TW',
    'zh-Hans': 'zh-CN',
    'zh-Hans-CN': 'zh-CN',
    'zh-CN': 'zh-CN',
    en: 'en-US',
    'en-US': 'en-US'
  }
  lang = langAlias[lang] || lang

  const conf = {
    lang,
    basic: '',
    agent: ''
  }

  if (lang === 'zh-TW') {
    conf.basic = ''
    conf.agent = ''
  } else if (lang === 'zh-CN') {
    conf.basic = '並且在接下來的對答中使用簡體中文回答。'
    conf.agent = '並且接下來都會使用簡體中文回答。'
  } else if (lang === 'en-US') {
    conf.basic = 'Please answer in English.'
    conf.agent = 'And continue to answer in English.'
  } else if (lang === 'ja-JP') {
    conf.basic = '日本語で答えてください。'
    conf.agent = 'そして、これからも日本語で答えてください。'
  } else {
    conf.basic = `並且在接下來的對答中使用${lang}語系回答。`
    conf.agent = `並且接下來都會使用${lang}回答。`
  }
  return conf
}
