import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Keep a console trail for debugging without breaking the whole app.
    console.error('Raidbound UI error:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="menu error-boundary">
        <div className="empty-panel error-boundary__panel" role="alert">
          <div className="section-label">Something went wrong</div>
          <h1 className="page-title">The raid hit an unexpected snag</h1>
          <p className="page-sub">
            Your collection and decks are saved locally. Reload to continue from your last save, or
            try to recover this screen.
          </p>
          <p className="pack-note">{String(this.state.error?.message || this.state.error)}</p>
          <div className="overlay__actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => window.location.reload()}
            >
              Reload Game
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => this.setState({ error: null })}
            >
              Try to Continue
            </button>
          </div>
        </div>
      </div>
    );
  }
}
