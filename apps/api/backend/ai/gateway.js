const MAX_PROMPT_LENGTH = 2000;
const MAX_REPLY_LENGTH = 6000;

function redactKnownPersonalData(value, user) {
  let result = String(value || '').replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, '[redacted email]');
  const nameParts = String(user?.name || '').split(/\s+/).filter((part) => part.length > 1);
  for (const part of nameParts) {
    const escaped = part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    result = result.replace(new RegExp(escaped, 'gi'), '[redacted name]');
  }
  return result.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

function filterProviderReply(reply, user) {
  return redactKnownPersonalData(reply, user)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
    .slice(0, MAX_REPLY_LENGTH);
}

export function isAiEnabled() {
  return String(process.env.AI_ENABLED || '').trim().toLowerCase() === 'true';
}

export function getAiGatewayStatus() {
  return {
    enabled: isAiEnabled(),
    configured: Boolean(process.env.AI_PROVIDER_URL && process.env.AI_PROVIDER_KEY),
  };
}

export function prepareAiPrompt(prompt, user) {
  if (typeof prompt !== 'string') {
    throw new Error('Enter a study question before asking StudyLink AI.');
  }
  return redactKnownPersonalData(prompt, user).trim().slice(0, MAX_PROMPT_LENGTH);
}

export function createPromptSummary(prompt, user) {
  return prepareAiPrompt(prompt, user).replace(/\s+/g, ' ').slice(0, 120);
}

export async function requestStudyGuidance({ courseCode, courseTitle, prompt, user }) {
  if (!isAiEnabled()) {
    return { enabled: false, reply: null };
  }

  const endpoint = String(process.env.AI_PROVIDER_URL || '').trim();
  const apiKey = String(process.env.AI_PROVIDER_KEY || '').trim();
  if (!endpoint || !apiKey) {
    throw new Error('StudyLink AI is enabled but the provider is not configured.');
  }

  let providerUrl;
  try {
    providerUrl = new URL(endpoint);
  } catch {
    throw new Error('StudyLink AI provider configuration is invalid.');
  }
  if (!['https:', ...(process.env.NODE_ENV === 'production' ? [] : ['http:'])].includes(providerUrl.protocol)) {
    throw new Error('StudyLink AI provider must use HTTPS.');
  }

  const safePrompt = prepareAiPrompt(prompt, user);
  const response = await fetch(providerUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      course: { code: courseCode, title: courseTitle },
      prompt: safePrompt,
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    throw new Error('StudyLink AI provider is unavailable.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error('StudyLink AI provider returned an invalid response.');
  }
  const reply = payload?.reply ?? payload?.output ?? payload?.choices?.[0]?.message?.content;
  if (typeof reply !== 'string' || !reply.trim()) {
    throw new Error('StudyLink AI provider returned no study guidance.');
  }

  return {
    enabled: true,
    reply: filterProviderReply(reply, user),
  };
}
