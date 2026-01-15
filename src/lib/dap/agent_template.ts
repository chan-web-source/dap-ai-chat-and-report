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
 * 建立一個新的 agent template
 * @param template { name, displayName, description, flowId }
 */
export async function createAgentTemplate(
  userId: string,
  template: {
    name: string
    displayName: string
    description: string
    flowId: string
  }
): Promise<AgentTemplateItem> {
  const knex = getKnex()
  const mTemplate = { ...template, id: suuid.generate() }
  const data = {
    id: mTemplate.id,
    name: mTemplate.name,
    owner_id: userId,
    display_name: mTemplate.displayName,
    description: mTemplate.description,
    flow_id: mTemplate.flowId,
    created_at: knex.fn.now(),
    updated_at: knex.fn.now()
  }
  await knex('dap_agent_template').insert(data)
  return getAgentTemplate(mTemplate.id) as Promise<AgentTemplateItem>
}

export async function updateAgentTemplate(
  templateId: string,
  patch: {
    id?: string | null
    name?: string | null
    displayName?: string | null
    description?: string | null
    flowId?: string | null
    public?: boolean | undefined
  }
): Promise<AgentTemplateItem> {
  const knex = getKnex()
  const data: any = {}
  if (patch.id !== undefined) {
    data.id = patch.id?.trim()
  }
  if (patch.name !== undefined) {
    data.name = patch.name
  }
  if (patch.displayName !== undefined) {
    data.display_name = patch.displayName
  }
  if (patch.description !== undefined) {
    data.description = patch.description
  }
  if (patch.flowId !== undefined) {
    data.flow_id = patch.flowId
  }
  if (patch.public !== undefined) {
    data.public = patch.public
  }
  data.updated_at = knex.fn.now()
  await knex('dap_agent_template').where({ id: templateId }).update(data)
  return getAgentTemplate(templateId) as Promise<AgentTemplateItem>
}

type getAgentTemplatesOptions = {
  ownerId?: string
  /** 對於非 undefined 值生效，用於指定 public 的搜尋條件  */
  public?: boolean
}

export async function getAgentTemplates(
  options: getAgentTemplatesOptions = {}
): Promise<AgentTemplateItem[]> {
  const knex = getKnex()
  const builder = knex('dap_agent_template').select('*')
  console.log('options', options)
  if (options?.ownerId) {
    builder.where({ owner_id: options.ownerId })
  }
  if (options?.public !== undefined) {
    if (options.public) {
      builder.where('public', true)
    } else {
      builder.where('public', false)
    }
  }
  const items = await builder
  return items.map((item) => agentTemplateItemToJSON(item))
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

export async function getTemplateOwner(templateId: string) {
  const knex = getKnex()
  const item = await knex('dap_agent_template')
    .where({ id: templateId })
    .select(['owner_id'])
    .first()
  if (!item) return null
  return {
    ownerId: item.owner_id as string
  }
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
