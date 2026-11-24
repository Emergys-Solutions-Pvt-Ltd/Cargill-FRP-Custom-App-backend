import type { QueryResult } from "pg";
import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import logger from "../../utils/logger.js";
import type {
  CountRow,
  DetailRow,
  DistinctValueRow,
  ServiceRequestFormRow,
  SortItem,
  SubmittedFormRow,
  TableMode,
  TaskFormRow,
  TicketFilters,
  TicketListRow,
  WhereClause,
} from "./ticket.types.js";
import { SORTABLE_COLS } from "./ticket.types.js";

/** Queries paginated ticket rows (legacy unfiltered list). */
export const queryTickets = (
  pageSize: number,
  offset: number,
): Promise<QueryResult<TicketListRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
    id as id,
        bmcrf_short_description__c AS "ticketShortDesc",
        bmcservicedesk__incidentdescription__c AS "ticketDescription",
        CASE
            WHEN bmcservicedesk__isservicerequest__c = TRUE THEN 'serviceRequest'
            ELSE 'incident'
        END as "ticketType",
        bmcservicedesk__status_id__c AS "ticketStatus",
        bmcrf_staff_firstname__c AS "staffName",
        name AS "ticketId",
        BMCServiceDesk__clientId__c as "clientId",
        request_definition_formula__c AS "ticketFormName",
        createddate::timestamp AS "ticketOpenDate"
    FROM ${ticketSchema}.bmcservicedesk__incident__c
    UNION ALL
    SELECT
        id as id,
        BMCServiceDesk__shortDescription__c AS "ticketShortDesc",
        bmcservicedesk__taskdescription__c AS "ticketDescription",
        'task' AS "ticketType",
        bmcservicedesk__status_id__c AS "ticketStatus",
        staff_formula__c AS "staffName",
        name AS "ticketId",
        BMCServiceDesk__Client_ID__c as "clientId",
        null AS "ticketFormName",
        BMCServiceDesk__openDateTime__c::timestamp AS "ticketOpenDate"
    FROM ${ticketSchema}.bmcservicedesk__task__c

    ORDER BY "ticketOpenDate" DESC
    LIMIT $1 OFFSET $2
  `;

  return getPool().query<TicketListRow>(sql, [pageSize, offset]);
};

/** Counts total tickets (legacy). */
export const countTickets = (): Promise<QueryResult<CountRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
   WITH combined AS (
        SELECT name
        FROM ${ticketSchema}.bmcservicedesk__incident__c
        UNION ALL

        SELECT name
        FROM ${ticketSchema}.bmcservicedesk__task__c
    )
    SELECT COUNT(*) AS total
    FROM combined
  `;

  return getPool().query<CountRow>(sql);
};

/**
 * Fetches the Service Request fields required by the detail screen.
 * The source table/columns deliberately use the actual Salesforce replica names.
 *
 * @param ticketId Salesforce incident id
 */
export const queryServiceRequestFormDetails = (
  ticketId: string,
): Promise<QueryResult<ServiceRequestFormRow>> => {
  const { ticketSchema } = getConfig();

  const sql = `
    SELECT
      contact_formula__c            AS "contact",
      Employee_Name_Formula__c                         AS "employee",
      requestor_contact_formula__c                    AS "requestor",
      self_service_requestor_formula__c               AS "selfServiceRequestor",
      From_Email_Address__c                   AS "fromEmailAddress",

      template_name_formula__c           AS "template",
      request_definition_formula__c  AS "requestDefinition",
      HR_Category_Level_1__c                  AS "categoryLevel1",
      HR_Category_Level_2__c                  AS "categoryLevel2",
      HR_Category_Level_3__c                  AS "categoryLevel3",
      Category_More_Info__c                   AS "categoryMoreInfo",
      bmcrf_short_description__c             AS "shortDescription",
      bmcrf_cbs_reopen_reason__c             AS "reopenReason",
      BMCServiceDesk__incidentDescription__c  AS "description",
      BMCServiceDesk__incidentResolution__c   AS "resolution",
      BMCServiceDesk__TotalWorkTime__c        AS "totalWorkTimeMinutes",
      Transaction_Count__c                    AS "transactionCount",
      Email_Sent_To__c                        AS "emailSentTo",
      BMCServiceDesk__IncidentType__c         AS "incidentType",
      BMCServiceDesk__AlltaskCloseController__c AS "allTasksClosedController",
      BMCServiceDesk__contactType__c          AS "incidentSource",
      BMCServiceDesk__followUp__c             AS "followUp",
      bmcrf_escalated_issue__c               AS "escalatedIssue",

      BMCServiceDesk__Impact_Id__c             AS "impact",
      BMCServiceDesk__Urgency_ID__c            AS "urgency",
      BMCServiceDesk__Priority_ID__c           AS "priority",
      BMCServiceDesk__Status_ID__c             AS "status",
      BMCServiceDesk__firstCallResolution__c  AS "firstCallResolution",
      BMCServiceDesk__ClosureCategory__c      AS "closureCategory",

      Resolved_Date__c::timestamp                       AS "resolvedDate",
      BMCServiceDesk__dueDateTime__c::timestamp          AS "dueDate",
      BMCServiceDesk__closeDateTime__c::timestamp        AS "closedDate",
      BMCServiceDesk__respondedDateTime__c ::timestamp   AS "respondedDate",

      bmcservicedesk__queue__c                AS "queue",
      Staff_Email__c             AS "staff"
    FROM ${ticketSchema}.bmcservicedesk__incident__c
    WHERE id = $1
  `;

  return getPool().query<ServiceRequestFormRow>(sql, [ticketId]);
};

