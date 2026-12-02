import { Router, raw } from "express";
import { auth } from "../application/auth-service.js";
import { accounts } from "../application/account-service.js";
import { appointments } from "../application/appointment-service.js";
import { wellbeing } from "../application/wellbeing-service.js";
import { community } from "../application/community-service.js";
import { saveStoryAudio } from "../infrastructure/story-audio.js";
import { ensure } from "../domain/errors.js";
import { rateLimit } from "express-rate-limit";
export const router = Router();
const cookie = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/api",
};
const send = (fn) => async (req, res) =>
  res.json({ data: (await fn(req, res)) ?? null });
const roles =
  (...allowed) =>
  (req, res, next) => {
    ensure(
      allowed.includes(req.user.role),
      403,
      "No tienes permiso para esta operación.",
    );
    next();
  };
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Demasiados intentos. Inténtalo más tarde." },
});
for (const action of ["login", "register"])
  router.post(
    "/auth/" + action,
    authLimiter,
    send(async (req, res) => {
      const result = await auth[action](req.body);
      if (result.token) {
        res.cookie("aluna_session", result.token, {
          ...cookie,
          ...(result.remember ? { maxAge: 30 * 86400000 } : {}),
        });
      }
      return result.pending ? { pending: true } : result.user;
    }),
  );
router.post(
  "/auth/recover",
  authLimiter,
  send((req) => auth.recover(req.body)),
);
router.post(
  "/auth/reset",
  authLimiter,
  send((req) => auth.reset(req.body)),
);
router.get(
  "/posts/public",
  send(() => community.publicPosts()),
);
router.post(
  "/auth/logout",
  send(async (req, res) => {
    await auth.logout(req.cookies.aluna_session);
    res.clearCookie("aluna_session", cookie);
  }),
);
router.use(async (req, res, next) => {
  req.user = await auth.current(req.cookies.aluna_session);
  ensure(req.user, 401, "Inicia sesión para continuar.");
  next();
});
router.get(
  "/auth/me",
  send((req) => req.user),
);
router.patch(
  "/auth/me",
  send((req) => auth.profile(req.user, req.body)),
);
router.put(
  "/auth/password",
  send((req) => auth.password(req.user, req.body)),
);
router.get(
  "/dashboard",
  send((req) => community.dashboard(req.user)),
);
router.get(
  "/users",
  roles("admin"),
  send((req) => accounts.list(req.query.role)),
);
router.post(
  "/users",
  roles("admin"),
  send((req) => accounts.create(req.user, req.body)),
);
router.patch(
  "/users/:id",
  roles("admin"),
  send((req) => accounts.update(req.user, req.params.id, req.body)),
);
router.delete(
  "/users/:id",
  roles("admin"),
  send((req) => accounts.update(req.user, req.params.id, {}, true)),
);
router.get(
  "/professionals",
  send(() => appointments.professionals()),
);
router.get(
  "/slots",
  send(() => appointments.slots()),
);
router.post(
  "/slots",
  roles("professional"),
  send((req) => appointments.addSlot(req.user, req.body)),
);
router.get(
  "/appointments",
  roles("student", "professional"),
  send((req) => appointments.list(req.user)),
);
router.post(
  "/appointments",
  roles("student"),
  send((req) => appointments.book(req.user, req.body)),
);
router.patch(
  "/appointments/:id",
  roles("student", "professional"),
  send((req) => appointments.change(req.user, req.params.id, req.body)),
);
router.get(
  "/patients",
  roles("professional"),
  send((req) => appointments.patients(req.user)),
);
router.get(
  "/appointments/:id/notes",
  roles("professional"),
  send((req) => appointments.notes(req.user, req.params.id)),
);
router.put(
  "/appointments/:id/notes",
  roles("professional"),
  send((req) => appointments.notes(req.user, req.params.id, req.body)),
);
for (const path of ["moods", "activities", "questionnaires"])
  router.get(
    "/" + path,
    roles("student"),
    send((req) => wellbeing[path](req.user)),
  );
router.post(
  "/moods",
  roles("student"),
  send((req) => wellbeing.addMood(req.user, req.body)),
);
router.post(
  "/activities",
  roles("student"),
  send((req) => wellbeing.complete(req.user, req.body)),
);
router.post(
  "/questionnaires",
  roles("student"),
  send((req) => wellbeing.answer(req.user, req.body)),
);
router.get(
  "/notifications",
  send((req) => wellbeing.notifications(req.user)),
);
router.patch(
  "/notifications/:id",
  send((req) => wellbeing.read(req.user, req.params.id)),
);
router.get(
  "/posts",
  send((req) => community.posts(req.user)),
);
router.post(
  "/posts",
  send((req) => community.post(req.user, req.body)),
);
router.put(
  "/posts/:id/like",
  send((req) => community.like(req.user, req.params.id)),
);
router.delete(
  "/posts/:id/like",
  send((req) => community.unlike(req.user, req.params.id)),
);
router.get(
  "/posts/:id/comments",
  send((req) => community.comments(req.user, req.params.id)),
);
router.post(
  "/posts/:id/comments",
  send((req) => community.comments(req.user, req.params.id, req.body)),
);
router.post(
  "/posts/:id/reports",
  send((req) => community.report(req.user, req.params.id, req.body)),
);
router.get(
  "/moderation",
  roles("admin"),
  send(() => community.moderation()),
);
router.post(
  "/moderation",
  roles("admin"),
  send((req) => community.moderate(req.user, req.body)),
);
router.post(
  "/content/audio",
  roles("admin", "professional"),
  raw({ type: "application/octet-stream", limit: "30mb" }),
  send(async (req) => ({ filename: await saveStoryAudio(req.body) })),
);
router.get(
  "/content",
  send((req) => community.content(req.user)),
);
router.post(
  "/content",
  roles("admin", "professional"),
  send((req) => community.saveContent(req.user, null, req.body)),
);
router.put(
  "/content/:id",
  roles("admin", "professional"),
  send((req) => community.saveContent(req.user, req.params.id, req.body)),
);
router.put(
  "/content/:id/favorite",
  send((req) => community.favorite(req.user, req.params.id, true)),
);
router.delete(
  "/content/:id/favorite",
  send((req) => community.favorite(req.user, req.params.id, false)),
);
router.get(
  "/audit",
  roles("admin"),
  send(() => community.audit()),
);
