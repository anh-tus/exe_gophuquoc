'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { buildVisibleMessages } from '../../app/api/assistant/logic';
import type { AssistantPlan, AssistantReply, ChatMessage } from '../../app/api/assistant/logic';
import type { Lang } from '../../app/catalog';
import { AssistantRequestError, requestAssistantReply } from '../../lib/assistant-client';
import { assistantCopy, assistantErrorText, siteCopy } from '../../lib/i18n';

type Props = {
  lang: Lang;
  initialPrompt: string;
  onInitialPromptConsumed: () => void;
  messages: ChatMessage[];
  onMessagesChange: (messages: ChatMessage[]) => void;
  currentPlan: AssistantPlan | null;
  onPlan: (reply: Extract<AssistantReply, { kind: 'itinerary' }>) => void;
  onSearch: (reply: Extract<AssistantReply, { kind: 'service_search' }>) => void;
  onUseTemplate: () => void;
};

export default function AssistantChat({ lang, initialPrompt, onInitialPromptConsumed, messages, onMessagesChange, currentPlan, onPlan, onSearch, onUseTemplate }: Props) {
  const t = assistantCopy[lang];
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const transcript = useRef<HTMLDivElement>(null);
  const consumed = useRef('');
  const loading = pending !== null;

  useEffect(() => {
    if (transcript.current) transcript.current.scrollTop = transcript.current.scrollHeight;
  }, [messages, pending]);

  const submit = async (value: string) => {
    const text = value.trim();
    if (!text || loading) return;
    const next = [...messages, { role: 'user' as const, text }];
    setInput('');
    setError('');
    setPending(text);
    try {
      const reply = await requestAssistantReply({ messages: next, lang, currentPlan });
      onMessagesChange([...next, { role: 'assistant' as const, text: reply.message }]);
      if (reply.kind === 'itinerary') onPlan(reply);
      if (reply.kind === 'service_search') onSearch(reply);
    } catch (reason) {
      // Put the text back so nothing the traveller typed is lost.
      setInput(text);
      setError(reason instanceof AssistantRequestError ? reason.code : 'NETWORK_ERROR');
    } finally {
      setPending(null);
    }
  };

  useEffect(() => {
    const prompt = initialPrompt.trim();
    if (!prompt || consumed.current === prompt) return;
    consumed.current = prompt;
    onInitialPromptConsumed();
    void submit(prompt);
    // Runs once per seeded prompt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  return (
    <section aria-labelledby="assistant-heading" className="flex flex-col rounded-2xl bg-lagoon p-4 sm:p-5 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)]">
      <h2 id="assistant-heading" className="heading text-2xl">{siteCopy[lang].planner.heading}</h2>
      <p className="mt-1">{t.intro}</p>
      <div ref={transcript} aria-live="polite" aria-relevant="additions text" className="my-4 min-h-0 flex-1 space-y-3 overflow-y-auto max-lg:max-h-[50dvh]">
        {buildVisibleMessages(messages, pending).map((message, index) => {
          const mine = message.role === 'user';
          return (
            <div key={index} className={`w-fit max-w-[90%] rounded-2xl px-4 py-2.5 ${mine ? 'ml-auto rounded-br-sm bg-ink text-white' : 'rounded-bl-sm bg-white'}`}>
              <span className="sr-only">{mine ? t.you : t.assistant}: </span>
              <p className="whitespace-pre-wrap break-words">{message.text}</p>
            </div>
          );
        })}
        {loading && <p role="status" className="w-fit rounded-2xl rounded-bl-sm bg-white px-4 py-2.5 text-muted">{t.loading}</p>}
      </div>
      {error && (
        <div role="alert" className="mb-3 rounded-xl bg-sand p-4">
          <p>{assistantErrorText(error, t)}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-quiet" disabled={loading || !input.trim()} onClick={() => void submit(input)}>{t.retry}</button>
            <button type="button" className="btn btn-quiet" onClick={() => { setError(''); onUseTemplate(); }}>{t.fallback}</button>
          </div>
        </div>
      )}
      <form onSubmit={(event: FormEvent) => { event.preventDefault(); void submit(input); }}>
        <label className="sr-only" htmlFor="assistant-message">{t.placeholder}</label>
        <textarea
          id="assistant-message"
          rows={3}
          maxLength={1200}
          className="field resize-none"
          placeholder={t.placeholder}
          value={input}
          disabled={loading}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            // `isComposing` keeps Vietnamese input methods from sending half a word.
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void submit(input);
            }
          }}
        />
        <button type="submit" className="btn btn-primary mt-2 w-full" disabled={loading || !input.trim()}>{t.send}</button>
      </form>
      <p className="mt-3 text-sm text-muted">{t.privacy}</p>
    </section>
  );
}