/** Fetches action history for a ticket. */
export const queryActionHistory = (ticketId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    select
    bmcservicedesk__actionid__c as "action" ,
    name as "incidentHistoryId",
    bmcservicedesk__reply_console__c as "reply",
    bmcservicedesk__date__c as "date",
  sender_formula__c as "sender",
  bmcservicedesk__note__c as "note",
  bmcservicedesk__description__c as "description",
  bmcservicedesk__duration__c as "duration"
   from ${ticketSchema}.bmcservicedesk__incidenthistory__c ih
 where bmcservicedesk__fkincident__c = $1
 ORDER BY ih.bmcservicedesk__date__c DESC;
  `;

  return getPool().query<DetailRow>(sql, [ticketId]);
};

/** Fetches notes and attachments (with preview log) for a ticket or task. */
export const queryNotesAndAttachments = (ticketId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
      SELECT
      a.name as "title",
      a.lastmodifieddate AS "lastModifiedDate",
      a.created_by_user as "createdBy" ,
      a.s3absolutepath as "filePath",
      a.s3relativepath as "relativePath",
      a.id as "attachmentId",
      a.download_count,
      COALESCE(vl.preview_list, '[]'::json) AS preview_list
    FROM ${ticketSchema}.attachment a
    LEFT JOIN (
      SELECT
        attachment_id,
        json_agg(
          json_build_object('user_name', user_name,'viewed_at', viewed_at,'user_role',user_role)
          ORDER BY viewed_at DESC
        ) AS preview_list
      FROM ${ticketSchema}.attachment_view_logs
      GROUP BY attachment_id
    ) vl ON vl.attachment_id = a.id
    WHERE a.parentid  = $1
    ORDER BY a.lastmodifieddate DESC
  `;

  return getPool().query<DetailRow>(sql, [ticketId]);
};

/** Fetches field-change history for a ticket. */
export const queryIncidentHistory = (ticketId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
     select
      "CreatedDate" as "Date",
      "CreatedByName" as "User",
      "Action" as "Actions"
     from ${ticketSchema}.bmcservicedesk__Incident__History	where "ParentId" = $1 order by "Seq" asc
  `;

  return getPool().query<DetailRow>(sql, [ticketId]);
};

/** Fetches tasks linked to a ticket. */
export const queryLinkedTasks = (ticketId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
  select
  name as "taskId",
  bmcservicedesk__status_id__c as "status",
  bmcservicedesk__taskdescription__c  as "taskDescription",
  bmcservicedesk__queue__c as "queue",
  bmcservicedesk__duedatetime__c as "dueDate",
  staff_formula__c as "staff"
  from ${ticketSchema}.bmcservicedesk__task__c where bmcservicedesk__fkincident__c = $1

  `;

  return getPool().query<DetailRow>(sql, [ticketId]);
};

