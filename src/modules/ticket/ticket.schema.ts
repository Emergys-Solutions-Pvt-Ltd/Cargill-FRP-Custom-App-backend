import Joi from "joi";
import { SORTABLE_COLS } from "./ticket.types.js";
import type {
  DownloadBody,
  GetFilterOptionsBody,
  GetTicketsBody,
  SortItem,
  TicketIdBody,
} from "./ticket.types.js";

const multiSelect = () => Joi.array().items(Joi.string().trim()).single().default([]);

const multiSelectInteger = () => Joi.array().items(Joi.number().integer()).single().default([]);

const dateStr = () => Joi.string().isoDate().optional();

// Shared filter fields — used by both get-data and get-filter-options
export const filterFields = {
  userId: Joi.number().integer().optional(),
  roleCode: Joi.string().trim().optional(),
  ticketType: Joi.string().valid("ALL", "SERVICE_REQUEST", "INCIDENT", "TASK").default("ALL"),
  queue: multiSelect(),
  priority: multiSelectInteger(),
  status: multiSelect(),
  employee: multiSelect(), // incident-only
  requestor: multiSelect(), // incident-only
  categoryLevel1: multiSelect(), // incident-only
  categoryLevel2: multiSelect(), // incident-only
  categoryLevel3: multiSelect(), // incident-only
  shortDescription: Joi.string().trim().max(200).optional(),
  description: Joi.string().trim().max(200).optional(),
  resolution: Joi.string().trim().max(200).optional(),
  openDateFrom: dateStr(),
  openDateTo: dateStr(),
  dueDateFrom: dateStr(),
  dueDateTo: dateStr(),
  resolveDateFrom: dateStr(), // incident-only
  resolveDateTo: dateStr(), // incident-only
  closedDateFrom: dateStr(),
  closedDateTo: dateStr(),
  globalSearch: Joi.string().trim().max(500).optional(),
};

const sortItemSchema = Joi.object<SortItem>({
  col: Joi.string()
    .valid(...SORTABLE_COLS)
    .required()
    .messages({
      "any.only": `"col" must be one of: ${SORTABLE_COLS.join(", ")}`,
    }),
  dir: Joi.string().valid("asc", "desc").required().messages({
    "any.only": '"dir" must be "asc" or "desc"',
  }),
});

export const getTicketsSchema = Joi.object<GetTicketsBody>({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
  ...filterFields,
  sort: Joi.array()
    .items(sortItemSchema)
    .max(5) // guard against absurdly large sort arrays
    .default([])
    .optional(),
});

export const getFilterOptionsSchema = Joi.object<GetFilterOptionsBody>({
  ...filterFields,
});

export const getTicketDetailsSchema = Joi.object<TicketIdBody>({
  ticketId: Joi.string().trim().required(),
});

export const downloadSchema = Joi.object<DownloadBody>({
  attachmentId: Joi.string().trim().required(),
  relativePath: Joi.string().trim().required(),
  isPreview: Joi.boolean().required(),
  userId: Joi.string().trim().required(),
  userName: Joi.string().trim().required(),
  userRole: Joi.string().trim().required(),
});
