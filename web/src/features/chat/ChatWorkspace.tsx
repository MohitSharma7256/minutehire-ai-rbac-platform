import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GraduationCap, Mic, Pencil, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import { ChatShell } from '../../components/layout/ChatShell';
import { ProfileModal } from '../../components/layout/ProfileModal';
import { Button, Modal, RoleBadge } from '../../components/ui';
import { useToast } from '../../components/toast';
import { useSession } from '../../providers/session';
import { useSpeech } from '../../hooks/useVoice';
import { ApiError } from '../../lib/api';
import type { Conversation, InputSource } from '../../types';
import { ConversationRail } from './ConversationRail';
import { Composer } from './Composer';
import { MessageList } from './MessageList';
import {
  useConversation,
  useConversations,
  useCreateConversation,
  useDeleteConversation,
  useRenameConversation,
  useSendMessage,
} from './api';

const STARTERS = {
  STUDENT: [
    { title: 'Explain a concept', prompt: 'Explain photosynthesis in simple terms, with one everyday example.' },
    { title: 'Revise for a test', prompt: 'Help me revise fractions before my test. Start with the two things I must not forget.' },
    { title: 'Ask a why question', prompt: 'Why is the sky blue? Explain it at a Grade 10 level.' },
  ],
  TEACHER: [
    { title: 'Plan a lesson', prompt: 'Plan a 40-minute lesson on cell division for Grade 10, with timings.' },
    { title: 'Differentiate', prompt: 'Give me three ways to differentiate a fractions lesson for mixed ability.' },
    { title: 'Draft a quiz', prompt: 'Draft five quick quiz questions on photosynthesis with answers.' },
  ],
  ADMIN: [
    { title: 'Draft a staff note', prompt: 'Draft a short note to staff explaining how to sign in and use the voice assistant.' },
    { title: 'Explain a metric', prompt: 'Explain what average latency in an AI activity log means, and why it matters operationally.' },
    { title: 'Draft a usage policy', prompt: 'Draft five plain-language rules for acceptable use of an AI assistant in a school.' },
  ],
} as const;

const WORKSPACE_COPY = {
  STUDENT: {
    title: 'Student workspace',
    subtitle: 'A patient tutor for questions, revision and explanations.',
    heading: (name: string) => `Hi, ${name}. What are we working on?`,
    description:
      'Ask a question out loud or type it. You can edit the transcript before sending, and every conversation is saved.',
    placeholder: 'Ask your tutor anything…',
  },
  TEACHER: {
    title: 'Teacher workspace',
    subtitle: 'Lesson planning, differentiation and assessment support.',
    heading: (name: string) => `Hello, ${name}. What are we preparing?`,
    description:
      'Ask for a lesson plan, a differentiation idea or a quiz. Speak it or type it — the assistant keeps the thread.',
    placeholder: 'What are we preparing today?',
  },
  ADMIN: {
    title: 'Admin workspace',
    subtitle: 'Drafting and platform guidance — separate from the audit trail.',
    heading: (name: string) => `Hello, ${name}. What are we drafting?`,
    description:
      'Use this workspace for staff communications, policy drafts and explanations. It cannot read the activity log — monitoring lives in the dashboard.',
    placeholder: 'Ask for a draft or an explanation…',
  },
} as const;

const MAX_MESSAGES_PER_CONVERSATION = 50;

interface PendingTurn {
  content: string;
  source: InputSource;
  clientMessageId: string;
  failed: ApiError | null;
}