/** Fetches the incident number for a ticket id. */
export const queryLinkedIncidents = (ticketId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    select
    name as "incidentId"
     from ${ticketSchema}.bmcservicedesk__incident__c	where id = $1
  `;

  return getPool().query<DetailRow>(sql, [ticketId]);
};

/** Fetches the Task fields required by the task form detail screen. */
export const queryTaskFormDetails = (taskId: string): Promise<QueryResult<TaskFormRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      "contact_formula__c"                      AS "contact",
      "incident_staff_email__c"               AS "incidentStaffEmail",
      "template_formula__c"                   AS "template",

      "task_category_more_info__c"                AS "taskCategoryMoreInfo",
      "bmcservicedesk__taskdescription__c"           AS "taskDescription",
      "bmcservicedesk__taskresolution__c"                  AS "resolution",
      "incident_formula__c"                  AS "incidentServiceRequest",
      "transaction_count__c"                  AS "transactionCount",
      "bmcservicedesk__impact_id__c"                   AS "impact",
      "bmcservicedesk__urgency_id__c"             AS "urgency",
      "bmcservicedesk__priority_id__c"             AS "priority",
      "bmcservicedesk__status_id__c"  AS "status",
      "follow_up__c"   AS "followUp",
      "first_call_resolution__c"        AS "firstCallResolution",
      "bmcservicedesk__opendatetime__c"                    AS "openDate",
      "bmcservicedesk__scheduled_start_date__c"                        AS "scheduleStart",
      "bmcservicedesk__scheduled_end_date__c"         AS "schedulEnd",
      "bmcservicedesk__queue__c" AS "queue",
      "staff_formula__c"          AS "staff",
      "bmcservicedesk__duedatetime__c" AS "dueDate",
      "bmcservicedesk__closedatetime__c" AS "closeDate"
    FROM ${ticketSchema}.bmcservicedesk__task__c
    WHERE id = $1
  `;

  return getPool().query<TaskFormRow>(sql, [taskId]);
};

// ---------------------------------------------------------------------------
// Task detail queries
// ---------------------------------------------------------------------------

/** Fetches action history for a task. */
export const queryTaskActionHistory = (taskId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
    bmcservicedesk__action_id__c   as "action",
    name as "incidentHistoryId",
    bmcservicedesk__reply__c as "reply",
    bmcservicedesk__date__c as "dateTime",
    sender_formula__c as "sender",
    bmcservicedesk__description__c as "description",
    bmcservicedesk__note__c as "note"
    FROM gold.bmcservicedesk__taskhistory__c
    WHERE bmcservicedesk__taskid__c in (select name
from
${ticketSchema}.bmcservicedesk__task__c
where id=$1
)
 ORDER BY bmcservicedesk__date__c DESC;`;

  return getPool().query<DetailRow>(sql, [taskId]);
};

/**
 * Fetches notes and attachments for a task.
 * NOTE: placeholder (empty SELECT list) — unused; tasks use queryNotesAndAttachments.
 */
export const queryTaskNotesAndAttachments = (taskId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT

    FROM ${ticketSchema}.bmcservicedesk__taskhistory__c
    WHERE id = $1
    ORDER BY last_modified DESC
  `;

  return getPool().query<DetailRow>(sql, [taskId]);
};

/** Fetches approval history for a task. NOTE: placeholder table — currently unused. */
export const queryTaskApprovalHistory = (taskId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();

  const sql = `
    SELECT *
    FROM ${ticketSchema}.approval_history_table
    WHERE ticket_id = $1
    ORDER BY step_approved_date DESC
  `;

  return getPool().query<DetailRow>(sql, [taskId]);
};

