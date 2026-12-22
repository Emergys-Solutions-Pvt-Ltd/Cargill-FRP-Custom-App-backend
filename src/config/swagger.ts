import path from "node:path";
import { fileURLToPath } from "node:url";
import swaggerJsdoc from "swagger-jsdoc";
import { MESSAGES } from "../constants/message.constants.js";
import { DEV_USER_HEADER } from "../middlewares/auth.middleware.js";
import { FP_APP } from "../modules/fp/fp.fields.js";
import { invoiceAppSchemas } from "../modules/invoice-common/invoice-common.docs.js";
import { LFP_APP } from "../modules/lfp/lfp.fields.js";
import { RSO_APP } from "../modules/rso/rso.fields.js";
import type { MessageConfig } from "../types/common.js";
import { ATTACHMENT_FILE_TYPES } from "../utils/s3Utils.js";
import { getConfig } from "./env.config.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// Every module's route file: `.ts` under `tsx` (dev), `.js` under `dist/` (prod).
const routeFiles = path
  .join(currentDir, "..", "modules", "*", "*.routes.{ts,js}")
  .replace(/\\/g, "/");

/** A shared error response. Its example is the message the API actually sends for it. */
const errorResponse = (
  description: string,
  message: MessageConfig,
  errors?: Record<string, string>,
) => ({
  description,
  content: {
    "application/json": {
      schema: { $ref: "#/components/schemas/ApiError" },
      example: { success: false, message: message.messageText, ...(errors && { errors }) },
    },
  },
});

