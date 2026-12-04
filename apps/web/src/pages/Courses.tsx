import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';
import { buildMergedCourses, saveSupplementalEnrollmentCode } from '../lib/studylinkContent';
import { useToast } from '../context/ToastContext';
import WorkspaceToday from '../components/WorkspaceToday';

const FALLBACK_COURSE_IMAGE = 'https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=900&q=80';

function CourseThumbnail({ imageUrl }: { imageUrl?: string | null }) {
  const [failed, setFailed] = useState(false);
  const validImageUrl = imageUrl?.trim() && /^https?:\/\/\S+$/i.test(imageUrl.trim()) ? imageUrl.trim() : '';
  const source = failed || !validImageUrl ? FALLBACK_COURSE_IMAGE : validImageUrl;

  useEffect(() => setFailed(false), [imageUrl]);

  return (
    <div className="blackboard-course-thumbnail">
      <img
        src={source}
        alt=""
        loading="lazy"
        onError={() => {
          if (source !== FALLBACK_COURSE_IMAGE) setFailed(true);
        }}
      />
    </div>
  );
}

function Courses() {
  const notify = useToast();
  const [courses, setCourses] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState('');
  const [courseView, setCourseView] = useState<'list' | 'grid'>('list');
  const [selectedSchool, setSelectedSchool] = useState(searchParams.get('school') || 'All schools');
  const [selectedProgram, setSelectedProgram] = useState(searchParams.get('program') || 'All programs');

  useEffect(() => {
    apiFetch('/api/courses')
      .then((response) => response.ok ? response.json() : { courses: [] })
      .then((data) => setCourses(buildMergedCourses(data.courses || [])))
      .catch(() => setCourses(buildMergedCourses([])))
      .finally(() => setLoading(false));
  }, []);

  const schools = useMemo(
    () => ['All schools', ...Array.from(new Set(courses.map((course) => course.school).filter(Boolean)))],
    [courses],
  );
  const programs = useMemo(() => {
    const filtered = selectedSchool === 'All schools'
      ? courses
      : courses.filter((course) => course.school === selectedSchool);
    return ['All programs', ...Array.from(new Set(filtered.map((course) => course.program).filter(Boolean)))];
  }, [courses, selectedSchool]);

  const filteredCourses = useMemo(() => {
    return courses.filter((course) => {
      const schoolMatch = selectedSchool === 'All schools' || course.school === selectedSchool;
      const programMatch = selectedProgram === 'All programs' || course.program === selectedProgram;
      const searchMatch = [course.code, course.title, course.category, course.school, course.program, course.description]
        .join(' ')
        .toLowerCase()
        .includes(searchTerm.toLowerCase());
      return schoolMatch && programMatch && searchMatch;
    });
  }, [courses, searchTerm, selectedProgram, selectedSchool]);

  const handleEnroll = async (course: any) => {
    try {
      const response = await apiFetch(`/api/courses/${course.id}/enroll`, { method: 'POST' });
      if (!response.ok) {
        throw new Error('Fallback to local enrollment');
      }

      const data = await response.json();
      const updatedCourse = data.course;
      setCourses((current) => current.map((item) => (
        String(item.code).toLowerCase() === String(updatedCourse.code).toLowerCase()
          ? { ...item, ...updatedCourse, isEnrolled: true }
          : item
      )));
      notify(`Enrolled in ${course.code}.`);
    } catch {
      try {
        saveSupplementalEnrollmentCode(course.code);
        setCourses((current) => current.map((item) => (
          item.code === course.code
            ? { ...item, isEnrolled: true, enrolledCount: Number(item.enrolledCount || 0) + 1 }
            : item
        )));
        notify(`Enrollment for ${course.code} was saved on this device and may not sync to your account.`);
      } catch {
        notify(`Could not save enrollment for ${course.code}. Please try again.`, 'error');
      }
    }
  };

  const enrolledCount = courses.filter((course) => course.isEnrolled).length;

  return (
    <section className="courses-page blackboard-courses-page workspace-page">
      <div className="container workspace-stack">
        <header className="blackboard-page-heading">
          <div>
            <p className="blackboard-page-kicker">StudyLink workspace</p>
            <h1>Courses</h1>
            <p>Find your enrolled classes and open their study hubs.</p>
            <WorkspaceToday />
          </div>
          <Link to="/schools" className="blackboard-catalog-link">Browse schools <span aria-hidden="true">→</span></Link>
        </header>

        <section className="blackboard-course-filters" aria-label="Search and filter courses">
          <label className="form-group">
            Search your courses
            <input
              type="text"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              placeholder="Search by course, school, or programme"
              className="search-input"
            />
          </label>
          <label className="form-group">
            School
            <select value={selectedSchool} onChange={(event) => {
              setSelectedSchool(event.target.value);
              setSelectedProgram('All programs');
            }} className="filter-select">
              {schools.map((school) => (
                <option key={school} value={school}>{school}</option>
              ))}
            </select>
          </label>
          <label className="form-group">
            Programme
            <select value={selectedProgram} onChange={(event) => setSelectedProgram(event.target.value)} className="filter-select">
              {programs.map((program) => (
                <option key={program} value={program}>{program}</option>
              ))}
            </select>
          </label>
        </section>

        <div className="blackboard-course-list-toolbar">
          <p><strong>{filteredCourses.length}</strong> {filteredCourses.length === 1 ? 'result' : 'results'} <span>·</span> {enrolledCount} enrolled</p>
          <div className="blackboard-course-view-toggle" role="group" aria-label="Course display">
            <button type="button" aria-label="List view" aria-pressed={courseView === 'list'} onClick={() => setCourseView('list')} title="List view">☷</button>
            <button type="button" aria-label="Grid view" aria-pressed={courseView === 'grid'} onClick={() => setCourseView('grid')} title="Grid view">▦</button>
          </div>
        </div>

        {loading ? (
          <div className="notification-center-empty" role="status">
            <p>Loading course catalog...</p>
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="notification-center-empty">
            <h2>No courses match your filters</h2>
            <p>Try a different search term, school, or programme.</p>
          </div>
        ) : (
          <div className={`blackboard-course-list${courseView === 'grid' ? ' is-grid' : ''}`}>
            {filteredCourses.map((course, index) => (
              <article key={`${course.code}-${course.id}`} className="blackboard-course-card" data-course-accent={index % 4}>
                <div className="blackboard-course-main">
                  <CourseThumbnail imageUrl={course.image} />
                  <div className="blackboard-course-copy">
                    <p className="blackboard-course-id">ID: {course.code}</p>
                    <h2><Link to={`/courses/${course.id}`}>{course.code}</Link></h2>
                    <p className="blackboard-course-title">{course.title}</p>
                    <p className="blackboard-course-meta">
                      {[course.school, course.program, course.level].filter(Boolean).join(' · ') || 'StudyLink course'}
                    </p>
                  </div>
                </div>
                <div className="blackboard-course-actions">
                  <Link to={`/courses/${course.id}`} className="blackboard-course-open">Open course</Link>
                  <Link to={`/ask-ai?course=${encodeURIComponent(course.code)}`} className="blackboard-course-more">StudyLink AI</Link>
                  <button
                    type="button"
                    onClick={() => handleEnroll(course)}
                    className="blackboard-course-enroll"
                    disabled={Boolean(course.isEnrolled)}
                  >
                    {course.isEnrolled ? 'Enrolled' : 'Enroll'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

export default Courses;
