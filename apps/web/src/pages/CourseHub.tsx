import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { apiFetch, isProtectedUploadUrl, openResourceUrl } from '../lib/apiClient';
import PageHeader from '../components/PageHeader';

type CourseHubCourse = {
  id: number | string;
  code: string;
  title: string;
  description?: string;
  name?: string;
  overview?: string;
  resources?: Array<{ id: number | string; title: string; url: string; type?: string; resource_type?: string; sourceNote?: string; uploaderName?: string; courseCode?: string }>;
  groups?: Array<{ id: number | string; name: string; goal?: string; members?: number; capacity?: number | null }>;
};

function normalizeCourse(course: any): CourseHubCourse {
  return {
    ...course,
    title: course.title || course.name || '',
    overview: course.description || course.overview || '',
    resources: course.resources || [],
  };
};

function PdfPreview({ url, onError }: { url: string; onError: (message: string) => void }) {
  if (!url) return null;
  if (isProtectedUploadUrl(url)) {
    return (
      <button
        type="button"
        className="button button-secondary button-sm"
        onClick={() => { void openResourceUrl(url).catch((error) => onError(error instanceof Error ? error.message : 'Unable to open this resource.')); }}
      >
        Open uploaded preview
      </button>
    );
  }
  if (url.endsWith('.pdf')) {
    return (
      <iframe title="pdf-preview" src={url} style={{ width: '100%', height: 520, border: 'none' }} />
    );
  }
  return (
    <div>
      <a href={url} target="_blank" rel="noreferrer">Open resource</a>
    </div>
  );
}