/** Schemas used by more than one module. App-specific ones are generated from the app definitions. */
const sharedSchemas = {
  ApiError: {
    type: "object",
    properties: {
      success: { type: "boolean", example: false },
      message: { type: "string", description: "Why the request failed, worded for the UI" },
      errors: {
        type: "object",
        additionalProperties: { type: "string" },
        description: "Validation errors by field (422 only)",
      },
    },
  },
  Pagination: {
    type: "object",
    properties: {
      total: { type: "integer", example: 40 },
      page: { type: "integer", example: 1 },
      pageSize: { type: "integer", example: 10 },
      totalPages: { type: "integer", example: 4 },
      hasNextPage: { type: "boolean", example: true },
      hasPrevPage: { type: "boolean", example: false },
    },
  },
  InvoiceIdRequest: {
    type: "object",
    required: ["id"],
    properties: {
      id: {
        type: "string",
        minLength: 15,
        maxLength: 18,
        description: "Invoice record id (col_id), as returned by get-invoices",
      },
    },
  },
  CcppPageRequest: {
    type: "object",
    required: ["id"],
    properties: {
      id: {
        type: "string",
        minLength: 15,
        maxLength: 18,
        description: "Invoice record id (col_id)",
      },
      page: { type: "integer", minimum: 1, default: 1 },
      pageSize: { type: "integer", minimum: 1, maximum: 100, default: 8 },
    },
  },
  FilterOptions: {
    type: "object",
    properties: {
      filterKey: { type: "string", example: "status" },
      options: { type: "array", items: { type: "string" }, example: ["Approved", "Settled"] },
      truncated: {
        type: "boolean",
        description: "More than 1000 values matched; narrow the search or other filters",
      },
    },
  },
  InvoiceEmail: {
    type: "object",
    properties: {
      id: { type: "string" },
      invoiceId: { type: "string", nullable: true },
      from: { type: "string", nullable: true, description: "col_bmcrf_clientemail__c" },
      to: {
        type: "array",
        items: { type: "string" },
        nullable: true,
        description: "LATAM only (col_bmcrf_toemailaddress__c, split on ; and ,); null elsewhere",
      },
      cc: {
        type: "array",
        items: { type: "string" },
        nullable: true,
        description: "LATAM only (col_bmcrf_ccaddress__c); null elsewhere",
      },
      subject: { type: "string", nullable: true },
      body: {
        type: "string",
        nullable: true,
        description: "As stored; may contain HTML. Sanitize before rendering.",
      },
      receivedAt: { type: "string", format: "date-time", nullable: true },
    },
  },
  AttachmentRow: {
    type: "object",
    properties: {
      attachmentId: { type: "string", example: "00PFRP000000000001" },
      fileName: { type: "string", nullable: true, example: "freight-processing-invoice.pdf" },
      contentType: { type: "string", nullable: true, example: "application/pdf" },
      fileType: {
        type: "string",
        enum: [...ATTACHMENT_FILE_TYPES],
        example: "pdf",
        description:
          "Kind of file, from the extension (falling back to contentType); map it to an icon and label",
      },
      sizeBytes: { type: "number", nullable: true },
      description: { type: "string", nullable: true },
      createdDate: { type: "string", format: "date-time", nullable: true },
      lastModifiedDate: { type: "string", format: "date-time", nullable: true },
      uploadedBy: { type: "string", nullable: true },
      downloadCount: { type: "integer", description: "Recorded downloads" },
    },
  },
  AttachmentLink: {
    type: "object",
    properties: {
      attachmentId: { type: "string" },
      disposition: { type: "string", enum: ["inline", "attachment"] },
      url: { type: "string", description: "Open directly; no bearer token needed" },
      fileName: { type: "string" },
      contentType: { type: "string", example: "application/pdf" },
      expiresAt: { type: "string", format: "date-time" },
    },
  },
  DownloadHistory: {
    type: "object",
    properties: {
      attachmentId: { type: "string" },
      fileName: { type: "string", nullable: true },
      history: {
        type: "array",
        items: {
          type: "object",
          properties: {
            userId: { type: "string", example: "2" },
            userName: { type: "string", example: "Guido Paladino" },
            role: {
              type: "string",
              enum: ["sysadmin", "user"],
              nullable: true,
              description: "Current role; null if the user was deleted since",
            },
            downloadedAt: { type: "string", format: "date-time" },
          },
        },
      },
      pagination: { $ref: "#/components/schemas/Pagination" },
    },
  },
  UserProfile: {
    type: "object",
    properties: {
      userId: { type: "string", example: "2" },
      userGuid: { type: "string", format: "uuid" },
      userName: { type: "string", nullable: true, example: "Guido Paladino" },
      email: { type: "string", example: "guido_paladino@cargill.local" },
      role: { type: "string", enum: ["sysadmin", "user"] },
      lastLoginAt: { type: "string", format: "date-time", nullable: true },
      preferredLanguage: {
        type: "string",
        enum: ["en", "es"],
        nullable: true,
        description:
          "Language the user last picked (POST /auth/update-language); null until they pick one, " +
          "and the frontend then uses its default",
      },
      appType: { type: "string", example: "FRP" },
    },
  },
  HealthCheck: {
    type: "object",
    properties: {
      status: { type: "string", enum: ["UP", "DOWN"] },
      latencyMs: { type: "integer", description: "How long the check took" },
    },
  },
  HealthResponse: {
    type: "object",
    properties: {
      success: { type: "boolean" },
      message: { type: "string" },
      data: {
        type: "object",
        properties: {
          status: { type: "string", enum: ["UP", "DEGRADED"] },
          timestamp: { type: "string", format: "date-time" },
          uptimeSeconds: { type: "integer" },
          checks: {
            type: "object",
            properties: {
              database: { $ref: "#/components/schemas/HealthCheck" },
              tables: { $ref: "#/components/schemas/HealthCheck" },
              storage: {
                allOf: [
                  { $ref: "#/components/schemas/HealthCheck" },
                  {
                    type: "object",
                    properties: { driver: { type: "string", enum: ["local", "s3"] } },
                  },
                ],
              },
              auth: {
                type: "object",
                properties: { status: { type: "string", enum: ["UP", "DOWN"] } },
              },
            },
          },
        },
      },
    },
  },
  LivenessResponse: {
    type: "object",
    description: "Plain body, without the success/message envelope.",
    properties: {
      status: { type: "string", enum: ["ok"] },
      uptimeSeconds: { type: "integer", example: 3600 },
    },
  },
  AppUser: {
    type: "object",
    properties: {
      userId: { type: "string", example: "2" },
      userGuid: { type: "string", format: "uuid" },
      userName: { type: "string", nullable: true },
      email: { type: "string" },
      phoneNo: { type: "string", nullable: true },
      workLocation: { type: "string", nullable: true },
      role: { type: "string", enum: ["sysadmin", "user"] },
      lastLoginAt: { type: "string", format: "date-time", nullable: true },
      createdBy: { type: "string", nullable: true },
      createdAt: { type: "string", format: "date-time" },
      updatedBy: { type: "string", nullable: true },
      updatedAt: { type: "string", format: "date-time", nullable: true },
    },
  },
};

