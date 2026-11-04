const MAX_PROMPT_LENGTH = 2000;
const MAX_REPLY_LENGTH = 6000;
const MAX_HISTORY_MESSAGES = 8;
const MAX_RESOURCE_CONTEXT = 12;

const TUTOR_INSTRUCTIONS = [
  'You are StudyLink AI, a supportive university study tutor.',
  'Answer the student’s actual question, including general academic questions outside the selected course when appropriate.',
  'Use the supplied course context and resource summaries when relevant; do not claim to have read a linked file unless its contents are included.',
  'Explain concepts clearly, show reasoning step by step for worked problems, and use examples, short headings, and practice questions when helpful.',
  'Do not invent lecturer instructions, official answers, course facts, citations, or exam questions. State uncertainty and distinguish general guidance from supplied course material.',
  'For medical, legal, financial, or other high-stakes topics, give educational information only and direct the student to qualified staff or official sources.',
  'Never ask for passwords, private account information, or unnecessary personal data.',
].join(' ');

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

function prepareConversation(messages, user, currentPrompt) {
  const history = Array.isArray(messages) ? messages : [];
  return [
    ...history.slice(-MAX_HISTORY_MESSAGES).map((message) => ({
      role: message?.role === 'assistant' ? 'assistant' : 'user',
      content: prepareAiPrompt(message?.content, user),
    })).filter((message) => message.content),
    { role: 'user', content: prepareAiPrompt(currentPrompt, user) },
  ];
}

function prepareResourceContext(resources, user) {
  if (!Array.isArray(resources)) return [];
  return resources.slice(0, MAX_RESOURCE_CONTEXT).map((resource) => ({
    title: redactKnownPersonalData(String(resource?.title || '').trim(), user).slice(0, 180),
    type: redactKnownPersonalData(String(resource?.resource_type || resource?.type || '').trim(), user).slice(0, 40),
    description: redactKnownPersonalData(String(resource?.description || '').trim(), user).slice(0, 500),
  })).filter((resource) => resource.title);
}

export function createPromptSummary(prompt, user) {
  return prepareAiPrompt(prompt, user).replace(/\s+/g, ' ').slice(0, 120);
}

export async function requestStudyGuidance({ courseCode, courseTitle, prompt, messages, resources, user }) {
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
  const safeMessages = prepareConversation(messages, user, safePrompt);
  const safeCourseCode = redactKnownPersonalData(String(courseCode || '').trim(), user).slice(0, 20);
  const safeCourseTitle = redactKnownPersonalData(String(courseTitle || '').trim(), user).slice(0, 180);
  const courseResources = prepareResourceContext(resources, user);
  const response = await fetch(providerUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      ...(process.env.AI_PROVIDER_MODEL ? { model: String(process.env.AI_PROVIDER_MODEL).trim() } : {}),
      system: TUTOR_INSTRUCTIONS,
      course: { code: safeCourseCode, title: safeCourseTitle },
      resources: courseResources,
      messages: [
        { role: 'system', content: TUTOR_INSTRUCTIONS },
        {
          role: 'system',
          content: `Selected course: ${safeCourseCode} — ${safeCourseTitle}.\nAvailable course-resource summaries (metadata only): ${JSON.stringify(courseResources)}`,
        },
        ...safeMessages,
      ],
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
