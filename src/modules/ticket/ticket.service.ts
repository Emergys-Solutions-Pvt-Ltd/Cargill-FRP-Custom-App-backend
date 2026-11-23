import type { QueryResult } from "pg";
import {
  buildIncidentWhereClause,
  buildTaskWhereClause,
  countIncidentTickets,
  countTaskTickets,
  countUnionTickets,
  incrementAttachmentDownloadCount,
  insertAttachmentViewLog,
  queryActionHistory,
  queryIncidentDistinct,
  queryIncidentHistory,
  queryIncidentTickets,
  queryLinkedIncidents,
  queryLinkedIncidentsForTask,
  queryLinkedTasks,
  queryNotesAndAttachments,
  queryServiceRequestFormDetails,
  querySubmittedForm,
  queryTaskActionHistory,
  queryTaskDistinct,
  queryTaskFormDetails,
  queryTaskIncidentHistory,
  queryTaskTickets,
  queryUnionDistinct,
  queryUnionTickets,
  resolveTableMode,
} from "./ticket.model.js";
import type {
  CountRow,
  DetailRow,
  DistinctValueRow,
  FilterOptions,
  SortItem,
  SubmittedFormItem,
  TicketDetailSections,
  TicketFilters,
  TicketList,
  TicketListRow,
} from "./ticket.types.js";

/** Fetches all detail sections for a service request / incident in parallel. */
export const fetchTicketDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<TicketDetailSections> => {
  const [
    actionHistoryResult,
    notesAttachmentsResult,
    incidentHistoryResult,
    linkedTasksResult,
    linkedIncidentsResult,
  ] = await Promise.all([
    queryActionHistory(ticketId),
    queryNotesAndAttachments(ticketId),
    queryIncidentHistory(ticketId),
    queryLinkedTasks(ticketId),
    queryLinkedIncidents(ticketId),
  ]);

  return {
    actionHistory: actionHistoryResult.rows,
    notesAndAttachments: notesAttachmentsResult.rows,
    incidentHistory: incidentHistoryResult.rows,
    linkedTasks: linkedTasksResult.rows,
    linkedIncidents: linkedIncidentsResult.rows,
  };
};

/** Fetches data for the Service Request detail accordions. Returns null if not found. */
export const fetchServiceRequestFormDetails = async ({ ticketId }: { ticketId: string }) => {
  const result = await queryServiceRequestFormDetails(ticketId);
  const ticket = result.rows[0];

  if (!ticket) return null;

  return {
    clientDetails: {
      contact: ticket.contact,
      employee: ticket.employee,
      requestor: ticket.requestor,
      selfServiceRequestor: ticket.selfServiceRequestor,
      fromEmailAddress: ticket.fromEmailAddress,
    },
    incidentDetails: {
      template: ticket.template,
      requestDefinition: ticket.requestDefinition,
      categoryLevel1: ticket.categoryLevel1,
      categoryLevel2: ticket.categoryLevel2,
      categoryLevel3: ticket.categoryLevel3,
      categoryMoreInfo: ticket.categoryMoreInfo,
      shortDescription: ticket.shortDescription,
      reopenReason: ticket.reopenReason,
      description: ticket.description,
      resolution: ticket.resolution,
      totalWorkTimeMinutes: ticket.totalWorkTimeMinutes,
      transactionCount: ticket.transactionCount,
      emailSentTo: ticket.emailSentTo,
      incidentType: ticket.incidentType,
      allTasksClosedController: ticket.allTasksClosedController,
      incidentSource: ticket.incidentSource,
      followUp: ticket.followUp,
      escalatedIssue: ticket.escalatedIssue,
    },
    statusAndPriority: {
      impact: ticket.impact,
      urgency: ticket.urgency,
      priority: ticket.priority,
      status: ticket.status,
      firstCallResolution: ticket.firstCallResolution,
      closureCategory: ticket.closureCategory,
    },
    dateAndTimeDetails: {
      resolvedDate: ticket.resolvedDate,
      dueDate: ticket.dueDate,
      closedDate: ticket.closedDate,
      respondedDate: ticket.respondedDate,
    },
    assignmentDetails: {
      queue: ticket.queue,
      staff: ticket.staff,
    },
  };
};