/** Fetches field-change history for a task. */
export const queryTaskIncidentHistory = (taskId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
    "CreatedDate" as "Date",
    "CreatedByName" as "User",
    "Action" as "Actions"
    FROM ${ticketSchema}.bmcservicedesk__task__History
    WHERE "ParentId" = $1 order by "Seq" asc
  `;

  return getPool().query<DetailRow>(sql, [taskId]);
};

/** Fetches linked tasks for a task. NOTE: placeholder table — currently unused. */
export const queryTaskLinkedTasks = (taskId: string): Promise<QueryResult<DetailRow>> => {
  const sql = `
    SELECT

    FROM gold1.linked_tasks_table
    WHERE ticket_id = $1
    ORDER BY due_date ASC
  `;

  return getPool().query<DetailRow>(sql, [taskId]);
};

/** Fetches linked incidents for a task. NOTE: placeholder table — currently unused. */
export const queryTaskLinkedIncidents = (taskId: string): Promise<QueryResult<DetailRow>> => {
  const sql = `
    SELECT *
    FROM gold1.linked_incidents_table
    WHERE ticket_id = $1
  `;

  return getPool().query<DetailRow>(sql, [taskId]);
};

/**
 * Fetches submitted form inputs/responses for a service request.
 *
 * Column semantics:
 *   bmcservicedesk__input__c    — label text (or header title when response = "header section")
 *   bmcservicedesk__response__c — response value, OR the literal "header section"
 *
 * @param ticketId Salesforce incident ID (e.g. alTUv00000HdlwXMAR)
 */
export const querySubmittedForm = (ticketId: string): Promise<QueryResult<SubmittedFormRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      bmcservicedesk__input__c    AS "input",
      bmcservicedesk__response__c AS "response"
    FROM ${ticketSchema}.bmcservicedesk__srm_requestdetailinputs__c bsrc
    WHERE bmcservicedesk__fkrequestdetail__c = (
      SELECT id
      FROM ${ticketSchema}.bmcservicedesk__srm_requestdetail__c bsrc2
      WHERE bsrc2.bmcservicedesk__fkincident__c = $1
    )
    and is_not_visible is null
    ORDER BY bsrc.bmcservicedesk__order__c
  `;

  return getPool().query<SubmittedFormRow>(sql, [ticketId]);
};

// ---------------------------------------------------------------------------
// WHERE clause builder helpers
// ---------------------------------------------------------------------------

/**
 * Decides which table(s) a filtered query hits.
 * Currently always "UNION" (backed by the mv_ticket_it materialized view); the
 * INCIDENT_ONLY / TASK_ONLY routing is intentionally disabled.
 */
export const resolveTableMode = (_filters: TicketFilters = {}): TableMode => {
  // if (ticketType === "TASK") return "TASK_ONLY";
  // if (ticketType === "SERVICE_REQUEST" || ticketType === "INCIDENT") return "INCIDENT_ONLY";
  // if (employee?.length || requestor?.length || resolveDateFrom || resolveDateTo ||
  //     categoryLevel1?.length || categoryLevel2?.length || categoryLevel3?.length) {
  //   return "INCIDENT_ONLY";
  // }
  return "UNION";
};

/** Appends `column IN ($n, ...)` for a non-empty multi-select filter. */
const pushInFilter = (
  conditions: string[],
  params: unknown[],
  column: string,
  values: readonly unknown[] | undefined,
  nextIdx: () => number,
): void => {
  if (!values?.length) return;
  const ph = values.map(() => `$${nextIdx()}`).join(", ");
  conditions.push(`${column} IN (${ph})`);
  params.push(...values);
};

/** Appends a single-param condition when `value` is set. */
const pushParamFilter = (
  conditions: string[],
  params: unknown[],
  build: (placeholder: string) => string,
  value: unknown,
  nextIdx: () => number,
): void => {
  if (!value) return;
  conditions.push(build(`$${nextIdx()}`));
  params.push(value);
};

const fullTextSearch = (ph: string): string => `search_vector @@ plainto_tsquery('simple',${ph})`;

