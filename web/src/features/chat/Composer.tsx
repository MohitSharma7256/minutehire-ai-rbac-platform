import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Mic, Square, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useVoiceInput } from '../../hooks/useVoice';
import type { InputSource } from '../../types';

interface Props {
  onSend: (content: string, source: InputSource) => void;
  sending: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoFocus?: boolean;
  ttsSpeaking?: boolean;
  onStopTts?: () => void;
  onBeforeVoiceStart?: () => void;
}

const MAX_CHARS = 2000;

export function Composer({
  onSend,
  sending,
  disabled,
  placeholder = 'Ask anything, or press the mic…',
  autoFocus,
  ttsSpeaking,
  onStopTts,
  onBeforeVoiceStart,
}: Props) {
  const [text, setText] = useState('');
  const [source, setSource] = useState<InputSource>('TEXT');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const lastTranscript = useRef('');

  const voice = useVoiceInput((transcript) => {
    lastTranscript.current = transcript;
    setText(transcript);
    setSource('VOICE');
    textareaRef.current?.focus();
  });

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  const chars = text.length;
  const canSend = text.trim().length > 0 && chars <= MAX_CHARS && !sending && !disabled;

  function submit() {
    if (!canSend) return;
    onSend(text.trim(), source);
    setText('');
    setSource('TEXT');
    lastTranscript.current = '';
    voice.reset();
    textareaRef.current?.focus();
  }

  const listening = voice.status === 'listening' || voice.status === 'requesting';

  return (
    <div className="border-t border-line bg-surface px-3 pb-3 pt-2.5 sm:px-6 sm:pb-4">
      <div className="mx-auto w-full max-w-[760px]">
        {voice.error ? (
          <div className="mb-2 flex items-start gap-2 rounded-[8px] border border-warn/25 bg-warn-soft px-3 py-2">
            <p className="flex-1 text-[12px] leading-relaxed text-warn">{voice.error}</p>
            <button type="button" onClick={voice.reset} aria-label="Dismiss" className="text-warn/70 hover:text-warn">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        {ttsSpeaking && onStopTts ? (
          <div className="mb-2 flex items-center gap-2 rounded-[8px] border border-brand/20 bg-brand-soft px-3 py-1.5">
            <Mic className="h-3.5 w-3.5 animate-pulse text-brand-strong" aria-hidden />
            <p className="flex-1 text-[12px] font-medium text-brand-strong">Reading response aloud…</p>
            <button
              type="button"
              onClick={onStopTts}
              className="inline-flex items-center gap-1 rounded-[6px] border border-recording/30 bg-surface px-2 py-0.5 text-[11.5px] font-medium text-recording transition-colors hover:bg-recording/10"
            >
              <Square className="h-2.5 w-2.5 fill-current" aria-hidden />
              Stop
            </button>
          </div>
        ) : null}

        {voice.status === 'listening' ? (
          <div className="mb-2 flex items-center gap-2 rounded-[8px] border border-recording/20 bg-recording/5 px-3 py-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-recording opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-recording" />
            </span>
            <p className="flex-1 text-[12px] font-medium text-recording">Listening… speak now</p>
            <button type="button" onClick={voice.stop} className="text-[11.5px] font-medium text-recording underline-offset-2 hover:underline">
              Stop
            </button>
          </div>
        ) : null}

        {source === 'VOICE' && text && voice.status !== 'listening' ? (
          <div className="mb-2 flex items-center gap-2 rounded-[8px] border border-brand/20 bg-brand-soft px-3 py-1.5">
            <Mic className="h-3 w-3 text-brand-strong" aria-hidden />
            <p className="flex-1 text-[11.5px] font-medium text-brand-strong">Voice transcript — edit before sending if needed.</p>
            <button
              type="button"
              onClick={() => {
                setText('');
                setSource('TEXT');
                voice.reset();
              }}
              className="text-[11px] font-medium text-brand-strong/70 hover:text-brand-strong"
            >
              Discard
            </button>
          </div>
        ) : null}

        <div
          className={cn(
            'flex items-end gap-2 rounded-[13px] border bg-surface px-2 py-2 transition-[border-color,box-shadow]',
            listening ? 'border-recording/40 shadow-[0_0_0_3px_rgba(225,29,72,0.08)]' : 'border-line focus-within:border-brand-ring focus-within:shadow-[0_0_0_3px_rgba(79,70,229,0.10)]',
          )}
        >
          <button
            type="button"
            onClick={() => {
              if (listening || voice.status === 'requesting') {
                voice.stop();
              } else {
                onBeforeVoiceStart?.();
                voice.start();
              }
            }}
            disabled={disabled || sending}
            aria-label={listening ? 'Stop listening' : 'Speak your message'}
            title={voice.supported ? (listening ? 'Stop listening' : 'Speak your message') : 'Speech recognition is not supported in this browser'}
            className={cn(
              'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors disabled:opacity-40',
              listening
                ? 'border-recording bg-recording text-white'
                : voice.supported
                  ? 'border-line bg-surface-2 text-ink-2 hover:border-line-strong hover:bg-white'
                  : 'border-dashed border-line-strong bg-surface-2 text-subtle',
            )}
          >
            {listening ? <Square className="h-3.5 w-3.5" fill="currentColor" /> : <Mic className="h-4 w-4" />}
          </button>

          <textarea
            ref={textareaRef}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              if (source === 'VOICE' && !event.target.value) setSource('TEXT');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            rows={1}
            placeholder={placeholder}
            aria-label="Message"
            maxLength={MAX_CHARS + 200}
            disabled={disabled}
            className="max-h-[168px] min-h-[36px] flex-1 resize-none bg-transparent px-1 py-2 text-[14.5px] leading-[1.45] text-ink placeholder:text-subtle focus:outline-none disabled:opacity-60"
          />

          <div className="flex shrink-0 items-center gap-1.5">
            {chars > 1700 ? (
              <span className={cn('font-mono text-[10.5px]', chars > MAX_CHARS ? 'text-danger' : 'text-warn')}>
                {chars}/{MAX_CHARS}
              </span>
            ) : null}
            <button
              type="button"
              onClick={submit}
              disabled={!canSend}
              aria-label="Send message"
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
                canSend ? 'bg-brand text-white hover:bg-brand-strong' : 'bg-surface-2 text-subtle',
              )}
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-1.5 flex items-center justify-between px-1 text-[10.5px] text-subtle">
          <span className="hidden sm:block">
            <kbd className="rounded border border-line bg-surface-2 px-1 font-sans">Enter</kbd> to send ·{' '}
            <kbd className="rounded border border-line bg-surface-2 px-1 font-sans">Shift</kbd> +{' '}
            <kbd className="rounded border border-line bg-surface-2 px-1 font-sans">Enter</kbd> for a new line
          </span>
          <span className="sm:hidden">Tap the mic to speak</span>
          <span>{voice.supported ? 'Voice ready' : 'Voice unavailable — typing works'}</span>
        </div>
      </div>
    </div>
  );
}