// ---------------------------------------------------------------------------
// Task services
// ---------------------------------------------------------------------------

/** Fetches task form details (same shape as service request form). Returns null if not found. */
export const fetchTaskFormDetails = async ({ taskId }: { taskId: string }) => {
  const result = await queryTaskFormDetails(taskId);
  const ticket = result.rows[0];
  if (!ticket) return null;

  return {
    clientDetails: {
      contact: ticket.contact,
      incidentStaffEmail: ticket.incidentStaffEmail,
    },
    taskDetails: {
      template: ticket.template,
      taskCategoryMoreInfo: ticket.taskCategoryMoreInfo,
      taskDescription: ticket.taskDescription,
      resolution: ticket.resolution,
      incidentServiceRequest: ticket.incidentServiceRequest,
      transactionCount: ticket.transactionCount,
    },
    statusAndPriority: {
      impact: ticket.impact,
      urgency: ticket.urgency,
      priority: ticket.priority,
      status: ticket.status,
      followUp: ticket.followUp,
      firstCallResolution: ticket.firstCallResolution,
    },
    dateAndTimeDetails: {
      openDate: ticket.openDate,
      dueDate: ticket.dueDate,
      scheduleStart: ticket.scheduleStart,
      schedulEnd: ticket.schedulEnd,
      closeDate: ticket.closeDate,
    },
    assignmentDetails: {
      queue: ticket.queue,
      staff: ticket.staff,
    },
  };
};

/** Fetches all accordion detail sections for a task in parallel. */
export const fetchTaskDetails = async ({
  taskId,
}: {
  taskId: string;
}): Promise<TicketDetailSections> => {
  const [
    actionHistoryResult,
    notesAttachmentsResult,
    incidentHistoryResult,
    linkedTasksResult,
    linkedIncidentsResult,
  ] = await Promise.all([
    queryTaskActionHistory(taskId),
    queryNotesAndAttachments(taskId),
    queryTaskIncidentHistory(taskId),
    queryLinkedTasks(taskId),
    queryLinkedIncidentsForTask(taskId),
  ]);

  return {
    actionHistory: actionHistoryResult.rows,
    notesAndAttachments: notesAttachmentsResult.rows,
    incidentHistory: incidentHistoryResult.rows,
    linkedTasks: linkedTasksResult.rows,
    linkedIncidents: linkedIncidentsResult.rows,
  };
};

/**
 * Fetches the submitted form for a service request and transforms rows:
 *   - response === "header section" (case-insensitive) → { type: "header", title }
 *   - otherwise                                        → { type: "field", label, value }
 * Zero hard-coded knowledge of header names — the DB drives everything.
 */
export const fetchSubmittedForm = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<SubmittedFormItem[]> => {
  const result = await querySubmittedForm(ticketId);

  return result.rows.map((row): SubmittedFormItem => {
    const normalizedResponse = String(row.response ?? "")
      .trim()
      .toLowerCase();

    if (normalizedResponse === "header section") {
      return { type: "header", title: row.input };
    }

    return { type: "field", label: row.input, value: row.response };
  });
};

export interface FetchTicketsParams extends TicketFilters {
  page: number;
  pageSize: number;
  sort?: SortItem[];
}

/**
 * Fetches paginated, filtered tickets.
 * Selects table mode (INCIDENT_ONLY / TASK_ONLY / UNION) from the filters.
 */
