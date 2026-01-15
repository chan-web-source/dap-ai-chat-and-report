import { getKnex } from '@/db'
import suuid from 'short-uuid'

export interface AgentItem {
  id: string
  name: string
  ownerId: string
  displayName: string
  description?: string | null
  templateId: string
  status: 'not_ready' | 'ready' | 'pending'

  createdAt: Date
}

/**
 * 建立一個新的 agent
 * @param agent { id, name, description? }
 */
export async function createAgent(
  userId: string,
  agent: {
    name: string
    displayName: string
    description?: string | null
    templateId: string
  }
): Promise<AgentItem> {
  const knex = getKnex()
  const mAgent = { ...agent, id: suuid.generate() }
  const data = {
    id: mAgent.id,
    name: mAgent.name,
    owner_id: userId,
    display_name: mAgent.displayName,
    description: mAgent.description ?? null,
    template_id: mAgent.templateId,
    created_at: knex.fn.now()
  }
  await knex('dap_agent').insert(data)
  // 回傳剛剛插入的 agent
  return getAgent(mAgent.id) as Promise<AgentItem>
}

export async function countUserAgents(userId: string): Promise<number> {
  const knex = getKnex()
  const result = await knex('dap_agent')
    .where({ owner_id: userId })
    .count<{ count: string }>('id as count')
    .first()
  return result ? parseInt(result.count, 10) : 0
}

export async function deleteAgent(agentId: string): Promise<void> {
  const knex = getKnex()
  if (await knex('dap_agent').where({ id: agentId }).select(['id']).first()) {
    await knex('dap_agent').where({ id: agentId }).delete()
  }
}

export async function updateAgent(
  agentId: string,
  patch: {
    id?: string | null
    name?: string | null
    displayName?: string | null
    description?: string | null
  }
): Promise<AgentItem> {
  const knex = getKnex()
  const data: any = {}
  if (patch.id !== undefined) {
    data.id = patch.id.trim()
  }
  if (patch.name !== undefined) {
    data.name = patch.name
  }
  if (patch.displayName !== undefined) {
    data.display_name = patch.displayName
  }
  if (patch.description !== undefined) {
    data.description = patch.description ?? null
  }
  await knex('dap_agent').where({ id: agentId }).update(data)
  return getAgent(agentId) as Promise<AgentItem>
}

export async function changeAgentStatus(
  agentId: string,
  status: 'not_ready' | 'ready' | 'pending'
) {
  const knex = getKnex()
  await knex('dap_agent').where({ id: agentId }).update({ status, updated_at: knex.fn.now() })
}

export async function getAgents() {
  const knex = getKnex()
  const items = await knex('dap_agent').select('*')
  return items.map((item) => {
    return agentItemToJSON(item)
  })
}

type searchAgentsOptions = {
  names?: string[]
  ownerId?: string
}
export async function searchAgents(opts: searchAgentsOptions) {
  const knex = getKnex()
  let query = knex('dap_agent').select('*')
  if (opts.names && opts.names.length > 0) {
    query = query.whereIn('name', opts.names)
  }
  if (opts.ownerId !== undefined) {
    query = query.where('owner_id', opts.ownerId)
  }
  const items = await query
  return items.map((item) => {
    return agentItemToJSON(item)
  })
}

/**
 * 取得 agent
 * @param id agent id
 */
export async function getAgent(id: string): Promise<AgentItem | null> {
  const knex = getKnex()
  const item = await knex('dap_agent').where({ id }).first()
  return agentItemToJSON(item || null)
}

export async function getAgentOwner(agentId: string) {
  const knex = getKnex()
  const item = await knex('dap_agent').where({ id: agentId }).select(['owner_id']).first()
  if (!item) return null
  return {
    ownerId: item.owner_id as string
  }
}

function agentItemToJSON(item: any): AgentItem {
  if (!item) return null
  return {
    id: item.id,
    name: item.name,
    ownerId: item.owner_id as string,
    displayName: item.display_name,
    description: item.description || '',
    templateId: item.template_id,
    status: item.status,
    createdAt: new Date(item.created_at)
  }
}
