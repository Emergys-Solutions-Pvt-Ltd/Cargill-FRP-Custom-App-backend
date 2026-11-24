// ─── Request bodies (shapes guaranteed by ticket.schema.ts) ────────────────────

export type TicketTypeFilter = "ALL" | "SERVICE_REQUEST" | "INCIDENT" | "TASK";

export const SORTABLE_COLS = [
  "ticketStatus",
  "ticketOpenDate",
  "ticketShortDesc",
  "ticketDescription",
  "ticketType",
  "staffName",
  "ticketId",
  "clientId",
  "ticketFormName",
  "contact",
] as const;

export type SortableColumn = (typeof SORTABLE_COLS)[number];
export type SortDirection = "asc" | "desc";

export interface SortItem {
  col: SortableColumn;
  dir: SortDirection;
}

/** Filter criteria shared by get-data and get-filter-options. */
export interface TicketFilters {
  ticketType?: TicketTypeFilter;
  queue?: string[];
  priority?: number[];
  status?: string[];
  employee?: string[];
  requestor?: string[];
  categoryLevel1?: string[];
  categoryLevel2?: string[];
  categoryLevel3?: string[];
  shortDescription?: string;
  description?: string;
  resolution?: string;
  openDateFrom?: string;
  openDateTo?: string;
  dueDateFrom?: string;
  dueDateTo?: string;
  resolveDateFrom?: string;
  resolveDateTo?: string;
  closedDateFrom?: string;
  closedDateTo?: string;
  globalSearch?: string;
}

/** Caller identity echoed by the UI — cross-checked against the JWT in the controller. */
export interface CallerIdentity {
  userId?: number;
  roleCode?: string;
}

export type GetFilterOptionsBody = TicketFilters & CallerIdentity;

export interface GetTicketsBody extends GetFilterOptionsBody {
  page: number;
  pageSize: number;
  sort: SortItem[];
}

export interface TicketIdBody {
  ticketId: string;
}

export interface DownloadBody {
  attachmentId: string;
  relativePath: string;
  isPreview: boolean;
  userId: string;
  userName: string;
  userRole: string;
}

// ─── Model helpers ─────────────────────────────────────────────────────────────

export type TableMode = "INCIDENT_ONLY" | "TASK_ONLY" | "UNION";

export interface WhereClause {
  whereClause: string;
  params: unknown[];
}

// ─── DB rows ───────────────────────────────────────────────────────────────────

export interface TicketListRow {
  id: string;
  ticketShortDesc: string | null;
  ticketDescription: string | null;
  ticketType: string;
  ticketStatus: string | null;
  staffName: string | null;
  ticketId: string;
  clientId: string | null;
  ticketFormName: string | null;
  ticketOpenDate: Date | null;
  contact?: string | null;
}

export interface CountRow {
  total: string;
}

export interface DistinctValueRow {
  value: string | number | null;
}

export interface ServiceRequestFormRow {
  contact: string | null;
  employee: string | null;
  requestor: string | null;
  selfServiceRequestor: string | null;
  fromEmailAddress: string | null;
  template: string | null;
  requestDefinition: string | null;
  categoryLevel1: string | null;
  categoryLevel2: string | null;
  categoryLevel3: string | null;
  categoryMoreInfo: string | null;
  shortDescription: string | null;
  reopenReason: string | null;
  description: string | null;
  resolution: string | null;
  totalWorkTimeMinutes: number | string | null;
  transactionCount: number | string | null;
  emailSentTo: string | null;
  incidentType: string | null;
  allTasksClosedController: boolean | string | null;
  incidentSource: string | null;
  followUp: boolean | string | null;
  escalatedIssue: boolean | string | null;
  impact: string | null;
  urgency: string | null;
  priority: string | null;
  status: string | null;
  firstCallResolution: boolean | string | null;
  closureCategory: string | null;
  resolvedDate: Date | null;
  dueDate: Date | null;
  closedDate: Date | null;
  respondedDate: Date | null;
  queue: string | null;
  staff: string | null;
}

export interface TaskFormRow {
  contact: string | null;
  incidentStaffEmail: string | null;
  template: string | null;
  taskCategoryMoreInfo: string | null;
  taskDescription: string | null;
  resolution: string | null;
  incidentServiceRequest: string | null;
  transactionCount: number | string | null;
  impact: string | null;
  urgency: string | null;
  priority: string | null;
  status: string | null;
  followUp: boolean | string | null;
  firstCallResolution: boolean | string | null;
  openDate: Date | null;
  scheduleStart: Date | null;
  schedulEnd: Date | null;
  queue: string | null;
  staff: string | null;
  dueDate: Date | null;
  closeDate: Date | null;
}

export interface SubmittedFormRow {
  input: string | null;
  response: string | null;
}

/** Detail-section rows are passed straight through to the client. */
export type DetailRow = Record<string, unknown>;

// ─── Service DTOs ──────────────────────────────────────────────────────────────

export interface Pagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface TicketList {
  tickets: TicketListRow[];
  pagination: Pagination;
}

export interface TicketDetailSections {
  actionHistory: DetailRow[];
  notesAndAttachments: DetailRow[];
  incidentHistory: DetailRow[];
  linkedTasks: DetailRow[];
  linkedIncidents: DetailRow[];
}

export type SubmittedFormItem =
  | { type: "header"; title: string | null }
  | { type: "field"; label: string | null; value: string | null };

export interface FilterOptions {
  queue: unknown[];
  priority: unknown[];
  status: unknown[];
  employee: unknown[];
  requestor: unknown[];
  categoryLevel1: unknown[];
  categoryLevel2: unknown[];
  categoryLevel3: unknown[];
}