export const buildIncidentWhereClause = (filters: TicketFilters = {}): WhereClause => {
  const conditions = ["1=1"];
  const params: unknown[] = [];
  let idx = 1;
  const nextIdx = () => idx++;

  if (filters.ticketType === "SERVICE_REQUEST") {
    conditions.push(`tickettype = 'serviceRequest'`);
  } else if (filters.ticketType === "INCIDENT") {
    conditions.push(`tickettype = 'incident'`);
  } else if (filters.ticketType === "TASK") {
    conditions.push(`tickettype = 'task'`);
  } else {
    conditions.push(`tickettype IN ('task','incident','serviceRequest') `);
  }

  pushInFilter(conditions, params, "queue_name__c", filters.queue, nextIdx);
  pushInFilter(conditions, params, "bmcservicedesk__status_id__c", filters.status, nextIdx);
  pushInFilter(conditions, params, "bmcservicedesk__priority_id__c", filters.priority, nextIdx);
  pushInFilter(conditions, params, "Employee_Name_Formula__c", filters.employee, nextIdx);
  pushInFilter(conditions, params, "requestor_contact_formula__c", filters.requestor, nextIdx);

  const dateFilters: [string, string, string | undefined][] = [
    ["bmcservicedesk__opendatetime__c", ">=", filters.openDateFrom],
    ["bmcservicedesk__opendatetime__c", "<=", filters.openDateTo],
    ["bmcservicedesk__duedatetime__c", ">=", filters.dueDateFrom],
    ["bmcservicedesk__duedatetime__c", "<=", filters.dueDateTo],
    ["resolved_date__c", ">=", filters.resolveDateFrom],
    ["resolved_date__c", "<=", filters.resolveDateTo],
    ["bmcservicedesk__closedatetime__c", ">=", filters.closedDateFrom],
    ["bmcservicedesk__closedatetime__c", "<=", filters.closedDateTo],
  ];
  for (const [column, op, value] of dateFilters) {
    pushParamFilter(conditions, params, (ph) => `${column}::date ${op} ${ph}`, value, nextIdx);
  }

  pushInFilter(conditions, params, "tier_1__c", filters.categoryLevel1, nextIdx);
  pushInFilter(conditions, params, "tier_2__c", filters.categoryLevel2, nextIdx);
  pushInFilter(conditions, params, "tier_3__c", filters.categoryLevel3, nextIdx);

  pushParamFilter(conditions, params, fullTextSearch, filters.shortDescription, nextIdx);
  pushParamFilter(conditions, params, fullTextSearch, filters.description, nextIdx);
  pushParamFilter(conditions, params, fullTextSearch, filters.resolution, nextIdx);
  pushParamFilter(conditions, params, fullTextSearch, filters.globalSearch, nextIdx);

  return { whereClause: `WHERE ${conditions.join(" AND ")}`, params };
};

export const buildTaskWhereClause = (filters: TicketFilters = {}): WhereClause => {
  const conditions = ["1=1"];
  const params: unknown[] = [];
  let idx = 1;
  const nextIdx = () => idx++;

  pushInFilter(conditions, params, "queue_name__c", filters.queue, nextIdx);
  pushInFilter(conditions, params, "bmcservicedesk__priority_id__c", filters.priority, nextIdx);
  pushInFilter(conditions, params, "bmcservicedesk__status_id__c", filters.status, nextIdx);

  pushParamFilter(conditions, params, fullTextSearch, filters.shortDescription, nextIdx);
  pushParamFilter(conditions, params, fullTextSearch, filters.description, nextIdx);
  pushParamFilter(conditions, params, fullTextSearch, filters.resolution, nextIdx);

  const dateFilters: [string, string, string | undefined][] = [
    ["bmcservicedesk__opendatetime__c", ">=", filters.openDateFrom],
    ["bmcservicedesk__opendatetime__c", "<=", filters.openDateTo],
    ["bmcservicedesk__duedatetime__c", ">=", filters.dueDateFrom],
    ["bmcservicedesk__duedatetime__c", "<=", filters.dueDateTo],
    ["bmcservicedesk__closedatetime__c", ">=", filters.closedDateFrom],
    ["bmcservicedesk__closedatetime__c", "<=", filters.closedDateTo],
  ];
  for (const [column, op, value] of dateFilters) {
    pushParamFilter(conditions, params, (ph) => `${column}::date ${op} ${ph}`, value, nextIdx);
  }

  pushParamFilter(conditions, params, fullTextSearch, filters.globalSearch, nextIdx);

  return { whereClause: `WHERE ${conditions.join(" AND ")}`, params };
};

const FILTERED_INCIDENT_COLS = `
    id,
    "ticketShortDesc",
    "ticketDescription",
    "ticketType",
    "ticketStatus",
    "staffName",
    "ticketId",
    "clientId",
    "ticketFormName",
    "ticketOpenDate",
    "contact"
`;

const INCIDENT_COLS = `
    id as id,
    bmcservicedesk__shortdescription__c AS "ticketShortDesc",
    bmcservicedesk__incidentdescription__c AS "ticketDescription",
    tickettype as "ticketType",
    bmcservicedesk__status_id__c AS "ticketStatus",
    clac__ca_staff_name__c AS "staffName",
    name AS "ticketId",
    bmcservicedesk__clientId__c as "clientId",
    request_definition_formula__c AS "ticketFormName",
    bmcservicedesk__opendatetime__c AS "ticketOpenDate",
    contact_formula__c as "contact"
`;

