// Query options for improvements (spec: Improvement page).
import { ImprovementsService } from '@civil-labs/civil-os-api'
import type { Transport } from '@connectrpc/connect'
import { createQueryOptions } from '@connectrpc/connect-query'

/**
 * One improvement, from the `improvements` map keyed by ID. `valuationId` picks
 * which valuation's values it has; unset, it has none. No legal time: the rest
 * is the current record.
 */
export const improvementQuery = (
  transport: Transport,
  improvementId: string,
  valuationId?: string,
) =>
  createQueryOptions(
    ImprovementsService.method.getImprovementsById,
    { improvementIds: [improvementId], valuationId },
    { transport },
  )
