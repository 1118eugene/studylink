import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import MessageThread, { type ChatMessage } from '../components/MessageThread';
import { apiFetch } from '../lib/apiClient';
import { getStoredUser } from '../lib/session';

type DirectMessage = {
  id: number;
  senderId: number;
  recipientId: number;
  body: string;
  createdAt: string;
};

function DirectMessages() {
  const { studentId: studentIdParam } = useParams();
  const studentId = Number(studentIdParam);
  const currentUser = getStoredUser();
  const [recipientName, setRecipientName] = useState('Classmate');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!Number.isSafeInteger(studentId) || studentId < 1) {
      setError('Choose a valid classmate to message.');
      setLoading(false);
      return;
    }
    try {
      const response = await apiFetch(`/api/student/direct-messages/${studentId}`);
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || 'Unable to load this conversation.');
      setRecipientName(payload.recipient?.name || 'Classmate');
      setMessages((payload.messages || []).map((message: DirectMessage) => ({
        ...message,
        senderName: Number(message.senderId) === Number(currentUser?.id) ? currentUser?.name || 'You' : payload.recipient?.name || 'Classmate',
      })));
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load this conversation.');
    } finally {
      setLoading(false);
    }
  }, [studentId, currentUser?.id, currentUser?.name]);

  useEffect(() => {
    void load();
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 7000);
    return () => window.clearInterval(intervalId);
  }, [load]);

  async function send(body: string) {
    setSending(true);
    try {
      const response = await apiFetch(`/api/student/direct-messages/${studentId}`, {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload?.message || 'Unable to send this message.');
      await load();
    } finally {
      setSending(false);
    }
  }

  return (
    <MessageThread
      title={recipientName}
      subtitle="Direct messages are available to classmates who share an enrolled course."
      backTo="/discover-classmates"
      messages={messages}
      currentUserId={currentUser?.id || 0}
      loading={loading}
      error={error}
      sending={sending}
      onSend={send}
    />
  );
}

export default DirectMessages;
