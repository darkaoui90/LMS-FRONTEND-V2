import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { api } from "../services/api";
import CourseForm from "../components/CourseForm";
import UserManagement from "../components/UserManagement";
import { ErrorMessage, Heading, Loading } from "../components/Ui";

export function TrainerCourses() {
  const { token } = useAuth();
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error } = useFetch("/trainer/Courses", token, refresh);
  const [filter, setFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const courses = (data?.courses || []).filter(
    (item) => filter === "all" || item.status === filter,
  );
  async function save(id, fields) {
    await api(id ? `/courses/${id}` : "/courses", {
      token,
      method: id ? "PATCH" : "POST",
      body: fields,
    });
    setEditing(null);
    setRefresh((count) => count + 1);
    setMessage("Course saved.");
  }
  async function change(id, action) {
    setActionError("");
    try {
      await api(`/courses/${id}/${action}`, { token, method: "PATCH" });
      setRefresh((count) => count + 1);
      setMessage("Course updated.");
    } catch (problem) {
      setActionError(problem.message);
    }
  }
  return (
    <>
      <div className="section-heading">
        <Heading
          label="TRAINER STUDIO"
          title="My courses"
          text="Create courses and build engaging lessons."
        />
        <button onClick={() => setEditing("new")}>+ New course</button>
      </div>
      <div className="filter-tabs">
        {["all", "draft", "published", "archived"].map((item) => (
          <button
            key={item}
            className={filter === item ? "active" : ""}
            onClick={() => setFilter(item)}
          >
            {item}
          </button>
        ))}
      </div>
      <ErrorMessage>{error || actionError}</ErrorMessage>
      {message && <p className="notice">{message}</p>}
      {editing && (
        <CourseForm
          key={editing}
          course={
            editing === "new"
              ? null
              : data?.courses?.find((item) => item._id === editing)
          }
          onSave={save}
          onCancel={() => setEditing(null)}
        />
      )}
      {loading ? (
        <Loading />
      ) : courses.length ? (
        <div className="trainer-grid">
          {courses.map((course) => (
            <article className="trainer-card" key={course._id}>
              <div className="trainer-card-top">
                <span className="pill">{course.category}</span>
                <span className={`status-badge ${course.status}`}>
                  {course.status}
                </span>
              </div>
              <h3>{course.title}</h3>
              <p className="muted">{course.description}</p>
              <div className="trainer-actions">
                <Link to={`/trainer/courses/${course._id}/builder`}>
                  Build course →
                </Link>
                <Link to={`/trainer/courses/${course._id}/learners`}>
                  Learners
                </Link>
                <button
                  className="text-button"
                  onClick={() => setEditing(course._id)}
                >
                  Edit
                </button>
                {course.status === "draft" && (
                  <button
                    className="text-button"
                    onClick={() => change(course._id, "publish")}
                  >
                    Publish
                  </button>
                )}
                {course.status === "published" && (
                  <button
                    className="text-button"
                    onClick={() => change(course._id, "unpublish")}
                  >
                    Unpublish
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="empty-detail">No courses here yet.</div>
      )}
    </>
  );
}

export function Builder() {
  const { courseId } = useParams();
  const { token } = useAuth();
  const [refresh, setRefresh] = useState(0);
  const { data, loading, error } = useFetch(
    `/trainer/courses/${courseId}/modules`,
    token,
    refresh,
  );
  const courses = useFetch("/trainer/Courses", token);
  const course = courses.data?.courses?.find((item) => item._id === courseId);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("15");
  const [position, setPosition] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  async function addModule(event) {
    event.preventDefault();
    setBusy(true);
    setActionError("");
    try {
      await api(`/modules/courses/${courseId}`, {
        token,
        method: "POST",
        body: {
          title,
          description,
          estimatedDuration: Number(duration),
          position: Number(position || (data?.modules?.length || 0) + 1),
        },
      });
      setTitle("");
      setDescription("");
      setPosition("");
      setRefresh((count) => count + 1);
      setMessage("Module added.");
    } catch (problem) {
      setActionError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  async function moveModule(index, direction) {
    const modules = data?.modules || [];
    const next = modules[index + direction];
    if (!next) return;
    setActionError("");
    try {
      await api(`/modules/${modules[index]._id}`, {
        token,
        method: "PUT",
        body: { position: next.position },
      });
      await api(`/modules/${next._id}`, {
        token,
        method: "PUT",
        body: { position: modules[index].position },
      });
      setRefresh((count) => count + 1);
    } catch (problem) {
      setActionError(problem.message);
    }
  }
  return (
    <>
      <Link className="back-link" to="/trainer/courses">
        ← My courses
      </Link>
      <Heading
        label="COURSE BUILDER"
        title={course?.title || "Build your course"}
        text="Add modules in order, then publish their resources."
      />
      <ErrorMessage>{error || actionError}</ErrorMessage>
      {message && <p className="notice">{message}</p>}
      <div className="builder-layout">
        <section>
          <h2>Modules</h2>
          {loading ? (
            <Loading />
          ) : (
            (data?.modules || []).map((module, index, modules) => (
              <BuilderModule
                key={module._id}
                module={module}
                token={token}
                onChange={() => setRefresh((count) => count + 1)}
                onMoveUp={index > 0 ? () => moveModule(index, -1) : null}
                onMoveDown={
                  index < modules.length - 1 ? () => moveModule(index, 1) : null
                }
              />
            ))
          )}
        </section>
        <form className="white-panel builder-form" onSubmit={addModule}>
          <p className="eyebrow">NEW MODULE</p>
          <h2>Add a module</h2>
          <label>
            Title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </label>
          <label>
            Description
            <textarea
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              required
            />
          </label>
          <label>
            Position
            <input
              type="number"
              min="1"
              placeholder={String((data?.modules?.length || 0) + 1)}
              value={position}
              onChange={(event) => setPosition(event.target.value)}
            />
          </label>
          <label>
            Duration in minutes
            <input
              type="number"
              min="1"
              value={duration}
              onChange={(event) => setDuration(event.target.value)}
              required
            />
          </label>
          <button disabled={busy}>{busy ? "Adding..." : "Add module"}</button>
        </form>
      </div>
    </>
  );
}

function BuilderModule({ module, token, onChange, onMoveUp, onMoveDown }) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [type, setType] = useState("article");
  const [content, setContent] = useState("");
  const [file, setFile] = useState(null);
  const [position, setPosition] = useState("");
  const [message, setMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [resourceRefresh, setResourceRefresh] = useState(0);
  const resources = useFetch(
    `/modules/${module._id}/resources`,
    token,
    resourceRefresh,
  );
  async function publishModule() {
    setActionError("");
    try {
      await api(`/modules/${module._id}/publish`, { token, method: "PATCH" });
      onChange();
    } catch (problem) {
      setActionError(problem.message);
    }
  }
  async function publishResource(id) {
    setActionError("");
    try {
      await api(`/resources/${id}/published`, { token, method: "PATCH" });
      setResourceRefresh((count) => count + 1);
    } catch (problem) {
      setActionError(problem.message);
    }
  }
  async function addResource(event) {
    event.preventDefault();
    setBusy(true);
    setActionError("");
    try {
      const form = new FormData();
      form.append("title", title);
      form.append("type", type);
      form.append(
        "position",
        position || String((resources.data?.resources?.length || 0) + 1),
      );
      if (type === "article") form.append("content", content);
      else if (type === "link" || type === "video") form.append("url", content);
      else if (file) form.append("file", file);
      await api(`/resources/modules/${module._id}`, {
        token,
        method: "POST",
        body: form,
      });
      setTitle("");
      setContent("");
      setFile(null);
      setShowForm(false);
      setResourceRefresh((count) => count + 1);
      setMessage("Resource added. Publish it when ready.");
    } catch (problem) {
      setActionError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="white-panel builder-module">
      <div className="section-heading">
        <div>
          <span className="pill">Module {module.position}</span>
          <h3>{module.title}</h3>
          <p className="muted">{module.description}</p>
        </div>
        <span className={`status-badge ${module.status}`}>{module.status}</span>
      </div>
      <div className="button-row">
        <button
          className="outline-button"
          disabled={!onMoveUp}
          onClick={onMoveUp}
          aria-label={`Move ${module.title} up`}
        >
          ↑
        </button>
        <button
          className="outline-button"
          disabled={!onMoveDown}
          onClick={onMoveDown}
          aria-label={`Move ${module.title} down`}
        >
          ↓
        </button>
      </div>
      <ErrorMessage>{resources.error || actionError}</ErrorMessage>
      {message && <p className="notice">{message}</p>}
      {resources.loading ? (
        <Loading />
      ) : (
        (resources.data?.resources || []).map((resource) => (
          <div className="builder-resource" key={resource._id}>
            <span>
              {resource.title}{" "}
              <small>
                · {resource.type} · {resource.status}
              </small>
            </span>
            {resource.status === "draft" && (
              <button
                className="text-button"
                onClick={() => publishResource(resource._id)}
              >
                Publish
              </button>
            )}
          </div>
        ))
      )}
      <div className="button-row">
        <button
          className="outline-button"
          onClick={() => setShowForm(!showForm)}
        >
          + Add resource
        </button>
        {module.status === "draft" && (
          <button className="outline-button" onClick={publishModule}>
            Publish module
          </button>
        )}
      </div>
      {showForm && (
        <form className="resource-form" onSubmit={addResource}>
          <label>
            Title
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </label>
          <label>
            Type
            <select
              value={type}
              onChange={(event) => setType(event.target.value)}
            >
              <option value="article">Article</option>
              <option value="link">Link</option>
              <option value="video">Video</option>
              <option value="pdf">PDF</option>
              <option value="image">Image</option>
            </select>
          </label>
          {["pdf", "image"].includes(type) ? (
            <label>
              File
              <input
                type="file"
                accept={type === "pdf" ? ".pdf,application/pdf" : "image/*"}
                onChange={(event) => setFile(event.target.files[0])}
                required
              />
            </label>
          ) : (
            <label>
              {type === "article" ? "Content" : "URL"}
              <textarea
                value={content}
                onChange={(event) => setContent(event.target.value)}
                required
              />
            </label>
          )}
          <label>
            Position
            <input
              type="number"
              min="1"
              placeholder={String((resources.data?.resources?.length || 0) + 1)}
              value={position}
              onChange={(event) => setPosition(event.target.value)}
            />
          </label>
          <button disabled={busy}>
            {busy ? "Uploading..." : "Save resource"}
          </button>
        </form>
      )}
    </article>
  );
}

export function TrainerLearners() {
  const { courseId } = useParams();
  const { token } = useAuth();
  const { data, loading, error } = useFetch(
    `/trainer/courses/${courseId}/learners`,
    token,
  );
  return (
    <>
      <Link className="back-link" to="/trainer/courses">
        ← My courses
      </Link>
      <Heading
        label="LEARNER PROGRESS"
        title="Enrolled learners"
        text="See how your learners are doing."
      />
      <ErrorMessage>{error}</ErrorMessage>
      {loading ? (
        <Loading />
      ) : data?.learners?.length ? (
        <div className="white-panel learner-table">
          {data.learners.map((item) => (
            <div className="learner-row" key={item._id}>
              <div>
                <strong>{item.learner?.name || "Learner"}</strong>
                <small>{item.learner?.email}</small>
              </div>
              <span>{item.status}</span>
              <span>{item.progressPercent ?? 0}% complete</span>
              <small>
                {new Date(
                  item.enrolledAt || item.createdAt,
                ).toLocaleDateString()}
              </small>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-detail">No learners enrolled yet.</div>
      )}
    </>
  );
}

export function Admin() {
  const { user, token, logout } = useAuth();
  return (
    <>
      <Heading
        label="ADMIN"
        title={`Welcome, ${user.name}`}
        text="Manage the platform and learner accounts."
      />
      <div className="card-grid">
        <Link className="info-card" to="/trainer/courses">
          <h3>Courses</h3>
          <p>Manage courses and learning content →</p>
        </Link>
        <div className="info-card">
          <h3>Users</h3>
          <p>Create a learner account below.</p>
        </div>
      </div>
      <UserManagement token={token} onUnauthorized={logout} />
    </>
  );
}
