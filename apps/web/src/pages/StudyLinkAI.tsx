import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { buildCourseContent, getAllCatalogCourses } from '../lib/studylinkContent';
import { Card } from '../components/Card';
import PageHeader from '../components/PageHeader';
import { apiFetch } from '../lib/apiClient';
import { studyAssistantModes } from '@studylink/shared';

type AssistantMessage = {
  role: 'user' | 'assistant';
  content: string;
  source?: 'safety' | 'external';
  replyId?: number;
  privacyNotice?: string;
  verificationNotice?: string;
};

type CourseOption = {
  code: string;
  title: string;
  description?: string;
  topics?: string[];
  objectives?: string[];
  aiPrompts?: string[];
  resources: Array<Record<string, any>>;
};

function StudyLinkAI() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedCourseCode = searchParams.get('course');
  const [selectedCourseCode, setSelectedCourseCode] = useState(requestedCourseCode === null ? 'APT3060' : requestedCourseCode);
  const [question, setQuestion] = useState('');
  const [conversation, setConversation] = useState<AssistantMessage[]>([]);
  const [selectedMode, setSelectedMode] = useState('explain');
  const [extraCourses, setExtraCourses] = useState<CourseOption[]>([]);
  const [linkedResources, setLinkedResources] = useState<Array<Record<string, any>>>([]);
  const [courseLoadError, setCourseLoadError] = useState('');
  const [selectedResourceId, setSelectedResourceId] = useState('');
  const [selectedTab, setSelectedTab] = useState<'guidance' | 'resources'>('guidance');
  const [reportReason, setReportReason] = useState('inaccurate');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMessage, setReportMessage] = useState('');
  const [reportError, setReportError] = useState('');
  const [reporting, setReporting] = useState(false);
  const [providerEnabled, setProviderEnabled] = useState<boolean | null>(null);
  const [providerConfigured, setProviderConfigured] = useState(false);
  const [providerReply, setProviderReply] = useState('');
  const [guidanceSource, setGuidanceSource] = useState<'safety' | 'external' | null>(null);
  const [replyId, setReplyId] = useState<number | null>(null);
  const [responsePrivacyNotice, setResponsePrivacyNotice] = useState('');
  const [responseVerificationNotice, setResponseVerificationNotice] = useState('');
  const [providerError, setProviderError] = useState('');
  const [asking, setAsking] = useState(false);
  const courses: CourseOption[] = [
    ...getAllCatalogCourses(),
    ...extraCourses.filter((course) => !getAllCatalogCourses().some((catalogCourse) => catalogCourse.code === course.code)),
  ];
  const externalProviderReady = providerEnabled === true && providerConfigured;

  const activeCourse = courses.find((course) => course.code === selectedCourseCode);
  const recommendedResources = linkedResources.length
    ? linkedResources
    : activeCourse?.resources || [];

  function clearGeneratedGuidance() {
    setProviderReply('');
    setConversation([]);
    setGuidanceSource(null);
    setReplyId(null);
    setResponsePrivacyNotice('');
    setResponseVerificationNotice('');
    setProviderError('');
  }

  useEffect(() => {
    let active = true;
    apiFetch('/api/courses')
      .then(async (result) => {
        const payload = await result.json();
        if (!result.ok) throw new Error(payload.message || 'Course catalogue is unavailable.');
        if (!active) return;
        const catalogCodes = new Set(getAllCatalogCourses().map((course) => course.code.toLowerCase()));
        setExtraCourses((payload.courses || [])
          .filter((course: { code?: string }) => course.code && !catalogCodes.has(course.code.toLowerCase()))
          .map((course: { code: string; title: string; description?: string; category?: string }) => ({
            ...course,
            topics: [course.title, `${course.title} core concepts`, `${course.title} applications`],
            objectives: [],
            aiPrompts: studyAssistantModes.map((mode) => mode.prompt),
            resources: [],
          })));
        setCourseLoadError('');
      })
      .catch((error: unknown) => {
        if (active) setCourseLoadError(error instanceof Error ? error.message : 'Course catalogue could not be loaded.');
      });

    apiFetch('/api/ai/status')
      .then(async (result) => {
        const payload = await result.json();
        if (!result.ok) throw new Error(payload.message || 'AI status is unavailable.');
        if (active) {
          setProviderEnabled(Boolean(payload.provider?.enabled));
          setProviderConfigured(Boolean(payload.provider?.configured));
        }
      })
      .catch(() => {
        if (active) setProviderEnabled(null);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    if (!activeCourse) {
      setLinkedResources([]);
      return () => { active = false; };
    }
    const catalogResources = activeCourse.resources?.length
      ? activeCourse.resources
      : buildCourseContent(activeCourse)?.resources || [];
    setLinkedResources(catalogResources);
    apiFetch(`/api/resources?courseCode=${encodeURIComponent(selectedCourseCode)}`)
      .then(async (result) => {
        const payload = await result.json();
        if (!result.ok) throw new Error(payload.message || 'Course materials could not be loaded.');
        if (active && Array.isArray(payload.resources) && payload.resources.length) {
          setLinkedResources(payload.resources);
        }
      })
      .catch((error: unknown) => {
        if (active && catalogResources.length === 0) {
          setCourseLoadError(error instanceof Error ? error.message : 'Course materials could not be loaded.');
        }
      });
    return () => { active = false; };
  }, [activeCourse, selectedCourseCode]);

  async function askStudyLinkAI() {
    const prompt = question.trim();
    if (!prompt || asking) return;
    if (prompt.length > 1000) {
      setProviderError('Keep your question to 1,000 characters or fewer.');
      return;
    }
    setProviderError('');
    setProviderReply('');
    setReportMessage('');
    const history = conversation.slice(-8);
    if (!externalProviderReady) {
      setProviderError(providerEnabled === null
        ? 'AI provider status could not be checked. Your question is still here; check your connection and try again.'
        : 'StudyLink AI is not configured. Your question was not sent and remains in the box. Ask an administrator to set AI_ENABLED=true, AI_PROVIDER_URL, and AI_PROVIDER_KEY on the server; OpenAI-compatible endpoints also need AI_PROVIDER_MODEL.');
      return;
    }

    setAsking(true);
    try {
      const result = await apiFetch('/api/ai/ask', {
        method: 'POST',
        body: JSON.stringify({
          ...(selectedCourseCode ? { courseCode: selectedCourseCode } : {}),
          prompt,
          messages: history,
        }),
      });
      const payload = await result.json();
      if (!result.ok) throw new Error(payload.message || 'StudyLink AI could not answer. Try again later.');
      if (typeof payload.reply !== 'string' || !payload.reply.trim()) {
        throw new Error('StudyLink AI returned no guidance. Try again later.');
      }
      const source = payload.source === 'safety-refusal' ? 'safety' : 'external';
      const assistantMessage: AssistantMessage = {
        role: 'assistant',
        content: payload.reply,
        source,
        replyId: Number.isSafeInteger(payload.replyId) ? payload.replyId : undefined,
        privacyNotice: payload.privacyNotice,
        verificationNotice: payload.verificationNotice,
      };
      setProviderReply(payload.reply);
      setGuidanceSource(source);
      setReplyId(assistantMessage.replyId ?? null);
      setResponsePrivacyNotice(assistantMessage.privacyNotice || '');
      setResponseVerificationNotice(assistantMessage.verificationNotice || '');
      setConversation((current) => [...current, { role: 'user', content: prompt }, assistantMessage]);
      setQuestion('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'StudyLink AI is unavailable. Try again later.';
      setProviderError(`${message} Your question is still in the box; check the provider and retry.`);
    } finally {
      setAsking(false);
    }
  }

  async function reportResponse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setReporting(true);
    setReportError('');
    setReportMessage('');
    try {
      const reportResponseResult = await apiFetch('/api/ai/report', {
        method: 'POST',
        body: JSON.stringify({
          courseCode: selectedCourseCode || 'GENERAL',
          ...(replyId !== null ? { replyId } : {}),
          responseHeadline: providerReply.slice(0, 160),
          reason: reportReason,
          details: reportDetails.trim(),
        }),
      });
      const payload = await reportResponseResult.json();
      if (!reportResponseResult.ok) throw new Error(payload.message || 'The AI response report could not be submitted.');
      setReportMessage('Your report was sent to StudyLink administrators. Your prompt and the full response were not included.');
      setReportDetails('');
    } catch (error) {
      setReportError(error instanceof Error ? error.message : 'The AI response report could not be submitted.');
    } finally {
      setReporting(false);
    }
  }

  return (
    <section className="workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          className="page-header--ai"
          eyebrow="StudyLink AI"
          title="Quick course guidance, notes, and revision steps without leaving the app."
          description="Ask follow-up questions, get explanations and practice, and use your course materials as a study companion."
          stats={[
            { value: courses.length, label: 'Courses available as context' },
            { value: activeCourse?.resources.length || 0, label: 'Linked study resources' },
          ]}
        />

        <aside className="dashboard-notice" aria-label="AI privacy and verification notice">
          <strong>Privacy and verification notice</strong>
          <p>
            {externalProviderReady
              ? 'StudyLink AI sends your question, recent chat turns, and selected course-resource summaries through its server-side gateway after removing detected personal identifiers. Do not include sensitive information.'
              : providerEnabled === true
                ? 'The AI provider needs administrator configuration. Your question will stay in the box and will not be sent until the provider is configured.'
                : providerEnabled === false
                  ? 'StudyLink AI is not configured. Questions are not sent to a provider and no answer is generated until an administrator configures it.'
                  : 'The provider status could not be checked. Questions will not be sent until the connection is available.'}{' '}
            Check study guidance against official course materials and your lecturer’s instructions. If you report a response,
            StudyLink stores only its course, heading, your reason, and optional note—not your prompt or the full response.
          </p>
        </aside>

        <section className="detail-panel">
          <div className="section-header">
            <h2>Study tutor</h2>
            <span className="panel-pill">{selectedCourseCode || 'General question'}</span>
          </div>
            {courseLoadError ? <p className="form-error" role="status">{courseLoadError} Showing available StudyLink course materials.</p> : null}
            <div className="form-grid form-grid-two">
              <label>
                Course context
                <select value={selectedCourseCode} onChange={(event) => {
                  setSelectedCourseCode(event.target.value);
                  setQuestion('');
                  setLinkedResources([]);
                  setSelectedResourceId('');
                  setReportMessage('');
                  clearGeneratedGuidance();
                }}>
                <option value="">General question</option>
                {courses.map((course) => (
                  <option key={course.code} value={course.code}>
                    {course.code} - {course.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Question starter
              <select value="" onChange={(event) => { if (event.target.value) setQuestion(event.target.value); }}>
                <option value="">Choose a study action…</option>
                {(activeCourse?.aiPrompts || studyAssistantModes.map((mode) => mode.prompt)).map((prompt) => (
                  <option key={prompt} value={prompt}>{prompt}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="ai-mode-picker" aria-label="Study actions">
            {studyAssistantModes.map((mode) => (
              <button
                type="button"
                key={mode.id}
                className={selectedMode === mode.id ? 'ai-mode-chip active' : 'ai-mode-chip'}
                onClick={() => {
                  setSelectedMode(mode.id);
                  setQuestion(mode.prompt);
                }}
              >
                {mode.label}
              </button>
            ))}
          </div>

          <div className="ai-chat-transcript" aria-live="polite" aria-label="Study conversation">
            {conversation.length === 0 ? (
              <div className="ai-chat-welcome">
                <span aria-hidden="true">✦</span>
                <h3>What are you working through?</h3>
                <p>Ask a course or general question, or choose an idea above. Follow up in the same chat to build understanding step by step.</p>
              </div>
            ) : conversation.map((message, index) => (
              <article key={`${message.role}-${index}`} className={`ai-chat-message ${message.role}`}>
                <strong>{message.role === 'user' ? 'You' : 'StudyLink tutor'}</strong>
                <p>{message.content}</p>
                {message.role === 'assistant' ? (
                  <span className="ai-message-source">{message.source === 'safety' ? 'Safety response' : 'AI tutor'}</span>
                ) : null}
              </article>
            ))}
            {asking ? <p className="ai-chat-thinking" role="status">Thinking through your question…</p> : null}
          </div>

          <form
            className="ai-chat-composer"
            onSubmit={(event) => {
              event.preventDefault();
              void askStudyLinkAI();
            }}
          >
            <label htmlFor="studylink-chat-question">Your message</label>
            <textarea
              id="studylink-chat-question"
              className="studylink-input"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault();
                  void askStudyLinkAI();
                }
              }}
              placeholder="Ask a question, paste a practice problem, or request a simpler explanation…"
              maxLength={1000}
            />
            <div className="ai-chat-composer-footer">
              <span>{question.length}/1000 characters. Do not include sensitive personal information; Shift+Enter adds a line.</span>
              <button
                type="button"
                className="button button-secondary"
                disabled={!conversation.length || asking}
                onClick={() => {
                  setQuestion('');
                  clearGeneratedGuidance();
                  setReplyId(null);
                }}
              >
                Clear conversation
              </button>
              <button type="submit" className="button button-primary" disabled={asking || !question.trim()}>
                {asking ? 'Thinking…' : 'Ask StudyLink AI'}
              </button>
            </div>
          </form>
          {providerError ? <p className="form-error" role="alert">{providerError}</p> : null}
        </section>

        <section className="detail-panel">
          <div className="hub-tab-bar">
            {['guidance', 'resources'].map((tab) => (
              <button
                key={tab}
                type="button"
                className={`hub-tab-button ${selectedTab === tab ? 'hub-tab-active' : ''}`}
                onClick={() => setSelectedTab(tab as 'guidance' | 'resources')}
              >
                {tab === 'guidance' ? 'AI guidance' : 'AI resources'}
              </button>
            ))}
          </div>
        </section>

        {selectedTab === 'guidance' ? (
          <section className="detail-panel">
            <div className="section-header">
              <h2>{providerReply ? `StudyLink AI response · ${selectedCourseCode || 'General question'}` : 'Your response'}</h2>
              <span className="panel-pill">
                {guidanceSource === 'safety' ? 'Safety response' : guidanceSource === 'external' ? 'AI response' : 'Awaiting your question'}
              </span>
            </div>
            {providerReply ? (
              <>
                <p style={{ whiteSpace: 'pre-wrap' }}>{providerReply}</p>
                <p className="muted-copy">{responsePrivacyNotice}</p>
                <p className="muted-copy">{responseVerificationNotice}</p>
              </>
            ) : (
              <p>{externalProviderReady
                ? 'Ask any reasonable question. Your answer will appear here.'
                : 'No answer is generated while StudyLink AI is unavailable. Your typed question will remain in the composer.'}</p>
            )}
            {providerReply ? (
            <form className="ai-response-report" onSubmit={reportResponse}>
              <div>
                <h3>Report this study response</h3>
                <p>Reports are visible to StudyLink administrators. Do not include personal or sensitive information.</p>
              </div>
              <div className="form-grid form-grid-two">
                <label>
                  Report reason
                  <select value={reportReason} onChange={(event) => setReportReason(event.target.value)}>
                    <option value="inaccurate">Inaccurate or misleading</option>
                    <option value="unsafe">Unsafe or inappropriate</option>
                    <option value="privacy">Privacy concern</option>
                    <option value="other">Other concern</option>
                  </select>
                </label>
                <label>
                  Optional note
                  <textarea
                    className="studylink-input"
                    value={reportDetails}
                    onChange={(event) => setReportDetails(event.target.value)}
                    maxLength={500}
                    placeholder="Describe the issue without including personal information."
                  />
                </label>
              </div>
              {reportError ? <p className="form-error" role="alert">{reportError}</p> : null}
              {reportMessage ? <p className="form-success" role="status">{reportMessage}</p> : null}
              <button type="submit" className="button button-secondary" disabled={reporting}>
                {reporting ? 'Submitting report…' : 'Submit response report'}
              </button>
            </form>
            ) : null}
          </section>
        ) : (
          <section className="detail-panel">
            <div className="section-header">
              <h2>Recommended resources</h2>
              <span className="panel-pill">{recommendedResources.length}</span>
            </div>
            <div className="detail-card-grid">
              {recommendedResources.length ? recommendedResources.map((resource) => {
                const resourceUrl = resource.url || resource.fallbackUrl;
                return (
                  <Card key={resource.id} variant="outlined" className="detail-summary-card">
                    <strong>{resource.title}</strong>
                    <p>{resource.description}</p>
                    <span>{resource.type} · {resource.audience}</span>
                    <div className="detail-action-row">
                      <button
                        type="button"
                        className="button button-secondary button-sm"
                        onClick={() => setSelectedResourceId(String(resource.id))}
                      >
                        Preview
                      </button>
                      {resourceUrl ? (
                        <a
                          href={resourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="button button-primary button-sm"
                        >
                          Open resource
                        </a>
                      ) : (
                        <button type="button" className="button button-primary button-sm" disabled>
                          No URL
                        </button>
                      )}
                    </div>
                  </Card>
                );
              }) : <p>No course resources are available yet.</p>}
            </div>
          </section>
        )}

        {selectedTab === 'resources' && selectedResourceId ? (
          <section className="detail-panel">
            <div className="section-header">
              <h2>Resource preview</h2>
              <span className="panel-pill">Live preview</span>
            </div>
            {(() => {
              const selectedResource = recommendedResources.find((item) => String(item.id) === selectedResourceId);
              if (!selectedResource) {
                return <p>Selected resource could not be found.</p>;
              }

              const resourceUrl = selectedResource.url || selectedResource.fallbackUrl;
              const isDataPreview = typeof resourceUrl === 'string' && resourceUrl.startsWith('data:');

              return (
                <>
                  <p>{selectedResource.description}</p>
                  {isDataPreview ? (
                    <iframe
                      title={selectedResource.title}
                      src={resourceUrl}
                      className="resource-preview-frame"
                      sandbox="allow-same-origin allow-scripts allow-popups"
                    />
                  ) : resourceUrl ? (
                    <div className="detail-summary-card">
                      <p>This resource is available to open directly.</p>
                      <div className="detail-action-row">
                        <a
                          href={resourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="button button-primary button-sm"
                        >
                          Open resource
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="detail-summary-card">
                      <p>This resource has no URL to open.</p>
                    </div>
                  )}
                </>
              );
            })()}
          </section>
        ) : null}
      </div>
    </section>
  );
}

export default StudyLinkAI;
