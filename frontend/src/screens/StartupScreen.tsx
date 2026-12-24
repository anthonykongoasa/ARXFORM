
type StartupScreenProps = {
  onContinue: () => void;
};

export default function StartupScreen({ onContinue }: StartupScreenProps) {
  return (
    <main className="startup-screen">

      {/* Navigation */}
      <header className="startup-header">
        <a href="/" className="startup-brand">
          <img src="/arxform-logo.svg" alt="ARXFORM" />
        </a>

        <nav className="startup-nav">
          <a href="#innovation">Innovation</a>
          <a href="#features">Features</a>
          <a href="#about">About</a>
        </nav>

        <button className="startup-signin" onClick={onContinue}>
          Sign in <span>→</span>
        </button>
      </header>

      {/* Hero */}
      <section className="startup-hero">
        <div className="startup-hero-content">

          <div className="startup-eyebrow">
            <span className="startup-status-dot" />
            THE NEXT GENERATION OF ARCHERY TRAINING
          </div>

          <h1>
            More than scoring.
            <br />
            <span>A new perspective</span>
            <br />
            on performance.
          </h1>

          <p className="startup-hero-description">
            Bringing computer vision, artificial intelligence, and
            performance analytics together to rethink how archers
            train, record, and understand every shot.
          </p>

          <div className="startup-hero-actions">
            <button onClick={onContinue} className="startup-primary-button">
              Explore ARXFORM <span>→</span>
            </button>

            <a href="#innovation" className="startup-secondary-link">
              Discover the technology ↓
            </a>
          </div>

          <div className="startup-hero-caption">
            BUILT FOR ARCHERS. DESIGNED AROUND PERFORMANCE.
          </div>
        </div>

        {/* Product preview */}
        <div className="startup-preview">
          <div className="startup-preview-topbar">
            <div className="startup-preview-dots">
              <span />
              <span />
              <span />
            </div>
            <span>ARXFORM / PERFORMANCE OVERVIEW</span>
          </div>

          <div className="startup-preview-body">
            <div className="startup-preview-label">
              TRAINING OVERVIEW
            </div>

            <h3>Your performance, visualized.</h3>

            <div className="startup-preview-stats">
              <div>
                <span>SESSIONS</span>
                <strong>24</strong>
              </div>
              <div>
                <span>ARROWS SCORED</span>
                <strong>720</strong>
              </div>
              <div>
                <span>PERSONAL BEST</span>
                <strong>582</strong>
              </div>
            </div>

            <div className="startup-preview-chart">
              <div className="startup-chart-heading">
                <span>Performance progression</span>
                <span>ILLUSTRATIVE DATA</span>
              </div>

              <div className="startup-chart-bars">
                {[42, 58, 48, 70, 61, 82, 74, 92, 78, 100, 88, 108].map(
                  (height, index) => (
                    <div
                      key={index}
                      className="startup-chart-bar"
                      style={{ height: `${height}px` }}
                    />
                  )
                )}
              </div>
            </div>

            <div className="startup-preview-footer">
              <span>PRECISION</span>
              <span>CONSISTENCY</span>
              <span>PROGRESS</span>
            </div>
          </div>
        </div>
      </section>

      {/* Innovation introduction */}
      <section className="startup-innovation" id="innovation">
        <div>
          <span className="startup-section-label">
            RETHINKING THE PROCESS
          </span>
          <h2>
            Technology should work
            <br />
            <span>with the archer.</span>
          </h2>
        </div>

        <p>
          Archery has always demanded precision. ARXFORM brings
          modern technology into that process, making training data
          easier to capture, explore, and understand.
        </p>
      </section>

      {/* Technology features */}
      <section className="startup-features" id="features">

        <article className="startup-feature-card">
          <span className="startup-feature-number">01 / VISION</span>
          <div className="startup-feature-icon">◎</div>
          <h3>Computer Vision</h3>
          <p>
            AI-assisted target image analysis helps simplify
            score recording and reduce the friction of manual entry.
          </p>
        </article>

        <article className="startup-feature-card">
          <span className="startup-feature-number">02 / INTELLIGENCE</span>
          <div className="startup-feature-icon">✳</div>
          <h3>Intelligent Integration</h3>
          <p>
            AI brings new possibilities to the training workflow,
            helping make performance information more accessible.
          </p>
        </article>

        <article className="startup-feature-card">
          <span className="startup-feature-number">03 / ANALYTICS</span>
          <div className="startup-feature-icon">↗</div>
          <h3>Performance Analytics</h3>
          <p>
            Explore session history, scoring patterns, distributions,
            and performance trends over time.
          </p>
        </article>

      </section>

      {/* About */}
      <section className="startup-about" id="about">
        <span className="startup-section-label">THE ARXFORM VISION</span>
        <h2>Bridging tradition and technology.</h2>
        <p>
          ARXFORM brings the precision of archery together with
          the possibilities of modern performance technology.
          Every end tells you something. Understand it.
        </p>
        <button onClick={onContinue} className="startup-primary-button">
          Enter ARXFORM <span>→</span>
        </button>
      </section>

      <footer className="startup-footer">
        <span>ARXFORM</span>
        <span>TRAIN WITH PURPOSE. TRACK EVERY END.</span>
        <span>ARCHERY PERFORMANCE PLATFORM</span>
      </footer>

    </main>
  );
}
