import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { api, downloadFile } from "../services/api";
import { ErrorMessage, Loading, ProgressBar } from "../components/Ui";

export function Dashboard() {
  const { user, token } = useAuth();
  const { data, loading, error } = useFetch("/enrollments/me", token);
  const courses = (data?.enrollments || []).filter(
    (item) => item.course && item.status === "active",
  );
  return (
    <>
      <section className="welcome-banner learner-banner">
        <p className="eyebrow">YOUR LEARNING SPACE</p>
        <h1>Welcome back, {user.name}</h1>
        <p>Every step forward counts. Continue where you left off.</p>
      </section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">IN PROGRESS</p>
          <h2>My courses</h2>
        </div>
        <Link to="/courses">Explore more →</Link>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      {loading ? (
        <Loading />
      ) : courses.length ? (
        <div className="dashboard-cards">
          {courses.map((item) => (
            <DashboardCard key={item._id} course={item.course} token={token} />
          ))}
        </div>
      ) : (
        <div className="empty-detail">
          <h3>Your learning journey starts here</h3>
          <p>Explore the catalog and enroll in a course you like.</p>
          <Link className="button-link" to="/courses">
            Browse courses
          </Link>
        </div>
      )}
    </>
  );
}

function DashboardCard({ course, token }) {
  const progress = useFetch(`/progress/courses/${course._id}`, token);
  const percent = progress.data?.percent || 0;
  return (
    <article className="learning-card">
      <div className="learning-icon">{course.title?.charAt(0)}</div>
      <div>
        <span className="pill">In progress</span>
        <h3>{course.title}</h3>
        <p className="muted">{course.description}</p>
        <div className="progress-label">
          <strong>{percent}% complete</strong>
          <span>
            {progress.data?.modules?.filter((item) => item.status === "done")
              .length || 0}{" "}
            modules finished
          </span>
        </div>
        <ProgressBar percent={percent} />
        <Link className="button-link" to={`/learn/${course._id}`}>
          Continue learning →
        </Link>
      </div>
    </article>
  );
}

