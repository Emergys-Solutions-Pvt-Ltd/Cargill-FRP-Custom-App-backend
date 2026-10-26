import { callFunction } from '../../db/procedures.js';

export interface AppModule {
  moduleId: number;
  slug: string;
  name: string;
  invoicePrefix: string;
  applicationId: number;
  applicationCode: string;
}

// app.udt_app_module_result
interface AppModuleResult {
  module_id: number;
  slug: string;
  name: string;
  invoice_prefix: string;
  application_id: number;
  application_code: string;
}

export const findModuleBySlug = async (slug: string): Promise<AppModule | null> => {
  if (!slug) return null;
  const [row] = await callFunction<AppModuleResult>('usp_app_module_get_by_slug', { p_slug: slug });
  return row
    ? {
        moduleId: row.module_id,
        slug: row.slug,
        name: row.name,
        invoicePrefix: row.invoice_prefix,
        applicationId: row.application_id,
        applicationCode: row.application_code,
      }
    : null;
};
