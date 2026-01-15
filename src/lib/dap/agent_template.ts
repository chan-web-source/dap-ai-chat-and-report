import { getKnex } from '@/db'
import suuid from 'short-uuid'

export interface AgentTemplateItem {
  id: string
  name: string
  ownerId: string
  displayName: string
  description: string
  flowId: string
  public: boolean
  createdAt: Date
  updatedAt: Date
}


/**
 * 取得 agent template
 * @param id template id
 */
export async function getAgentTemplate(id: string): Promise<AgentTemplateItem | null> {
  const knex = getKnex()
  const item = await knex('dap_agent_template').where({ id }).first()
  return agentTemplateItemToJSON(item || null)
}

/**
 * @param item database item
 */
function agentTemplateItemToJSON(item: any): AgentTemplateItem {
  if (!item) return null
  return {
    id: item.id,
    name: item.name,
    ownerId: item.owner_id as string,
    displayName: item.display_name,
    description: item.description,
    flowId: item.flow_id,
    public: !!item.public,
    createdAt: new Date(item.created_at),
    updatedAt: new Date(item.updated_at)
  }
}