function CourseHub() {
  const { id } = useParams();
  const [course, setCourse] = useState<CourseHubCourse | null>(null);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newResourceType, setNewResourceType] = useState('note');
  const [newSourceNote, setNewSourceNote] = useState('');
  const [uploading, setUploading] = useState(false);
  const [resourceError, setResourceError] = useState('');
  const [loading, setLoading] = useState(true);

  const openResource = (url: string) => {
    setResourceError('');
    void openResourceUrl(url).catch((error) => {
      setResourceError(error instanceof Error ? error.message : 'Unable to open this resource.');
    });
  };

  useEffect(() => {
    if (!id) return;

    const loadCourse = async () => {
      try {
        const courseRes = await apiFetch(`/api/courses/${id}`);
        if (!courseRes.ok) throw new Error('Course details could not be loaded.');
        const json = await courseRes.json();
        setCourse(normalizeCourse(json.course || {}));
      } catch {
        setResourceError('We could not load this course. Check your connection and try again.');
      } finally {
        setLoading(false);
      }
    };

    void loadCourse();
  }, [id]);

  const handleAddResource = async () => {
    if (!course || !newTitle.trim() || !newSourceNote.trim() || (!newUrl.trim() && !newFile)) {
      setResourceError('Enter a title, source note, and either a URL or file before adding the resource.');
      return;
    }

    setResourceError('');
    setUploading(Boolean(newFile));
    try {
      let response: Response;
      if (newFile) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('The selected file could not be read.'));
          reader.readAsDataURL(newFile);
        });
        response = await apiFetch('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({
            filename: newFile.name,
            data: dataUrl.split(',')[1],
            title: newTitle.trim(),
            resourceType: newResourceType,
            courseCode: course.code,
            sourceNote: newSourceNote.trim(),
          }),
        });
      } else {
        response = await apiFetch('/api/resources', {
          method: 'POST',
          body: JSON.stringify({
            title: newTitle.trim(),
            resourceType: newResourceType,
            url: newUrl.trim(),
            courseCode: course.code,
            sourceNote: newSourceNote.trim(),
          }),
        });
      }

      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'The resource could not be saved.');
      const refreshed = await apiFetch(`/api/courses/${id}`);
      if (!refreshed.ok) throw new Error('The resource was saved, but the course list could not be refreshed.');
      const courseData = await refreshed.json();
      setCourse(normalizeCourse(courseData.course || {}));
      setNewTitle('');
      setNewUrl('');
      setNewSourceNote('');
      setNewFile(null);
    } catch (error) {
      setResourceError(error instanceof Error ? error.message : 'The resource could not be saved. Check the details and try again.');
    } finally {
      setUploading(false);
    }
  };

  if (loading) return <section className="workspace-page"><div className="container"><p role="status">Loading course...</p></div></section>;
  if (!course) {
    return (
      <section className="workspace-page">
        <div className="container">
          <p>Course not found.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          className="page-header--course-hub"
          eyebrow={course.code}
          title={course.title}
          description={course.overview}
        />

        <div className="detail-layout">
          <div className="detail-panel">
            <h2>Overview</h2>
            <p>{course.overview}</p>

            <h3 style={{ marginTop: '1rem' }}>Study Groups</h3>
            {course.groups?.length ? course.groups.map((group) => (
              <article key={group.id} className="detail-summary-card">
                <strong>{group.name}</strong>
                <p>{group.goal || 'Study group for this course.'}</p>
                <p>Members: {group.members || 0}{group.capacity ? ` / ${group.capacity}` : ''}</p>
                <a className="button button-secondary button-sm" href={`/groups/${group.id}`}>Open group</a>
              </article>
            )) : <p>No study groups are listed for this course yet.</p>}
          </div>

          <aside className="detail-panel">
            <h3>Resources</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {(course.resources || []).map((r) => (
                <div key={r.id} className="card">
                  <strong>{r.title}</strong>
                  <p>{r.type || r.resource_type || 'Resource'} · {r.courseCode || course.code}</p>
                  {r.sourceNote ? <p>Source: {r.sourceNote}</p> : null}
                  {r.uploaderName ? <p>Shared by {r.uploaderName}</p> : null}
                  <div style={{ marginTop: 6 }}>
                    <button type="button" className="button button-secondary button-sm" onClick={() => openResource(r.url)}>Open</button>
                  </div>
                </div>
              ))}
            </div>
            {resourceError ? <p className="form-error" role="alert">{resourceError}</p> : null}

            <div style={{ marginTop: 12 }}>
              <h4>Add resource</h4>
              <label htmlFor="course-resource-title">Title</label>
              <input id="course-resource-title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
              <label htmlFor="course-resource-type">Resource type</label>
              <select id="course-resource-type" value={newResourceType} onChange={(e) => setNewResourceType(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }}>
                <option value="note">Note</option>
                <option value="pdf">PDF</option>
                <option value="podcast">Podcast</option>
                <option value="mcq">MCQ set</option>
                <option value="past paper">Past paper</option>
              </select>
              <label htmlFor="course-resource-url">HTTPS resource URL</label>
              <input id="course-resource-url" type="url" placeholder="https://..." value={newUrl} onChange={(e) => setNewUrl(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
              <label htmlFor="course-resource-source">Source note</label>
              <input id="course-resource-source" value={newSourceNote} onChange={(e) => setNewSourceNote(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }} />
              <div style={{ marginBottom: 8 }}>
                <label htmlFor="course-resource-file">Upload file (max 5 MB; PDF, text, Word, PowerPoint, or image)</label>
                <input id="course-resource-file" type="file" accept=".pdf,.txt,.md,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp" onChange={(e) => setNewFile(e.target.files && e.target.files[0] ? e.target.files[0] : null)} />
              </div>
              <button className="button button-primary" onClick={handleAddResource} disabled={uploading}>{uploading ? 'Uploading…' : 'Add / Upload'}</button>
            </div>

            <div style={{ marginTop: 16 }}>
              <h4>Preview</h4>
              {course.resources && course.resources[0] ? <PdfPreview url={course.resources[0].url} onError={setResourceError} /> : <p>No preview available</p>}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}

export default CourseHub;
