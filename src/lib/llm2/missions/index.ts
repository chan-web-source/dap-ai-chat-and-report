import * as dapGenerateCriteria from './dap/generate_criteria'
import * as dapGenerateRole from './dap/generate_role'
import * as dapRoleplayAsk from './dap/roleplay_ask'
import * as dapGradingHistory from './dap/grading_history'

import type { MissionModule } from '../types'

export const missions: { [missionId: string]: MissionModule } = {
  'dap/generate_criteria': dapGenerateCriteria,
  'dap/generate_role': dapGenerateRole,
  'dap/roleplay_ask': dapRoleplayAsk,
  'dap/grading_history': dapGradingHistory
}

export default missions
