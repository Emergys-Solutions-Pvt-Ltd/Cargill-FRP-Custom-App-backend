import { Router } from "express";

import healthRoutes, { readinessRoutes } from "../modules/health/health.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import rbacRoutes from "../modules/rbac/rbac.routes.js";
import rsoRoutes from "../modules/rso/rso.routes.js";
import fpRoutes from "../modules/fp/fp.routes.js";
import lfpRoutes from "../modules/lfp/lfp.routes.js";
import attachmentsRoutes from "../modules/attachments/attachments.routes.js";
import localFilesRoutes from "../modules/local-files/local-files.routes.js";
import { LOCAL_FILES_PATH } from "../utils/storage/local.storage.js";

const router: Router = Router();

router.use("/health", healthRoutes);
router.use("/api/health", readinessRoutes);
router.use("/auth", authRoutes);
router.use("/rbac", rbacRoutes);
router.use("/rso", rsoRoutes);
router.use("/fp", fpRoutes);
router.use("/lfp", lfpRoutes);
router.use("/attachments", attachmentsRoutes);
router.use(LOCAL_FILES_PATH, localFilesRoutes);

export default router;
