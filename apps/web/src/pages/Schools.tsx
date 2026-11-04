import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../lib/apiClient';
import PageHeader from '../components/PageHeader';

type School = { id: number; name: string };
type Program = { id: number; school_id: number; name: string };
type Course = { code: string; school: string; program: string };

function Schools() {
  const [searchParams] = useSearchParams();
  const selectedSchool = searchParams.get('school');
  const [schools, setSchools] = useState<School[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch('/api/academic/schools'),
      apiFetch('/api/academic/programs'),
      apiFetch('/api/courses'),
    ]).then(async ([schoolResponse, programResponse, courseResponse]) => {
      if (!schoolResponse.ok || !programResponse.ok || !courseResponse.ok) {
        throw new Error('The school catalogue could not be loaded.');
      }
      const [schoolData, programData, courseData] = await Promise.all([
        schoolResponse.json(),
        programResponse.json(),
        courseResponse.json(),
      ]);
      if (!active) return;
      setSchools(schoolData.schools || []);
      setPrograms(programData.programs || []);
      setCourses(courseData.courses || []);
    }).catch(() => {
      if (active) setError('We could not load schools and programmes. Check your connection and try again.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, []);

  const schoolSummaries = useMemo(() => schools.map((school) => {
    const schoolPrograms = programs.filter((program) => Number(program.school_id) === Number(school.id));
    const schoolCourses = courses.filter((course) => course.school === school.name);
    return { ...school, programCount: schoolPrograms.length, courseCount: schoolCourses.length };
  }), [courses, programs, schools]);
  const selectedSchoolRecord = schools.find((school) => school.name === selectedSchool);
  const selectedPrograms = selectedSchoolRecord
    ? programs.filter((program) => Number(program.school_id) === Number(selectedSchoolRecord.id))
    : [];

  return (
    <section className="schools-page workspace-page">
      <div className="container workspace-stack">
        <PageHeader
          className="page-header--schools"
          eyebrow="Academic Pathways"
          title="Every school should lead learners to relevant courses, notes, PDFs, podcasts, and revision support."
          description="StudyLink now organizes content beyond one department so students from science, business, pharmacy, humanities, nursing, law, and psychology can find support in one serious academic platform."
          stats={[
            { value: schoolSummaries.length, label: 'Schools represented' },
            { value: courses.length, label: 'Supported courses' },
          ]}
        />

        <section className="workspace-toolbar">
          <div>
            <h2>Browse by school</h2>
            <p>Open a school to focus the course directory around the learner's real academic context.</p>
          </div>
          <Link to="/courses" className="button button-primary">Open full course directory</Link>
        </section>

        {loading ? <p role="status">Loading schools and programmes...</p> : null}
        {error ? <p className="form-error" role="alert">{error}</p> : null}
        {!loading && !error && schoolSummaries.length === 0 ? (
          <p>No schools are in the catalogue yet.</p>
        ) : null}
        <div className="groups-grid">
          {schoolSummaries.map((school) => (
            <article key={school.name} className="group-card polished-group-card">
              <h3>{school.name}</h3>
              <p className="group-course">{school.programCount} programs</p>
              <p>{school.courseCount} courses in the directory.</p>
              <div className="group-actions">
                <Link to={`/courses?school=${encodeURIComponent(school.name)}`} className="button button-secondary button-sm">
                  View courses
                </Link>
              </div>
            </article>
          ))}
        </div>

        {selectedSchool ? (
          <section className="detail-panel">
            <div className="section-header">
              <h2>{selectedSchool}</h2>
              <Link to="/schools" className="button button-secondary button-sm">Clear filter</Link>
            </div>
            <div className="detail-card-grid">
              {selectedPrograms.map((program) => (
                <article key={program.id} className="detail-summary-card">
                  <strong>{program.name}</strong>
                  <p>{courses.filter((course) => course.program === program.name).length} course hubs available.</p>
                  <Link to={`/courses?school=${encodeURIComponent(selectedSchool || '')}&program=${encodeURIComponent(program.name)}`} className="button button-secondary button-sm">
                    Open program
                  </Link>
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </section>
  );
}

export default Schools;
