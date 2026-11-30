export function ErrorMessage({ children }) {
  return (
    children && (
      <p className="error" role="alert">
        {children}
      </p>
    )
  );
}

export function Loading() {
  return (
    <p className="loading-state" role="status">
      Loading...
    </p>
  );
}

export function ProgressBar({ percent = 0 }) {
  return (
    <div className="progress">
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Heading({ label, title, text }) {
  return (
    <div className="page-title">
      <p className="eyebrow">{label}</p>
      <h1>{title}</h1>
      <p className="muted">{text}</p>
    </div>
  );
}
