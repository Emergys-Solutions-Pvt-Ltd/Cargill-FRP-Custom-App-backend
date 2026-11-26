import { Router } from "express";

import healthRoutes from "../modules/health/health.routes.js";
import ticketRoutes from "../modules/ticket/ticket.routes.js";
import authRoutes from "../modules/auth/auth.routes.js";
import rbacRoutes from "../modules/rbac/rbac.routes.js";
import fpRoutes from "../modules/fp/fp.routes.js";
import localFilesRoutes from "../modules/local-files/local-files.routes.js";
import { LOCAL_FILES_PATH } from "../utils/storage/local.storage.js";

const router: Router = Router();

router.use("/health", healthRoutes);
router.use("/tickets", ticketRoutes);
router.use("/auth", authRoutes);
router.use("/rbac", rbacRoutes);
router.use("/fp", fpRoutes);
router.use(LOCAL_FILES_PATH, localFilesRoutes);

export default router;
