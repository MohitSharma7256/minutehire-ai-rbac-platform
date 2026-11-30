/**
 * End-to-end API verification against a running Worker (local or deployed).
 * Usage: node tests/api.integration.mjs [baseUrl]
 *
 * Exercises: health, auth, RBAC matrix, ownership isolation, conversation
 * lifecycle, real LLM round-trip, idempotent retry, activity logging,
 * admin analytics/filtering/pagination, and validation failures.
 */
import { execSync } from 'node:child_process';

const BASE = process.argv[2] ?? process.env.BASE_URL ?? 'http://127.0.0.1:8787';
const IS_LOCAL = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(BASE);

const results = [];
let failures = 0;

function record(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (!ok) failures += 1;
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`${mark}  ${name}${detail && !ok ? `  -> ${detail}` : ''}`);
}

class Client {
  constructor(label) {
    this.label = label;
    this.cookie = '';
  }

  async request(method, path, body, options = {}) {
    const headers = { Accept: 'application/json', ...(options.headers ?? {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (this.cookie && !options.noCookie) headers.Cookie = this.cookie;

    const response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
    });

    const setCookies = response.headers.getSetCookie?.() ?? [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      if (pair.startsWith('mh_session=')) {
        this.cookie = pair.endsWith('mh_session=') ? '' : pair;
      }
    }

    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      /* non-JSON body (HTML shell) */
    }
    return { status: response.status, json, text, headers: response.headers };
  }

  get(path, options) {
    return this.request('GET', path, undefined, options);
  }
  post(path, body, options) {
    return this.request('POST', path, body, options);
  }
  patch(path, body, options) {
    return this.request('PATCH', path, body, options);
  }
  delete(path, options) {
    return this.request('DELETE', path, undefined, options);
  }

  async login(email, password) {
    const response = await this.post('/api/v1/auth/login', { email, password });
    return response;
  }
}

const ACCOUNTS = {
  admin: { email: 'admin@minutehire.ai', password: 'Admin@MinuteHire2026' },
  teacher: { email: 'teacher@minutehire.ai', password: 'Teacher@MinuteHire2026' },
  student: { email: 'student@minutehire.ai', password: 'Student@MinuteHire2026' },
  student2: { email: 'student2@minutehire.ai', password: 'Student@MinuteHire2026' },
};

