import { Router, type Request } from 'express';
import { z } from 'zod';
import { hasAppAccess } from '../../middleware/auth.js';
import { HttpError } from '../../utils/httpError.js';
import { parse } from '../../utils/validate.js';
import { getInvoiceDetail } from './invoices.repository.js';
import { toInvoiceDetail } from './invoices.mapper.js';

// Mounted at /api/invoices - read only: invoices are created and changed in Invoice Processing
const router = Router();

const codeParam = z.object({ invoiceId: z.string().trim().min(1).max(60) });

/** Loads the invoice (usp_Invoice_GetByCode) and checks the caller may access its application. */
const loadInvoice = async (req: Request) => {
  const { invoiceId } = parse(codeParam, req.params);
  const detail = await getInvoiceDetail(invoiceId);
  if (!detail) throw HttpError.notFound(`Invoice '${invoiceId}' not found`);
  if (!hasAppAccess(req.user, detail.invoice.applicationCode)) throw HttpError.forbidden('No access to this invoice');
  return detail;
};

/** GET /api/invoices/:invoiceId - Invoice Detail screen (overview, attachments, line items, CCPPs) */
router.get('/:invoiceId', async (req, res) => {
  const { invoice, ...children } = await loadInvoice(req);
  res.json(toInvoiceDetail(invoice, children));
});

export default router;
