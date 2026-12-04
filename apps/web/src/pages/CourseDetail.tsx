import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiFetch, openResourceUrl } from '../lib/apiClient';
import { buildCourseContent, getCourseTopicLesson } from '../lib/studylinkContent';
import { addNotification } from '../lib/notifications';
import PageHeader from '../components/PageHeader';

const hubTabs = [
  { key: 'overview', label: 'Overview' },
  { key: 'content', label: 'Course content' },
  { key: 'groups', label: 'Study groups' },
  { key: 'sessions', label: 'Live sessions' },
  { key: 'students', label: 'Students enrolled' },
  { key: 'ask', label: 'Ask StudyLink AI' },
];

const materialTabs = [
  { key: 'notes', label: 'Notes' },
  { key: 'pdfs', label: 'PDFs and guides' },
  { key: 'podcasts', label: 'Podcasts' },
  { key: 'videos', label: 'Videos' },
  { key: 'quizzes', label: 'MCQs' },
  { key: 'papers', label: 'Past papers' },
];

type CourseAiMessage = {
  role: 'user' | 'assistant';
  content: string;
  privacyNotice?: string;
  verificationNotice?: string;
};

function CourseDetail() {
  const { id } = useParams();
  const [course, setCourse] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState('overview');
  const [question, setQuestion] = useState('');
  const [aiCourseContextCode, setAiCourseContextCode] = useState('');
  const [aiConversation, setAiConversation] = useState<CourseAiMessage[]>([]);
  const [aiError, setAiError] = useState('');
  const [askingAi, setAskingAi] = useState(false);
  const [enrollmentError, setEnrollmentError] = useState('');
  const [enrollmentSaving, setEnrollmentSaving] = useState(false);
  const [selectedLearningResource, setSelectedLearningResource] = useState<any | null>(null);
  const [selectedLearningTopic, setSelectedLearningTopic] = useState<string | null>(null);
  const activeHubTab = materialTabs.some((tab) => tab.key === selectedTab) ? 'content' : selectedTab;
  const courseQuery = course
    ? `courseCode=${encodeURIComponent(course.code)}&courseName=${encodeURIComponent(course.title)}`
    : '';
  const aiWorkspaceUrl = aiCourseContextCode
    ? `/ask-ai?course=${encodeURIComponent(aiCourseContextCode)}`
    : '/ask-ai?course=';

  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash && (hubTabs.some((tab) => tab.key === hash) || materialTabs.some((tab) => tab.key === hash))) {
      setSelectedTab(hash === 'content' ? 'notes' : hash);
    }
    setSelectedLearningResource(null);
    setSelectedLearningTopic(null);
  }, [id]);

  useEffect(() => {
    if (!id) return;

    setAiCourseContextCode('');
    apiFetch(`/api/courses/${id}`)
      .then((response) => response.ok ? response.json() : { course: null })
      .then((data) => {
        setCourse(buildCourseContent(data.course || { id }));
        setAiCourseContextCode(typeof data.course?.code === 'string' ? data.course.code : '');
      })
      .catch(() => {
        setCourse(buildCourseContent({ id }));
        setAiCourseContextCode('');
      })
      .finally(() => setLoading(false));
  }, [id]);

  const resourcesByType = useMemo(() => {
    const resources = course?.resources || [];
    return {
      notes: resources.filter((resource: any) => resource.type === 'Note'),
      pdfs: resources.filter((resource: any) => resource.type === 'PDF' || resource.type === 'Guide'),
      podcasts: resources.filter((resource: any) => resource.type === 'Podcast'),
      videos: resources.filter((resource: any) => resource.type === 'Video'),
      quizzes: resources.filter((resource: any) => resource.type === 'MCQ'),
      papers: resources.filter((resource: any) => resource.type === 'Past Paper'),
    };
  }, [course]);

  const openResource = (url?: string) => {
    if (!url) return;
    void openResourceUrl(url).catch((error) => {
      addNotification({
        id: `resource-open-error-${Date.now()}`,
        title: 'Unable to open resource',
        message: error instanceof Error ? error.message : 'Please try opening the resource again.',
        createdAt: new Date().toISOString(),
      });
    });
  };

  const [curatedResults, setCuratedResults] = useState<any[]>([]);
  const [fetchingCurated, setFetchingCurated] = useState(false);
  const [audienceFilter, setAudienceFilter] = useState('all');

  useEffect(() => {
    if (!course?.code) return;
    apiFetch(`/api/ai/links?courseCode=${encodeURIComponent(course.code)}`)
      .then((resp) => (resp.ok ? resp.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.links)) {
          setCuratedResults((prev) => [...data.links, ...prev]);
        }
      })
      .catch(() => {
        // ignore
      });
  }, [course?.code]);

  async function fetchCuratedResults(topic?: string) {
    if (!course) return;
    setFetchingCurated(true);
    try {
      const response = await apiFetch('/api/ai/fetch', { method: 'POST', body: JSON.stringify({ courseCode: course.code, topic: topic || question || course.title }) });
      if (response.ok) {
        const data = await response.json();
        setCuratedResults(data.results || []);
        addNotification({ id: `fetch-${course.code}-${Date.now()}`, title: 'Curated results', message: 'Curated results fetched.', createdAt: new Date().toISOString() });
      } else {
        addNotification({ id: `fetch-fail-${Date.now()}`, title: 'Fetch failed', message: 'Could not fetch curated results.', createdAt: new Date().toISOString() });
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(err);
      addNotification({ id: `fetch-ex-${Date.now()}`, title: 'Fetch error', message: 'Error fetching curated results.', createdAt: new Date().toISOString() });
    } finally {
      setFetchingCurated(false);
    }
  }

  async function askCourseAI() {
    const prompt = question.trim();
    if (!course || !prompt || askingAi) return;
    if (prompt.length > 1000) {
      setAiError('Keep your question to 1,000 characters or fewer.');
      return;
    }

    setAiError('');
    setAskingAi(true);
    try {
      const response = await apiFetch('/api/ai/ask', {
        method: 'POST',
        body: JSON.stringify({
          ...(aiCourseContextCode ? { courseCode: aiCourseContextCode } : {}),
          prompt,
          messages: aiConversation.slice(-8).map(({ role, content }) => ({ role, content })),
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'StudyLink AI is unavailable.');
      if (typeof payload.reply !== 'string' || !payload.reply.trim()) {
        throw new Error('StudyLink AI returned no answer.');
      }

      setAiConversation((current) => {
        const nextConversation: CourseAiMessage[] = [
        ...current,
        { role: 'user', content: prompt },
        {
          role: 'assistant',
          content: payload.reply,
          ...(typeof payload.privacyNotice === 'string' ? { privacyNotice: payload.privacyNotice } : {}),
          ...(typeof payload.verificationNotice === 'string' ? { verificationNotice: payload.verificationNotice } : {}),
        },
        ];
        return nextConversation.slice(-8);
      });
      setQuestion('');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'StudyLink AI is unavailable.';
      setAiError(/remains in the box/i.test(message)
        ? message
        : `${message} Your question remains in the box; try again when the provider is available.`);
    } finally {
      setAskingAi(false);
    }
  }

  const updateEnrollment = async (enrolled: boolean) => {
    if (!course) return;
    setEnrollmentError('');
    setEnrollmentSaving(true);
    try {
      const response = await apiFetch(`/api/courses/${course.id}/enroll`, { method: enrolled ? 'POST' : 'DELETE' });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        throw new Error(payload?.message || 'Unable to update course enrollment.');
      }
      const data = await response.json();
      setCourse(buildCourseContent(data.course));
    } catch (err) {
      setEnrollmentError(err instanceof Error ? err.message : 'Unable to update course enrollment.');
    } finally {
      setEnrollmentSaving(false);
    }
  };

  const renderResourceGrid = (items: any[]) => (
    <div className="detail-card-grid">
      {items.map((item) => {
        return (
          <article key={item.id} className="detail-summary-card">
            <strong>{item.title}</strong>
            <p>{item.description}</p>
            <span>{item.audience}</span>
            {item.isStarterMaterial ? <span className="course-resource-origin">StudyLink-generated study aid · verify with course materials</span> : null}
            <div className="detail-summary-actions" style={{ marginTop: '0.75rem' }}>
              <button
                type="button"
                onClick={() => {
                  setSelectedLearningResource(item);
                  setSelectedLearningTopic(null);
                }}
                className="button button-secondary button-sm"
              >
                Open course outline
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );

  function filterByAudience(items: any[]) {
    if (!audienceFilter || audienceFilter === 'all') return items;
    return items.filter((it) => String(it.audience || '').toLowerCase().includes(String(audienceFilter).toLowerCase()));
  }

  const renderEmptyCategory = (label: string) => (
    <div className="empty-state">
      <p className="empty-text">No {label.toLowerCase()} are available for this course right now.</p>
      <p className="empty-help">Try the AI guide or the Learning Hub to find related notes, videos, or practice resources.</p>
      <div className="detail-action-row" style={{ gap: '0.75rem', flexWrap: 'wrap', marginTop: '1rem' }}>
        <Link to={aiWorkspaceUrl} className="button button-primary button-sm">
          Ask StudyLink AI
        </Link>
        <Link to="/learning?view=library" className="button button-secondary button-sm">
          Open Learning Hub
        </Link>
      </div>
    </div>
  );

  const renderTabContent = () => {
    if (!course) {
      return <p>Course data is unavailable.</p>;
    }

    if (selectedLearningResource) {
      const lesson = selectedLearningTopic
        ? getCourseTopicLesson(course.code, selectedLearningTopic)
        : null;
      return (
        <section className="course-learning-path" aria-label="Course learning path">
          <div className="course-learning-path-header">
            <div>
              <p className="workspace-eyebrow">{course.code} · Course outline</p>
              <h2>{selectedLearningResource.title}</h2>
              <p>Start with the course outline. Select a topic to study its course-specific learning content before opening any external resources.</p>
            </div>
            <button type="button" className="button button-secondary button-sm" onClick={() => {
              setSelectedLearningResource(null);
              setSelectedLearningTopic(null);
            }}>
              Back to materials
            </button>
          </div>

          <div className="course-learning-path-grid">
            <nav className="course-outline-panel" aria-label={`${course.code} course outline`}>
              <h3>Course outline</h3>
              <ol>
                {course.topics.map((topic: string, index: number) => (
                  <li key={topic}>
                    <button
                      type="button"
                      aria-current={selectedLearningTopic === topic ? 'step' : undefined}
                      className={selectedLearningTopic === topic ? 'course-outline-topic is-active' : 'course-outline-topic'}
                      onClick={() => setSelectedLearningTopic(topic)}
                    >
                      <span>{String(index + 1).padStart(2, '0')}</span>
                      {topic}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>

            <div className="course-lesson-panel">
              {!selectedLearningTopic ? (
                <div className="course-lesson-placeholder">
                  <h3>Choose a topic from the outline</h3>
                  <p>This resource supports <strong>{selectedLearningResource.title}</strong>. The topic lessons are organized around this course’s listed outcomes and topics.</p>
                  <h4>Course learning outcomes</h4>
                  <ul>{course.objectives.map((objective: string) => <li key={objective}>{objective}</li>)}</ul>
                </div>
              ) : lesson ? (
                <>
                  <p className="workspace-eyebrow">{course.code} · Topic lesson</p>
                  <h3>{selectedLearningTopic}</h3>
                  <p>{lesson.summary}</p>
                  <h4>Key ideas</h4>
                  <ul>{lesson.keyIdeas.map((idea) => <li key={idea}>{idea}</li>)}</ul>
                  <div className="course-lesson-practice">
                    <h4>Apply what you learned</h4>
                    <p>{lesson.practice}</p>
                  </div>
                  <h4>Check your understanding</h4>
                  <ul>{lesson.selfCheck.map((question) => <li key={question}>{question}</li>)}</ul>
                  <p className="course-lesson-caveat">
                    StudyLink learning support, not an official syllabus or substitute for assigned course materials.
                    Check definitions, examples, and assessment expectations with your lecturer’s approved sources.
                  </p>
                  {selectedLearningResource.url && !selectedLearningResource.url.startsWith('data:') ? (
                    <a
                      className="button button-primary button-sm"
                      href={selectedLearningResource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Continue to external resources
                    </a>
                  ) : null}
                </>
              ) : (
                <div className="course-lesson-placeholder">
                  <h3>{selectedLearningTopic}</h3>
                  <p>Use your lecturer’s outline and approved readings to study this topic. Check the course description and objectives, then record the key definitions, an example, and a question for your instructor.</p>
                  <p className="course-lesson-caveat">This course does not yet have a reviewed in-app lesson for this topic.</p>
                </div>
              )}
            </div>
          </div>
        </section>
      );
    }

    switch (selectedTab) {
      case 'overview':
        return (
          <div className="hub-section-grid">
            <div className="detail-panel">
              <h3>Course support summary</h3>
              <p>{course.description}</p>
              <ul className="detail-list compact-list">
                <li>{course.school}</li>
                <li>{course.program}</li>
                <li>{course.level} · {course.deliveryMode}</li>
                <li>{course.resources.length} learning resources inside this hub</li>
                <li>{course.supportFocus}</li>
              </ul>
            </div>
            <div className="detail-panel">
              <h3>Why this hub matters</h3>
              <ul className="detail-list compact-list">
                {course.objectives.map((objective: string) => (
                  <li key={objective}>{objective}</li>
                ))}
              </ul>
            </div>
          </div>
        );
      case 'notes': {
        const items = filterByAudience(resourcesByType.notes);
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>Course notes</h3>
              <span className="panel-pill">{resourcesByType.notes.length}</span>
            </div>
            {items.length ? renderResourceGrid(items) : renderEmptyCategory('Notes')}
          </div>
        );
      }
      case 'pdfs': {
        const items = filterByAudience(resourcesByType.pdfs);
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>PDFs and guides</h3>
              <span className="panel-pill">{resourcesByType.pdfs.length}</span>
            </div>
            {items.length ? renderResourceGrid(items) : renderEmptyCategory('PDFs')}
          </div>
        );
      }
      case 'podcasts': {
        const items = filterByAudience(resourcesByType.podcasts);
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>Learning podcasts</h3>
              <span className="panel-pill">{resourcesByType.podcasts.length}</span>
            </div>
            {items.length ? renderResourceGrid(items) : renderEmptyCategory('Podcasts')}
          </div>
        );
      }
      case 'videos': {
        const items = filterByAudience(resourcesByType.videos);
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>Video companions</h3>
              <span className="panel-pill">{resourcesByType.videos.length}</span>
            </div>
            {items.length ? renderResourceGrid(items) : renderEmptyCategory('Videos')}
          </div>
        );
      }
      case 'quizzes': {
        const items = filterByAudience(resourcesByType.quizzes);
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>MCQs and quiz drills</h3>
              <span className="panel-pill">{resourcesByType.quizzes.length}</span>
            </div>
            {items.length ? renderResourceGrid(items) : renderEmptyCategory('MCQs')}
          </div>
        );
      }
      case 'papers': {
        const items = filterByAudience(resourcesByType.papers);
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>Past papers</h3>
              <span className="panel-pill">{resourcesByType.papers.length}</span>
            </div>
            {items.length ? renderResourceGrid(items) : renderEmptyCategory('Past papers')}
          </div>
        );
      }
      case 'groups':
        return (
          <div className="detail-panel">
            <div className="section-header">
              <div>
                <h3>Study groups</h3>
                <p>Find or create a study group connected to {course.code}.</p>
              </div>
              <div className="detail-action-row">
                <Link to={`/groups?${courseQuery}`} className="button button-secondary button-sm">Find a group</Link>
                <Link to={`/groups/new?${courseQuery}`} className="button button-primary button-sm">Create a group</Link>
              </div>
            </div>
            {course.groups.length === 0 ? (
              <p>No study groups are linked to this course yet. Create one to start learning with classmates.</p>
            ) : (
              <div className="detail-card-grid">
                {course.groups.map((group: any) => (
                  <Link key={group.id} to={`/groups/${group.id}`} className="detail-summary-card">
                    <strong>{group.name}</strong>
                    <p>{group.description}</p>
                    <span>{group.members} members · {group.sessionCount} sessions</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        );
      case 'sessions':
        return (
          <div className="detail-panel">
            <div className="section-header">
              <div>
                <h3>Live sessions</h3>
                <p>Browse, join, or schedule a session for a {course.code} study group.</p>
              </div>
              <div className="detail-action-row">
                <Link to={`/sessions?${courseQuery}`} className="button button-secondary button-sm">Browse sessions</Link>
                <Link to={`/sessions?${courseQuery}&create=1`} className="button button-primary button-sm">Create a session</Link>
              </div>
            </div>
            {course.sessions.length === 0 ? (
              <p>No live sessions are scheduled for this course yet. Create a course study group first, then schedule its first session.</p>
            ) : (
              <div className="detail-card-grid">
                {course.sessions.map((session: any) => (
                  <article key={session.id} className="detail-summary-card">
                    <strong>{session.title}</strong>
                    <p>{session.group || 'Study session'}</p>
                    <span>{session.startsAt ? new Date(session.startsAt).toLocaleString() : 'Time pending'}</span>
                  </article>
                ))}
              </div>
            )}
          </div>
        );
      case 'students':
        return (
          <div className="detail-panel">
            <h3>Students enrolled</h3>
            {course.students.length === 0 ? (
              <p>This course hub is ready for learners. Enroll and start the peer-support cycle.</p>
            ) : (
              <div className="member-list">
                {course.students.map((student: any) => (
                  <article key={student.id} className="member-list-card">
                    <div>
                      <strong>{student.name}</strong>
                      <p>{student.major || 'Student'} · {student.yearOfStudy || 'Active learner'}</p>
                    </div>
                    <div className="member-list-meta">
                      <span>{student.email}</span>
                      <span>{student.enrolledAt ? new Date(student.enrolledAt).toLocaleDateString() : 'Recently enrolled'}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        );
      case 'ask':
        return (
          <div className="detail-panel">
            <div className="section-header">
              <h3>Ask StudyLink AI</h3>
              <Link to={aiWorkspaceUrl} className="button button-secondary button-sm">
                Open full AI workspace
              </Link>
            </div>
            <p>
              {aiCourseContextCode
                ? 'Ask for notes, explanations, revision plans, MCQs, or what to study next using this course context.'
                : 'This catalogue entry is not connected to the server course catalogue, so questions will be handled as general questions.'}
            </p>
            <label htmlFor="course-ai-question">Your question</label>
            <textarea
              id="course-ai-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Ask StudyLink AI about this course..."
              className="studylink-input"
              maxLength={1000}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void askCourseAI();
                }
              }}
            />
            <p className="form-help">{question.length}/1000 characters. Do not include sensitive personal information.</p>
            <div className="detail-action-row" style={{ marginTop: '1rem' }}>
              <button type="button" className="button button-primary" disabled={askingAi || !question.trim()} onClick={() => void askCourseAI()}>
                {askingAi ? 'Waiting for StudyLink AI…' : 'Ask StudyLink AI'}
              </button>
              <button type="button" className="button button-secondary" disabled={!aiConversation.length || askingAi} onClick={() => setAiConversation([])}>
                Clear conversation
              </button>
            </div>
            <p role="alert" className="form-error" aria-live="polite">{aiError}</p>
            {aiConversation.length ? (
              <div className="detail-panel" style={{ marginTop: '1rem' }} aria-live="polite">
                {aiConversation.map((message, index) => (
                  <article key={`${message.role}-${index}`} className="detail-summary-card">
                    <strong>{message.role === 'assistant' ? 'StudyLink AI' : 'You'}</strong>
                    <p>{message.content}</p>
                    {message.privacyNotice ? <p>{message.privacyNotice}</p> : null}
                    {message.verificationNotice ? <p>{message.verificationNotice}</p> : null}
                  </article>
                ))}
              </div>
            ) : (
              <p className="detail-empty-copy">No answer is generated until StudyLink AI is available from the server.</p>
            )}
          </div>
        );
      default:
        return <p>Select a section to explore.</p>;
    }
  };

  if (loading) {
    return (
      <section className="workspace-page">
        <div className="container workspace-loading-card">
          <p>Loading course details...</p>
        </div>
      </section>
    );
  }

  if (!course) {
    return (
      <section className="workspace-page">
        <div className="container workspace-loading-card">
          <p>Course not found.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          className="page-header--course-detail"
          eyebrow={course.school}
          title={<>{course.code}: {course.title}</>}
          description={course.description}
          actions={(
            <div className="course-hub-page-actions">
            <div className="detail-chip-row">
              <span className="detail-chip">{course.level}</span>
              <span className="detail-chip">{course.deliveryMode}</span>
              <span className="detail-chip">{course.resources.length} resources</span>
            </div>
              <div className="detail-action-row">
                <button
                  type="button"
                  className={course.isEnrolled ? 'button button-secondary' : 'button button-primary'}
                  onClick={() => updateEnrollment(!course.isEnrolled)}
                  disabled={enrollmentSaving}
                >
                  {enrollmentSaving ? 'Saving…' : course.isEnrolled ? 'Withdraw from course' : 'Enroll in course'}
                </button>
                <Link to={aiWorkspaceUrl} className="button button-secondary">
                  Ask StudyLink AI
                </Link>
                <Link to="/courses" className="button button-secondary">Back to courses</Link>
              </div>
              {enrollmentError ? <p className="form-error" role="alert">{enrollmentError}</p> : null}
            </div>
          )}
        />

        {course.hasStarterMaterials ? (
          <aside className="course-starter-material-notice" role="note">
            <strong>StudyLink starter materials</strong>
            <p>
              Topic pathways and in-app guides are generated study aids, not official lecture notes, answers, or past papers.
              External links may open search results rather than vetted course resources. Check all materials against your
              lecturer’s syllabus and approved course uploads.
            </p>
          </aside>
        ) : null}

        <div className="hub-tab-bar">
          {hubTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={activeHubTab === tab.key}
              className={`hub-tab-button ${activeHubTab === tab.key ? 'hub-tab-active' : ''}`}
              onClick={() => setSelectedTab(tab.key === 'content' ? 'notes' : tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {activeHubTab === 'content' ? (
          <nav className="course-material-tabs" aria-label="Course material types">
            {materialTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                aria-pressed={selectedTab === tab.key}
                className={`course-material-tab${selectedTab === tab.key ? ' is-active' : ''}`}
                onClick={() => setSelectedTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        ) : null}
        <div className={`hub-section ${activeHubTab === 'overview' || activeHubTab === 'content' ? 'hub-section-course-layout' : ''}`} style={{ gap: '1.5rem' }}>
          <div>
            <div className="course-resource-toolbar">
              <label className="mini-label" htmlFor="course-resource-audience" style={{ marginRight: '0.5rem' }}>Audience:</label>
              <select id="course-resource-audience" value={audienceFilter} onChange={(e) => setAudienceFilter(e.target.value)} style={{ padding: '0.45rem 0.6rem', borderRadius: 8 }}>
                  <option value="all">All</option>
                  <option value="All enrolled students">All enrolled students</option>
                  <option value="Students revising beyond class hours">Students revising beyond class hours</option>
                  <option value="Visual learners">Visual learners</option>
                  <option value="Students preparing for exams">Students preparing for exams</option>
              </select>
              <div className="course-resource-count">{course?.resources.length} total resources</div>
            </div>

            {renderTabContent()}
          </div>

          {activeHubTab === 'overview' || activeHubTab === 'content' ? <aside className="detail-panel" style={{ alignSelf: 'start' }}>
            <div className="section-header">
              <h3>StudyLink AI</h3>
              <Link to={aiWorkspaceUrl} className="button button-secondary button-sm">
                Open AI workspace
              </Link>
            </div>
            <p style={{ marginTop: 0 }}>Course answers come from the configured StudyLink AI provider. No local answer is generated when the provider is unavailable.</p>

              {curatedResults.length > 0 ? (
                <div style={{ marginTop: '1rem' }}>
                  <strong>Curated results</strong>
                  <div className="detail-card-grid" style={{ marginTop: '0.5rem' }}>
                    {curatedResults.map((r: any, idx: number) => (
                      <article key={`${r.url}-${idx}`} className="detail-summary-card">
                        <strong style={{ fontSize: '0.95rem' }}>{r.label}</strong>
                        <p style={{ marginTop: '0.35rem' }}>{r.source} · {r.type}</p>
                        <div className="detail-summary-actions" style={{ marginTop: '0.5rem' }}>
                          <button type="button" className="button button-secondary button-sm" onClick={() => {
                            setSelectedLearningResource({ title: r.label, url: r.url });
                            setSelectedLearningTopic(null);
                            setSelectedTab('notes');
                          }}>Study topics first</button>
                          <button
                            type="button"
                            className="button button-primary button-sm"
                            onClick={async () => {
                              try {
                                const resp = await apiFetch('/api/ai/accept', { method: 'POST', body: JSON.stringify({ courseCode: course?.code, resource: r }) });
                                if (resp.ok) {
                                    addNotification({ id: `accept-${Date.now()}`, title: 'Saved', message: 'Curated link saved to backend.', createdAt: new Date().toISOString() });
                                    // Refresh persisted curated links
                                    try {
                                      const linksResp = await apiFetch(`/api/ai/links?courseCode=${encodeURIComponent(course?.code)}`);
                                      if (linksResp.ok) {
                                        const linksData = await linksResp.json();
                                        setCuratedResults((prev) => [...(linksData.links || []), ...prev]);
                                      }
                                    } catch {
                                      // ignore
                                    }
                                } else {
                                  addNotification({ id: `accept-fail-${Date.now()}`, title: 'Save failed', message: 'Could not save curated link.', createdAt: new Date().toISOString() });
                                }
                              } catch (err) {
                                // eslint-disable-next-line no-console
                                console.error(err);
                                addNotification({ id: `accept-ex-${Date.now()}`, title: 'Save error', message: 'Error saving curated link.', createdAt: new Date().toISOString() });
                              }
                            }}
                          >
                            Add to course
                          </button>
                          <button
                            type="button"
                            className="button button-tertiary button-sm"
                            onClick={async () => {
                              try {
                                const resp = await apiFetch('/api/ai/flag', { method: 'POST', body: JSON.stringify({ courseCode: course?.code, resource: r, reason: 'user_report' }) });
                                if (resp.ok) {
                                  addNotification({ id: `flag-${Date.now()}`, title: 'Flagged', message: 'This resource was flagged for review.', createdAt: new Date().toISOString() });
                                } else {
                                  addNotification({ id: `flag-fail-${Date.now()}`, title: 'Flag failed', message: 'Could not flag the resource.', createdAt: new Date().toISOString() });
                                }
                              } catch (err) {
                                // eslint-disable-next-line no-console
                                console.error(err);
                                addNotification({ id: `flag-ex-${Date.now()}`, title: 'Flag error', message: 'Error flagging resource.', createdAt: new Date().toISOString() });
                              }
                            }}
                          >
                            Flag
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              ) : null}

            <div style={{ marginTop: '1rem' }}>
              <strong>External study links</strong>
              <p style={{ marginTop: 0 }}>Find links for a topic. External search results are not vetted answers; check them against your course materials.</p>
              <div style={{ marginTop: '0.5rem' }}>
                <button type="button" className="button button-primary button-sm" disabled={fetchingCurated} onClick={() => fetchCuratedResults(question || course?.title)}>
                  {fetchingCurated ? 'Finding links…' : 'Find study links'}
                </button>
              </div>
            </div>
          </aside> : null}
        </div>
      </div>
    </section>
  );
}

export default CourseDetail;