export const fetchTickets = async ({
  page,
  pageSize,
  sort = [],
  ...filters
}: FetchTicketsParams): Promise<TicketList> => {
  const offset = (page - 1) * pageSize;
  const mode = resolveTableMode(filters);

  let dataResult: QueryResult<TicketListRow>;
  let countResult: QueryResult<CountRow>;

  if (mode === "INCIDENT_ONLY") {
    const { whereClause, params } = buildIncidentWhereClause(filters);
    [dataResult, countResult] = await Promise.all([
      queryIncidentTickets(whereClause, params, pageSize, offset),
      countIncidentTickets(whereClause, params),
    ]);
  } else if (mode === "TASK_ONLY") {
    const { whereClause, params } = buildTaskWhereClause(filters);
    [dataResult, countResult] = await Promise.all([
      queryTaskTickets(whereClause, params, pageSize, offset),
      countTaskTickets(whereClause, params),
    ]);
  } else {
    // UNION — build both WHERE clauses independently
    const inc = buildIncidentWhereClause(filters);
    const task = buildTaskWhereClause(filters);
    [dataResult, countResult] = await Promise.all([
      queryUnionTickets(
        inc.whereClause,
        inc.params,
        task.whereClause,
        task.params,
        pageSize,
        offset,
        sort,
      ),
      countUnionTickets(inc.whereClause, inc.params, task.whereClause, task.params),
    ]);
  }

  const total = parseInt(countResult.rows[0]?.total ?? "0", 10);
  const totalPages = Math.ceil(total / pageSize);

  return {
    tickets: dataResult.rows,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

// ---------------------------------------------------------------------------
// Filter options (dependent dropdowns)
// ---------------------------------------------------------------------------

/**
 * Returns available dropdown options constrained by the current filters.
 * Options for queue, priority, status are dependent on each other.
 * employee, requestor and category levels are incident-only.
 */
export const fetchFilterOptions = async (filters: TicketFilters = {}): Promise<FilterOptions> => {
  const mode = resolveTableMode(filters);

  const inc = buildIncidentWhereClause(filters);
  const task = buildTaskWhereClause(filters);

  const toValues = (result: QueryResult<DistinctValueRow>): unknown[] =>
    result.rows.map((r) => r.value).filter(Boolean);

  const getDistinct = (col: string, incidentOnly = false): Promise<unknown[]> => {
    // incident-only column in TASK_ONLY mode — column doesn't exist in task, return empty
    if (incidentOnly && mode === "TASK_ONLY") return Promise.resolve([]);

    if (incidentOnly || mode === "INCIDENT_ONLY") {
      return queryIncidentDistinct(col, inc.whereClause, inc.params).then(toValues);
    }
    if (mode === "TASK_ONLY") {
      return queryTaskDistinct(col, task.whereClause, task.params).then(toValues);
    }
    // UNION — distinct from the combined view
    return queryUnionDistinct(col, inc.whereClause, inc.params).then(toValues);
  };

  const [
    queue,
    priority,
    status,
    employee,
    requestor,
    categoryLevel1,
    categoryLevel2,
    categoryLevel3,
  ] = await Promise.all([
    getDistinct("queue_name__c"),
    getDistinct("bmcservicedesk__priority_id__c"),
    getDistinct("bmcservicedesk__status_id__c"),
    getDistinct("Employee_Name_Formula__c"), // incident only
    getDistinct("requestor_contact_formula__c"), // incident only
    getDistinct("tier_1__c"), // incident only
    getDistinct("tier_2__c"), // incident only
    getDistinct("tier_3__c"), // incident only
  ]);

  return {
    queue,
    priority,
    status,
    employee,
    requestor,
    categoryLevel1,
    categoryLevel2,
    categoryLevel3,
  };
};

/** Increment download_count on the attachment row by 1. */
export const logAttachmentDownload = async ({
  attachmentId,
}: {
  attachmentId: string;
}): Promise<DetailRow | undefined> => {
  const result = await incrementAttachmentDownloadCount(attachmentId);
  return result.rows[0];
};

/** Log a preview (view) event for an attachment. */
export const logAttachmentView = async ({
  attachmentId,
  userId,
  userName,
  userRole,
}: {
  attachmentId: string;
  userId: string;
  userName: string;
  userRole: string;
}): Promise<DetailRow | undefined> => {
  const result = await insertAttachmentViewLog(attachmentId, userId, userName, userRole);
  return result.rows[0];
};