const buildSpec = (): object => {
  const { authDevBypass, swaggerOAuth } = getConfig();

  const securitySchemes: Record<string, object> = {
    BearerAuth: {
      type: "http",
      scheme: "bearer",
      bearerFormat: "JWT",
      description: "Azure AD access token for this API (audience api://<AZURE_AD_CLIENT_ID>).",
    },
  };
  // Any one of these is enough for a request (OpenAPI: alternatives).
  const security: Record<string, string[]>[] = [{ BearerAuth: [] }];

  if (swaggerOAuth) {
    securitySchemes.AzureAD = {
      type: "oauth2",
      description:
        "Sign in with your Cargill account; Swagger UI then sends the token itself. Needs the " +
        "`/api-docs/oauth2-redirect.html` address of this API registered as a single-page " +
        "application redirect URI on the Azure AD app registration.",
      flows: {
        authorizationCode: {
          authorizationUrl: swaggerOAuth.authorizationUrl,
          tokenUrl: swaggerOAuth.tokenUrl,
          scopes: { [swaggerOAuth.scope]: "Call the FRP API as the signed-in user" },
        },
      },
    };
    security.push({ AzureAD: [swaggerOAuth.scope] });
  }
  if (authDevBypass) {
    securitySchemes.DevUserEmail = {
      type: "apiKey",
      in: "header",
      name: DEV_USER_HEADER,
      description:
        "Local development only (AUTH_DEV_BYPASS=true): act as this tbl_app_user email, no token needed.",
    };
    security.push({ DevUserEmail: [] });
  }

  return swaggerJsdoc({
    definition: {
      openapi: "3.0.0",
      info: {
        title: "Cargill FRP API",
        version: "1.0.0",
        description:
          "Read-only archive API for Rosario GO, Freight Processing and LATAM Freight Processing, plus Admin user management. Protected endpoints need an Azure AD Bearer token. App endpoints are for the `user` role; Admin endpoints for `sysadmin`.",
      },
      // Routes are mounted at the root (see src/app.ts).
      servers: [{ url: "/" }],
      components: {
        securitySchemes,
        schemas: {
          ...sharedSchemas,
          ...invoiceAppSchemas(RSO_APP),
          ...invoiceAppSchemas(FP_APP),
          ...invoiceAppSchemas(LFP_APP),
        },
        responses: {
          Unauthorized: errorResponse("Missing or invalid token", MESSAGES.unauthorized),
          Forbidden: errorResponse(
            "Signed-in user isn't allowed to use this endpoint",
            MESSAGES.forbidden,
          ),
          InvoiceNotFound: errorResponse(
            "No such invoice, or it is soft-deleted",
            MESSAGES.invoiceNotFound,
          ),
          ValidationError: errorResponse(
            "Validation error; `errors` lists each field",
            MESSAGES.validationError,
            { page: "page must be greater than or equal to 1" },
          ),
        },
      },
      security,
      tags: [
        { name: "Rosario GO", description: "Rosario GO Freight Processing (gold.tbl_ros_*)" },
        {
          name: "Freight Processing",
          description: "Freight Processing, super-user view (gold.tbl_frp_*)",
        },
        { name: "LATAM", description: "LATAM Freight Processing (gold.tbl_lfp_*)" },
        { name: "Attachments", description: "Attachment links and download history" },
        { name: "Admin", description: "User management (gold.tbl_app_user)" },
        { name: "Auth", description: "Signed-in user" },
        { name: "Files", description: "Attachment files on local disk (development storage)" },
        { name: "Health", description: "Service health check" },
      ],
    },
    apis: [routeFiles],
  });
};

export const swaggerSpec = buildSpec();

export default swaggerSpec;
