import { getKnex } from '@/db'
import suuid from 'short-uuid'
import { retryOnConflict } from './tools'

export interface DapConvAnalyze {
  id: string
  conv_id: string
  name: string
  type: string
  data: string
  created_at?: Date
  updated_at?: Date
}

export async function createDapConvAnalyze(
  data: Omit<DapConvAnalyze, 'id'>
): Promise<DapConvAnalyze> {
  const knex = getKnex()
  const mData = {
    id: suuid.generate(),
    ...data
  }
  const [row] = await retryOnConflict(() => {
    return knex<DapConvAnalyze>('dap_conv_analyze').insert(mData).returning('*')
  })
  return row
}

export async function getDapConvAnalyze(id: string): Promise<DapConvAnalyze | undefined> {
  const knex = getKnex()
  return knex<DapConvAnalyze>('dap_conv_analyze').where({ id }).first()
}

export async function updateDapConvAnalyze(
  id: string,
  data: Partial<DapConvAnalyze>
): Promise<number> {
  const knex = getKnex()
  return knex<DapConvAnalyze>('dap_conv_analyze')
    .where({ id })
    .update({ ...data, updated_at: knex.fn.now() })
}

export async function deleteDapConvAnalyze(id: string): Promise<number> {
  const knex = getKnex()
  return knex<DapConvAnalyze>('dap_conv_analyze').where({ id }).del()
}

export async function listDapConvAnalyze(
  filter: Partial<DapConvAnalyze> = {}
): Promise<DapConvAnalyze[]> {
  const knex = getKnex()
  return knex<DapConvAnalyze>('dap_conv_analyze').where(filter)
}
