import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

const firstCourse = {
  _id: "course1",
  title: "React Basics",
  description: "Learn React step by step",
  category: "Programming",
  level: "beginner",
  estimatedDuration: 60,
  objectives: ["Build components"],
  status: "published",
};
const secondCourse = {
  _id: "course2",
  title: "Design Basics",
  description: "Learn visual design",
  category: "Design",
  level: "beginner",
  estimatedDuration: 45,
  objectives: ["Use color"],
  status: "published",
};
const firstModule = {
  _id: "module1",
  id: "module1",
  title: "Getting started",
  description: "First lesson",
  position: 1,
  estimatedDuration: 10,
  status: "published",
};
const secondModule = {
  _id: "module2",
  id: "module2",
  title: "Next steps",
  description: "Second lesson",
  position: 2,
  estimatedDuration: 10,
  status: "published",
};
const resource = {
  _id: "resource1",
  title: "Introduction",
  type: "article",
  content: "Welcome to React",
  position: 1,
  status: "published",
};

function reply(data, status = 200) {
  return new Response(JSON.stringify({ data }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

beforeEach(() => {
  const values = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key) => values.get(key) || null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    clear: () => values.clear(),
  });
  window.history.pushState({}, "", "/");
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("V2 pages", () => {
  it("shows a retry when courses cannot load", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockImplementation(async () => reply({ courses: [firstCourse] }));
    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/courses");
    render(<App />);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByText("0 courses found")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("React Basics")).toBeTruthy();
  });

  it("loads the public catalog and searches through the API", async () => {
    const fetchMock = vi.fn(async (url) => {
      const query = new URL(url, window.location.origin).searchParams;
      const courses = query.get("keyword")
        ? [firstCourse]
        : [firstCourse, secondCourse];
      return reply({ courses });
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/courses");
    render(<App />);
    expect(await screen.findByText("React Basics")).toBeTruthy();
    expect(screen.getByText("Design Basics")).toBeTruthy();
    await userEvent.type(
      screen.getByRole("textbox", { name: "Search courses" }),
      "React",
    );
    await waitFor(() =>
      expect(window.location.search).toContain("keyword=React"),
    );
    await waitFor(() => expect(screen.queryByText("Design Basics")).toBeNull());
    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).includes("keyword=React"),
      ),
    ).toBe(true);
  });

  it("redirects a guest from the dashboard to login", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => reply({ courses: [] })),
    );
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(
      await screen.findByRole("heading", { name: "Sign in" }),
    ).toBeTruthy();
    expect(window.location.pathname).toBe("/login");
  });

  it("signs in and keeps the token for a later page reload", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const path = new URL(url, window.location.origin).pathname;
        if (path === "/api/auth/login")
          return new Response(
            JSON.stringify({
              token: "new-token",
              data: { user: { id: "learner1", name: "Lee", role: "learner" } },
            }),
            { status: 200 },
          );
        if (path === "/api/profiles/me")
          return reply({
            user: { id: "learner1", name: "Lee", role: "learner" },
          });
        if (path === "/api/enrollments/me") return reply({ enrollments: [] });
        throw new Error(`Unexpected request: ${path}`);
      }),
    );
    window.history.pushState({}, "", "/login");
    render(<App />);
    await userEvent.type(
      screen.getByRole("textbox", { name: "Email" }),
      "lee@example.com",
    );
    await userEvent.type(screen.getByLabelText("Password"), "secret123");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() => expect(window.location.pathname).toBe("/dashboard"));
    expect(localStorage.getItem("edulearn_token")).toBe("new-token");
  });

  it("restores the session and refuses a trainer the learner dashboard", async () => {
    localStorage.setItem("edulearn_token", "trainer-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        reply({ user: { id: "trainer1", name: "Taylor", role: "trainer" } }),
      ),
    );
    window.history.pushState({}, "", "/dashboard");
    render(<App />);
    expect(await screen.findByText("403 · Access denied")).toBeTruthy();
    expect(window.location.pathname).toBe("/unauthorized");
  });

  it("redirects an unenrolled learner away from the course player", async () => {
    localStorage.setItem("edulearn_token", "learner-token");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url) => {
        const path = new URL(url, window.location.origin).pathname;
        if (path === "/api/profiles/me")
          return reply({
            user: { id: "learner1", name: "Lee", role: "learner" },
          });
        if (path === "/api/enrollments/me") return reply({ enrollments: [] });
        if (path === "/api/courses/course1")
          return reply({ course: firstCourse });
        if (
          path === "/api/courses/course1/outline" ||
          path === "/api/courses/course1/modules"
        )
          return reply({ modules: [firstModule] });
        if (path === "/api/progress/courses/course1") return reply({}, 403);
        throw new Error(`Unexpected request: ${path}`);
      }),
    );
    window.history.pushState({}, "", "/learn/course1");
    render(<App />);
    await waitFor(() =>
      expect(window.location.pathname).toBe("/courses/course1"),
    );
    expect(
      await screen.findByRole("heading", { name: "React Basics" }),
    ).toBeTruthy();
  });

  it("enrolls a learner and unlocks the next module after completion", async () => {
    localStorage.setItem("edulearn_token", "learner-token");
    let enrolled = false;
    let completed = false;
    const fetchMock = vi.fn(async (url, options = {}) => {
      const path = new URL(url, window.location.origin).pathname;
      if (path === "/api/profiles/me")
        return reply({
          user: { id: "learner1", name: "Lee", role: "learner" },
        });
      if (path === "/api/courses/course1")
        return reply({ course: firstCourse });
      if (path === "/api/courses/course1/outline")
        return reply({ modules: [firstModule, secondModule] });
      if (path === "/api/courses/course1/modules")
        return reply({ modules: [firstModule, secondModule] });
      if (path === "/api/enrollments/me")
        return reply({
          enrollments: enrolled
            ? [{ _id: "enrollment1", course: firstCourse, status: "active" }]
            : [],
        });
      if (path.endsWith("/enroll")) {
        enrolled = true;
        return reply({ enrollment: {} }, 201);
      }
      if (path === "/api/progress/courses/course1")
        return reply({
          percent: completed ? 50 : 0,
          modules: [
            {
              id: "module1",
              title: "Getting started",
              position: 1,
              status: completed ? "done" : "accessible",
            },
            {
              id: "module2",
              title: "Next steps",
              position: 2,
              status: completed ? "accessible" : "locked",
            },
          ],
        });
      if (path === "/api/modules/module1/resources")
        return reply({ resources: [resource] });
      if (path === "/api/modules/module2/resources")
        return reply({ resources: [] });
      if (path === "/api/progress/resources/resource1/view")
        return reply({ resource });
      if (path === "/api/progress/resources/resource1/complete")
        return reply({ progress: {} });
      if (path === "/api/progress/modules/module1/complete") {
        completed = true;
        return reply({ progress: { percent: 50 } });
      }
      throw new Error(`Unexpected request: ${path} ${options.method}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/courses/course1");
    render(<App />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Enroll for free" }),
    );
    expect(
      await screen.findByRole("heading", { name: "React Basics" }),
    ).toBeTruthy();
    const locked = await screen.findByRole("button", { name: /Next steps/i });
    expect(locked.disabled).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Open" }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Mark as viewed" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Mark module complete" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Next steps/i }).disabled).toBe(
        false,
      ),
    );
    expect(screen.getByText("50% complete")).toBeTruthy();
  });

  it("creates a trainer module and uploads a resource with FormData", async () => {
    localStorage.setItem("edulearn_token", "trainer-token");
    let modules = [];
    let uploadedBody;
    const fetchMock = vi.fn(async (url, options = {}) => {
      const path = new URL(url, window.location.origin).pathname;
      if (path === "/api/profiles/me")
        return reply({
          user: { id: "trainer1", name: "Taylor", role: "trainer" },
        });
      if (path === "/api/trainer/Courses")
        return reply({ courses: [firstCourse] });
      if (path === "/api/trainer/courses/course1/modules")
        return reply({ modules });
      if (path === "/api/modules/courses/course1") {
        modules = [{ ...firstModule, status: "draft" }];
        return reply({ module: modules[0] }, 201);
      }
      if (path === "/api/modules/module1/resources")
        return reply({ resources: [] });
      if (path === "/api/resources/modules/module1") {
        uploadedBody = options.body;
        expect(options.headers["Content-Type"]).toBeUndefined();
        return reply({ resource: {} }, 201);
      }
      throw new Error(`Unexpected request: ${path}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.pushState({}, "", "/trainer/courses/course1/builder");
    render(<App />);
    await userEvent.type(
      await screen.findByRole("textbox", { name: "Title" }),
      "Getting started",
    );
    await userEvent.type(
      screen.getByRole("textbox", { name: "Description" }),
      "First lesson",
    );
    await userEvent.click(screen.getByRole("button", { name: "Add module" }));
    expect(await screen.findByText("Getting started")).toBeTruthy();
    await userEvent.click(
      screen.getByRole("button", { name: "+ Add resource" }),
    );
    await userEvent.type(
      screen.getAllByRole("textbox", { name: "Title" })[0],
      "Handout",
    );
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Type" }),
      "pdf",
    );
    const file = new File(["pdf contents"], "handout.pdf", {
      type: "application/pdf",
    });
    await userEvent.upload(screen.getByLabelText("File"), file);
    expect(screen.getByLabelText("File").files.length).toBe(1);
    const form = screen
      .getByRole("button", { name: "Save resource" })
      .closest("form");
    fireEvent.submit(form);
    await waitFor(() => expect(uploadedBody).toBeInstanceOf(FormData));
    expect(uploadedBody.get("file").name).toBe("handout.pdf");
  });

  it("creates and publishes a trainer course", async () => {
    localStorage.setItem("edulearn_token", "trainer-token");
    let courses = [];
    let createdBody;
    let published = false;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, options = {}) => {
        const path = new URL(url, window.location.origin).pathname;
        if (path === "/api/profiles/me")
          return reply({
            user: { id: "trainer1", name: "Taylor", role: "trainer" },
          });
        if (path === "/api/trainer/Courses") return reply({ courses });
        if (path === "/api/courses" && options.method === "POST") {
          createdBody = JSON.parse(options.body);
          courses = [{ ...firstCourse, ...createdBody, status: "draft" }];
          return reply({ course: courses[0] }, 201);
        }
        if (path === "/api/courses/course1/publish") {
          published = true;
          courses = [{ ...courses[0], status: "published" }];
          return reply({ course: courses[0] });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    );
    window.history.pushState({}, "", "/trainer/courses");
    render(<App />);
    await userEvent.click(
      await screen.findByRole("button", { name: "+ New course" }),
    );
    await userEvent.type(screen.getByLabelText("Title"), "React Basics");
    await userEvent.type(
      screen.getByLabelText("Description"),
      "Learn React step by step",
    );
    await userEvent.type(
      screen.getByLabelText("Objectives (one per line)"),
      "Build components",
    );
    await userEvent.type(
      screen.getByLabelText("Prerequisites (one per line, optional)"),
      "Basic JavaScript",
    );
    await userEvent.type(screen.getByLabelText("Category"), "Programming");
    await userEvent.type(
      screen.getByLabelText("Estimated duration (minutes)"),
      "60",
    );
    await userEvent.click(screen.getByRole("button", { name: "Save course" }));
    await waitFor(() =>
      expect(createdBody?.prerequisites).toEqual(["Basic JavaScript"]),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Publish" }),
    );
    await waitFor(() => expect(published).toBe(true));
  });

  it("moves trainer modules with the update API", async () => {
    localStorage.setItem("edulearn_token", "trainer-token");
    const modules = [
      { ...firstModule, status: "draft" },
      { ...secondModule, status: "draft" },
    ];
    const updates = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url, options = {}) => {
        const path = new URL(url, window.location.origin).pathname;
        if (path === "/api/profiles/me")
          return reply({
            user: { id: "trainer1", name: "Taylor", role: "trainer" },
          });
        if (path === "/api/trainer/Courses")
          return reply({ courses: [firstCourse] });
        if (path === "/api/trainer/courses/course1/modules")
          return reply({
            modules: [...modules].sort((a, b) => a.position - b.position),
          });
        if (path.endsWith("/resources")) return reply({ resources: [] });
        if (options.method === "PUT" && path.startsWith("/api/modules/")) {
          const module = modules.find((item) => path.endsWith(item._id));
          const position = JSON.parse(options.body).position;
          module.position = position;
          updates.push([module._id, position]);
          return reply({ module });
        }
        throw new Error(`Unexpected request: ${path}`);
      }),
    );
    window.history.pushState({}, "", "/trainer/courses/course1/builder");
    render(<App />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Move Next steps up" }),
    );
    await waitFor(() =>
      expect(updates).toEqual([
        ["module2", 1],
        ["module1", 2],
      ]),
    );
  });
});