async function main() {
  console.log(`\nMinuteHire AI — API integration suite against ${BASE}\n`);

  // ---------- System ----------
  const health = await new Client('anon').get('/api/v1/health');
  record('health returns ok + database up', health.status === 200 && health.json?.data?.status === 'ok', `status=${health.status}`);

  const spec = await new Client('anon').get('/api/v1/openapi.json');
  const specPaths = Object.keys(spec.json?.paths ?? {}).length;
  record('OpenAPI document served with all paths', spec.status === 200 && specPaths >= 9, `paths=${specPaths}`);

  // ---------- Auth ----------
  const anon = new Client('anon');
  const guard = await anon.get('/api/v1/conversations');
  record('unauthenticated request is rejected with 401', guard.status === 401 && guard.json?.error?.code === 'UNAUTHENTICATED', `status=${guard.status}`);

  const badLogin = await new Client('bad').login(ACCOUNTS.student.email, 'WrongPassword!');
  record('wrong password returns 401 INVALID_CREDENTIALS', badLogin.status === 401 && badLogin.json?.error?.code === 'INVALID_CREDENTIALS', `status=${badLogin.status}`);

  const unknownLogin = await new Client('unknown').login('nobody@minutehire.ai', 'WrongPassword!');
  record('unknown email returns same 401 (no enumeration)', unknownLogin.status === 401 && unknownLogin.json?.error?.code === 'INVALID_CREDENTIALS', `status=${unknownLogin.status}`);

  const invalidShape = await new Client('shape').post('/api/v1/auth/login', { email: 'not-an-email', password: 'short' });
  record('invalid login payload returns 400 with field details', invalidShape.status === 400 && Array.isArray(invalidShape.json?.error?.details) && invalidShape.json.error.details.length >= 2, `status=${invalidShape.status}`);

  const admin = new Client('admin');
  const teacher = new Client('teacher');
  const student = new Client('student');
  const student2 = new Client('student2');

  for (const [key, client] of [
    ['admin', admin],
    ['teacher', teacher],
    ['student', student],
    ['student2', student2],
  ]) {
    const response = await client.login(ACCOUNTS[key].email, ACCOUNTS[key].password);
    record(`login succeeds for ${key}`, response.status === 200 && response.json?.data?.user?.role === key.replace('2', '').toUpperCase(), `status=${response.status}`);
  }

  const me = await student.get('/api/v1/auth/me');
  record('session cookie authenticates /auth/me', me.status === 200 && me.json?.data?.user?.role === 'STUDENT', `status=${me.status}`);

  // ---------- Registration & provisioning ----------
  const stamp = Date.now();
  const signupPassword = 'Blueprint2026Test';
  const newStudentEmail = `itest.student.${stamp}@school.test`;
  const emailWith = (prefix) => `itest.${prefix}.${stamp}@school.test`;

  const newStudent = new Client('new-student');
  const registered = await newStudent.post('/api/v1/auth/register', {
    fullName: 'Integration Student',
    email: newStudentEmail,
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record(
    'student self-registration succeeds with the STUDENT role',
    registered.status === 201 &&
      registered.json?.data?.user?.role === 'STUDENT' &&
      registered.json?.data?.verificationRequired === false,
    `status=${registered.status} body=${(registered.text ?? '').slice(0, 200)}`,
  );

  const newStudentMe = await newStudent.get('/api/v1/auth/me');
  record(
    'registration creates a real session (cookie authenticates)',
    newStudentMe.status === 200 && newStudentMe.json?.data?.user?.email === newStudentEmail,
    `status=${newStudentMe.status}`,
  );

  const duplicate = await new Client('dup').post('/api/v1/auth/register', {
    fullName: 'Duplicate Person',
    email: newStudentEmail,
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record(
    'duplicate email rejected (case-insensitive)',
    duplicate.status === 409 && duplicate.json?.error?.code === 'EMAIL_IN_USE',
    `status=${duplicate.status}`,
  );

  const duplicateCase = await new Client('dup-case').post('/api/v1/auth/register', {
    fullName: 'Duplicate Person',
    email: newStudentEmail.toUpperCase(),
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record('case-variant duplicate email rejected', duplicateCase.status === 409, `status=${duplicateCase.status}`);

  const invalidEmail = await new Client('bad-email').post('/api/v1/auth/register', {
    fullName: 'Invalid Email',
    email: 'not-an-email',
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record(
    'invalid email rejected with field details',
    invalidEmail.status === 400 && invalidEmail.json?.error?.code === 'VALIDATION_ERROR',
    `status=${invalidEmail.status}`,
  );

  const weakPassword = await new Client('weak').post('/api/v1/auth/register', {
    fullName: 'Weak Password',
    email: emailWith('weak'),
    password: 'password',
    confirmPassword: 'password',
    termsAccepted: true,
  });
  record('weak password rejected', weakPassword.status === 400, `status=${weakPassword.status}`);

  const mismatch = await new Client('mismatch').post('/api/v1/auth/register', {
    fullName: 'Mismatch Password',
    email: emailWith('mismatch'),
    password: signupPassword,
    confirmPassword: 'Different2026Value',
    termsAccepted: true,
  });
  const mismatchField = (mismatch.json?.error?.details ?? []).some((issue) => issue.field === 'confirmPassword');
  record('password confirmation mismatch rejected', mismatch.status === 400 && mismatchField, `status=${mismatch.status}`);

  const missingTerms = await new Client('terms').post('/api/v1/auth/register', {
    fullName: 'No Terms',
    email: emailWith('terms'),
    password: signupPassword,
    confirmPassword: signupPassword,
  });
  record('missing terms acceptance rejected', missingTerms.status === 400, `status=${missingTerms.status}`);

  const adminAttempt = await new Client('role-admin').post('/api/v1/auth/register', {
    fullName: 'Sneaky Admin',
    email: emailWith('role-admin'),
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
    role: 'ADMIN',
  });
  record(
    'client cannot register as ADMIN (role field rejected)',
    adminAttempt.status === 400 && adminAttempt.json?.error?.code === 'VALIDATION_ERROR',
    `status=${adminAttempt.status} role=${adminAttempt.json?.data?.user?.role}`,
  );

  const teacherAttempt = await new Client('role-teacher').post('/api/v1/auth/register', {
    fullName: 'Sneaky Teacher',
    email: emailWith('role-teacher'),
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
    role: 'TEACHER',
  });
  record(
    'client cannot register as TEACHER through public sign-up',
    teacherAttempt.status === 400 && teacherAttempt.json?.error?.code === 'VALIDATION_ERROR',
    `status=${teacherAttempt.status}`,
  );

  const elevatedLogin = await new Client('elevated').login(emailWith('role-admin'), signupPassword);
  record('rejected role escalations create no account', elevatedLogin.status === 401, `status=${elevatedLogin.status}`);

  const anonymousProvision = await new Client('anon-provision').post('/api/v1/admin/users', {
    name: 'Rogue Admin',
    email: emailWith('rogue'),
    password: signupPassword,
    role: 'ADMIN',
  });
  record(
    'unauthenticated caller cannot provision accounts',
    anonymousProvision.status === 401,
    `status=${anonymousProvision.status}`,
  );

  const studentProvision = await newStudent.post('/api/v1/admin/users', {
    name: 'Student Admin',
    email: emailWith('student-admin'),
    password: signupPassword,
    role: 'ADMIN',
  });
  record('student cannot provision accounts (403)', studentProvision.status === 403, `status=${studentProvision.status}`);

  const anonymousInvites = await new Client('anon-invites').get('/api/v1/admin/invitations');
  record(
    'unauthenticated caller cannot read invitation management',
    anonymousInvites.status === 401,
    `status=${anonymousInvites.status}`,
  );

  const teacherInvites = await teacher.get('/api/v1/admin/invitations');
  record('teacher cannot manage invitations (403)', teacherInvites.status === 403, `status=${teacherInvites.status}`);

  // ---- Teacher invitation flow ----
  const invitedEmail = emailWith('invited-teacher');
  const issued = await admin.post('/api/v1/admin/invitations', { email: invitedEmail });
  const inviteToken = issued.json?.data?.token;
  record(
    'admin issues a single-use teacher invitation',
    issued.status === 201 && typeof inviteToken === 'string' && String(issued.json?.data?.inviteUrl).includes('/signup/invitation?token='),
    `status=${issued.status}`,
  );

  const lookedUp = await new Client('lookup').get(`/api/v1/auth/invitations/${encodeURIComponent(inviteToken)}`);
  record(
    'invitation lookup reveals only email and role',
    lookedUp.status === 200 && lookedUp.json?.data?.role === 'TEACHER' && lookedUp.json?.data?.email === invitedEmail,
    `status=${lookedUp.status}`,
  );

  const invitedTeacher = new Client('invited-teacher');
  const teacherRegistered = await invitedTeacher.post('/api/v1/auth/register/invitation', {
    token: inviteToken,
    fullName: 'Invited Teacher',
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record(
    'valid invitation creates a TEACHER account',
    teacherRegistered.status === 201 && teacherRegistered.json?.data?.user?.role === 'TEACHER',
    `status=${teacherRegistered.status}`,
  );

  const invitedMe = await invitedTeacher.get('/api/v1/auth/me');
  record('invited teacher is signed in and scoped to TEACHER', invitedMe.status === 200 && invitedMe.json?.data?.user?.role === 'TEACHER', `status=${invitedMe.status}`);

  const reusedInvite = await new Client('reuse').post('/api/v1/auth/register/invitation', {
    token: inviteToken,
    fullName: 'Reused Invite',
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record(
    'reused invitation rejected',
    reusedInvite.status === 400 && reusedInvite.json?.error?.code === 'INVITATION_INVALID',
    `status=${reusedInvite.status}`,
  );

  const inviteEscalation = await new Client('invite-escalation').post('/api/v1/auth/register/invitation', {
    token: inviteToken,
    fullName: 'Escalated Teacher',
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
    role: 'ADMIN',
  });
  record('invitation sign-up rejects a client-supplied role', inviteEscalation.status === 400, `status=${inviteEscalation.status}`);

  const revokedEmail = emailWith('revoked-teacher');
  const revocable = await admin.post('/api/v1/admin/invitations', { email: revokedEmail });
  const revoked = await admin.post(`/api/v1/admin/invitations/${revocable.json?.data?.id}/revoke`, {});
  const revokedAttempt = await new Client('revoked').post('/api/v1/auth/register/invitation', {
    token: revocable.json?.data?.token,
    fullName: 'Revoked Invite',
    password: signupPassword,
    confirmPassword: signupPassword,
    termsAccepted: true,
  });
  record(
    'revoked invitation rejected',
    revoked.status === 200 && revokedAttempt.status === 400 && revokedAttempt.json?.error?.code === 'INVITATION_INVALID',
    `revoke=${revoked.status} attempt=${revokedAttempt.status}`,
  );

  // Expiry needs a backdated row, which is only possible on the local D1 file.
  const expiredEmail = emailWith('expired-teacher');
  const expiring = await admin.post('/api/v1/admin/invitations', { email: expiredEmail });
  let expiredChecked = false;
  let expiredDetail = 'skipped: local D1 mutation unavailable';
  if (IS_LOCAL) {
    // Call the installed CLI directly: `npx` adds a registry/update check that
    // can fail transiently and would turn a real assertion into a crash.
    const wrangler = 'node node_modules/wrangler/bin/wrangler.js';
    try {
      execSync(
        `${wrangler} d1 execute minutehire-ai --local --command "UPDATE role_invitations SET expires_at = '2000-01-01T00:00:00.000Z' WHERE email = '${expiredEmail}'"`,
        { stdio: 'ignore', timeout: 120000 },
      );
      const expiredAttempt = await new Client('expired').post('/api/v1/auth/register/invitation', {
        token: expiring.json?.data?.token,
        fullName: 'Expired Invite',
        password: signupPassword,
        confirmPassword: signupPassword,
        termsAccepted: true,
      });
      expiredChecked = expiredAttempt.status === 400 && expiredAttempt.json?.error?.code === 'INVITATION_INVALID';
      expiredDetail = `status=${expiredAttempt.status}`;
      execSync(
        `${wrangler} d1 execute minutehire-ai --local --command "DELETE FROM role_invitations WHERE email = '${expiredEmail}'"`,
        { stdio: 'ignore', timeout: 120000 },
      );
    } catch (error) {
      expiredDetail = `skipped: ${String(error).slice(0, 120)}`;
    }
  }
  record('expired invitation rejected', expiredChecked, expiredDetail);

  const provisioned = await admin.post('/api/v1/admin/users', {
    name: 'Provisioned Admin',
    email: emailWith('provisioned-admin'),
    password: signupPassword,
    role: 'ADMIN',
  });
  record(
    'admin can provision an additional ADMIN account',
    provisioned.status === 201 && provisioned.json?.data?.user?.role === 'ADMIN',
    `status=${provisioned.status}`,
  );

  const provisionedLogin = await new Client('provisioned').login(emailWith('provisioned-admin'), signupPassword);
  record('provisioned admin can sign in', provisionedLogin.status === 200, `status=${provisionedLogin.status}`);

  const registrationLeak = [duplicate, weakPassword, adminAttempt, reusedInvite]
    .map((response) => response.text ?? '')
    .join(' ');
  record(
    'registration failures leak no hashes, passwords or SQL',
    !/pbkdf2|password_hash|token_hash|SQLITE|Blueprint2026Test/i.test(registrationLeak),
    'checked duplicate/weak/role/invitation responses',
  );

  const openedEmail = await new Client('open').post('/api/v1/auth/verification/verify', { token: 'a'.repeat(43) });
  record('unknown verification token rejected', openedEmail.status === 400 && openedEmail.json?.error?.code === 'TOKEN_INVALID', `status=${openedEmail.status}`);

  const resendUnconfigured = await new Client('resend').post('/api/v1/auth/verification/resend', { email: newStudentEmail });
  record(
    'resend reports EMAIL_NOT_CONFIGURED instead of pretending to send',
    resendUnconfigured.status === 503 && resendUnconfigured.json?.error?.code === 'EMAIL_NOT_CONFIGURED',
    `status=${resendUnconfigured.status}`,
  );

  // ---------- RBAC matrix ----------
  const adminOnly = ['/api/v1/admin/stats', '/api/v1/admin/logs'];
  for (const path of adminOnly) {
    const asStudent = await student.get(path);
    const asTeacher = await teacher.get(path);
    const asAdmin = await admin.get(path);
    record(`RBAC: student blocked from ${path}`, asStudent.status === 403 && asStudent.json?.error?.code === 'ROLE_FORBIDDEN', `status=${asStudent.status}`);
    record(`RBAC: teacher blocked from ${path}`, asTeacher.status === 403, `status=${asTeacher.status}`);
    record(`RBAC: admin allowed on ${path}`, asAdmin.status === 200, `status=${asAdmin.status}`);
  }

  const adminChat = await admin.get('/api/v1/conversations');
  const adminCreate = await admin.post('/api/v1/conversations', { title: 'Admin assistant' });
  record(
    'RBAC: admin has a private conversation workspace',
    adminChat.status === 200 && adminCreate.status === 201 && typeof adminCreate.json?.data?.id === 'string',
    `list=${adminChat.status} create=${adminCreate.status}`,
  );

  // ---------- Conversation lifecycle ----------
  const created = await student.post('/api/v1/conversations', {});
  const conversationId = created.json?.data?.id;
  record('student creates a conversation', created.status === 201 && typeof conversationId === 'string', `status=${created.status}`);

  const adminForeignRead = await admin.get(`/api/v1/conversations/${conversationId}`);
  record(
    'RBAC: admin cannot open a student conversation (404)',
    adminForeignRead.status === 404,
    `status=${adminForeignRead.status}`,
  );

  const newStudentForeignRead = await newStudent.get(`/api/v1/conversations/${conversationId}`);
  record(
    'newly registered student cannot read another student conversation',
    newStudentForeignRead.status === 404,
    `status=${newStudentForeignRead.status}`,
  );

  const newStudentAdmin = await newStudent.get('/api/v1/admin/stats');
  record('newly registered student is blocked from admin analytics (403)', newStudentAdmin.status === 403, `status=${newStudentAdmin.status}`);

  const emptyList = await student2.get('/api/v1/conversations');
  record('new student sees only their own (empty) list', emptyList.status === 200 && Array.isArray(emptyList.json?.data) && emptyList.json.data.length === 0, `count=${emptyList.json?.data?.length}`);

  const foreignRead = await student2.get(`/api/v1/conversations/${conversationId}`);
  record('foreign conversation read returns 404 (no leak)', foreignRead.status === 404 && foreignRead.json?.error?.code === 'NOT_FOUND', `status=${foreignRead.status}`);

  const foreignRename = await student2.patch(`/api/v1/conversations/${conversationId}`, { title: 'hijacked' });
  record('foreign conversation rename returns 404', foreignRename.status === 404, `status=${foreignRename.status}`);

  const foreignDelete = await student2.delete(`/api/v1/conversations/${conversationId}`);
  record('foreign conversation delete returns 404', foreignDelete.status === 404, `status=${foreignDelete.status}`);

  const emptyMessage = await student.post(`/api/v1/conversations/${conversationId}/messages`, { content: '   ' });
  record('whitespace-only message rejected with 400', emptyMessage.status === 400 && emptyMessage.json?.error?.code === 'VALIDATION_ERROR', `status=${emptyMessage.status}`);

  const longMessage = await student.post(`/api/v1/conversations/${conversationId}/messages`, { content: 'x'.repeat(2001) });
  record('over-length message rejected with 400', longMessage.status === 400, `status=${longMessage.status}`);

  // ---------- Real AI round-trip ----------
  const clientMessageId = `itest-${Date.now()}-a`;
  const sendStarted = Date.now();
  const sent = await student.post(`/api/v1/conversations/${conversationId}/messages`, {
    content: 'In two short sentences, explain why leaves are green.',
    source: 'TEXT',
    clientMessageId,
  });
  const elapsed = Date.now() - sendStarted;
  const reply = sent.json?.data?.assistantMessage?.content;
  record(
    'AI reply generated and persisted',
    sent.status === 200 && typeof reply === 'string' && reply.length > 20,
    `status=${sent.status} code=${sent.json?.error?.code ?? '-'} body=${(sent.text ?? '').slice(0, 180)}`,
  );
  record('AI response includes provider/model metadata', Boolean(sent.json?.meta?.model), `meta=${JSON.stringify(sent.json?.meta ?? {})}`);
  record(`AI latency reported (${elapsed} ms wall)`, typeof sent.json?.meta?.latencyMs === 'number');

  const retry = await student.post(`/api/v1/conversations/${conversationId}/messages`, {
    content: 'In two short sentences, explain why leaves are green.',
    source: 'TEXT',
    clientMessageId,
  });
  record(
    'idempotent retry returns the same turn (no duplicate)',
    retry.status === 200 &&
      retry.json?.data?.userMessage?.id === sent.json?.data?.userMessage?.id &&
      retry.json?.data?.assistantMessage?.id === sent.json?.data?.assistantMessage?.id,
    `status=${retry.status}`,
  );

  const thread = await student.get(`/api/v1/conversations/${conversationId}`);
  const messages = thread.json?.data?.messages ?? [];
  record('thread reloads with ordered messages', thread.status === 200 && messages.length === 2 && messages[0]?.role === 'USER' && messages[1]?.role === 'ASSISTANT', `messages=${messages.length}`);
  record('conversation auto-titled from first prompt', /leaves/i.test(thread.json?.data?.conversation?.title ?? ''), `title=${thread.json?.data?.conversation?.title}`);

  const renamed = await student.patch(`/api/v1/conversations/${conversationId}`, { title: 'Photosynthesis basics' });
  record('owner can rename their conversation', renamed.status === 200 && renamed.json?.data?.title === 'Photosynthesis basics', `status=${renamed.status}`);

  // ---------- Teacher turn (cross-role logging) ----------
  const teacherConv = await teacher.post('/api/v1/conversations', { title: 'Lesson planning' });
  const teacherConvId = teacherConv.json?.data?.id;
  const teacherSent = await teacher.post(`/api/v1/conversations/${teacherConvId}/messages`, {
    content: 'Give me one lesson objective for teaching photosynthesis to Grade 10.',
    source: 'VOICE',
  });
  record('teacher AI turn succeeds with VOICE source', teacherSent.status === 200, `status=${teacherSent.status} code=${teacherSent.json?.error?.code ?? '-'}`);

  // ---------- Admin analytics + logs ----------
  const stats = await admin.get('/api/v1/admin/stats?days=14');
  const data = stats.json?.data;
  record('admin analytics uses real counts', stats.status === 200 && (data?.interactions?.total ?? 0) >= 2, `total=${data?.interactions?.total}`);
  record('analytics includes role split of interactions', (data?.interactions?.students ?? 0) >= 1 && (data?.interactions?.teachers ?? 0) >= 1, `students=${data?.interactions?.students} teachers=${data?.interactions?.teachers}`);
  record('analytics reports success rate in range', typeof data?.interactions?.successRate === 'number' && data.interactions.successRate > 0 && data.interactions.successRate <= 1, `rate=${data?.interactions?.successRate}`);
  record('analytics series covers the window', Array.isArray(data?.series) && data.series.length === 14, `points=${data?.series?.length}`);
  record('analytics counts users by role', (data?.users?.students ?? 0) >= 2 && (data?.users?.teachers ?? 0) >= 1, `users=${JSON.stringify(data?.users ?? {})}`);

  const logs = await admin.get('/api/v1/admin/logs?page=1&pageSize=10');
  const rows = logs.json?.data ?? [];
  record('admin log list returns rows with pagination meta', logs.status === 200 && rows.length > 0 && logs.json?.meta?.pagination?.total >= 2, `rows=${rows.length} total=${logs.json?.meta?.pagination?.total}`);
  const firstRow = rows[0] ?? {};
  record(
    'log rows carry the five required fields',
    Boolean(firstRow.user?.email) && Boolean(firstRow.userRole) && Boolean(firstRow.promptText) && Boolean(firstRow.createdAt) && ('responseText' in firstRow),
    JSON.stringify(Object.keys(firstRow)),
  );

  const studentLogs = await admin.get('/api/v1/admin/logs?role=STUDENT');
  const allStudents = (studentLogs.json?.data ?? []).every((row) => row.userRole === 'STUDENT');
  record('role filter returns only that role', studentLogs.status === 200 && allStudents && (studentLogs.json?.data?.length ?? 0) >= 1, `count=${studentLogs.json?.data?.length}`);

  const searchLogs = await admin.get('/api/v1/admin/logs?q=leaves');
  record('search filters on prompt content', searchLogs.status === 200 && (searchLogs.json?.data?.length ?? 0) >= 1, `count=${searchLogs.json?.data?.length}`);

  const filtered = await admin.get('/api/v1/admin/logs?role=TEACHER&status=SUCCESS');
  record('combined filters work', filtered.status === 200 && (filtered.json?.data ?? []).every((row) => row.userRole === 'TEACHER' && row.status === 'SUCCESS'), `count=${filtered.json?.data?.length}`);

  const badPage = await admin.get('/api/v1/admin/logs?pageSize=500');
  record('invalid pagination rejected with 400', badPage.status === 400, `status=${badPage.status}`);

  const studentLogId = rows.find((row) => row.userRole === 'STUDENT')?.id;
  const detail = await admin.get(`/api/v1/admin/logs/${studentLogId}`);
  record(
    'log detail exposes request and response text',
    detail.status === 200 && typeof detail.json?.data?.promptText === 'string' && typeof detail.json?.data?.responseText === 'string',
    `status=${detail.status}`,
  );

  const missingLog = await admin.get(`/api/v1/admin/logs/${crypto.randomUUID()}`);
  record('unknown log id returns 404', missingLog.status === 404, `status=${missingLog.status}`);

  // ---------- Logout ----------
  const logout = await student.post('/api/v1/auth/logout', {});
  const afterLogout = await student.get('/api/v1/auth/me');
  record('logout clears the session', logout.status === 200 && afterLogout.status === 401, `logout=${logout.status} me=${afterLogout.status}`);

  // ---------- Summary ----------
  const passed = results.length - failures;
  console.log(`\n${passed}/${results.length} checks passed${failures ? `, ${failures} FAILED` : ''}\n`);
  if (failures) {
    console.log('Failed checks:');
    for (const item of results.filter((r) => !r.ok)) console.log(` - ${item.name}: ${item.detail}`);
  }
  process.exit(failures ? 1 : 0);
}

main().catch((error) => {
  console.error('Suite crashed:', error);
  process.exit(2);
});
