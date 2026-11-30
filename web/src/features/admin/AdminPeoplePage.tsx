import { useState, type FormEvent } from 'react';
import { MailPlus, ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import { AdminShell } from '../../components/layout/AdminShell';
import {
  Button,
  Card,
  CardHeader,
  CopyButton,
  ErrorNote,
  Field,
  IconButton,
  Input,
  RoleBadge,
  Select,
  Skeleton,
} from '../../components/ui';
import { useToast } from '../../components/toast';
import { ApiError } from '../../lib/api';
import type { InvitationRow } from './people-api';
import {
  useAdminPeople,
  useCreateInvitation,
  useProvisionUser,
  useRevokeInvitation,
  type CreatedInvitation,
} from './people-api';

const PASSWORD_HINT = 'At least 10 characters with an uppercase letter, a lowercase letter and a number.';

function statusTone(status: InvitationRow['status'] | 'ACTIVE' | 'PENDING_VERIFICATION'): string {
  if (status === 'PENDING') return 'border-brand/20 bg-brand-soft text-brand-strong';
  if (status === 'USED' || status === 'ACTIVE') return 'border-ok/20 bg-ok-soft text-ok';
  if (status === 'EXPIRED') return 'border-line bg-surface-2 text-subtle';
  return 'border-teacher/20 bg-teacher-soft text-teacher';
}

function StatusChip({ status }: { status: InvitationRow['status'] | 'ACTIVE' | 'PENDING_VERIFICATION' }) {
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusTone(status)}`}>
      {status === 'PENDING_VERIFICATION' ? 'Unverified' : status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

export function AdminPeoplePage() {
  const { data, isLoading, error, refetch } = useAdminPeople();
  const provision = useProvisionUser();
  const invite = useCreateInvitation();
  const revoke = useRevokeInvitation();
  const toast = useToast();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [createdInvite, setCreatedInvite] = useState<CreatedInvitation | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'TEACHER' | 'ADMIN'>('TEACHER');
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function onInvite(event: FormEvent) {
    event.preventDefault();
    setInviteError(null);
    setCreatedInvite(null);
    try {
      const created = await invite.mutateAsync({ email: inviteEmail.trim() });
      setCreatedInvite(created);
      setInviteEmail('');
      toast.success('Invitation issued', `Valid for 7 days, for ${created.email}.`);
    } catch (caught) {
      setInviteError(caught instanceof ApiError ? caught.message : 'The invitation could not be created.');
    }
  }

  async function onProvision(event: FormEvent) {
    event.preventDefault();
    setProvisionError(null);
    setFieldErrors({});
    try {
      const created = await provision.mutateAsync({ name: name.trim(), email: email.trim(), password, role });
      toast.success('Account provisioned', `${created.email} can sign in as ${role.toLowerCase()}.`);
      setName('');
      setEmail('');
      setPassword('');
    } catch (caught) {
      if (caught instanceof ApiError) {
        const mapped: Record<string, string> = {};
        for (const detail of caught.details) mapped[detail.field] = detail.message;
        setFieldErrors(mapped);
        setProvisionError(caught.message);
      } else {
        setProvisionError('The account could not be provisioned.');
      }
    }
  }

  async function onRevoke(id: string) {
    try {
      await revoke.mutateAsync(id);
      toast.success('Invitation revoked');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'The invitation could not be revoked.');
    }
  }

  const invitations = data?.invitations ?? [];
  const accounts = data?.users ?? [];

  return (
    <AdminShell>
      <div className="mb-6">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">People</h1>
        <p className="mt-1 max-w-2xl text-[13px] leading-relaxed text-muted">
          Students create their own accounts. Teacher and admin accounts only come from here — an invitation link or an
          administrator-provisioned login.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Invite a teacher"
            subtitle="Single-use link, expires in 7 days, role locked to Teacher."
          />
          <form onSubmit={onInvite} className="space-y-4 p-5" noValidate>
            <Field label="Teacher email" htmlFor="invite-email" error={fieldErrors.email ?? null}>
              <div className="relative">
                <MailPlus className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
                <Input
                  id="invite-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="teacher@school.edu"
                  className="pl-9"
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  disabled={invite.isPending}
                  required
                />
              </div>
            </Field>

            {inviteError ? <ErrorNote message={inviteError} /> : null}

            <Button type="submit" loading={invite.isPending} icon={<UserPlus className="h-4 w-4" aria-hidden />}>
              Create invitation
            </Button>

            {createdInvite ? (
              <div className="rounded-[10px] border border-brand/20 bg-brand-soft px-3.5 py-3">
                <p className="text-[12px] font-medium text-brand-strong">
                  Send this link to {createdInvite.email}
                </p>
                <div className="mt-2 flex items-start gap-2">
                  <code className="min-w-0 flex-1 break-all rounded-[7px] border border-brand/15 bg-surface px-2 py-1.5 font-mono text-[11px] text-ink-2">
                    {createdInvite.inviteUrl}
                  </code>
                  <CopyButton value={createdInvite.inviteUrl} label="Copy" />
                </div>
                <p className="mt-2 text-[11px] text-brand-strong/70">
                  Only its hash is stored — this link is shown once.
                </p>
              </div>
            ) : null}
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Provision an account"
            subtitle="Admin-only. Creates a teacher or another administrator directly."
          />
          <form onSubmit={onProvision} className="space-y-4 p-5" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="provision-name" error={fieldErrors.name ?? null}>
                <Input
                  id="provision-name"
                  autoComplete="off"
                  placeholder="Dana Whitfield"
                  value={name}
                  invalid={Boolean(fieldErrors.name)}
                  onChange={(event) => setName(event.target.value)}
                  disabled={provision.isPending}
                  required
                />
              </Field>
              <Field label="Email" htmlFor="provision-email" error={fieldErrors.email ?? null}>
                <Input
                  id="provision-email"
                  type="email"
                  inputMode="email"
                  autoComplete="off"
                  placeholder="dana@school.edu"
                  value={email}
                  invalid={Boolean(fieldErrors.email)}
                  onChange={(event) => setEmail(event.target.value)}
                  disabled={provision.isPending}
                  required
                />
              </Field>
            </div>

            <Field
              label="Temporary password"
              htmlFor="provision-password"
              error={fieldErrors.password ?? null}
              hint={PASSWORD_HINT}
            >
              <Input
                id="provision-password"
                type="text"
                autoComplete="off"
                placeholder="Share it securely"
                value={password}
                invalid={Boolean(fieldErrors.password)}
                onChange={(event) => setPassword(event.target.value)}
                disabled={provision.isPending}
                required
              />
            </Field>

            <Field label="Role" htmlFor="provision-role">
              <Select
                id="provision-role"
                value={role}
                onChange={(event) => setRole(event.target.value as 'TEACHER' | 'ADMIN')}
                disabled={provision.isPending}
                className="h-11 w-full"
              >
                <option value="TEACHER">Teacher</option>
                <option value="ADMIN">Administrator</option>
              </Select>
            </Field>

            {provisionError ? <ErrorNote message={provisionError} /> : null}

            <Button
              type="submit"
              loading={provision.isPending}
              icon={<ShieldCheck className="h-4 w-4" aria-hidden />}
            >
              Create account
            </Button>
          </form>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Invitations" subtitle="Issued teacher invitations and their state." />
          {isLoading ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : error ? (
            <div className="p-4">
              <ErrorNote message="Invitations could not be loaded." onRetry={() => void refetch()} />
            </div>
          ) : invitations.length === 0 ? (
            <p className="px-5 py-8 text-center text-[12.5px] text-muted">No invitations yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="border-b border-line text-[11px] uppercase tracking-[0.06em] text-subtle">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Email</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 font-medium">Expires</th>
                    <th className="px-2 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {invitations.map((row) => (
                    <tr key={row.id} className="border-b border-line/70 last:border-0">
                      <td className="max-w-[150px] truncate px-4 py-2.5 text-ink-2" title={row.email}>
                        {row.email}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusChip status={row.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted">
                        {new Date(row.expiresAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        {row.status === 'PENDING' ? (
                          <IconButton
                            label={`Revoke invitation for ${row.email}`}
                            size="sm"
                            onClick={() => void onRevoke(row.id)}
                            disabled={revoke.isPending}
                            className="text-danger hover:bg-danger-soft hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </IconButton>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card>
          <CardHeader title="Accounts" subtitle="Everyone who can sign in, newest first." />
          {isLoading ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : error ? (
            <div className="p-4">
              <ErrorNote message="Accounts could not be loaded." onRetry={() => void refetch()} />
            </div>
          ) : (
            <div className="max-h-[420px] overflow-auto">
              <table className="w-full text-left text-[12.5px]">
                <thead className="sticky top-0 border-b border-line bg-surface text-[11px] uppercase tracking-[0.06em] text-subtle">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Account</th>
                    <th className="px-3 py-2.5 font-medium">Role</th>
                    <th className="px-3 py-2.5 font-medium">State</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((row) => (
                    <tr key={row.id} className="border-b border-line/70 last:border-0">
                      <td className="max-w-[200px] px-4 py-2.5">
                        <p className="truncate font-medium text-ink-2">{row.name}</p>
                        <p className="truncate text-[11.5px] text-subtle" title={row.email}>
                          {row.email}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <RoleBadge role={row.role} size="sm" />
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusChip status={row.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      <p className="mt-6 flex items-start gap-2 text-[11.5px] leading-relaxed text-subtle">
        <Users className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
        Every provisioning and invitation action is authorised on the server and recorded in the account audit trail.
      </p>
    </AdminShell>
  );
}
