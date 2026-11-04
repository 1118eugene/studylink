import { Link } from 'react-router-dom';

function HeroSection() {
  return (
    <section className="hero-landing">
      <div className="hero-landing-content">
        <div className="hero-landing-copy">
          <div className="hero-badge">Academic ecosystem for university success</div>

          <h1 className="hero-landing-title">
            One place for courses, study groups, learning resources, and course guidance.
          </h1>

          <p className="hero-landing-description">
            StudyLink is built to keep your university learning organized, help you track deadlines,
            and turn every course into a structured learning hub.
          </p>

          <div className="hero-landing-actions">
            <Link to="/signup" className="button button-primary">Create free account</Link>
            <Link to="/install" className="button button-secondary button-signin">Download app</Link>
            <Link to="/login" className="button button-secondary">Sign in</Link>
          </div>
        </div>

        <div className="hero-landing-summary-grid">
          <article className="hero-stat-card">
            <span className="hero-stat-value">Courses</span>
            <span className="hero-stat-label">Explore the catalogue</span>
          </article>
          <article className="hero-stat-card">
            <span className="hero-stat-value">Study groups</span>
            <span className="hero-stat-label">Find course peers</span>
          </article>
          <article className="hero-stat-card">
            <span className="hero-stat-value">Resources</span>
            <span className="hero-stat-label">Save learning materials</span>
          </article>
          <article className="hero-stat-card">
            <span className="hero-stat-value">Guidance</span>
            <span className="hero-stat-label">Course support tools</span>
          </article>
        </div>
      </div>
    </section>
  );
}

export default HeroSection;
