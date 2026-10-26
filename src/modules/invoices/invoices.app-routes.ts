import { Router } from 'express';
import { z } from 'zod';
import type { AppModule } from '../apps/apps.repository.js';
import { paginationQuery } from '../../utils/pagination.js';
import { parse } from '../../utils/validate.js';
import { listInvoices } from './invoices.repository.js';
import { toInvoiceListItem } from './invoices.mapper.js';

// Mounted at /api/apps/:appId/invoices (requireAppAccess has already resolved res.locals.appModule)
const router = Router();

const listQuery = z.object({
  search: z.string().trim().default(''),
  status: z
    .string()
    .trim()
    .default('ALL')
    .transform((s) => (s.toUpperCase() === 'ALL' ? 'ALL' : s)),
  ...paginationQuery,
});

/** GET /api/apps/:appId/invoices?search=&status=&page=&limit= */
router.get('/', async (req, res) => {
  const appModule = res.locals.appModule as AppModule;
  const filters = parse(listQuery, req.query);
  const { rows, ...meta } = await listInvoices(appModule.moduleId, filters);
  res.json({ data: rows.map(toInvoiceListItem), ...meta });
});

export default router;
