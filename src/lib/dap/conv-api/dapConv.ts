import { getKnex } from '@/db'
import suuid from 'short-uuid'
import { retryOnConflict } from './tools'

export interface DapConv {
  id: string
  project_id: string
  agent_id: string
  user_id?: string | null
  ano_user_id?: string | null
  created_at?: Date
  updated_at?: Date
}

export async function createDapConv(data: Omit<DapConv, 'id'>): Promise<DapConv> {
  const knex = getKnex()
  const mData = {
    id: suuid.generate(),
    ...data
  }
  const [row] = await retryOnConflict(() => {
    return knex<DapConv>('dap_conv').insert(mData).returning('*')
  })
  return row
}

export async function getDapConv(id: string): Promise<DapConv | undefined> {
  const knex = getKnex()
  return knex<DapConv>('dap_conv').where({ id }).first()
}

export async function updateDapConv(id: string, data: Partial<DapConv>): Promise<number> {
  const knex = getKnex()
  return knex<DapConv>('dap_conv')
    .where({ id })
    .update({ ...data, updated_at: knex.fn.now() })
}

export async function deleteDapConv(id: string): Promise<number> {
  const knex = getKnex()
  return knex<DapConv>('dap_conv').where({ id }).del()
}

type searchDapConvOptions = {
  project_ids?: string[]
  agent_ids?: string[]
  user_ids?: string[]
  ano_user_ids?: string[]

  message_required?: boolean

  order?: 'asc' | 'desc'
  limit?: number
  offset?: number
}
export async function searchDapConv(opts: searchDapConvOptions): Promise<DapConv[]> {
  const knex = getKnex()
  const query = knex<DapConv>('dap_conv')
  if (opts.project_ids) {
    query.whereIn('project_id', opts.project_ids)
  }
  if (opts.agent_ids) {
    query.whereIn('agent_id', opts.agent_ids)
  }
  if (opts.user_ids) {
    query.whereIn('user_id', opts.user_ids)
  }
  if (opts.ano_user_ids) {
    query.whereIn('ano_user_id', opts.ano_user_ids)
  }

  // message_required = true 時候，表示只搜尋有對話紀錄的對話
  if (opts.message_required) {
    query.whereExists(function () {
      this.select('*').from('dap_conv_message').whereRaw('dap_conv_message.conv_id = dap_conv.id')
    })
  }
  if (opts.limit) {
    query.limit(opts.limit)
  }
  if (opts.offset) {
    query.offset(opts.offset)
  }
  return query.orderBy('created_at', opts.order || 'desc')
}
