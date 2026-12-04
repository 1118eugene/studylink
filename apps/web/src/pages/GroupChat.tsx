import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import MessageThread, { type ChatMessage } from '../components/MessageThread';
import { apiFetch } from '../lib/apiClient';
import { getStoredUser } from '../lib/session';

type GroupMessage = {
  id: number;
  senderId: number;
  senderName: string;
  body: string;
  createdAt: string;
};

function GroupChat() {
  const { id: idParam } = useParams();
  const groupId = Number(idParam);
  const currentUser = getStoredUser();
  const [groupName, setGroupName] = useState('Study group');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!Number.isSafeInteger(groupId) || groupId < 1) {
      setError('Choose a valid study group.');
      setLoading(false);
      return;
    }
    try {
      const [groupResponse, messagesResponse] = await Promise.all([
        apiFetch(`/api/groups/${groupId}`),
        apiFetch(`/api/groups/${groupId}/messages`),
      ]);
      const groupPayload = await groupResponse.json();
      const messagePayload = await messagesResponse.json();
      if (!groupResponse.ok) throw new Error(groupPayload?.message || 'Unable to load this group.');
      if (!messagesResponse.ok) throw new Error(messagePayload?.message || 'Unable to load this group chat.');
      setGroupName(groupPayload.group?.name || 'Study group');
      setMessages((messagePayload.messages || []).map((message: GroupMessage) => ({
        ...message,
        senderName: Number(message.senderId) === Number(currentUser?.id) ? currentUser?.name || 'You' : message.senderName,
      })));
      setError('');
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load this group chat.');
    } finally {
      setLoading(false);
    }
  }, [groupId, currentUser?.id, currentUser?.name]);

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
      const response = await apiFetch(`/api/groups/${groupId}/messages`, {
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
      title={groupName}
      subtitle="A private chat for this study group. Only the group owner and members can read or post messages."
      backTo={`/groups/${groupId}`}
      messages={messages}
      currentUserId={currentUser?.id || 0}
      loading={loading}
      error={error}
      sending={sending}
      onSend={send}
    />
  );
}

export default GroupChat;
