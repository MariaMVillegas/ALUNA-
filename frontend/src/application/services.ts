import { http, uploadStoryAudio } from "../infrastructure/http";
import type { User, Role, Row, PublicPost } from "../domain/models";
export let currentUser: User | null = null;
export const authService = {
  async me(options: { allowAnonymous?: boolean } = {}) {
    currentUser = await http<User>(
      "/auth/me",
      "GET",
      undefined,
      { suppressUnauthorized: options.allowAnonymous },
    );
    return currentUser;
  },
  async login(input: unknown) {
    currentUser = await http<User>("/auth/login", "POST", input);
    return currentUser;
  },
  async register(input: unknown) {
    const value = await http<User | { pending: true }>(
      "/auth/register",
      "POST",
      input,
    );
    if ("role" in value) currentUser = value;
    return value;
  },
  async logout() {
    await http("/auth/logout", "POST");
    currentUser = null;
  },
  async profile(input: unknown) {
    currentUser = await http<User>("/auth/me", "PATCH", input);
    window.dispatchEvent(new Event("aluna:profile"));
    return currentUser;
  },
  password: (input: unknown) => http("/auth/password", "PUT", input),
  recover: (email: string) => http("/auth/recover", "POST", { email }),
  reset: (token: string, password: string) =>
    http("/auth/reset", "POST", { token, password }),
};
export const accountService = {
  list: (role: Role) => http<User[]>("/users?role=" + role),
  create: (d: unknown) => http("/users", "POST", d),
  update: (id: string, d: unknown) => http("/users/" + id, "PATCH", d),
  remove: (id: string) => http("/users/" + id, "DELETE"),
};
// Este catálogo fija las rutas; la presentación usa operaciones de aplicación.
export const dataService = {
  uploadStoryAudio,
  dashboard: () => http<Record<string, number>>("/dashboard"),
  publicPosts: () =>
    http<PublicPost[]>("/posts/public", "GET", undefined, {
      suppressUnauthorized: true,
    }),
  list: (
    name:
      | "moods"
      | "activities"
      | "questionnaires"
      | "appointments"
      | "slots"
      | "patients"
      | "notifications"
      | "posts"
      | "content"
      | "audit",
  ) => http<Row[]>("/" + name),
  add: (
    name:
      | "moods"
      | "activities"
      | "questionnaires"
      | "appointments"
      | "slots"
      | "posts"
      | "content",
    input: unknown,
  ) => http("/" + name, "POST", input),
  appointment: (id: string, status: string) =>
    http("/appointments/" + id, "PATCH", { status }),
  notes: (id: string) => http("/appointments/" + id + "/notes"),
  saveNotes: (id: string, input: unknown) =>
    http("/appointments/" + id + "/notes", "PUT", input),
  read: (id: string) => http("/notifications/" + id, "PATCH", {}),
  like: (id: string, on: boolean) =>
    http("/posts/" + id + "/like", on ? "PUT" : "DELETE"),
  comments: (id: string) => http<Row[]>("/posts/" + id + "/comments"),
  comment: (id: string, body: string) =>
    http("/posts/" + id + "/comments", "POST", { body }),
  report: (id: string, reason: string) =>
    http("/posts/" + id + "/reports", "POST", { reason }),
  moderation: () =>
    http<{ posts: Row[]; comments: Row[]; reports: Row[] }>("/moderation"),
  moderate: (kind: string, id: string, status: string) =>
    http("/moderation", "POST", { kind, id, status }),
  content: (id: string, input: unknown) => http("/content/" + id, "PUT", input),
  favorite: (id: string, on: boolean) =>
    http("/content/" + id + "/favorite", on ? "PUT" : "DELETE"),
};
