import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Route files are `.ts` under `tsx` (dev) and `.js` under `dist/` (prod) — scan both.
const routeGlob = (moduleName: string): string =>
  path
    .join(currentDir, "..", "modules", moduleName, `${moduleName}.routes.{ts,js}`)
    .replace(/\\/g, "/");

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: "3.0.0",
    info: {
      title: "Cargill Ticketing System API",
      version: "1.0.0",
      description:
        "REST API documentation for the Cargill Ticketing System backend. All protected endpoints require a Bearer JWT token issued by AWS Cognito.",
    },
    servers: [
      {
        url: "/api/v1",
        description: "API v1",
      },
    ],
    components: {
      securitySchemes: {
        BearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "AWS Cognito JWT — paste the `id_token` here.",
        },
      },
    },
    security: [{ BearerAuth: [] }],
    tags: [
      { name: "Health", description: "Service health check" },
      { name: "Auth", description: "Authentication & user context" },
      { name: "Tickets", description: "Ticket management" },
      {
        name: "RBAC",
        description: "Role-based access control — users, groups, queues, departments",
      },
      { name: "Freight Processing", description: "FRP app: invoice details and CCPP lines" },
      { name: "Files", description: "Attachment files on local disk (development storage driver)" },
    ],
  },
  // Scan all route files for @swagger JSDoc comments
  apis: ["health", "auth", "ticket", "rbac", "fp", "local-files"].map(routeGlob),
};

export const swaggerSpec = swaggerJsdoc(options);

export default swaggerSpec;
