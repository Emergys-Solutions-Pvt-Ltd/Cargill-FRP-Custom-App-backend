/**
 * OpenAPI 3 description of the REST API, served by Swagger UI at /api/docs and as JSON at
 * /api/docs/openapi.json (?download=1 for a file). Keep in sync with the *.routes.ts files.
 */
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: object, description = 'OK') => ({ description, content: { 'application/json': { schema } } });
const body = (schema: object, required = true) => ({ required, content: { 'application/json': { schema } } });
const errors = (...codes: number[]) =>
  Object.fromEntries(codes.map((c) => [String(c), { $ref: `#/components/responses/Error${c}` }]));
const paged = (item: string, key = 'data') => ({
  allOf: [ref('PageMeta'), { type: 'object', required: [key], properties: { [key]: { type: 'array', items: ref(item) } } }],
});

const nullableString = { type: 'string', nullable: true };
const money = { type: 'string', pattern: '^\\d+\\.\\d{2}$', example: '15000.00' };
const status = {
  type: 'string', maxLength: 20, example: 'Pending',
  description: 'A status code from GET /lookups; matched case-insensitively',
};
export const openApiDocument = {
  openapi: '3.0.3',
  info: {
    title: 'Cargill Freight Processing API',
    version: '1.0.0',
    description: [
      'Read-only REST API over the Cargill payment-processing invoices (GP, SJO, ROSPBU).',
      'Invoices can only be read; users and team membership (access control) can be managed.',
      '',
      '**Auth**: call `POST /auth/login`, then click **Authorize** and paste the returned `token`.',
      'Demo users (password `password`): `admin@cargill.com` (Admin), `GP.user@cargill.com`, `sjo.user@cargill.com`, `rospbu.user@cargill.com`.',
      '',
      '**Errors** are `{ "message": "..." }`; validation errors also carry `details`.',
      'Database function errors map CA400 → 400, CA404 → 404, CA409 → 409.',
      '',
      '[Download this OpenAPI JSON](/api/docs/openapi.json?download=1)',
    ].join('\n'),
  },
  servers: [{ url: '/api', description: 'This server' }],
  tags: [
    { name: 'System' },
    { name: 'Auth', description: 'Login screen' },
    { name: 'Invoices', description: 'Invoices grid and Invoice Detail (read only)' },
    { name: 'Files', description: 'Signed attachment downloads (no bearer token)' },
    { name: 'App Config', description: 'Team Assignment (admin only)' },
    { name: 'Users', description: 'Admin > Users: user access management (admin only)' },
    { name: 'Lookups', description: 'Invoice statuses' },
  ],
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['System'], summary: 'Service and database health', security: [],
        responses: {
          200: json(ref('Health')),
          503: json(ref('Health'), 'Database unreachable'),
        },
      },
    },
    '/docs/openapi.json': {
      get: {
        tags: ['System'], summary: 'This OpenAPI document', security: [],
        parameters: [{ name: 'download', in: 'query', schema: { type: 'string', enum: ['1'] }, description: 'Send as a file attachment' }],
        responses: { 200: json({ type: 'object' }) },
      },
    },
    '/auth/login': {
      post: {
        tags: ['Auth'], summary: 'Sign in with email or short username', security: [],
        requestBody: body(ref('LoginRequest')),
        responses: {
          200: json(ref('LoginResponse')),
          ...errors(400, 401),
          403: { $ref: '#/components/responses/Error403' },
          501: json(ref('Error'), 'Azure AD sign-in not configured (isAD = true)'),
        },
      },
    },
    '/apps/{appId}/invoices': {
      parameters: [{ $ref: '#/components/parameters/AppId' }],
      get: {
        tags: ['Invoices'], summary: 'Invoices of one app (newest reception date first)',
        parameters: [
          { $ref: '#/components/parameters/Search' },
          { name: 'status', in: 'query', schema: { type: 'string', default: 'ALL', enum: ['ALL', 'Pending', 'Approved', 'Processed', 'Rejected'] } },
          { $ref: '#/components/parameters/Page' },
          { $ref: '#/components/parameters/Limit' },
        ],
        responses: { 200: json(paged('InvoiceListItem')), ...errors(400, 401, 403, 404) },
      },
    },
    '/invoices/{invoiceId}': {
      parameters: [{ $ref: '#/components/parameters/InvoiceId' }],
      get: {
        tags: ['Invoices'], summary: 'Invoice Detail (header, attachments, line items, CCPPs)',
        responses: { 200: json(ref('InvoiceDetail')), ...errors(401, 403, 404) },
      },
    },
    '/files/attachments/{id}': {
      get: {
        tags: ['Files'], summary: 'Download / preview an attachment via a signed URL', security: [],
        description: 'Use the `url` values returned by the invoice endpoints; links expire (FILE_URL_TTL_SECONDS).',
        parameters: [
          { name: 'id', in: 'path', required: true, schema: { type: 'integer' } },
          { name: 'expires', in: 'query', required: true, schema: { type: 'integer' }, description: 'Unix time (seconds)' },
          { name: 'sig', in: 'query', required: true, schema: { type: 'string' } },
          { name: 'download', in: 'query', schema: { type: 'string' }, description: 'Any value forces a download' },
        ],
        responses: {
          200: { description: 'The file', content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } } },
          ...errors(400, 403, 404),
        },
      },
    },
    '/apps/{appId}/config': {
      parameters: [{ $ref: '#/components/parameters/AppId' }],
      get: {
        tags: ['App Config'], summary: 'Teams and paged team members of one app',
        parameters: [
          { name: 'team', in: 'query', schema: { type: 'string', default: 'ALL' }, example: 'Reception Team' },
          { $ref: '#/components/parameters/Search' },
          { $ref: '#/components/parameters/Page' },
          { $ref: '#/components/parameters/Limit' },
        ],
        responses: { 200: json(ref('AppConfigResponse')), ...errors(400, 401, 403, 404) },
      },
    },
    '/apps/{appId}/config/members': {
      parameters: [{ $ref: '#/components/parameters/AppId' }],
      post: {
        tags: ['App Config'], summary: 'Add a team member',
        requestBody: body(ref('AddMemberRequest')),
        responses: {
          201: json({ type: 'object', properties: { message: { type: 'string' }, data: ref('TeamMember') } }, 'Created'),
          ...errors(400, 401, 403, 404, 409),
        },
      },
      delete: {
        tags: ['App Config'], summary: 'Remove team members (ids of other apps are ignored)',
        requestBody: body(ref('RemoveMembersRequest')),
        responses: {
          200: json({ type: 'object', properties: { message: { type: 'string' }, count: { type: 'integer' } } }),
          ...errors(400, 401, 403, 404),
        },
      },
    },
    '/users': {
      get: {
        tags: ['Users'], summary: 'Users (newest first)',
        parameters: [
          { $ref: '#/components/parameters/Search' },
          { name: 'appFilter', in: 'query', schema: { type: 'string', default: 'ALL' }, example: 'GP' },
          { name: 'roleFilter', in: 'query', schema: { type: 'string', default: 'ALL', enum: ['ALL', 'Admin', 'User'] } },
          { $ref: '#/components/parameters/Page' },
          { $ref: '#/components/parameters/Limit' },
        ],
        responses: { 200: json(paged('User')), ...errors(400, 401, 403) },
      },
      post: {
        tags: ['Users'], summary: 'Create a user ("Add New User")',
        requestBody: body(ref('CreateUserRequest')),
        responses: { 201: json(ref('UserEnvelope'), 'Created'), ...errors(400, 401, 403, 409) },
      },
    },
    '/users/{id}': {
      parameters: [{ $ref: '#/components/parameters/UserId' }],
      put: {
        tags: ['Users'], summary: 'Update name / email / role / status / assigned apps',
        description: '`assignedApps`, when sent, replaces the current assignments. You cannot suspend or demote yourself.',
        requestBody: body(ref('UpdateUserRequest')),
        responses: { 200: json(ref('UserEnvelope')), ...errors(400, 401, 403, 404, 409) },
      },
      delete: {
        tags: ['Users'], summary: 'Delete a user',
        description: 'Invoices they created and their team memberships are kept (unlinked). You cannot delete yourself.',
        responses: {
          200: json({ type: 'object', properties: { message: { type: 'string' }, data: { type: 'object', properties: { id: { type: 'integer' } } } } }),
          ...errors(400, 401, 403, 404),
        },
      },
    },
    '/users/{id}/status': {
      parameters: [{ $ref: '#/components/parameters/UserId' }],
      patch: {
        tags: ['Users'], summary: 'Activate / suspend; omitting status flips the current one',
        requestBody: body({ type: 'object', properties: { status: { type: 'string', enum: ['Active', 'Suspended'] } } }, false),
        responses: { 200: json(ref('UserEnvelope')), ...errors(400, 401, 403, 404) },
      },
    },
    '/lookups': {
      get: { tags: ['Lookups'], summary: 'Active invoice statuses', responses: { 200: json(ref('Lookups')), ...errors(401) } },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Token from POST /auth/login' },
    },
    parameters: {
      AppId: {
        name: 'appId', in: 'path', required: true, description: 'App route slug',
        schema: { type: 'string', example: 'GP', enum: ['GP', 'gpp', 'gp-tool', 'freight-processing', 'sjo', 'sjo-invoice-processing', 'sjo-index-processing', 'rospbu', 'rospbu-invoice-report'] },
      },
      InvoiceId: { name: 'invoiceId', in: 'path', required: true, schema: { type: 'string', example: 'INV-GP-1015' } },
      UserId: { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } },
      Search: { name: 'search', in: 'query', schema: { type: 'string' }, description: 'Case-insensitive "contains" match' },
      Page: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 }, description: 'Clamped to the last page' },
      Limit: { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 5 } },
    },
    responses: {
      Error400: json(ref('Error'), 'Invalid request'),
      Error401: json(ref('Error'), 'Missing, invalid or expired token'),
      Error403: json(ref('Error'), 'Not allowed for this user / application'),
      Error404: json(ref('Error'), 'Not found'),
      Error409: json(ref('Error'), 'Conflict (duplicate, daily limit, ...)'),
    },
    schemas: {
      Error: {
        type: 'object', required: ['message'],
        properties: { message: { type: 'string', example: 'Invoice id(s) already exist: INV-GP-1015' }, details: { type: 'object' } },
      },
      Health: {
        type: 'object',
        properties: { status: { type: 'string', enum: ['ok', 'degraded'] }, database: { type: 'string', enum: ['up', 'down'] } },
      },
      PageMeta: {
        type: 'object', required: ['totalItems', 'totalPages', 'page', 'limit'],
        properties: {
          totalItems: { type: 'integer' }, totalPages: { type: 'integer' }, page: { type: 'integer' }, limit: { type: 'integer' },
        },
      },
      LoginRequest: {
        type: 'object', required: ['username', 'password'],
        properties: {
          username: { type: 'string', example: 'admin@cargill.com' },
          password: { type: 'string', format: 'password', example: 'password' },
          isAD: { type: 'boolean', default: false },
        },
      },
      LoginResponse: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, username: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' },
          role: { type: 'string', enum: ['admin', 'user'] },
          assignedApps: { type: 'array', items: { type: 'string' }, example: ['GP', 'sjo'] },
          token: { type: 'string' },
        },
      },
      PdfAttachment: {
        type: 'object', nullable: true,
        properties: { fileName: { type: 'string' }, url: { type: 'string' }, title: nullableString, mimetype: { type: 'string' } },
      },
      InvoiceListItem: {
        type: 'object',
        properties: {
          id: { type: 'string', example: 'INV-GP-1015' },
          appId: { type: 'string', example: 'GP' },
          receptionDate: { type: 'string', format: 'date' },
          emailReceptionDate: { ...nullableString, example: '2026-07-09 09:30 AM' },
          invoice1a: nullableString, invoice2a: nullableString,
          countryStation: { ...nullableString, example: 'ARG - Rosario Port' },
          vendorName: { type: 'string' }, cuit: { type: 'string', example: '30-50001234-9' },
          status, amount: money,
          pdfFileName: nullableString, pdfUrl: { ...nullableString, description: 'Signed, short-lived URL' },
          pdfAttachment: ref('PdfAttachment'),
        },
      },
      Attachment: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, fileName: { type: 'string' }, url: { type: 'string', description: 'Signed, short-lived URL' },
          title: nullableString, type: { type: 'string', example: 'application/pdf' }, size: { ...nullableString, example: '245 KB' },
          category: { type: 'string', example: 'Invoice Document' }, isPrimary: { type: 'boolean' }, uploadedAt: nullableString,
        },
      },
      LineItem: {
        type: 'object', description: 'Spanish keys match the Invoice Overview table',
        properties: {
          codigo: nullableString, descripcion: nullableString, cantidad: { type: 'string' }, uMedida: nullableString,
          precioUnit: money, bonif: money, subtotal: money, alicuotaIVA: { type: 'string', example: '21%' }, subtotalConIVA: money,
        },
      },
      Ccpp: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, producto: { type: 'string' }, emitDocLegal: nullableString, status: { type: 'string' },
          valor: nullableString, km: nullableString, toneladas: nullableString, tarifaUnitaria: nullableString,
          kmFc: nullableString, toneladasFc: nullableString,
        },
      },
      SourceEmail: {
        type: 'object', description: 'Email the invoice PDF was received through',
        properties: {
          id: { type: 'integer' }, messageId: nullableString, fromName: nullableString,
          fromAddress: { type: 'string', example: 'facturacion@molinosagro.example' },
          to: { type: 'array', items: { type: 'string' } }, cc: { type: 'array', items: { type: 'string' } },
          subject: { type: 'string' }, body: { type: 'string', description: 'Plain text' },
          receivedAt: { ...nullableString, example: '09/07/2026 09:30' },
          attachments: { type: 'array', items: ref('Attachment') },
        },
      },
      InvoiceDetail: {
        allOf: [
          ref('InvoiceListItem'),
          {
            type: 'object',
            properties: {
              formattedInvoiceId: { type: 'string', example: '#IN-GP-1015' },
              applicationCode: { type: 'string' },
              firstInvoiceNumber: nullableString, secondInvoiceNumber: nullableString, vendorLegalName: { type: 'string' },
              invoiceDate: { type: 'string', format: 'date', nullable: true },
              expiryDays: { ...nullableString, example: '15 Days' },
              invoiceExpiryDate: { ...nullableString, example: '17/07/2026 18:07' },
              supportTeam: { type: 'boolean' }, preSettlementNumber: nullableString, creditNote: { type: 'boolean' },
              invoiceSubtotal: money, invoiceSubtotalWithTax: { ...money, nullable: true },
              invoiceNumber: { type: 'string', example: 'IN-GP-1015' },
              emailReceptionDateTime: { ...nullableString, example: '21/09/2026 12:09' },
              process: ref('NamedRef'), origin: ref('NamedRef'), destination: ref('NamedRef'),
              stage: { ...ref('NamedRef'), description: 'Current team (queue)' } as object,
              assignedUser: ref('NamedRef'),
              claimNumber: money, additionalInfo: nullableString, filenetId: nullableString,
              attachments: { type: 'array', items: ref('Attachment') },
              lineItems: { type: 'array', items: ref('LineItem') },
              ccpps: { type: 'array', items: ref('Ccpp') },
              sourceEmail: { ...ref('SourceEmail'), nullable: true } as object,
            },
          },
        ],
      },
      TeamMember: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, name: { type: 'string' }, email: { type: 'string' }, alias: { type: 'string' },
          team: { type: 'string', example: 'Reception Team' },
        },
      },
      AppConfigResponse: {
        allOf: [
          ref('PageMeta'),
          {
            type: 'object',
            properties: {
              appId: { type: 'string' },
              teams: { type: 'array', items: { type: 'string' } },
              users: { type: 'array', items: ref('TeamMember') },
            },
          },
        ],
      },
      AddMemberRequest: {
        type: 'object', required: ['name', 'email'],
        properties: {
          name: { type: 'string' }, email: { type: 'string', format: 'email' },
          alias: { type: 'string', description: 'Defaults to the name lower-cased without spaces' },
          team: { type: 'string', default: 'Reception Team' },
        },
      },
      RemoveMembersRequest: {
        type: 'object', required: ['ids'],
        properties: { ids: { type: 'array', minItems: 1, maxItems: 500, items: { type: 'integer' } } },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' }, username: { type: 'string' }, name: { type: 'string' }, email: { type: 'string' },
          role: { type: 'string', enum: ['Admin', 'User'] }, status: { type: 'string', enum: ['Active', 'Suspended'] },
          authProvider: { type: 'string', enum: ['LOCAL', 'AD'] },
          assignedApps: { type: 'array', items: { type: 'string' }, example: ['GP', 'sjo'] },
        },
      },
      UserEnvelope: { type: 'object', properties: { message: { type: 'string' }, data: ref('User') } },
      CreateUserRequest: {
        type: 'object', required: ['name', 'email'],
        properties: {
          name: { type: 'string' }, email: { type: 'string', format: 'email' },
          username: { type: 'string', description: 'Defaults to the email' },
          role: { type: 'string', enum: ['Admin', 'User'], default: 'User', description: 'Case-insensitive' },
          authProvider: { type: 'string', enum: ['LOCAL', 'AD'], default: 'AD' },
          password: { type: 'string', format: 'password', minLength: 8, description: 'Required for LOCAL users' },
          assignedApps: { type: 'array', items: { type: 'string' }, default: [], example: ['GP', 'sjo'] },
        },
      },
      UpdateUserRequest: {
        type: 'object', minProperties: 1,
        properties: {
          name: { type: 'string' }, email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['Admin', 'User'] },
          status: { type: 'string', enum: ['Active', 'Suspended'] },
          assignedApps: { type: 'array', items: { type: 'string' } },
        },
      },
      Lookups: {
        type: 'object',
        properties: {
          statuses: {
            type: 'array', description: 'Active statuses in workflow order',
            items: { type: 'object', properties: { code: { type: 'string' }, name: { type: 'string' }, color: ref('StatusColor') } },
          },
        },
      },
      NamedRef: { type: 'object', nullable: true, properties: { id: { type: 'integer' }, name: { type: 'string' } } },
      StatusColor: { type: 'string', enum: ['warning', 'info', 'success', 'danger', 'neutral'], description: 'Status pill style' },
    },
  },
} as const;
