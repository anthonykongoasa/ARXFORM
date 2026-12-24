
type LoginScreenProps = {
  onContinue: () => void;
};

export default function LoginScreen({ onContinue }: LoginScreenProps) {
  return (
    <main className="login-screen">
      <section className="login-brand-panel">
        <header className="login-header">
          <a href="/" className="brand login-brand">
            <img
              className="brand-logo login-brand-logo"
              src="/arxform-logo.svg"
              alt="ARXFORM"
            />
          </a>
        </header>

        <div className="login-brand-content">
          <p className="eyebrow">THE FUTURE OF ARCHERY PERFORMANCE</p>

          <h1>
            An ancient practice.
            <br />
            <span>A new perspective.</span>
          </h1>

          <p className="login-brand-description">
            ARXFORM brings modern technology to the timeless discipline
            of archery, helping athletes understand their performance
            and train with greater intention.
          </p>

          <div className="login-brand-divider" />

          <div className="login-x-message">
            <span className="login-x">X</span>
            <div>
              <h3>Where tradition meets innovation.</h3>
              <p>
                The X represents the intersection of an ancient
                practice with the most modern technology.
              </p>
            </div>
          </div>
        </div>

        <footer className="login-brand-footer">
          <span>TRAIN WITH PURPOSE.</span>
          <span>TRACK EVERY END.</span>
          <span>UNDERSTAND YOUR PROGRESS.</span>
        </footer>
      </section>

      <section className="login-form-panel">
        <div className="login-form-content">
          <div className="login-top-label">
            <span>YOUR TRAINING WORKSPACE</span>
            <span className="login-status-dot" />
          </div>

          <p className="eyebrow">WELCOME TO ARXFORM</p>

          <h2>
            Your next step
            <br />
            starts here.
          </h2>

          <p className="login-description">
            Sign in to access your sessions, performance insights,
            and training history.
          </p>

          <div className="login-auth-options">
            <button
              className="login-auth-button"
              type="button"
              disabled
            >
              <span className="login-google-mark">G</span>
              Continue with Google
              <span className="login-coming-soon">SOON</span>
            </button>

            <button
              className="login-auth-button"
              type="button"
              disabled
            >
              <span className="login-email-mark">✉</span>
              Continue with email
              <span className="login-coming-soon">SOON</span>
            </button>
          </div>

          <div className="login-divider">
            <span />
            <p>OR</p>
            <span />
          </div>

          <div className="login-demo-section">
            <div>
              <span className="login-demo-label">DEMO ACCESS</span>
              <h3>Explore ARXFORM</h3>
              <p>
                Take a look inside the training workspace.
                No account required.
              </p>
            </div>

            <button
              className="primary login-submit"
              onClick={onContinue}
              type="button"
            >
              Try the demo <span aria-hidden="true">→</span>
            </button>
          </div>

          <p className="login-disclaimer">
            Google and email authentication are not yet available.
            Demo access does not create an account.
          </p>
        </div>

        <footer className="login-version">
          ARXFORM · ARCHERY PERFORMANCE
        </footer>
      </section>
    </main>
  );
}
