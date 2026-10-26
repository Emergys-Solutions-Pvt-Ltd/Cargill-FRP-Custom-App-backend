import { Router } from 'express';
import invoiceRoutes from '../invoices/invoices.app-routes.js';
import appConfigRoutes from '../app-config/app-config.routes.js';
import { requireAppAccess } from '../../middleware/auth.js';

// Mounted at /api/apps - everything below is per app (route slug), after the access check
const router = Router();

router.use('/:appId/invoices', requireAppAccess, invoiceRoutes);
router.use('/:appId/config', requireAppAccess, appConfigRoutes);

export default router;
