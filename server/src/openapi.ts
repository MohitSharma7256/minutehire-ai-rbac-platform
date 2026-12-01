/**
 * OpenAPI 3.1 document for the MinuteHire AI API.
 * Served at GET /api/v1/openapi.json and rendered by Swagger UI at /swagger.
 */

const errorResponse = (description: string) => ({
  description,
  content: {
    'application/json': {
      schema: { $ref: '#/components/schemas/ErrorResponse' },
    },
  },
});

const jsonBody = (schema: unknown, description = 'Request body') => ({
  required: true,
  description,
  content: { 'application/json': { schema } },
});

export function buildOpenApiDocument(origin: string) {
  return {
    openapi: '3.1.0',
    info: {
      title: 'MinuteHire AI API',
      version: '1.0.0',
      description:
        'Role-based AI conversation platform. Three roles (Admin, Teacher, Student) with server-enforced ' +
        'permissions, persisted conversations, per-interaction audit logging and admin analytics.\n\n' +
        '**Authentication:** sign in with `POST /api/v1/auth/login`. The session is returned as an ' +
        '`HttpOnly` cookie (`mh_session`), which Swagger UI sends automatically on this origin — so ' +
        '"Try it out" works immediately after signing in through the app or the login endpoint.',
      license: { name: 'Assessment submission' },
    },
    servers: [{ url: origin, description: 'Current deployment' }],
    tags: [
      { name: 'Auth', description: 'Sign in, sign out, session identity' },
      { name: 'Conversations', description: 'Private conversation workspaces (Student, Teacher and Admin)' },
      { name: 'Admin', description: 'Admin-only analytics and activity logs' },
      { name: 'System', description: 'Health and API documentation' },
    ],
    security: [{ cookieAuth: [] }],
    components: {
      securitySchemes: {
        cookieAuth: {
          type: 'apiKey',
          in: 'cookie',
          name: 'mh_session',
          description: 'HttpOnly session JWT issued by POST /api/v1/auth/login.',
        },
      },
      schemas: {
        Role: { type: 'string', enum: ['ADMIN', 'TEACHER', 'STUDENT'] },
        LogStatus: { type: 'string', enum: ['SUCCESS', 'FAILED'] },
        InputSource: { type: 'string', enum: ['VOICE', 'TEXT'] },
        ErrorResponse: {
          type: 'object',
          required: ['error'],
          properties: {
            error: {
              type: 'object',
              required: ['code', 'message'],
              properties: {
                code: {
                  type: 'string',
                  example: 'VALIDATION_ERROR',
                  description: 'Stable machine-readable error code.',
                },
                message: { type: 'string', example: 'Some fields need attention.' },
                details: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: { field: { type: 'string' }, message: { type: 'string' } },
                  },
                },
                retryable: { type: 'boolean' },
                requestId: { type: 'string', format: 'uuid' },
              },
            },
          },
        },
        User: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            name: { type: 'string', example: 'Noah Fischer' },
            email: { type: 'string', format: 'email', example: 'student@minutehire.ai' },
            role: { $ref: '#/components/schemas/Role' },
            subject: { type: 'string', nullable: true, example: null },
            gradeLevel: { type: 'string', nullable: true, example: 'Grade 10' },
            lastLoginAt: { type: 'string', format: 'date-time', nullable: true },
          },
        },
        Conversation: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            title: { type: 'string', example: 'Explain photosynthesis in simple terms.' },
            roleContext: { $ref: '#/components/schemas/Role' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
            messageCount: { type: 'integer', example: 4 },
            preview: { type: 'string', nullable: true },
          },
        },
        Message: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            role: { type: 'string', enum: ['USER', 'ASSISTANT'] },
            content: { type: 'string' },
            source: { $ref: '#/components/schemas/InputSource' },
            model: { type: 'string', nullable: true },
            provider: { type: 'string', nullable: true },
            tokensIn: { type: 'integer', nullable: true },
            tokensOut: { type: 'integer', nullable: true },
            latencyMs: { type: 'integer', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        ActivityLog: {
          type: 'object',
          description: 'One audit record per AI attempt, including failures.',
          properties: {
            id: { type: 'string', format: 'uuid' },
            userId: { type: 'string', format: 'uuid', nullable: true },
            user: {
              type: 'object',
              properties: { name: { type: 'string' }, email: { type: 'string' } },
            },
            userRole: { $ref: '#/components/schemas/Role' },
            conversationId: { type: 'string', format: 'uuid', nullable: true },
            messageId: { type: 'string', format: 'uuid', nullable: true },
            promptText: { type: 'string', nullable: true, description: 'The user request as sent to the model.' },
            responseText: { type: 'string', nullable: true, description: 'The model response, or null on failure.' },
            status: { $ref: '#/components/schemas/LogStatus' },
            errorCode: { type: 'string', nullable: true },
            errorMessage: { type: 'string', nullable: true },
            source: { $ref: '#/components/schemas/InputSource' },
            provider: { type: 'string', nullable: true, example: 'openrouter' },
            model: { type: 'string', nullable: true },
            latencyMs: { type: 'integer', nullable: true },
            tokensIn: { type: 'integer', nullable: true },
            tokensOut: { type: 'integer', nullable: true },
            requestId: { type: 'string', format: 'uuid', nullable: true },
            createdAt: { type: 'string', format: 'date-time' },
          },
        },
        Pagination: {
          type: 'object',
          properties: {
            page: { type: 'integer', example: 1 },
            pageSize: { type: 'integer', example: 25 },
            total: { type: 'integer', example: 42 },
            totalPages: { type: 'integer', example: 2 },
          },
        },
        Analytics: {
          type: 'object',
          properties: {
            window: {
              type: 'object',
              properties: { days: { type: 'integer' }, since: { type: 'string', format: 'date-time' } },
            },
            users: {
              type: 'object',
              properties: {
                total: { type: 'integer' },
                admins: { type: 'integer' },
                teachers: { type: 'integer' },
                students: { type: 'integer' },
              },
            },
            conversations: { type: 'object', properties: { total: { type: 'integer' } } },
            messages: { type: 'object', properties: { total: { type: 'integer' } } },
            interactions: {
              type: 'object',
              properties: {
                total: { type: 'integer' },
                success: { type: 'integer' },
                failed: { type: 'integer' },
                successRate: { type: 'number', example: 0.94 },
                avgLatencyMs: { type: 'integer', nullable: true },
                students: { type: 'integer' },
                teachers: { type: 'integer' },
              },
            },
            allTime: {
              type: 'object',
              properties: {
                total: { type: 'integer' },
                success: { type: 'integer' },
                failed: { type: 'integer' },
                successRate: { type: 'number' },
              },
            },
            series: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  day: { type: 'string', format: 'date' },
                  total: { type: 'integer' },
                  failed: { type: 'integer' },
                },
              },
            },
            recent: { type: 'array', items: { $ref: '#/components/schemas/ActivityLog' } },
          },
        },
      },
      parameters: {
        PageParam: { name: 'page', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 } },
        PageSizeParam: {
          name: 'pageSize',
          in: 'query',
          schema: { type: 'integer', minimum: 1, maximum: 100, default: 25 },
        },
        RoleFilter: { name: 'role', in: 'query', schema: { $ref: '#/components/schemas/Role' } },
        StatusFilter: { name: 'status', in: 'query', schema: { $ref: '#/components/schemas/LogStatus' } },
        FromFilter: { name: 'from', in: 'query', schema: { type: 'string', format: 'date-time' } },
        ToFilter: { name: 'to', in: 'query', schema: { type: 'string', format: 'date-time' } },
        SearchFilter: {
          name: 'q',
          in: 'query',
          schema: { type: 'string', maxLength: 120 },
          description: 'Case-insensitive search over user name, email, prompt and response.',
        },
      },
    },
    paths: {
      '/api/v1/auth/login': {
        post: {
          tags: ['Auth'],
          summary: 'Sign in',
          description:
            'Verifies email + password and sets the `mh_session` HttpOnly cookie. ' +
            'Rate limited to 6 failed attempts per email+IP per 5 minutes.',
          security: [],
          requestBody: jsonBody({
            type: 'object',
            required: ['email', 'password'],
            properties: {
              email: { type: 'string', format: 'email', example: 'student@minutehire.ai' },
              password: { type: 'string', format: 'password', example: 'YourPassword123' },
            },
          }),
          responses: {
            200: {
              description: 'Signed in. Session cookie set.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'object',
                        properties: {
                          user: { $ref: '#/components/schemas/User' },
                          expiresIn: { type: 'integer', example: 28800 },
                        },
                      },
                    },
                  },
                },
              },
            },
            400: errorResponse('Validation error'),
            401: errorResponse('Invalid credentials'),
            403: errorResponse('Account disabled'),
            429: errorResponse('Too many login attempts'),
          },
        },
      },
      '/api/v1/auth/register': {
        post: {
          tags: ['Auth'],
          summary: 'Register a student account',
          description:
            'Public self-service registration. The server always assigns the STUDENT role; the request body is ' +
            'strict, so any `role` field is rejected with 400. Duplicate (case-insensitive) emails return 409. ' +
            'When transactional email is configured the account must verify its address before signing in.',
          security: [],
          requestBody: jsonBody({
            type: 'object',
            required: ['fullName', 'email', 'password', 'confirmPassword', 'termsAccepted'],
            properties: {
              fullName: { type: 'string', example: 'Jamie Rivera' },
              email: { type: 'string', format: 'email', example: 'jamie.rivera@school.edu' },
              password: {
                type: 'string',
                format: 'password',
                description: 'At least 10 characters with an uppercase letter, a lowercase letter and a number.',
              },
              confirmPassword: { type: 'string', format: 'password' },
              termsAccepted: { type: 'boolean', enum: [true] },
            },
          }),
          responses: {
            201: {
              description: 'Account created. A session cookie is set unless email verification is required.',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'object',
                        properties: {
                          user: { $ref: '#/components/schemas/User' },
                          verificationRequired: { type: 'boolean' },
                          verificationSent: { type: 'boolean' },
                          expiresIn: { type: 'integer' },
                        },
                      },
                    },
                  },
                },
              },
            },
            400: errorResponse('Validation error (weak password, mismatched confirmation, unknown role field)'),
            409: errorResponse('EMAIL_IN_USE — an account already exists for that email'),
            429: errorResponse('Too many registration attempts'),
          },
        },
      },
      '/api/v1/auth/register/invitation': {
        post: {
          tags: ['Auth'],
          summary: 'Accept a teacher invitation',
          description:
            'Public registration for teacher accounts. The email and role come from the invitation row; a ' +
            'client-supplied email or role is rejected. Tokens are single-use, expire after 7 days and are stored only as SHA-256 digests.',
          security: [],
          requestBody: jsonBody({
            type: 'object',
            required: ['token', 'fullName', 'password', 'confirmPassword', 'termsAccepted'],
            properties: {
              token: { type: 'string', description: 'Opaque invitation token from the invite link.' },
              fullName: { type: 'string', example: 'Dana Whitfield' },
              subject: { type: 'string', example: 'Mathematics' },
              password: { type: 'string', format: 'password' },
              confirmPassword: { type: 'string', format: 'password' },
              termsAccepted: { type: 'boolean', enum: [true] },
            },
          }),
          responses: {
            201: { description: 'Teacher account created and signed in' },
            400: errorResponse('INVITATION_INVALID — unknown, used, revoked or expired token'),
            409: errorResponse('EMAIL_IN_USE'),
            429: errorResponse('Too many registration attempts'),
          },
        },
      },
      '/api/v1/auth/invitations/{token}': {
        get: {
          tags: ['Auth'],
          summary: 'Inspect an invitation',
          description: 'Returns only the invited email address, role and expiry so the sign-up page can prefill itself.',
          security: [],
          parameters: [{ name: 'token', in: 'path', required: true, schema: { type: 'string' } }],
          responses: {
            200: { description: 'Invitation is usable' },
            400: errorResponse('INVITATION_INVALID'),
          },
        },
      },
      '/api/v1/auth/verification/verify': {
        post: {
          tags: ['Auth'],
          summary: 'Verify an email address',
          description: 'Consumes a single-use verification token and activates the account.',
          security: [],
          requestBody: jsonBody({
            type: 'object',
            required: ['token'],
            properties: { token: { type: 'string' } },
          }),
          responses: {
            200: { description: 'Email verified' },
            400: errorResponse('TOKEN_INVALID — unknown, used or expired token'),
          },
        },
      },
      '/api/v1/auth/verification/resend': {
        post: {
          tags: ['Auth'],
          summary: 'Resend a verification email',
          description:
            'Always answers 200 for any address (no account enumeration). Throttled per account to 5 sends per hour ' +
            'and one per minute. Returns 503 EMAIL_NOT_CONFIGURED when no email provider is configured.',
          security: [],
          requestBody: jsonBody({
            type: 'object',
            required: ['email'],
            properties: { email: { type: 'string', format: 'email' } },
          }),
          responses: {
            200: { description: 'Request accepted' },
            503: errorResponse('EMAIL_NOT_CONFIGURED'),
          },
        },
      },
      '/api/v1/admin/users': {
        get: {
          tags: ['Admin'],
          summary: 'List accounts',
          description: 'Admin only. Returns account status and verification state.',
          responses: {
            200: { description: 'Accounts' },
            401: errorResponse('Not authenticated'),
            403: errorResponse('Admin role required'),
          },
        },
        post: {
          tags: ['Admin'],
          summary: 'Provision a user account',
          description:
            'Admin only — provisions a STUDENT, TEACHER, or ADMIN account directly without public verification.',
          requestBody: jsonBody({
            type: 'object',
            required: ['name', 'email', 'password', 'role'],
            properties: {
              name: { type: 'string' },
              email: { type: 'string', format: 'email' },
              password: { type: 'string', format: 'password' },
              role: { type: 'string', enum: ['STUDENT', 'TEACHER', 'ADMIN'] },
              subject: { type: 'string', example: 'Physics' },
              gradeLevel: { type: 'string', example: 'Grade 10' },
            },
          }),
          responses: {
            201: { description: 'Account created' },
            400: errorResponse('Validation error'),
            401: errorResponse('Not authenticated'),
            403: errorResponse('Admin role required'),
            409: errorResponse('EMAIL_IN_USE'),
          },
        },
      },
      '/api/v1/admin/invitations': {
        get: {
          tags: ['Admin'],
          summary: 'List teacher invitations',
          responses: {
            200: { description: 'Invitations with PENDING / USED / EXPIRED status' },
            403: errorResponse('Admin role required'),
          },
        },
        post: {
          tags: ['Admin'],
          summary: 'Issue a teacher invitation',
          description: 'Admin only. Returns the single usable invite link once; only its hash is stored.',
          requestBody: jsonBody({
            type: 'object',
            required: ['email'],
            properties: {
              email: { type: 'string', format: 'email' },
              role: { type: 'string', enum: ['TEACHER'], default: 'TEACHER' },
              subject: { type: 'string', example: 'Chemistry' },
            },
          }),
          responses: {
            201: { description: 'Invitation created' },
            400: errorResponse('Validation error'),
            403: errorResponse('Admin role required'),
            409: errorResponse('EMAIL_IN_USE'),
          },
        },
      },
      '/api/v1/admin/invitations/{id}/revoke': {
        post: {
          tags: ['Admin'],
          summary: 'Revoke a pending invitation',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            200: { description: 'Invitation revoked' },
            403: errorResponse('Admin role required'),
            404: errorResponse('Invitation already used, expired or gone'),
          },
        },
      },
      '/api/v1/admin/users/{id}/reset-password': {
        post: {
          tags: ['Admin'],
          summary: 'Reset a user password',
          description: 'Admin only. Sets a new strong password for the specified user.',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          requestBody: jsonBody({
            type: 'object',
            required: ['newPassword'],
            properties: {
              newPassword: {
                type: 'string',
                format: 'password',
                description: 'At least 10 characters with an uppercase letter, a lowercase letter and a number.',
              },
            },
          }),
          responses: {
            200: { description: 'Password reset' },
            400: errorResponse('Validation error'),
            401: errorResponse('Not authenticated'),
            403: errorResponse('Admin role required'),
            404: errorResponse('User not found'),
          },
        },
      },
      '/api/v1/auth/logout': {
        post: {
          tags: ['Auth'],
          summary: 'Sign out',
          description: 'Clears the session cookie. Idempotent.',
          security: [],
          responses: { 200: { description: 'Signed out' } },
        },
      },
      '/api/v1/auth/me': {
        get: {
          tags: ['Auth'],
          summary: 'Current session user',
          responses: {
            200: {
              description: 'Authenticated user',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: { data: { type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } } },
                  },
                },
              },
            },
            401: errorResponse('Not signed in or session expired'),
          },
        },
        patch: {
          tags: ['Auth'],
          summary: 'Update my profile',
          description: 'Updates the authenticated user name and optional teacher subject or student gradeLevel.',
          requestBody: jsonBody({
            type: 'object',
            required: ['name'],
            properties: {
              name: { type: 'string', example: 'Alex Morgan' },
              subject: { type: ['string', 'null'], example: 'Physics' },
              gradeLevel: { type: ['string', 'null'], example: 'Grade 11' },
            },
          }),
          responses: {
            200: {
              description: 'Profile updated',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: { data: { type: 'object', properties: { user: { $ref: '#/components/schemas/User' } } } },
                  },
                },
              },
            },
            400: errorResponse('Validation error'),
            401: errorResponse('Not signed in or session expired'),
          },
        },
      },
      '/api/v1/auth/change-password': {
        post: {
          tags: ['Auth'],
          summary: 'Change my password',
          description: 'Verifies currentPassword and updates to newPassword.',
          requestBody: jsonBody({
            type: 'object',
            required: ['currentPassword', 'newPassword', 'confirmPassword'],
            properties: {
              currentPassword: { type: 'string', format: 'password' },
              newPassword: { type: 'string', format: 'password' },
              confirmPassword: { type: 'string', format: 'password' },
            },
          }),
          responses: {
            200: { description: 'Password updated' },
            400: errorResponse('Validation error'),
            401: errorResponse('Invalid current password or not signed in'),
          },
        },
      },
      '/api/v1/conversations': {
        get: {
          tags: ['Conversations'],
          summary: 'List my conversations',
          description: 'Any signed-in role. Returns only the caller\'s conversations, newest first.',
          parameters: [{ name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 50, default: 30 } }],
          responses: {
            200: {
              description: 'Conversation summaries',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/Conversation' } },
                    },
                  },
                },
              },
            },
            401: errorResponse('Not authenticated'),
            403: errorResponse('Role is not allowed to hold a conversation workspace'),
          },
        },
        post: {
          tags: ['Conversations'],
          summary: 'Start a conversation',
          requestBody: {
            required: false,
            content: {
              'application/json': {
                schema: { type: 'object', properties: { title: { type: 'string', maxLength: 80 } } },
              },
            },
          },
          responses: {
            201: {
              description: 'Conversation created',
              content: {
                'application/json': {
                  schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Conversation' } } },
                },
              },
            },
            401: errorResponse('Not authenticated'),
            403: errorResponse('Wrong role'),
            409: errorResponse('Conversation limit reached'),
          },
        },
      },
      '/api/v1/conversations/{id}': {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        get: {
          tags: ['Conversations'],
          summary: 'Get one conversation with messages',
          description: 'Foreign conversation ids return 404 — ownership is never leaked.',
          responses: {
            200: {
              description: 'Conversation and ordered messages',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'object',
                        properties: {
                          conversation: { $ref: '#/components/schemas/Conversation' },
                          messages: { type: 'array', items: { $ref: '#/components/schemas/Message' } },
                        },
                      },
                    },
                  },
                },
              },
            },
            401: errorResponse('Not authenticated'),
            404: errorResponse('Not found or not owned by caller'),
          },
        },
        patch: {
          tags: ['Conversations'],
          summary: 'Rename a conversation',
          requestBody: jsonBody({
            type: 'object',
            required: ['title'],
            properties: { title: { type: 'string', minLength: 1, maxLength: 80 } },
          }),
          responses: {
            200: { description: 'Renamed' },
            400: errorResponse('Validation error'),
            404: errorResponse('Not found or not owned by caller'),
          },
        },
        delete: {
          tags: ['Conversations'],
          summary: 'Delete my conversation',
          description: 'Deletes the conversation and its messages. Audit log rows are retained.',
          responses: {
            200: { description: 'Deleted' },
            404: errorResponse('Not found or not owned by caller'),
          },
        },
      },
      '/api/v1/conversations/{id}/messages': {
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
        post: {
          tags: ['Conversations'],
          summary: 'Send a message and get the AI reply',
          description:
            'Persists the user message, calls the LLM, persists the reply and writes an activity log row. ' +
            'On provider failure the user message is kept, a FAILED log is written, and an error is returned ' +
            'with `userMessageId` so the client can retry without duplicating.',
          requestBody: jsonBody({
            type: 'object',
            required: ['content'],
            properties: {
              content: { type: 'string', minLength: 1, maxLength: 2000 },
              source: { $ref: '#/components/schemas/InputSource' },
              clientMessageId: {
                type: 'string',
                minLength: 8,
                maxLength: 64,
                description: 'Optional idempotency key. Replaying the same id returns the existing turn.',
              },
            },
          }),
          responses: {
            200: {
              description: 'User message and assistant reply',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: {
                        type: 'object',
                        properties: {
                          userMessage: { $ref: '#/components/schemas/Message' },
                          assistantMessage: { $ref: '#/components/schemas/Message' },
                        },
                      },
                      meta: {
                        type: 'object',
                        properties: {
                          provider: { type: 'string' },
                          model: { type: 'string' },
                          latencyMs: { type: 'integer' },
                          tokensIn: { type: 'integer', nullable: true },
                          tokensOut: { type: 'integer', nullable: true },
                          requestId: { type: 'string' },
                        },
                      },
                    },
                  },
                },
              },
            },
            400: errorResponse('Validation error'),
            401: errorResponse('Not authenticated'),
            403: errorResponse('Wrong role'),
            404: errorResponse('Conversation not found or not owned'),
            429: errorResponse('Message rate limit'),
            502: errorResponse('AI provider error'),
            503: errorResponse('AI not configured or unavailable'),
            504: errorResponse('AI timeout'),
          },
        },
      },
      '/api/v1/admin/stats': {
        get: {
          tags: ['Admin'],
          summary: 'Dashboard analytics',
          description: 'All figures are aggregated from real activity_logs and users rows.',
          parameters: [
            { name: 'days', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 90, default: 14 } },
          ],
          responses: {
            200: {
              description: 'Analytics over the requested window',
              content: {
                'application/json': {
                  schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/Analytics' } } },
                },
              },
            },
            401: errorResponse('Not authenticated'),
            403: errorResponse('Admin role required'),
          },
        },
      },
      '/api/v1/admin/logs': {
        get: {
          tags: ['Admin'],
          summary: 'List activity logs',
          description: 'Server-side filtering, search, sorting and pagination.',
          parameters: [
            { $ref: '#/components/parameters/PageParam' },
            { $ref: '#/components/parameters/PageSizeParam' },
            { $ref: '#/components/parameters/RoleFilter' },
            { $ref: '#/components/parameters/StatusFilter' },
            { name: 'userId', in: 'query', schema: { type: 'string' } },
            { $ref: '#/components/parameters/FromFilter' },
            { $ref: '#/components/parameters/ToFilter' },
            { $ref: '#/components/parameters/SearchFilter' },
            { name: 'sort', in: 'query', schema: { type: 'string', enum: ['newest', 'oldest'], default: 'newest' } },
          ],
          responses: {
            200: {
              description: 'Page of logs',
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: {
                      data: { type: 'array', items: { $ref: '#/components/schemas/ActivityLog' } },
                      meta: { type: 'object', properties: { pagination: { $ref: '#/components/schemas/Pagination' } } },
                    },
                  },
                },
              },
            },
            400: errorResponse('Invalid filters'),
            401: errorResponse('Not authenticated'),
            403: errorResponse('Admin role required'),
          },
        },
      },
      '/api/v1/admin/logs/{id}': {
        get: {
          tags: ['Admin'],
          summary: 'Get one activity log',
          parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }],
          responses: {
            200: {
              description: 'Full request/response record',
              content: {
                'application/json': {
                  schema: { type: 'object', properties: { data: { $ref: '#/components/schemas/ActivityLog' } } },
                },
              },
            },
            403: errorResponse('Admin role required'),
            404: errorResponse('Log not found'),
          },
        },
      },
      '/api/v1/health': {
        get: {
          tags: ['System'],
          summary: 'Health check',
          security: [],
          responses: {
            200: { description: 'Service and database are reachable' },
            503: errorResponse('Database unavailable'),
          },
        },
      },
      '/api/v1/openapi.json': {
        get: {
          tags: ['System'],
          summary: 'This OpenAPI document',
          security: [],
          responses: { 200: { description: 'OpenAPI 3.1 JSON' } },
        },
      },
    },
  };
}
