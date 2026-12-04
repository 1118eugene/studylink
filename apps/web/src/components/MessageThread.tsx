import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';

export type ChatMessage = {
  id: number;
  senderId: number;
  senderName: string;
  body: string;
  createdAt: string;
};

type MessageThreadProps = {
  title: string;
  subtitle: string;
  backTo: string;
  messages: ChatMessage[];
  currentUserId: number;
  loading: boolean;
  error: string;
  sending: boolean;
  onSend: (body: string) => Promise<void>;
};

export default function MessageThread({
  title,
  subtitle,
  backTo,
  messages,
  currentUserId,
  loading,
  error,
  sending,
  onSend,
}: MessageThreadProps) {
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const messageListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const list = messageListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages.length]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!body || sending) return;
    setSendError('');
    try {
      await onSend(body);
      setDraft('');
    } catch (sendFailure) {
      setSendError(sendFailure instanceof Error ? sendFailure.message : 'The message could not be sent.');
    }
  }

  return (
    <section className="workspace-page chat-page">
      <div className="container workspace-stack">
        <div className="chat-heading">
          <div>
            <p className="workspace-eyebrow">StudyLink messages</p>
            <h1>{title}</h1>
            <p className="workspace-lead">{subtitle}</p>
          </div>
          <Link to={backTo} className="button button-secondary">Back</Link>
        </div>
        <section className="detail-panel chat-panel" aria-label={`${title} conversation`}>
          <div ref={messageListRef} className="chat-message-list" aria-live="polite">
            {loading && messages.length === 0 ? <p>Loading messages...</p> : null}
            {!loading && messages.length === 0 ? <p className="chat-empty">No messages yet. Start the conversation.</p> : null}
            {messages.map((message) => {
              const isOwn = Number(message.senderId) === Number(currentUserId);
              return (
                <article key={message.id} className={`chat-message ${isOwn ? 'chat-message-own' : ''}`}>
                  <div className="chat-message-meta">
                    <strong>{isOwn ? 'You' : message.senderName}</strong>
                    <time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString()}</time>
                  </div>
                  <p>{message.body}</p>
                </article>
              );
            })}
          </div>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          {sendError ? <p className="form-error" role="alert">{sendError}</p> : null}
          <form className="chat-composer" onSubmit={submit}>
            <label htmlFor="chat-message">Message</label>
            <textarea
              id="chat-message"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              maxLength={2000}
              rows={3}
              placeholder="Write a message..."
              required
            />
            <div className="chat-composer-footer">
              <span>{draft.length}/2,000</span>
              <button className="button button-primary" type="submit" disabled={!draft.trim() || sending}>
                {sending ? 'Sending...' : 'Send message'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </section>
  );
}
