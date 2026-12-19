type LoginScreenProps = {
  onContinue: () => void;
};

export default function LoginScreen({ onContinue }: LoginScreenProps) {
  return (
    <main className="login-screen">
      <section className="login-brand-panel">
        <div className="brand login-brand">
          <span className="brand-mark" aria-hidden="true"><span /></span>
          <span><strong>ARXFORM</strong><small>ARCHERY PERFORMANCE</small></span>
        </div>
        <div className="login-message">
          <p className="eyebrow">Train with intention</p>
          <h1>Every end tells<br />you something.</h1>
          <p>Track your arrows, understand your patterns, and build consistency one session at a time.</p>
        </div>
        <span className="login-footnote">A focused workspace for archery practice.</span>
      </section>

      <section className="login-form-panel" aria-labelledby="login-title">
        <div className="login-form-content">
          <p className="eyebrow">Welcome to ARXFORM</p>
          <h2 id="login-title">Your training, in focus.</h2>
          <p className="login-description">Enter the demo workspace to explore the training screens.</p>
          <div className="demo-notice">
            <span className="demo-indicator" aria-hidden="true" />
            Demo preview · no account needed
          </div>
          <button className="primary login-submit" onClick={onContinue}>
            Continue to demo workspace <span aria-hidden="true">→</span>
          </button>
          <p className="login-disclaimer">This preview does not create an account or authenticate a user.</p>
        </div>
        <span className="login-version">ARXFORM · ARCHERY PERFORMANCE</span>
      </section>
    </main>
  );
}
