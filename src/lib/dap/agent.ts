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
 * 取得 agent
 * @param id agent id
 */
export async function getAgent(id: string): Promise<AgentItem | null> {
  const knex = getKnex()
  const item = await knex('dap_agent').where({ id }).first()
  return agentItemToJSON(item || null)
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
