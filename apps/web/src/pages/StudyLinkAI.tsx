import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { buildStudyLinkAiResponse, getAllCatalogCourses } from '../lib/studylinkContent';
import { Card } from '../components/Card';
import PageHeader from '../components/PageHeader';
import { apiFetch } from '../lib/apiClient';

function StudyLinkAI() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [selectedCourseCode, setSelectedCourseCode] = useState(searchParams.get('course') || 'APT3060');
  const [question, setQuestion] = useState('Give me notes and revision guidance for this course.');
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
  const [providerError, setProviderError] = useState('');
  const [asking, setAsking] = useState(false);
  const courses = getAllCatalogCourses();

  const response = useMemo(
    () => buildStudyLinkAiResponse(question, selectedCourseCode),
    [selectedCourseCode, question],
  );

  const activeCourse = courses.find((course) => course.code === selectedCourseCode) || courses[0];

  useEffect(() => {
    let active = true;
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

  async function askStudyLinkAI() {
    setAsking(true);
    setProviderError('');
    setProviderReply('');
    try {
      const result = await apiFetch('/api/ai/ask', {
        method: 'POST',
        body: JSON.stringify({ courseCode: selectedCourseCode, prompt: question }),
      });
      const payload = await result.json();
      if (!result.ok) throw new Error(payload.message || 'StudyLink AI could not answer. Try again later.');
      if (typeof payload.reply !== 'string' || !payload.reply.trim()) {
        throw new Error('StudyLink AI returned no guidance. Try again later.');
      }
      setProviderReply(payload.reply);
    } catch (error) {
      setProviderError(error instanceof Error ? error.message : 'StudyLink AI is unavailable. Try again later.');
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
          courseCode: selectedCourseCode,
          responseHeadline: (providerReply || response.headline).slice(0, 160),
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
          description="Ask for summaries, study direction, and resource recommendations in one place."
          stats={[
            { value: courses.length, label: 'Courses in AI support catalog' },
            { value: activeCourse.resources.length, label: 'Linked study resources' },
          ]}
        />

        <aside className="dashboard-notice" aria-label="AI privacy and verification notice">
          <strong>Privacy and verification notice</strong>
          <p>
            {providerEnabled === true && providerConfigured
              ? 'StudyLink AI sends your prompt and selected course context through its gateway after redacting your account name and email.'
              : providerEnabled === true
                ? 'StudyLink AI is enabled but its provider is not configured; local course guidance remains available.'
                : providerEnabled === false
                  ? 'The external AI provider is disabled. Local course guidance and curated resources remain available, and your prompt is not sent to a provider.'
                  : 'The AI provider status could not be checked. Local course guidance remains available.'}{' '}
            Check study guidance against official course materials and your lecturer’s instructions. If you report a response,
            StudyLink stores only its course, heading, your reason, and optional note—not your prompt or the full response.
          </p>
        </aside>

        <section className="detail-panel">
          <div className="section-header">
            <h2>Ask for what you need</h2>
            <span className="panel-pill">{selectedCourseCode}</span>
          </div>
          <div className="form-grid form-grid-two">
            <label>
              Course
              <select value={selectedCourseCode} onChange={(event) => { setSelectedCourseCode(event.target.value); setReportMessage(''); setProviderReply(''); }}>
                {courses.map((course) => (
                  <option key={course.code} value={course.code}>
                    {course.code} - {course.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Prompt idea
              <select value={question} onChange={(event) => { setQuestion(event.target.value); setReportMessage(''); setProviderReply(''); }}>
                {activeCourse.aiPrompts.map((prompt) => (
                  <option key={prompt} value={prompt}>{prompt}</option>
                ))}
              </select>
            </label>
          </div>

          <label style={{ display: 'grid', gap: '0.6rem' }}>
            Your question
            <textarea
              className="studylink-input"
              value={question}
              onChange={(event) => { setQuestion(event.target.value); setReportMessage(''); setProviderReply(''); }}
              placeholder="Ask for notes, summaries, MCQs, explanations, or revision steps."
              maxLength={2000}
            />
          </label>

          <div className="detail-action-row">
            <span className="panel-pill" style={{ fontSize: '0.9rem' }}>
              Prompt limit: 2,000 characters.
            </span>
            <button type="button" className="button button-primary" onClick={askStudyLinkAI} disabled={asking}>
              {asking ? 'Requesting guidance…' : 'Generate AI guidance'}
            </button>
          </div>
          {providerError ? <p className="form-error" role="alert">{providerError} Your question is still here; you can retry or use the local guidance below.</p> : null}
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
              <h2>{providerReply ? `StudyLink AI guidance for ${selectedCourseCode}` : response.headline}</h2>
              <span className="panel-pill">AI study response</span>
            </div>
            <p style={{ whiteSpace: providerReply ? 'pre-wrap' : undefined }}>{providerReply || response.explanation}</p>
            {!providerReply ? <Card.Section label="Focus areas">
              <ul className="detail-list compact-list">
                {response.focusAreas?.map((area) => (
                  <li key={area}>{area}</li>
                ))}
              </ul>
            </Card.Section>
            : null}
            {!providerReply ? <Card.Section label="Study tips">
              <ul className="detail-list compact-list">
                {response.studyTips?.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </Card.Section>
            : null}
            {!providerReply ? <Card.Section label="Action steps">
              <ul className="detail-list compact-list">
                {response.nextSteps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </Card.Section>
            : null}
            {!providerReply ? <Card.Section label="Peer advice">{response.peerAdvice}</Card.Section> : null}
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
          </section>
        ) : (
          <section className="detail-panel">
            <div className="section-header">
              <h2>Recommended resources</h2>
              <span className="panel-pill">{response.recommendedResources.length}</span>
            </div>
            <div className="detail-card-grid">
              {response.recommendedResources.map((resource) => {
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
                      {/* in-app fallback button removed */}
                    </div>
                  </Card>
                );
              })}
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
              const selectedResource = response.recommendedResources.find((item) => String(item.id) === selectedResourceId);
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
