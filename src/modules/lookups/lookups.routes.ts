import { Router } from 'express';
import { getLookups } from './lookups.repository.js';

// Invoice statuses for the status filter and pills
const router = Router();

/** GET /api/lookups -> { statuses: [{ code, name, color }] } */
router.get('/', async (_req, res) => {
  res.json(await getLookups());
});

export default router;
