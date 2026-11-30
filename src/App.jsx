import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./hooks/useAuth";
import { Loading } from "./components/Ui";
import { Home, Catalog, CourseDetail, Login } from "./pages/PublicPages";
import { Dashboard, Player } from "./pages/LearnerPages";
import {
  TrainerCourses,
  Builder,
  TrainerLearners,
  Admin,
} from "./pages/TrainerPages";
import "./App.css";

function Shell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">
          <span className="brand-mark">E</span>
          <span>
            <strong>EduLearn</strong>
            <small>Learn something new, every day.</small>
          </span>
        </Link>
        <nav className="main-nav" aria-label="Main navigation">
          <NavLink to="/courses">Explore courses</NavLink>
          {user?.role === "learner" && (
            <NavLink to="/dashboard">My learning</NavLink>
          )}
          {["trainer", "admin"].includes(user?.role) && (
            <NavLink to="/trainer/courses">Trainer studio</NavLink>
          )}
          {user?.role === "admin" && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        <div className="top-actions">
          {user ? (
            <>
              <span className="user-avatar">{user.name?.charAt(0)}</span>
              <span className="user-label">
                <strong>{user.name}</strong>
                <small>{user.role}</small>
              </span>
              <button
                className="outline-button"
                onClick={() => {
                  logout();
                  navigate("/");
                }}
              >
                Log out
              </button>
            </>
          ) : (
            <Link className="button-link" to="/login">
              Sign in
            </Link>
          )}
        </div>
      </header>
      <main className="page-content">
        <Outlet />
      </main>
      <footer className="site-footer">
        EduLearn <span>Learn at your pace. Grow with every step.</span>
      </footer>
    </div>
  );
}

function Guard({ roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!roles.includes(user.role))
    return <Navigate to="/unauthorized" replace />;
  return <Outlet />;
}

function SimplePage({ title, text }) {
  return (
    <div className="empty-detail">
      <h1>{title}</h1>
      <p>{text}</p>
      <Link className="button-link" to="/courses">
        Explore courses
      </Link>
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route path="/" element={<Home />} />
        <Route path="/courses" element={<Catalog />} />
        <Route path="/courses/:courseId" element={<CourseDetail />} />
        <Route path="/login" element={<Login />} />
        <Route
          path="/unauthorized"
          element={
            <SimplePage
              title="403 · Access denied"
              text="You do not have permission to view this page."
            />
          }
        />
        <Route element={<Guard roles={["learner"]} />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/learn/:courseId" element={<Player />} />
          <Route
            path="/learn/:courseId/modules/:moduleId"
            element={<Player />}
          />
        </Route>
        <Route element={<Guard roles={["trainer", "admin"]} />}>
          <Route path="/trainer/courses" element={<TrainerCourses />} />
          <Route
            path="/trainer/courses/:courseId/builder"
            element={<Builder />}
          />
          <Route
            path="/trainer/courses/:courseId/learners"
            element={<TrainerLearners />}
          />
        </Route>
        <Route element={<Guard roles={["admin"]} />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route
          path="*"
          element={
            <SimplePage
              title="404 · Page not found"
              text="That page does not exist."
            />
          }
        />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
