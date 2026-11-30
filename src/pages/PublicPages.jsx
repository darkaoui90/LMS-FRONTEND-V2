import { useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { useFetch } from "../hooks/useFetch";
import { api } from "../services/api";
import { ErrorMessage, Heading, Loading } from "../components/Ui";

function CourseTile({ course }) {
  return (
    <Link className="catalog-card" to={`/courses/${course._id}`}>
      <div className="catalog-art">
        <span>{course.category?.slice(0, 1).toUpperCase() || "E"}</span>
      </div>
      <div className="catalog-body">
        <span className="pill">{course.category}</span>
        <span className="muted">{course.level}</span>
        <h3>{course.title}</h3>
        <p>{course.description}</p>
        <div className="catalog-bottom">
          <span>{course.estimatedDuration} min</span>
          <strong>View course →</strong>
        </div>
      </div>
    </Link>
  );
}

export function Home() {
  const [retry, setRetry] = useState(0);
  const { data, loading, error } = useFetch(
    "/courses?sort=-createdAt",
    undefined,
    retry,
  );
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">WELCOME TO EDULEARN</p>
          <h1>Discover what you can do next.</h1>
          <p>
            Practical courses, clear lessons, and progress you can see. Your
            next skill starts here.
          </p>
          <Link className="button-link light" to="/courses">
            Explore courses →
          </Link>
        </div>
        <div className="hero-art" aria-hidden="true">
          <span>✦</span>
          <div className="hero-book">
            E<small>● ● ●</small>
          </div>
          <small>KEEP GROWING</small>
        </div>
      </section>
      <div className="section-heading">
        <div>
          <p className="eyebrow">START LEARNING</p>
          <h2>Fresh from the catalog</h2>
        </div>
        <Link to="/courses">View all courses →</Link>
      </div>
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="catalog-message">
          <ErrorMessage>{error}</ErrorMessage>
          <button onClick={() => setRetry((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : data?.courses?.length ? (
        <div className="catalog-grid">
          {data.courses.slice(0, 3).map((course) => (
            <CourseTile key={course._id} course={course} />
          ))}
        </div>
      ) : (
        <div className="catalog-message">No courses available yet.</div>
      )}
    </>
  );
}

export function Catalog() {
  const [params, setParams] = useSearchParams();
  const [retry, setRetry] = useState(0);
  const { data, loading, error } = useFetch(
    `/courses?${params.toString()}`,
    undefined,
    retry,
  );
  const allCourses = useFetch("/courses", undefined, retry);
  const courses = data?.courses || [];
  const categories = [
    ...new Set(
      (allCourses.data?.courses || []).map((course) => course.category),
    ),
  ];
  function change(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next);
  }
  return (
    <>
      <Heading
        label="COURSE CATALOG"
        title="Find your next course"
        text="Choose a topic, explore the program, and begin when you are ready."
      />
      <div className="catalog-filters">
        <input
          aria-label="Search courses"
          placeholder="Search courses..."
          value={params.get("keyword") || ""}
          onChange={(event) => change("keyword", event.target.value)}
        />
        <select
          aria-label="Category"
          value={params.get("category") || ""}
          onChange={(event) => change("category", event.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <select
          aria-label="Level"
          value={params.get("level") || ""}
          onChange={(event) => change("level", event.target.value)}
        >
          <option value="">All levels</option>
          <option value="beginner">Beginner</option>
          <option value="intermediate">Intermediate</option>
          <option value="advanced">Advanced</option>
        </select>
        <select
          aria-label="Sort"
          value={params.get("sort") || "-createdAt"}
          onChange={(event) => change("sort", event.target.value)}
        >
          <option value="-createdAt">Newest first</option>
          <option value="createdAt">Oldest first</option>
          <option value="popular">Most popular</option>
        </select>
      </div>
      {loading ? (
        <Loading />
      ) : error ? (
        <div className="catalog-message">
          <ErrorMessage>{error}</ErrorMessage>
          <button onClick={() => setRetry((value) => value + 1)}>
            Try again
          </button>
        </div>
      ) : (
        <>
          <p className="muted">{courses.length} courses found</p>
          <div className="catalog-grid">
            {courses.map((course) => (
              <CourseTile key={course._id} course={course} />
            ))}
          </div>
          {courses.length === 0 && (
            <div className="empty-detail">No courses match your search.</div>
          )}
        </>
      )}
    </>
  );
}

export function CourseDetail() {
  const { courseId } = useParams();
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const { data, loading, error } = useFetch(`/courses/${courseId}`);
  const modules = useFetch(`/courses/${courseId}/outline`);
  const enrollments = useFetch(
    user?.role === "learner" ? "/enrollments/me" : null,
    token,
  );
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const enrolled = enrollments.data?.enrollments?.some(
    (item) => item.course?._id === courseId && item.status === "active",
  );
  async function enroll() {
    if (!user) {
      navigate("/login", {
        state: { from: { pathname: `/courses/${courseId}` } },
      });
      return;
    }
    setBusy(true);
    setActionError("");
    try {
      await api(`/enrollments/courses/${courseId}/enroll`, {
        token,
        method: "POST",
      });
      navigate(`/learn/${courseId}`);
    } catch (problem) {
      setActionError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Loading />;
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  const course = data?.course;
  return (
    <>
      <Link to="/courses" className="back-link">
        ← Back to courses
      </Link>
      <div className="detail-hero">
        <div>
          <span className="pill">
            {course.category} · {course.level}
          </span>
          <h1>{course.title}</h1>
          <p>{course.description}</p>
          <div className="detail-meta">
            <span>◷ {course.estimatedDuration} minutes</span>
            <span>◈ {modules.data?.modules?.length || 0} modules</span>
          </div>
          <ErrorMessage>{actionError || modules.error}</ErrorMessage>
          {user?.role === "learner" && enrolled ? (
            <Link className="button-link" to={`/learn/${courseId}`}>
              Continue learning →
            </Link>
          ) : ["trainer", "admin"].includes(user?.role) ? null : (
            <button
              onClick={enroll}
              disabled={
                busy || (user?.role === "learner" && enrollments.loading)
              }
            >
              {busy
                ? "Enrolling..."
                : user
                  ? "Enroll for free"
                  : "Sign in to enroll"}
            </button>
          )}
        </div>
        <div className="detail-decoration" aria-hidden="true">
          ✦
        </div>
      </div>
      <div className="detail-columns">
        <section className="white-panel">
          <p className="eyebrow">THE PROGRAM</p>
          <h2>What you will learn</h2>
          {course.objectives?.length > 0 && (
            <ul className="check-list">
              {course.objectives.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
          <h2>Prerequisites</h2>
          <p className="muted">
            {course.prerequisites?.length
              ? course.prerequisites.join(", ")
              : "No prerequisites. Everyone is welcome."}
          </p>
          <h2>Course modules</h2>
          {modules.loading ? (
            <Loading />
          ) : (
            (modules.data?.modules || []).map((module, index) => (
              <div className="module-preview" key={module._id}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <div>
                  <strong>{module.title}</strong>
                  <p>{module.description}</p>
                  {module.resources?.length > 0 && (
                    <small>
                      Resources:{" "}
                      {module.resources.map((item) => item.title).join(", ")}
                    </small>
                  )}
                </div>
                <small>{module.estimatedDuration} min</small>
              </div>
            ))
          )}
          {!modules.loading && !modules.data?.modules?.length && (
            <p className="muted">The program is coming soon.</p>
          )}
        </section>
        <aside className="white-panel course-aside">
          <p className="eyebrow">AT A GLANCE</p>
          <h3>Course details</h3>
          <p>
            <span>Trainer</span>
            <strong>{course.trainerName}</strong>
          </p>
          <p>
            <span>Level</span>
            <strong>{course.level}</strong>
          </p>
          <p>
            <span>Category</span>
            <strong>{course.category}</strong>
          </p>
          <p>
            <span>Duration</span>
            <strong>{course.estimatedDuration} min</strong>
          </p>
        </aside>
      </div>
    </>
  );
}

export function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  if (user)
    return (
      <Navigate
        to={user.role === "learner" ? "/dashboard" : "/trainer/courses"}
        replace
      />
    );
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const account = await login(email, password);
      const previousPage = location.state?.from;
      navigate(
        previousPage
          ? previousPage.pathname + (previousPage.search || "")
          : account.role === "learner"
            ? "/dashboard"
            : "/trainer/courses",
        { replace: true },
      );
    } catch (problem) {
      setError(problem.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="auth-layout">
      <div className="auth-story">
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Pick up where you left off.</h1>
        <p>Your courses and progress are waiting for you.</p>
        <div className="story-orbit">✦</div>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <h2>Sign in</h2>
        <p className="muted">Enter your EduLearn account details.</p>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        <ErrorMessage>{error}</ErrorMessage>
        <button disabled={busy}>{busy ? "Signing in..." : "Sign in"}</button>
        <p className="muted">
          New here? <Link to="/courses">Browse courses</Link>
        </p>
      </form>
    </div>
  );
}