export function Player() {
  const { courseId, moduleId } = useParams();
  const { token } = useAuth();
  const navigate = useNavigate();
  const enrollments = useFetch("/enrollments/me", token);
  const [refresh, setRefresh] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const course = useFetch(`/courses/${courseId}`);
  const publicModules = useFetch(`/courses/${courseId}/modules`);
  const progress = useFetch(`/progress/courses/${courseId}`, token, refresh);
  const modules =
    progress.data?.modules ||
    (publicModules.data?.modules || []).map((item, index) => ({
      id: item._id,
      title: item.title,
      position: item.position,
      status: index === 0 ? "accessible" : "locked",
    }));
  const activeId =
    moduleId ||
    modules.find((item) => item.status !== "done" && item.status !== "locked")
      ?.id ||
    modules[0]?.id;
  const active = modules.find((item) => item.id === activeId);
  const resources = useFetch(
    active && active.status !== "locked"
      ? `/modules/${activeId}/resources`
      : null,
    token,
    refresh,
  );
  const visibleResources = (resources.data?.resources || []).filter(
    (item) => item.status === "published",
  );
  useEffect(() => {
    if (active?.status === "locked")
      navigate(`/learn/${courseId}`, { replace: true });
  }, [active?.status, courseId, navigate]);
  async function markViewed(resourceId) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/progress/resources/${resourceId}/view`, { token });
      await api(`/progress/resources/${resourceId}/complete`, {
        token,
        method: "POST",
      });
      setMessage("Resource marked as viewed.");
      setRefresh((count) => count + 1);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  async function complete() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api(`/progress/modules/${activeId}/complete`, {
        token,
        method: "POST",
      });
      setMessage("Module complete! The next module is unlocked.");
      setRefresh((count) => count + 1);
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  if (course.loading || publicModules.loading || enrollments.loading)
    return <Loading />;
  if (course.error || publicModules.error)
    return <ErrorMessage>{course.error || publicModules.error}</ErrorMessage>;
  if (enrollments.error)
    return <ErrorMessage>{enrollments.error}</ErrorMessage>;
  if (
    !enrollments.data?.enrollments?.some(
      (item) => item.course?._id === courseId && item.status === "active",
    )
  )
    return <Navigate to={`/courses/${courseId}`} replace />;
  return (
    <>
      <Link className="back-link" to="/dashboard">
        ← My learning
      </Link>
      <div className="player-header">
        <div>
          <p className="eyebrow">COURSE PLAYER</p>
          <h1>{course.data?.course?.title}</h1>
        </div>
        <div className="player-percent">
          <strong>{progress.data?.percent || 0}% complete</strong>
          <ProgressBar percent={progress.data?.percent || 0} />
        </div>
      </div>
      <div className="player-layout">
        <aside className="white-panel module-sidebar">
          <p className="eyebrow">YOUR MODULES</p>
          {modules.map((item) => (
            <button
              key={item.id}
              className={
                item.id === activeId
                  ? "module-button selected"
                  : "module-button"
              }
              disabled={item.status === "locked"}
              title={
                item.status === "locked"
                  ? "Complete the previous module first"
                  : ""
              }
              onClick={() => navigate(`/learn/${courseId}/modules/${item.id}`)}
            >
              <span>
                {item.status === "done"
                  ? "✓"
                  : item.status === "locked"
                    ? "🔒"
                    : String(item.position).padStart(2, "0")}
              </span>
              <span>
                <strong>{item.title}</strong>
                <small>{item.status}</small>
              </span>
            </button>
          ))}
        </aside>
        <section className="white-panel lesson-panel">
          {active ? (
            <>
              <span className="pill">Module {active.position}</span>
              <h2>{active.title}</h2>
              <p className="muted">
                Open each resource and mark it as viewed before finishing the
                module.
              </p>
              <ErrorMessage>
                {error ||
                  (progress.error?.includes("Progress not found")
                    ? ""
                    : progress.error) ||
                  resources.error}
              </ErrorMessage>
              {message && (
                <p className="notice" role="status">
                  {message}
                </p>
              )}
              {resources.loading ? (
                <Loading />
              ) : (
                visibleResources.map((resource) => (
                  <Resource
                    key={resource._id}
                    resource={resource}
                    token={token}
                    onViewed={markViewed}
                    busy={busy}
                  />
                ))
              )}
              {!resources.loading && visibleResources.length === 0 && (
                <p className="muted">
                  No published resources in this module yet.
                </p>
              )}
              <button
                disabled={busy || active.status === "done"}
                onClick={complete}
              >
                {active.status === "done"
                  ? "Module completed"
                  : "Mark module complete"}
              </button>
            </>
          ) : (
            <p className="muted">This course has no modules yet.</p>
          )}
        </section>
      </div>
    </>
  );
}

function Resource({ resource, token, onViewed, busy }) {
  const [opened, setOpened] = useState(false);
  const [fileUrl, setFileUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(
    () => () => {
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    },
    [fileUrl],
  );
  async function openResource() {
    setError("");
    try {
      await api(`/progress/resources/${resource._id}/view`, { token });
      if (resource.file?.filename)
        setFileUrl(await downloadFile(resource._id, token));
      setOpened(true);
    } catch (problem) {
      setError(problem.message);
    }
  }
  return (
    <article className="resource-card">
      <div className="resource-heading">
        <span className="resource-icon">
          {resource.type === "article"
            ? "✎"
            : resource.type === "video"
              ? "▶"
              : "↗"}
        </span>
        <div>
          <h3>{resource.title}</h3>
          <small>{resource.type}</small>
        </div>
        <button className="outline-button" onClick={openResource}>
          Open
        </button>
      </div>
      <ErrorMessage>{error}</ErrorMessage>
      {opened && (
        <div className="resource-content">
          {resource.description && <p>{resource.description}</p>}
          {resource.type === "article" && <p>{resource.content}</p>}
          {resource.type === "video" &&
            /\.(mp4|webm|ogg)(\?|$)/i.test(resource.url || "") && (
              <video controls src={resource.url} />
            )}
          {resource.url && (
            <a href={resource.url} target="_blank" rel="noreferrer">
              Open resource ↗
            </a>
          )}
          {fileUrl && (
            <a
              href={fileUrl}
              download={resource.file.originalName || resource.title}
            >
              Download {resource.file.originalName || "file"} ↓
            </a>
          )}
          {fileUrl && resource.type === "image" && (
            <img src={fileUrl} alt={resource.title} />
          )}
          {fileUrl && resource.type === "pdf" && (
            <iframe title={resource.title} src={fileUrl} />
          )}
          <button onClick={() => onViewed(resource._id)} disabled={busy}>
            Mark as viewed
          </button>
        </div>
      )}
    </article>
  );
}
