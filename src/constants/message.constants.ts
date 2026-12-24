import type { MessageConfig } from "../types/common.js";

export const MESSAGES = {
  // ─── Generic ──────────────────────────────────────────────────────────────────
  healthCheck: {
    statusCode: 200,
    statusFlag: true,
    messageText: "server running successful !",
  },
  healthDegraded: {
    statusCode: 503,
    statusFlag: false,
    messageText: "Service is degraded: one or more health checks failed.",
  },
  internalServerError: {
    statusFlag: false,
    statusCode: 500,
    messageText: "Internal Server Error",
  },
  badRequest: {
    statusFlag: false,
    statusCode: 400,
    messageText: "The request body is not valid JSON.",
  },
  unauthorized: {
    statusFlag: false,
    statusCode: 401,
    messageText: "Unauthorized Request",
  },
  forbidden: {
    statusFlag: false,
    statusCode: 403,
    messageText: "Forbidden access",
  },
  notFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Resource not found.",
  },
  conflict: {
    statusFlag: false,
    statusCode: 409,
    messageText: "A record with the same value already exists.",
  },
  payloadTooLarge: {
    statusFlag: false,
    statusCode: 413,
    messageText: "The request body is too large.",
  },
  validationError: {
    statusFlag: false,
    statusCode: 422,
    messageText: "Validation failed. Please check the errors and try again.",
  },
  tooManyRequests: {
    statusFlag: false,
    statusCode: 429,
    messageText: "Too many requests. Please wait a moment and try again.",
  },
  serviceUnavailable: {
    statusFlag: false,
    statusCode: 503,
    messageText: "The request took too long. Please narrow the search and try again.",
  },

  // ─── Auth ─────────────────────────────────────────────────────────────────────
  accessVerified: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Access verified successfully",
  },
  loggedOut: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Signed out successfully.",
  },
  languageUpdated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Language preference saved.",
  },

  // ─── Invoice apps (Rosario GO, Freight Processing, LATAM) ─────────────────────
  invoicesFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Invoices fetched successfully.",
  },
  filterOptionsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Filter options fetched successfully.",
  },
  invoiceDetailsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Invoice details fetched successfully.",
  },
  ccppFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "CCPP lines fetched successfully.",
  },
  emailFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Invoice email fetched successfully.",
  },
  attachmentsFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Attachments fetched successfully.",
  },
  invoiceNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Invoice not found.",
  },

  // ─── Attachments ──────────────────────────────────────────────────────────────
  fileLinkCreated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "File link created successfully.",
  },
  downloadHistoryFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Download history fetched successfully.",
  },
  attachmentNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "Attachment not found.",
  },
  fileLinkInvalid: {
    statusFlag: false,
    statusCode: 403,
    messageText: "File link is invalid or has expired.",
  },
  fileNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "File not found.",
  },

  // ─── Admin: users ─────────────────────────────────────────────────────────────
  usersFetched: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Users fetched successfully.",
  },
  userAdded: {
    statusFlag: true,
    statusCode: 200,
    messageText: "User added successfully.",
  },
  userUpdated: {
    statusFlag: true,
    statusCode: 200,
    messageText: "User updated successfully.",
  },
  usersDeleted: {
    statusFlag: true,
    statusCode: 200,
    messageText: "Users deleted successfully.",
  },
  userAlreadyExists: {
    statusFlag: false,
    statusCode: 409,
    messageText: "A user with this email already exists.",
  },
  userNameAlreadyExists: {
    statusFlag: false,
    statusCode: 409,
    messageText: "User name already exists.",
  },
  userNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "User not found.",
  },
  usersNotFound: {
    statusFlag: false,
    statusCode: 404,
    messageText: "One or more users were not found. Nothing was deleted.",
  },
  cannotDeleteSelf: {
    statusFlag: false,
    statusCode: 422,
    messageText: "You can't delete your own account.",
  },
  cannotChangeOwnRole: {
    statusFlag: false,
    statusCode: 422,
    messageText: "You can't change your own role.",
  },
  cannotChangeOwnEmail: {
    statusFlag: false,
    statusCode: 422,
    messageText: "You can't change your own email.",
  },
  lastSysadmin: {
    statusFlag: false,
    statusCode: 409,
    messageText: "At least one admin must remain. Nothing was changed.",
  },
} as const satisfies Record<string, MessageConfig>;

export type MessageKey = keyof typeof MESSAGES;