const TASK_COLS = `
    id as id,
    bmcservicedesk__shortDescription__c AS "ticketShortDesc",
    bmcservicedesk__taskdescription__c AS "ticketDescription",
    'task' AS "ticketType",
    bmcservicedesk__status_id__c AS "ticketStatus",
    staff_formula__c AS "staffName",
    name AS "ticketId",
    bmcservicedesk__Client_ID__c as "clientId",
    staff_formula__c AS "ticketFormName",
    bmcservicedesk__opendatetime__c AS "ticketOpenDate",
    contact_formula__c as "contact"
`;

export const queryIncidentTickets = (
  whereClause: string,
  params: unknown[],
  pageSize: number,
  offset: number,
): Promise<QueryResult<TicketListRow>> => {
  const { ticketSchema } = getConfig();
  const p = params.length;
  const sql = `SELECT ${INCIDENT_COLS} FROM ${ticketSchema}.bmcservicedesk__incident__c ${whereClause}
     ORDER BY "ticketOpenDate" DESC
     LIMIT $${p + 1} OFFSET $${p + 2}`;
  return getPool().query<TicketListRow>(sql, [...params, pageSize, offset]);
};

export const queryTaskTickets = (
  whereClause: string,
  params: unknown[],
  pageSize: number,
  offset: number,
): Promise<QueryResult<TicketListRow>> => {
  const { ticketSchema } = getConfig();
  const p = params.length;
  const sql = `SELECT ${TASK_COLS} FROM ${ticketSchema}.bmcservicedesk__task__c ${whereClause}
     ORDER BY "ticketOpenDate" DESC
     LIMIT $${p + 1} OFFSET $${p + 2}`;
  return getPool().query<TicketListRow>(sql, [...params, pageSize, offset]);
};

const ALLOWED_SORT_COLS: ReadonlySet<string> = new Set(SORTABLE_COLS);

/**
 * Builds a safe ORDER BY clause from an array of { col, dir } objects.
 * Columns are whitelisted (never interpolated from raw input).
 *
 * @returns e.g. `ORDER BY "ticketStatus" ASC, "ticketOpenDate" DESC`.
 *          Default `ORDER BY "ticketOpenDate" DESC` when sort is empty;
 *          empty string when every item is invalid.
 */
export const buildSortClause = (sort: SortItem[] = []): string => {
  if (!Array.isArray(sort) || sort.length === 0) return `ORDER BY "ticketOpenDate" DESC `;

  const parts = sort
    .filter(({ col, dir }) => {
      const colOk = ALLOWED_SORT_COLS.has(col);
      const dirOk = dir === "asc" || dir === "desc";
      if (!colOk) logger.warn(`[ticket.model] Ignored unknown sort col: ${col}`);
      if (!dirOk) logger.warn(`[ticket.model] Ignored invalid sort dir: ${dir}`);
      return colOk && dirOk;
    })
    .map(({ col, dir }) => `"${col}" ${dir.toUpperCase()}`);

  return parts.length > 0 ? `ORDER BY ${parts.join(", ")}` : "";
};

/**
 * Paginated ticket list from the `mv_ticket_it` materialized view (incidents + tasks).
 * The task WHERE clause is accepted for the original two-table UNION design but is
 * currently unused — the view already contains both.
 */
export const queryUnionTickets = (
  incWhere: string,
  incParams: unknown[],
  _taskWhere: string,
  _taskParams: unknown[],
  pageSize: number,
  offset: number,
  sort: SortItem[],
): Promise<QueryResult<TicketListRow>> => {
  const { ticketSchema } = getConfig();
  const iLen = incParams.length;
  const orderBy = buildSortClause(sort);

  const sql = `
  WITH filtered AS MATERIALIZED(
      SELECT ${INCIDENT_COLS} FROM ${ticketSchema}.mv_ticket_it ${incWhere}
)
      SELECT ${FILTERED_INCIDENT_COLS} FROM filtered
     ${orderBy}
    LIMIT $${iLen + 1} OFFSET $${iLen + 2}
  `;
  return getPool().query<TicketListRow>(sql, [...incParams, pageSize, offset]);
};

