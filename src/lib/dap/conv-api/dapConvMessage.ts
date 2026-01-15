import { getKnex } from '@/db'
import suuid from 'short-uuid'
import { retryOnConflict } from './tools'

export interface DapConvMessage {
  id: string
  conv_id: string
  type: string
  role: string
  content: string
  stt_audio_id?: string | null
  tts_audio_id?: string | null
  details?: Record<string, any> | null
  created_at?: Date
  updated_at?: Date
}

export async function createDapConvMessage(
  data: Omit<DapConvMessage, 'id'>
): Promise<DapConvMessage> {
  const knex = getKnex()
  const mData = {
    id: suuid.generate(),
    ...data,
    details: data.details ? JSON.stringify(data.details) : null
  }
  const [row] = await retryOnConflict(() => {
    return knex('dap_conv_message').insert(mData).returning('*')
  })
  if (row.details) {
    row.details = JSON.parse(row.details)
  }
  return row as DapConvMessage
}

export async function checkDapConvMessageExists(id: string): Promise<boolean> {
  const knex = getKnex()
  const row = await knex('dap_conv_message').select('id').where({ id }).first()
  return !!row
}

export async function getDapConvMessage(id: string): Promise<DapConvMessage | undefined> {
  const knex = getKnex()
  return knex<DapConvMessage>('dap_conv_message').where({ id }).first()
}

export async function updateDapConvMessage(
  id: string,
  data: Partial<DapConvMessage>
): Promise<number> {
  const knex = getKnex()
  const mData = {
    ...data,
    details: data.details ? JSON.stringify(data.details) : null,
    updated_at: knex.fn.now()
  }
  const res = await knex('dap_conv_message').where({ id }).update(mData)
  return res
}

export async function deleteDapConvMessage(id: string): Promise<number> {
  const knex = getKnex()
  return knex<DapConvMessage>('dap_conv_message').where({ id }).del()
}

type searchDapConvMessageOptions = {
  conv_ids?: string[]
  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
}
export async function searchDapConvMessage(
  opts: searchDapConvMessageOptions
): Promise<DapConvMessage[]> {
  const knex = getKnex()
  const query = knex<DapConvMessage>('dap_conv_message')
  if (opts.conv_ids) {
    query.whereIn('conv_id', opts.conv_ids)
  }
  if (opts.limit) {
    query.limit(opts.limit)
  }
  if (opts.offset) {
    query.offset(opts.offset)
  }
  return query.orderBy('created_at', opts.order || 'desc')
}
