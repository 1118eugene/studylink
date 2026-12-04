function About() {
  return (
    <section className="section-block container about-page">
      <div className="section-grid about-grid">
        <div>
          <p className="eyebrow">About StudyLink</p>
          <h2>A shared workspace for course learning, study groups, and academic collaboration.</h2>
          <p>
            StudyLink brings course hubs, study group discovery, session scheduling, and shared learning resources into
            one mobile-first workspace. Students can find classmates, coordinate their study plans, and access
            course-focused guidance.
          </p>
          <p>
            A personal dashboard brings enrolled courses, upcoming sessions, recent updates, learning materials, and
            study activity together so students can pick up where they left off.
          </p>
        </div>
        <div className="image-card">
          <img
            src="https://images.unsplash.com/photo-1481627834876-b7833e8f5570?auto=format&fit=crop&w=1200&q=80"
            alt="Students reading together in a focused study environment"
          />
        </div>
      </div>
    </section>
  );
}

export default About;
