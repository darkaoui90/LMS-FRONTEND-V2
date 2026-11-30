# EduLearn LMS V2

A small React SPA for visitors, learners, trainers, and admins. It uses React Router, Context API, `useEffect`, a `useFetch` hook, and native `fetch`.

## Run locally

Start MongoDB and the V2 backend first. Then run:

```powershell
npm install
npm run dev -- --port 5174 --strictPort
```

Open `http://localhost:5174`. The frontend forwards `/api` requests to the V2 backend at `http://localhost:3002`. No local API URL setting is needed. If you deploy the frontend separately, set `VITE_API_URL` to the deployed backend origin before building, and allow the frontend origin in backend CORS settings.

## Pages

| URL                                   | Who can use it   | Purpose                                                     |
| ------------------------------------- | ---------------- | ----------------------------------------------------------- |
| `/`, `/courses`, `/courses/:courseId` | Everyone         | Home, searchable catalog, course details and public outline |
| `/login`                              | Visitors         | Sign in                                                     |
| `/dashboard`                          | Learner          | Enrolled courses and progress                               |
| `/learn/:courseId/modules/:moduleId`  | Enrolled learner | Resources and sequential module completion                  |
| `/trainer/courses`                    | Trainer, admin   | Own courses, status filter, create/edit/publish             |
| `/trainer/courses/:courseId/builder`  | Trainer, admin   | Module order, resources, file upload                        |
| `/trainer/courses/:courseId/learners` | Trainer, admin   | Learner progress                                            |
| `/admin`                              | Admin            | Admin home and learner creation                             |

The token is kept in local storage. On reload, `AuthProvider` verifies it with `GET /api/profiles/me` before showing protected pages. A 401/403 clears the session. Requests in `useFetch` use `AbortController` so old responses do not overwrite a new page.

## API contract used here

The actual backend paths differ from example paths in the brief:

- Session: `POST /api/auth/login`, `GET /api/profiles/me`.
- Catalog: `GET /api/courses` with `keyword`, `category`, `level`, and `sort` (`-createdAt`, `createdAt`, `popular`); `GET /api/courses/:id`; `GET /api/courses/:courseId/outline`.
- Enrollment: `GET /api/enrollments/me`, `POST /api/enrollments/courses/:courseId/enroll` (409 for an active duplicate).
- Learner: `GET /api/progress/courses/:courseId`, `GET /api/modules/:moduleId/resources`, `GET /api/progress/resources/:resourceId/view`, `POST /api/progress/resources/:resourceId/complete`, `POST /api/progress/modules/:moduleId/complete`, and authenticated `GET /api/progress/resources/:resourceId/file`.
- Trainer: `GET /api/trainer/Courses`, `GET /api/trainer/courses/:courseId/modules`, course create/edit/status routes, module create/update/publish routes, `POST /api/resources/modules/:moduleId` with `FormData`, `PATCH /api/resources/:resourceId/published`, and `GET /api/trainer/courses/:courseId/learners`.

The backend returns module statuses `accessible`, `in progress`, `done`, and `locked`. The player uses these statuses, blocks clicks on locked modules, and refreshes progress after each learner action. A module may also require a quiz in the backend; that endpoint's error is shown to the learner, but quiz taking is outside this brief's V2 UI.

## Check the project

```powershell
npm test
npm run lint
npm run build
```

The frontend tests cover catalog search, guest and role redirects, enrollment and unlock flow, trainer module ordering, and multipart upload. The backend suite includes an API flow for upload, enrollment, duplicate prevention, lock enforcement, file download, and progression.
