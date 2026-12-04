import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { apiFetch, openResourceUrl } from '../lib/apiClient';
import { buildMergedCourses, getAllCatalogResources, getCatalogCourseByCode, getResourcesForCourse } from '../lib/studylinkContent';
import { Card } from '../components/Card';
import PageHeader from '../components/PageHeader';
import { addNotification } from '../lib/notifications';
import WorkspaceTabs from '../components/WorkspaceTabs';

type ResourceItem = {
  id: string | number;
  title: string;
  type: string;
  url: string;
  fallbackUrl?: string;
  description: string;
  usageNotes: string;
  audience: string;
  sourceNote?: string;
  downloads: number;
  courseCode?: string;
  school?: string;
  program?: string;
  isCatalog?: boolean;
  isApiResource?: boolean;
  courseTitle?: string;
  category?: string;
};

const HIDDEN_LIBRARY_KEY = 'studylink_hidden_library_resources_v1';

function loadHiddenResources() {
  if (typeof localStorage === 'undefined') {
    return [];
  }

  try {
    const raw = localStorage.getItem(HIDDEN_LIBRARY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

function saveHiddenResources(ids: string[]) {
  if (typeof localStorage === 'undefined') {
    return;
  }

  localStorage.setItem(HIDDEN_LIBRARY_KEY, JSON.stringify(ids));
}

function getResourceCategory(resource: ResourceItem) {
  const type = String(resource.type || '').toLowerCase();
  if (type.includes('pdf')) return 'PDFs';
  if (type.includes('podcast')) return 'Podcasts';
  if (type.includes('video')) return 'Videos';
  if (type.includes('past')) return 'Past papers';
  if (type.includes('mcq')) return 'MCQs';
  if (type.includes('note')) return 'Notes';
  return 'Guides';
}

function buildCatalogResources() {
  return getAllCatalogResources().map((resource) => {
    const course = getCatalogCourseByCode(resource.courseCode);
    return {
      ...resource,
      downloads: 0,
      school: course?.school || 'General',
      program: course?.program || 'General Studies',
      courseTitle: course?.title || resource.courseCode,
      isCatalog: true,
      isApiResource: false,
      category: getResourceCategory(resource as ResourceItem),
    } satisfies ResourceItem;
  });
}

function LearningHub() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = searchParams.get('view') || 'library';
  const [selectedView, setSelectedView] = useState(initialView);
  const [showResourceForm, setShowResourceForm] = useState(false);
  const [catalogCourses, setCatalogCourses] = useState<any[]>([]);
  const [apiLibraryResources, setApiLibraryResources] = useState<any[]>([]);
  const [allResources, setAllResources] = useState<ResourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSchool, setSelectedSchool] = useState('All schools');
  const [selectedType, setSelectedType] = useState('All types');
  const [hiddenResourceIds, setHiddenResourceIds] = useState<string[]>(() => loadHiddenResources());
  const [newResourceTitle, setNewResourceTitle] = useState('');
  const [newResourceUrl, setNewResourceUrl] = useState('');
  const [newResourceSourceNote, setNewResourceSourceNote] = useState('');
  const [newResourceCourseCode, setNewResourceCourseCode] = useState('');
  const [newResourceType, setNewResourceType] = useState('note');
  const [newResourceFile, setNewResourceFile] = useState<File | null>(null);
  const [resourceUploading, setResourceUploading] = useState(false);
  const [resourceUploadStatus, setResourceUploadStatus] = useState<string>('');

  useEffect(() => {
    setSelectedView(initialView);
  }, [initialView]);

  useEffect(() => {
    let mounted = true;

    (async () => {
      const catalogResources = buildCatalogResources();

      try {
        const [coursesResponse, libraryResponse, resourcesResponse] = await Promise.all([
          apiFetch('/api/courses'),
          apiFetch('/api/my/resources'),
          apiFetch('/api/resources'),
        ]);

        if (!mounted) return;

        const courseData = coursesResponse.ok ? await coursesResponse.json() : { courses: [] };
        const libraryData = libraryResponse.ok ? await libraryResponse.json() : { resources: [] };
        const resourcesData = resourcesResponse.ok ? await resourcesResponse.json() : { resources: [] };

        setCatalogCourses(buildMergedCourses(courseData.courses || []));
        const libraryResourcesFromApi = (libraryData.resources || []).map((resource: any) => ({
          id: resource.id,
          title: resource.title,
          type: resource.type || 'Resource',
          url: resource.url,
          description: resource.description || 'Saved from your StudyLink activity.',
          usageNotes: resource.usageNotes || 'Open and review.',
          audience: resource.audience || 'All students',
          sourceNote: resource.sourceNote || '',
          downloads: resource.downloads || 0,
          courseCode: resource.courseCode || '',
          school: resource.school || 'General',
          program: resource.program || 'General Studies',
          courseTitle: resource.course || 'Saved resource',
          isCatalog: false,
          isApiResource: true,
          category: getResourceCategory(resource),
        }));

        setApiLibraryResources(libraryData.resources || []);
        setAllResources([
          ...catalogResources,
          ...(resourcesData.resources || []).map((resource: any) => ({
            id: resource.id,
            title: resource.title,
            type: resource.type || 'Resource',
            url: resource.url,
            description: resource.description || 'Shared resource from the StudyLink backend.',
            usageNotes: resource.usageNotes || 'Open and review.',
            audience: resource.audience || 'All students',
            sourceNote: resource.sourceNote || '',
            downloads: resource.downloads || 0,
            courseCode: resource.courseCode || '',
            school: resource.school || 'General',
            program: resource.program || 'General Studies',
            courseTitle: resource.course || 'Shared resource',
            isCatalog: false,
            isApiResource: false,
            category: getResourceCategory(resource),
          })),
          ...libraryResourcesFromApi,
        ]);
      } catch {
        if (!mounted) return;
        setCatalogCourses(buildMergedCourses([]));
        setApiLibraryResources([]);
        setAllResources(catalogResources);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  const enrolledCourses = useMemo(
    () => catalogCourses.filter((course) => course.isEnrolled),
    [catalogCourses],
  );

  const libraryResources = useMemo(() => {
    const recommendedResources = enrolledCourses.flatMap((course) =>
      getResourcesForCourse(course.code).map((resource) => ({
        ...resource,
        courseTitle: course.title,
        school: course.school,
        program: course.program,
        isCatalog: true,
        isApiResource: false,
        category: getResourceCategory(resource as ResourceItem),
        downloads: 0,
      })),
    );

    const savedResources = apiLibraryResources.map((resource) => ({
      id: String(resource.id),
      title: resource.title,
      type: resource.type || 'Resource',
      url: resource.url,
      description: resource.description || 'Saved from your StudyLink activity.',
      usageNotes: resource.usageNotes || 'Open and review.',
      audience: resource.audience || 'All students',
      sourceNote: resource.sourceNote || '',
      downloads: resource.downloads || 0,
      courseCode: resource.courseCode || '',
      courseTitle: resource.course || 'Saved resource',
      school: resource.school || 'General',
      program: resource.program || 'General Studies',
      isCatalog: false,
      isApiResource: true,
      category: getResourceCategory(resource),
    }));

    const dedupe = new Map<string, ResourceItem>();
    [...recommendedResources, ...savedResources].forEach((resource) => {
      dedupe.set(String(resource.id), resource);
    });

    return Array.from(dedupe.values()).filter((resource) => !hiddenResourceIds.includes(String(resource.id)));
  }, [apiLibraryResources, enrolledCourses, hiddenResourceIds]);

  const baseResources = selectedView === 'library' ? (libraryResources.length > 0 ? libraryResources : allResources) : allResources;

  const schoolOptions = useMemo(
    () => ['All schools', ...Array.from(new Set(baseResources.map((resource) => resource.school).filter(Boolean)))],
    [baseResources],
  );

  const typeOptions = useMemo(() => {
    const allTypes = Array.from(new Set(baseResources.map((resource) => resource.type).filter(Boolean)));
    return ['All types', ...allTypes];
  }, [baseResources]);

  const filteredResources = useMemo(() => {
    const resourceViewFilter = (resource: ResourceItem) => {
      if (selectedView === 'notes') return resource.category === 'Notes' || resource.category === 'PDFs';
      if (selectedView === 'podcasts') return resource.category === 'Podcasts';
      if (selectedView === 'practice') return resource.category === 'MCQs' || resource.category === 'Past papers';
      return true;
    };

    return baseResources.filter((resource) => {
      const schoolMatch = selectedSchool === 'All schools' || resource.school === selectedSchool;
      const typeMatch = selectedType === 'All types' || resource.type === selectedType;
      const searchMatch = [resource.title, resource.description, resource.courseCode, resource.courseTitle, resource.school, resource.program, resource.type]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      return schoolMatch && typeMatch && searchMatch && resourceViewFilter(resource);
    });
  }, [baseResources, searchTerm, selectedSchool, selectedType, selectedView]);

  const handleAccess = async (resource: ResourceItem) => {
    const resourceUrl = resource.url || resource.fallbackUrl;
    if (resourceUrl) {
      try {
        await openResourceUrl(resourceUrl);
      } catch (error) {
        addNotification({
          id: `resource-open-error-${Date.now()}`,
          title: 'Unable to open resource',
          message: error instanceof Error ? error.message : 'Please try opening the resource again.',
          createdAt: new Date().toISOString(),
        });
      }
      return;
    }

    const id = String(resource.id);
    const queryParams = new URLSearchParams();
    if (resource.courseCode) queryParams.set('courseCode', resource.courseCode);

    navigate(`/resources/${encodeURIComponent(id)}?${queryParams.toString()}`);
  };

  const handleAddLibraryResource = async () => {
    if (!newResourceTitle.trim() || !newResourceCourseCode || !newResourceSourceNote.trim()) {
      setResourceUploadStatus('Enter a title, course, and source note before adding the resource.');
      return;
    }

    try {
      let savedResource: any;
      if (newResourceFile) {
        setResourceUploading(true);
        setResourceUploadStatus('Uploading file...');
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('The selected file could not be read.'));
          reader.readAsDataURL(newResourceFile);
        });
        const resp = await apiFetch('/api/uploads', {
          method: 'POST',
          body: JSON.stringify({
            filename: newResourceFile.name,
            data: dataUrl.split(',')[1],
            title: newResourceTitle.trim(),
            resourceType: newResourceType,
            courseCode: newResourceCourseCode,
            sourceNote: newResourceSourceNote.trim(),
          }),
        });
        if (!resp.ok) {
          const errorJson = await resp.json().catch(() => null);
          throw new Error(errorJson?.message || 'The upload was rejected. Check the file type and 5 MB size limit.');
        }
        const uploaded = await resp.json();
        savedResource = uploaded.resource;
      } else if (newResourceUrl.trim()) {
        const resp = await apiFetch('/api/resources', {
          method: 'POST',
          body: JSON.stringify({
            title: newResourceTitle.trim(),
            resourceType: newResourceType,
            url: newResourceUrl.trim(),
            courseCode: newResourceCourseCode,
            sourceNote: newResourceSourceNote.trim(),
          }),
        });
        if (!resp.ok) {
          const errorJson = await resp.json().catch(() => null);
          throw new Error(errorJson?.message || 'The resource could not be saved.');
        }
        savedResource = (await resp.json()).resource;
      } else {
        setResourceUploadStatus('Provide a URL or choose a file to continue.');
        return;
      }

      if (savedResource) {
        const newResourceItem = {
          id: savedResource.id,
          title: savedResource.title,
          type: savedResource.type || 'Resource',
          url: savedResource.url,
          description: savedResource.description || 'Uploaded learning resource.',
          usageNotes: savedResource.usageNotes || 'Open and review.',
          audience: savedResource.audience || 'All students',
          sourceNote: savedResource.sourceNote || newResourceSourceNote,
          downloads: savedResource.download_count || 0,
          courseCode: savedResource.courseCode || '',
          school: savedResource.school || 'General',
          program: savedResource.program || 'General Studies',
          courseTitle: savedResource.course || 'Shared resource',
          isCatalog: false,
          isApiResource: true,
          category: getResourceCategory(savedResource),
        };

        setApiLibraryResources((current) => [...current, savedResource]);
        setAllResources((current) => [...current, newResourceItem]);
      }
      setNewResourceTitle('');
      setNewResourceUrl('');
      setNewResourceSourceNote('');
      setNewResourceCourseCode('');
      setNewResourceType('note');
      setNewResourceFile(null);
      setResourceUploadStatus('Resource added successfully.');
    } catch (error) {
      setResourceUploadStatus(error instanceof Error ? error.message : 'The resource could not be saved. Check the details and try again.');
    } finally {
      setResourceUploading(false);
    }
  };

  const handleHide = async (resource: ResourceItem) => {
    if (resource.isApiResource) {
      try {
        const response = await apiFetch(`/api/my/resources/${resource.id}`, { method: 'DELETE' });
        if (response.status === 204) {
          setApiLibraryResources((current) => current.filter((item) => String(item.id) !== String(resource.id)));
        }
      } catch {
        // noop
      }
      return;
    }

    const next = [...hiddenResourceIds, String(resource.id)];
    setHiddenResourceIds(next);
    saveHiddenResources(next);
  };

  const updateView = (view: string) => {
    setSelectedView(view);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('view', view);
    setSearchParams(nextParams, { replace: true });
  };

  const viewTitle = selectedView === 'library'
    ? 'My learning shelf'
    : selectedView === 'notes'
      ? 'Notes and PDFs'
      : selectedView === 'podcasts'
        ? 'Podcasts and audio learning'
        : selectedView === 'practice'
          ? 'Practice and past papers'
          : 'All shared resources';
  const learningTabs = [
    { id: 'library', label: 'My library', count: libraryResources.length },
    { id: 'resources', label: 'All resources', count: allResources.length },
    { id: 'notes', label: 'Notes and PDFs', count: allResources.filter((resource) => ['Notes', 'PDFs'].includes(resource.category || '')).length },
    { id: 'podcasts', label: 'Audio', count: allResources.filter((resource) => resource.category === 'Podcasts').length },
    { id: 'practice', label: 'Practice', count: allResources.filter((resource) => ['MCQs', 'Past papers'].includes(resource.category || '')).length },
  ];

  return (
    <section className="workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          className="page-header--learning-hub"
          eyebrow="Learning Hub"
          title="Your learning library"
          description="Keep course materials together, find a useful resource quickly, and save what you want to revisit."
          stats={[
            { value: libraryResources.length, label: 'Library-ready resources' },
            { value: allResources.length, label: 'All learning resources' },
          ]}
        />

        <WorkspaceTabs
          label="Learning hub sections"
          tabs={learningTabs}
          selected={selectedView}
          onSelect={updateView}
        />

        <section className="workspace-toolbar learning-section-heading">
          <div>
            <h2>{viewTitle}</h2>
            <p>{selectedView === 'library' ? 'A focused shelf of materials from your courses and saved resources.' : 'Browse shared learning material by course, school, or type.'}</p>
          </div>
          <div className="toolbar-actions">
            <Link to="/courses" className="button button-primary">Open courses</Link>
            <button type="button" className="button button-secondary" onClick={() => setShowResourceForm((current) => !current)} aria-expanded={showResourceForm} aria-controls="learning-resource-form">
              {showResourceForm ? 'Close upload form' : 'Add a resource'}
            </button>
          </div>
        </section>

        {showResourceForm ? <section className="resource-upload-panel" id="learning-resource-form">
          <div className="section-header">
            <div>
              <h3>Add or upload a resource</h3>
              <p>Share a useful, attributed resource with the right course.</p>
            </div>
          </div>
          <div className="resource-upload-fields">
            <label htmlFor="learning-resource-title">Title</label>
            <input
              id="learning-resource-title"
              value={newResourceTitle}
              onChange={(event) => setNewResourceTitle(event.target.value)}
            />
            <label htmlFor="learning-resource-course">Course</label>
            <select id="learning-resource-course" value={newResourceCourseCode} onChange={(event) => setNewResourceCourseCode(event.target.value)}>
              <option value="">Choose a course</option>
              {catalogCourses.map((course) => <option key={course.code} value={course.code}>{course.code} · {course.title}</option>)}
            </select>
            <label htmlFor="learning-resource-type">Resource type</label>
            <select id="learning-resource-type" value={newResourceType} onChange={(event) => setNewResourceType(event.target.value)}>
              <option value="note">Note</option>
              <option value="pdf">PDF</option>
              <option value="podcast">Podcast</option>
              <option value="mcq">MCQ set</option>
              <option value="past paper">Past paper</option>
            </select>
            <label htmlFor="learning-resource-url">HTTPS resource URL</label>
            <input
              id="learning-resource-url"
              type="url"
              placeholder="https://..."
              value={newResourceUrl}
              onChange={(event) => setNewResourceUrl(event.target.value)}
            />
            <label htmlFor="learning-resource-source">Source / attribution note</label>
            <input
              id="learning-resource-source"
              value={newResourceSourceNote}
              onChange={(event) => setNewResourceSourceNote(event.target.value)}
            />
            <label htmlFor="learning-resource-file">Upload file (max 5 MB; PDF, text, Word, PowerPoint, or image)</label>
            <input
              id="learning-resource-file"
              type="file"
              accept=".pdf,.txt,.md,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
              onChange={(event) => setNewResourceFile(event.target.files && event.target.files[0] ? event.target.files[0] : null)}
            />
          </div>
          <div className="resource-upload-actions">
            <button
              type="button"
              className="button button-primary"
              onClick={handleAddLibraryResource}
              disabled={resourceUploading}
            >
              {resourceUploading ? 'Uploading…' : 'Add / Upload resource'}
            </button>
            {resourceUploadStatus ? <p className="resource-upload-status" role="status" aria-live="polite">{resourceUploadStatus}</p> : null}
          </div>
        </section> : null}

        <section className="workspace-toolbar library-toolbar">
          <label className="form-group">
            Search resources
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search resources by title, course, school, or type"
              className="search-input"
            />
          </label>
          <label className="form-group">
            School
            <select value={selectedSchool} onChange={(event) => setSelectedSchool(event.target.value)} className="filter-select">
              {schoolOptions.map((school) => (
                <option key={school} value={school}>{school}</option>
              ))}
            </select>
          </label>
          <label className="form-group">
            Resource type
            <select value={selectedType} onChange={(event) => setSelectedType(event.target.value)} className="filter-select">
              {typeOptions.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </label>
        </section>

        {loading ? (
          <div className="workspace-loading-card">
            <p>Loading your learning hub...</p>
          </div>
        ) : filteredResources.length === 0 ? (
          <Card.Empty
            message="No matching learning materials found. Try another hub view or change your filters."
          />
        ) : (
          <div className="resource-library-grid">
            {filteredResources.map((resource) => (
              <Card key={`${resource.id}`} variant="elevated" className="resource-library-card">
                <Card.Header
                  overline={resource.category || resource.type}
                  title={resource.title}
                  subtitle={resource.courseCode || resource.courseTitle || resource.school}
                />
                <Card.Body>
                  <p>{resource.description}</p>
                  <Card.Meta className="resource-card-meta">
                    <div>
                      <span className="mini-label">School / Program</span>
                      <strong>{resource.school ? `${resource.school} - ${resource.program}` : resource.audience}</strong>
                    </div>
                    <div>
                      <span className="mini-label">Usage</span>
                      <strong>{resource.usageNotes}</strong>
                    </div>
                    {resource.sourceNote ? (
                    <div>
                      <span className="mini-label">Source and attribution</span>
                      <strong>{resource.sourceNote}</strong>
                    </div>
                    ) : null}
                  </Card.Meta>
                </Card.Body>
                <Card.Footer className="detail-action-row">
                  <button type="button" className="button button-primary" onClick={() => handleAccess(resource)}>
                    Open
                  </button>
                  {selectedView === 'library' ? (
                    <button type="button" className="button button-secondary" onClick={() => handleHide(resource)}>
                      Hide
                    </button>
                  ) : null}
                </Card.Footer>
              </Card>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default LearningHub;
