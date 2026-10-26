import { Router } from 'express';
import { z } from 'zod';
import { requireAdmin } from '../../middleware/auth.js';
import type { AppModule } from '../apps/apps.repository.js';
import { paginationQuery } from '../../utils/pagination.js';
import { parse } from '../../utils/validate.js';
import { addMember, listMembers, listTeams, removeMembers } from './app-config.repository.js';

// Mounted at /api/apps/:appId/config - Team Assignment (admin only, like the UI route).
// Team membership is access control, so adding / removing members stays editable.
const router = Router();
router.use(requireAdmin);

const listQuery = z.object({
  team: z.string().trim().default('ALL'),
  search: z.string().trim().default(''),
  ...paginationQuery,
});

const memberSchema = z.object({
  name: z.string().trim().min(1).max(200),
  email: z.email().max(255).transform((e) => e.toLowerCase()),
  alias: z.string().trim().max(100).optional(),
  team: z.string().trim().min(1).max(100).default('Reception Team'),
});

/** GET /api/apps/:appId/config?team=&search=&page=&limit= */
router.get('/', async (req, res) => {
  const appModule = res.locals.appModule as AppModule;
  const filters = parse(listQuery, req.query);
  const [teams, members] = await Promise.all([listTeams(), listMembers(appModule.moduleId, filters)]);
  res.json({ appId: appModule.slug, teams, ...members });
});

/** POST /api/apps/:appId/config/members - "Add Member" modal */
router.post('/members', async (req, res) => {
  const appModule = res.locals.appModule as AppModule;
  const body = parse(memberSchema, req.body);
  // usp_TeamMember_Add defaults the alias and rejects unknown teams / duplicate emails
  const member = await addMember(appModule.moduleId, body);
  res.status(201).json({ message: 'Member added', data: member });
});

/** DELETE /api/apps/:appId/config/members  { ids: [..] } - "Remove Selected" */
router.delete('/members', async (req, res) => {
  const appModule = res.locals.appModule as AppModule;
  const { ids } = parse(z.object({ ids: z.array(z.coerce.number().int().positive()).min(1).max(500) }), req.body);
  const removed = await removeMembers(appModule.moduleId, ids);
  res.json({ message: `${removed} member(s) removed`, count: removed });
});

export default router;