export function ChatWorkspace({ mode }: { mode: 'STUDENT' | 'TEACHER' | 'ADMIN' }) {
  const { user } = useSession();
  const toast = useToast();
  const speech = useSpeech();
  const [params, setParams] = useSearchParams();
  const activeId = params.get('c');

  const conversationsQuery = useConversations();
  const conversationQuery = useConversation(activeId);
  const createMutation = useCreateConversation();
  const sendMutation = useSendMessage();
  const renameMutation = useRenameConversation();
  const deleteMutation = useDeleteConversation();

  const [pending, setPending] = useState<PendingTurn | null>(null);
  const [railOpen, setRailOpen] = useState(false);
  const autoSelected = useRef(false);
  const [renameTarget, setRenameTarget] = useState<Conversation | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Conversation | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);

  const conversations = conversationsQuery.data ?? [];
  const activeConversation = conversationQuery.data?.conversation ?? conversations.find((item) => item.id === activeId) ?? null;
  const messages = conversationQuery.data?.messages ?? [];

  // On first load, reopen the most recent conversation so a refresh never looks like lost history.
  useEffect(() => {
    if (autoSelected.current) return;
    if (activeId) {
      autoSelected.current = true;
      return;
    }
    if (!conversationsQuery.isSuccess) return;
    autoSelected.current = true;
    const mostRecent = conversations[0];
    if (mostRecent) setParams({ c: mostRecent.id }, { replace: true });
  }, [activeId, conversations, conversationsQuery.isSuccess, setParams]);

  // Recover cleanly if the active ?c= thread no longer exists on the server (e.g. stale URL or container restart).
  const refetchConversations = conversationsQuery.refetch;
  useEffect(() => {
    if (!activeId || !conversationQuery.isError) return;
    const err = conversationQuery.error;
    if (err instanceof ApiError && err.status === 404) {
      setParams({}, { replace: true });
      void refetchConversations();
    }
  }, [activeId, conversationQuery.isError, conversationQuery.error, refetchConversations, setParams]);

  const copy = WORKSPACE_COPY[mode];
  const title = copy.title;
  const subtitle = copy.subtitle;

  const starters = useMemo(() => STARTERS[mode], [mode]);

  async function startConversation(): Promise<string | null> {
    try {
      const created = await createMutation.mutateAsync(undefined);
      setParams({ c: created.id }, { replace: true });
      setRailOpen(false);
      return created.id;
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : 'Could not start a conversation.');
      return null;
    }
  }

  async function executeTurn(
    conversationId: string,
    content: string,
    source: InputSource,
    clientMessageId: string,
    allowMissingRecovery = true,
  ) {
    setPending({ content, source, clientMessageId, failed: null });
    try {
      const result = await sendMutation.mutateAsync({ conversationId, content, source, clientMessageId });
      setPending(null);
      if (speech.enabled) speech.speak(result.assistantMessage.content, result.assistantMessage.id);
    } catch (error) {
      const apiError = error instanceof ApiError ? error : new ApiError('NETWORK_ERROR', 0, 'We could not reach the assistant.');
      if (allowMissingRecovery && apiError.status === 404) {
        const freshId = await startConversation();
        void conversationsQuery.refetch();
        if (freshId) {
          await executeTurn(freshId, content, source, clientMessageId, false);
          return;
        }
      }
      setPending((current) => (current ? { ...current, failed: apiError } : null));
      if (apiError.code === 'UNAUTHENTICATED') {
        toast.error('Your session expired. Please sign in again.');
      }
    }
  }

  async function sendTurn(conversationId: string, content: string, source: InputSource) {
    const clientMessageId = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    await executeTurn(conversationId, content, source, clientMessageId);
  }

  async function handleSend(content: string, source: InputSource) {
    if (sendMutation.isPending) return;
    let conversationId = activeId;
    if (!conversationId) {
      conversationId = await startConversation();
      if (!conversationId) return;
    }
    await sendTurn(conversationId, content, source);
  }

  async function handleStarter(prompt: string) {
    if (sendMutation.isPending) return;
    let conversationId = activeId;
    if (!conversationId) {
      conversationId = await startConversation();
      if (!conversationId) return;
    }
    await sendTurn(conversationId, prompt, 'TEXT');
  }

  function retryPending() {
    if (!pending) return;
    const { content, source, clientMessageId } = pending;
    void (async () => {
      let conversationId = activeId;
      if (!conversationId) {
        conversationId = await startConversation();
        if (!conversationId) return;
      }
      await executeTurn(conversationId, content, source, clientMessageId);
    })();
  }

  const rail = (
    <ConversationRail
      conversations={conversations}
      activeId={activeId}
      loading={conversationsQuery.isLoading}
      creating={createMutation.isPending}
      onSelect={(id) => {
        setParams({ c: id }, { replace: true });
        setRailOpen(false);
      }}
      onNew={() => {
        void startConversation();
      }}
      onRename={(conversation) => {
        setRenameTarget(conversation);
        setTitleDraft(conversation.title);
      }}
      onDelete={(conversation) => setDeleteTarget(conversation)}
      onClose={() => setRailOpen(false)}
    />
  );

  return (
    <>
      <ChatShell
        title={title}
        subtitle={subtitle}
        rail={rail}
        onOpenRail={() => setRailOpen(true)}
        ttsEnabled={speech.enabled}
        onTtsChange={speech.setEnabled}
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-2.5 sm:px-6">
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[13.5px] font-semibold text-ink">
              {activeConversation?.title ?? 'New conversation'}
            </h1>
            <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-subtle">
              <RoleBadge role={mode} size="sm" />
              {mode === 'TEACHER' ? (
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10.5px] font-medium text-ink-2 transition-colors hover:border-line-strong"
                  title="Edit teaching subject / specialty"
                >
                  {user?.subject ? `Specialty: ${user.subject}` : 'Set teaching specialty'}
                </button>
              ) : null}
              {mode === 'STUDENT' && user?.gradeLevel ? (
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10.5px] font-medium text-ink-2 transition-colors hover:border-line-strong"
                  title="Edit grade / program level"
                >
                  {user.gradeLevel}
                </button>
              ) : null}
              <span>
                {messages.length > 0
                  ? `${messages.length} / ${MAX_MESSAGES_PER_CONVERSATION} messages`
                  : 'Ready when you are'}
              </span>
            </p>
          </div>

          {speech.speaking ? (
            <Button variant="secondary" size="sm" onClick={speech.stop}>
              Stop audio
            </Button>
          ) : null}

          {activeConversation ? (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Rename conversation"
                onClick={() => {
                  setRenameTarget(activeConversation);
                  setTitleDraft(activeConversation.title);
                }}
                className="rounded-[7px] p-1.5 text-muted transition-colors hover:bg-black/5 hover:text-ink"
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Delete conversation"
                onClick={() => setDeleteTarget(activeConversation)}
                className="rounded-[7px] p-1.5 text-muted transition-colors hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : null}
        </div>

        {conversationQuery.isError ? (
          <div className="px-4 pt-4 sm:px-8">
            <div className="mx-auto max-w-[760px] rounded-[10px] border border-danger/20 bg-danger-soft px-3.5 py-3 text-[13px] text-danger">
              {conversationQuery.error instanceof ApiError ? conversationQuery.error.message : 'Could not load this conversation.'}
              <button type="button" className="ml-2 underline" onClick={() => conversationQuery.refetch()}>
                Retry
              </button>
            </div>
          </div>
        ) : null}

        <MessageList
          messages={messages}
          loading={Boolean(activeId) && conversationQuery.isLoading}
          pending={pending ? { content: pending.content, failed: pending.failed } : null}
          thinking={(sendMutation.isPending || (createMutation.isPending && Boolean(pending))) && !pending?.failed}
          speakingId={speech.speakingId}
          onRetry={retryPending}
          onReplay={(text, id) => speech.speak(text, id)}
          onStopSpeech={speech.stop}
          emptyState={
            <div className="mx-auto flex w-full max-w-[760px] flex-col items-center px-4 py-10 text-center sm:py-14">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-[13px] border border-line bg-surface-2 text-ink-2">
                {mode === 'TEACHER' ? (
                  <Sparkles className="h-5 w-5" />
                ) : mode === 'ADMIN' ? (
                  <ShieldCheck className="h-5 w-5" />
                ) : (
                  <GraduationCap className="h-5 w-5" />
                )}
              </div>
              <h2 className="text-[21px] font-semibold tracking-[-0.02em] text-ink">
                {copy.heading(user?.name.split(' ')[0] ?? 'there')}
              </h2>
              <p className="mt-1.5 max-w-md text-[13.5px] leading-relaxed text-muted">{copy.description}</p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <Button
                  size="lg"
                  icon={<Mic className="h-4 w-4" />}
                  loading={createMutation.isPending}
                  onClick={() => void startConversation()}
                >
                  Start conversation
                </Button>
                <span className="text-[11.5px] text-subtle">then press the mic and speak</span>
              </div>

              <div className="mt-8 w-full">
                <p className="mb-2.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-subtle">Try one of these</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {starters.map((starter) => (
                    <button
                      key={starter.title}
                      type="button"
                      disabled={sendMutation.isPending || createMutation.isPending}
                      onClick={() => void handleStarter(starter.prompt)}
                      className="group flex h-full flex-col rounded-[11px] border border-line bg-surface-2/60 p-3 text-left transition-[border-color,transform,background-color] hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface-2 disabled:opacity-60"
                    >
                      <span className="text-[12px] font-semibold text-ink">{starter.title}</span>
                      <span className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-muted">{starter.prompt}</span>
                    </button>
                  ))}
                </div>
              </div>

              <p className="mt-6 flex items-center gap-1.5 text-[11px] text-subtle">
                <Sparkles className="h-3 w-3" aria-hidden />
                Answers are generated by a role-aware assistant and logged for administrators.
              </p>
            </div>
          }
        />

        {messages.length >= MAX_MESSAGES_PER_CONVERSATION ? (
          <div className="border-t border-line bg-warn-soft/60 px-4 py-2.5 sm:px-6">
            <div className="mx-auto flex max-w-[760px] flex-wrap items-center justify-between gap-2">
              <p className="text-[12px] font-medium text-warn">
                This conversation reached its {MAX_MESSAGES_PER_CONVERSATION}-message limit. Start a new thread to keep chatting.
              </p>
              <Button size="sm" variant="secondary" loading={createMutation.isPending} onClick={() => void startConversation()}>
                New conversation
              </Button>
            </div>
          </div>
        ) : null}

        <Composer
          onSend={(content, source) => void handleSend(content, source)}
          sending={sendMutation.isPending}
          disabled={createMutation.isPending || messages.length >= MAX_MESSAGES_PER_CONVERSATION}
          placeholder={
            messages.length >= MAX_MESSAGES_PER_CONVERSATION
              ? 'Message limit reached — start a new conversation'
              : copy.placeholder
          }
          autoFocus={Boolean(activeId)}
          ttsSpeaking={speech.speaking}
          onStopTts={speech.stop}
          onBeforeVoiceStart={speech.stop}
        />
      </ChatShell>

      {/* Mobile conversation sheet */}
      {railOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-night/40 backdrop-blur-[2px]" onClick={() => setRailOpen(false)} aria-hidden />
          <div className="absolute inset-y-0 left-0 w-[86%] max-w-[320px] border-r border-line bg-surface shadow-lg animate-slide-in">
            {rail}
          </div>
        </div>
      ) : null}

      {/* Rename */}
      <Modal
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename conversation"
        description="A short, descriptive title makes history easier to scan."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setRenameTarget(null)}>
              Cancel
            </Button>
            <Button
              size="sm"
              loading={renameMutation.isPending}
              disabled={titleDraft.trim().length === 0}
              onClick={async () => {
                if (!renameTarget) return;
                try {
                  await renameMutation.mutateAsync({ id: renameTarget.id, title: titleDraft.trim() });
                  toast.success('Conversation renamed');
                  setRenameTarget(null);
                } catch (error) {
                  toast.error(error instanceof ApiError ? error.message : 'Rename failed.');
                }
              }}
            >
              Save title
            </Button>
          </>
        }
      >
        <input
          value={titleDraft}
          onChange={(event) => setTitleDraft(event.target.value)}
          maxLength={80}
          aria-label="Conversation title"
          className="h-10 w-full rounded-[9px] border border-line px-3 text-[14px] focus:border-brand-ring focus:outline-none"
        />
      </Modal>

      {/* Delete */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Delete this conversation?"
        description="The messages will be removed. Interaction logs are retained for administrators — that is intentional."
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setDeleteTarget(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleteMutation.isPending}
              onClick={async () => {
                if (!deleteTarget) return;
                try {
                  await deleteMutation.mutateAsync(deleteTarget.id);
                  toast.success('Conversation deleted');
                  if (deleteTarget.id === activeId) setParams({}, { replace: true });
                  setDeleteTarget(null);
                } catch (error) {
                  toast.error(error instanceof ApiError ? error.message : 'Delete failed.');
                }
              }}
            >
              Delete conversation
            </Button>
          </>
        }
      />

      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </>
  );
}
