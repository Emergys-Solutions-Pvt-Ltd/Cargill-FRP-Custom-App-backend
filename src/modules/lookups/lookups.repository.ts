import { callFunctionSingle } from '../../db/procedures.js';

// app.udt_lookups_result: statuses is a jsonb array of udt_master_data_option_result
interface LookupsResult {
  statuses: { id: number; code: string; name: string; color: string | null }[];
}

export const getLookups = async () => {
  const result = await callFunctionSingle<LookupsResult>('usp_lookup_get_all');
  return {
    // Active statuses in workflow order; code is what invoices store, color picks the pill style
    statuses: result.statuses.map((s) => ({ code: s.code, name: s.name, color: s.color ?? 'neutral' })),
  };
};