export const countIncidentTickets = (
  whereClause: string,
  params: unknown[],
): Promise<QueryResult<CountRow>> => {
  const { ticketSchema } = getConfig();
  return getPool().query<CountRow>(
    `SELECT COUNT(*) AS total FROM ${ticketSchema}.bmcservicedesk__incident__c ${whereClause}`,
    params,
  );
};

export const countTaskTickets = (
  whereClause: string,
  params: unknown[],
): Promise<QueryResult<CountRow>> => {
  const { ticketSchema } = getConfig();
  return getPool().query<CountRow>(
    `SELECT COUNT(*) AS total FROM ${ticketSchema}.bmcservicedesk__task__c ${whereClause}`,
    params,
  );
};

/** Total for the union list (mv_ticket_it). Task clause currently unused — see queryUnionTickets. */
export const countUnionTickets = (
  incWhere: string,
  incParams: unknown[],
  _taskWhere?: string,
  _taskParams?: unknown[],
): Promise<QueryResult<CountRow>> => {
  const { ticketSchema } = getConfig();
  const sql = ` SELECT COUNT(id) as total FROM ${ticketSchema}.mv_ticket_it ${incWhere}
  `;
  return getPool().query<CountRow>(sql, [...incParams]);
};

/**
 * Distinct values of `col`. `col` MUST be a hard-coded column name (it is interpolated).
 */
export const queryIncidentDistinct = (
  col: string,
  whereClause: string,
  params: unknown[],
): Promise<QueryResult<DistinctValueRow>> => {
  const { ticketSchema } = getConfig();
  return getPool().query<DistinctValueRow>(
    `SELECT DISTINCT ${col} AS value FROM ${ticketSchema}.bmcservicedesk__incident__c ${whereClause} AND ${col} IS NOT NULL ORDER BY ${col}`,
    params,
  );
};

/** Distinct values of `col` from tasks. `col` MUST be a hard-coded column name. */
export const queryTaskDistinct = (
  col: string,
  whereClause: string,
  params: unknown[],
): Promise<QueryResult<DistinctValueRow>> => {
  const { ticketSchema } = getConfig();
  return getPool().query<DistinctValueRow>(
    `SELECT DISTINCT ${col} AS value FROM ${ticketSchema}.bmcservicedesk__task__c ${whereClause} AND ${col} IS NOT NULL ORDER BY ${col}`,
    params,
  );
};

/** Distinct values of `col` from mv_ticket_it. `col` MUST be a hard-coded column name. */
export const queryUnionDistinct = (
  col: string,
  incWhere: string,
  incParams: unknown[],
): Promise<QueryResult<DistinctValueRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
  SELECT DISTINCT ${col} AS value FROM ${ticketSchema}.mv_ticket_it ${incWhere} AND ${col} IS NOT NULL
  ORDER BY value
  `;
  return getPool().query<DistinctValueRow>(sql, [...incParams]);
};

/** Increment download_count by 1 on the attachment row. */
export const incrementAttachmentDownloadCount = (
  attachmentId: string,
): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    UPDATE ${ticketSchema}.attachment
    SET download_count = download_count + 1
    WHERE id = $1
  `;
  return getPool().query<DetailRow>(sql, [attachmentId]);
};

/** Insert a preview (view) log for an attachment. */
export const insertAttachmentViewLog = (
  attachmentId: string,
  userId: string,
  userName: string,
  userRole: string,
): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    INSERT INTO ${ticketSchema}.attachment_view_logs (attachment_id, user_id,user_name,user_role,viewed_at)
    VALUES ($1, $2, $3,$4,NOW())
  `;
  return getPool().query<DetailRow>(sql, [attachmentId, userId, userName, userRole]);
};

/** Fetches the parent incident number for a task. */
export const queryLinkedIncidentsForTask = (ticketId: string): Promise<QueryResult<DetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
SELECT i.name as "incidentId"
FROM ${ticketSchema}.bmcservicedesk__task__c t
INNER JOIN gold.bmcservicedesk__incident__c i
    ON i.id = t.bmcservicedesk__fkincident__c
WHERE t.id = $1;
  `;

  return getPool().query<DetailRow>(sql, [ticketId]);
};
