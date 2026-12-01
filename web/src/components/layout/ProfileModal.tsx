import { useEffect, useState, type FormEvent } from 'react';
import { KeyRound, Save, User as UserIcon } from 'lucide-react';
import { Button, ErrorNote, Field, Input, Modal, RoleBadge } from '../ui';
import { useToast } from '../toast';
import { useSession } from '../../providers/session';
import { api, ApiError } from '../../lib/api';
import type { User } from '../../types';

const PASSWORD_HINT = 'At least 10 characters with an uppercase letter, a lowercase letter and a number.';

export function ProfileModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { user, refresh } = useSession();
  const toast = useToast();

  const [tab, setTab] = useState<'profile' | 'password'>('profile');

  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [gradeLevel, setGradeLevel] = useState('');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setName(user.name);
    setSubject(user.subject ?? '');
    setGradeLevel(user.gradeLevel ?? '');
    setProfileError(null);
    setPasswordError(null);
  }, [open, user]);

  if (!user) return null;

  async function onSaveProfile(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setProfileError(null);
    if (name.trim().length < 2) {
      setProfileError('Enter your full name (at least 2 characters).');
      return;
    }

    setProfileBusy(true);
    try {
      const body: { name: string; subject?: string | null; gradeLevel?: string | null } = {
        name: name.trim(),
      };
      if (user.role === 'TEACHER') body.subject = subject.trim() || null;
      if (user.role === 'STUDENT') body.gradeLevel = gradeLevel.trim() || null;

      await api<{ user: User }>('/auth/me', { method: 'PATCH', body });
      await refresh();
      toast.success('Profile updated', 'Your changes take effect immediately.');
      onClose();
    } catch (caught) {
      setProfileError(caught instanceof ApiError ? caught.message : 'Could not update profile.');
    } finally {
      setProfileBusy(false);
    }
  }

  async function onChangePassword(event: FormEvent) {
    event.preventDefault();
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Enter your current password.');
      return;
    }
    if (newPassword.length < 10 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      setPasswordError(PASSWORD_HINT);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setPasswordBusy(true);
    try {
      await api<{ updated: true }>('/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword, confirmPassword },
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated', 'Use your new password the next time you sign in.');
      onClose();
    } catch (caught) {
      setPasswordError(caught instanceof ApiError ? caught.message : 'Could not update password.');
    } finally {
      setPasswordBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Account profile & security"
      description="Update your workspace profile details or reset your password."
    >
      <div className="mb-4 flex items-center justify-between rounded-[10px] border border-line bg-surface-2 px-3.5 py-2.5">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-medium text-ink">{user.email}</p>
          <p className="text-[11px] text-subtle">Organisation member account</p>
        </div>
        <RoleBadge role={user.role} size="sm" />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-1 rounded-[9px] border border-line bg-surface-2 p-1">
        <button
          type="button"
          onClick={() => setTab('profile')}
          className={`flex items-center justify-center gap-1.5 rounded-[7px] py-1.5 text-[12.5px] font-medium transition-colors ${
            tab === 'profile' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          <UserIcon className="h-3.5 w-3.5" aria-hidden />
          Profile
        </button>
        <button
          type="button"
          onClick={() => setTab('password')}
          className={`flex items-center justify-center gap-1.5 rounded-[7px] py-1.5 text-[12.5px] font-medium transition-colors ${
            tab === 'password' ? 'bg-surface text-ink shadow-xs' : 'text-muted hover:text-ink'
          }`}
        >
          <KeyRound className="h-3.5 w-3.5" aria-hidden />
          Reset password
        </button>
      </div>

      {tab === 'profile' ? (
        <form onSubmit={onSaveProfile} className="space-y-4" noValidate>
          <Field label="Full name" htmlFor="profile-name">
            <Input
              id="profile-name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={profileBusy}
              required
            />
          </Field>

          {user.role === 'TEACHER' ? (
            <Field
              label="Teaching subject / specialty"
              htmlFor="profile-subject"
              hint="The AI teaching assistant adapts lesson plans, examples and quizzes to this subject."
            >
              <Input
                id="profile-subject"
                placeholder="e.g. Biology, Physics, Mathematics"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                disabled={profileBusy}
              />
            </Field>
          ) : null}

          {user.role === 'STUDENT' ? (
            <Field
              label="Grade / program level"
              htmlFor="profile-grade"
              hint="The AI tutor tunes explanations and examples to match this academic level."
            >
              <Input
                id="profile-grade"
                placeholder="e.g. Grade 10, B.Tech Year 2"
                value={gradeLevel}
                onChange={(event) => setGradeLevel(event.target.value)}
                disabled={profileBusy}
              />
            </Field>
          ) : null}

          {profileError ? <ErrorNote message={profileError} /> : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={profileBusy}>
              Cancel
            </Button>
            <Button type="submit" loading={profileBusy} icon={<Save className="h-3.5 w-3.5" aria-hidden />}>
              Save profile
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={onChangePassword} className="space-y-4" noValidate>
          <Field label="Current password" htmlFor="current-password">
            <Input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(event) => setCurrentPassword(event.target.value)}
              disabled={passwordBusy}
              required
            />
          </Field>

          <Field label="New password" htmlFor="new-password" hint={PASSWORD_HINT}>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              disabled={passwordBusy}
              required
            />
          </Field>

          <Field label="Confirm new password" htmlFor="confirm-new-password">
            <Input
              id="confirm-new-password"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              disabled={passwordBusy}
              required
            />
          </Field>

          {passwordError ? <ErrorNote message={passwordError} /> : null}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={onClose} disabled={passwordBusy}>
              Cancel
            </Button>
            <Button type="submit" loading={passwordBusy} icon={<KeyRound className="h-3.5 w-3.5" aria-hidden />}>
              Update password
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
