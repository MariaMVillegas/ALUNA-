// Ejecutar solo con una base de datos de pruebas: crea datos y los conserva para inspección.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { app } from "../src/app.js";
import { pool } from "../src/infrastructure/database.js";
import { repo } from "../src/infrastructure/repository.js";
import { hashPassword, digest } from "../src/infrastructure/security.js";
if (!process.env.DB_NAME?.endsWith("_test")) {
  throw new Error(
    "Usa una base aislada cuyo nombre termine en _test para ejecutar esta prueba.",
  );
}
const server = app.listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const base = `http://127.0.0.1:${server.address().port}/api`,
  suffix = randomUUID().slice(0, 8),
  pass = "Test-Seguro-123";
let checks = 0;
async function call(path, method = "GET", body, cookie = "", expected = 200) {
  const res = await fetch(base + path, {
    method,
    headers: {
      Origin: process.env.FRONTEND_URL || "http://localhost:3003",
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  assert.equal(
    res.status,
    expected,
    `${method} ${path}: ${JSON.stringify(json)}`,
  );
  checks++;
  return {
    data: json.data,
    cookie: res.headers.get("set-cookie")?.split(";")[0],
  };
}
try {
  const admin = await repo.create("users", {
    name: "Admin pruebas",
    email: `admin-${suffix}@test.com`,
    role: "admin",
    password_hash: await hashPassword(pass),
  });
  const adminLogin = await call("/auth/login", "POST", {
      email: admin.email,
      password: pass,
    }),
    ac = adminLogin.cookie;
  await call("/users?role=student", "GET", null, "", 401);
  const student = await call("/auth/register", "POST", {
      name: "Estudiante",
      email: `student-${suffix}@test.com`,
      password: pass,
      role: "student",
      accepted: true,
    }),
    sc = student.cookie;
  await call(
    "/auth/register",
    "POST",
    {
      name: "Atacante",
      email: `bad-${suffix}@test.com`,
      password: pass,
      role: "admin",
      accepted: true,
    },
    "",
    400,
  );
  await call("/users?role=admin", "GET", null, sc, 403);
  await call(
    "/auth/login",
    "POST",
    { email: student.data.email, password: "Incorrecta-123" },
    "",
    401,
  );
  const professional = await call(
    "/users",
    "POST",
    {
      name: "Profesional",
      email: `pro-${suffix}@test.com`,
      password: pass,
      role: "professional",
    },
    ac,
  );
  const professional2 = await call(
    "/users",
    "POST",
    {
      name: "Profesional Dos",
      email: `pro2-${suffix}@test.com`,
      password: pass,
      role: "professional",
    },
    ac,
  );
  const pc = (
    await call("/auth/login", "POST", {
      email: professional.data.email,
      password: pass,
    })
  ).cookie;
  const pc2 = (
    await call("/auth/login", "POST", {
      email: professional2.data.email,
      password: pass,
    })
  ).cookie;
  const pending = await call("/auth/register", "POST", {
    name: "Pendiente",
    email: `pending-${suffix}@test.com`,
    password: pass,
    role: "professional",
    accepted: true,
  });
  assert.equal(pending.data.pending, true);
  await call(
    "/auth/login",
    "POST",
    { email: `pending-${suffix}@test.com`, password: pass },
    "",
    403,
  );
  await call("/moods", "POST", { mood: 4, note: "Prueba persistente" }, sc);
  assert.equal((await call("/moods", "GET", null, sc)).data.length, 1);
  await call("/moods", "GET", null, pc, 403);
  await call("/activities", "POST", { activity: "Tomar agua" }, sc);
  await call("/activities", "POST", { activity: "Tomar agua" }, sc, 409);
  await call(
    "/questionnaires",
    "POST",
    { answers: [0, 1, 2, 3, 0, 1, 2, 3] },
    sc,
  );
  const start = new Date(Date.now() + 86400000),
    end = new Date(start.getTime() + 3600000);
  const slot = (
    await call(
      "/slots",
      "POST",
      {
        starts_at: start.toISOString(),
        ends_at: end.toISOString(),
        modality: "Presencial",
        location: "Consultorio",
      },
      pc,
    )
  ).data;
  await call(
    "/slots",
    "POST",
    {
      starts_at: start.toISOString(),
      ends_at: end.toISOString(),
      modality: "Presencial",
    },
    pc,
    409,
  );
  // Dos solicitudes simultáneas deben producir exactamente una reserva.
  const freeSlots = await call("/slots", "GET", null, sc);
  assert.ok(freeSlots.data.length > 0);
  assert.ok(freeSlots.data.every((s) => !("location" in s)));
  const statuses = await Promise.all(
    [1, 2].map(() =>
      fetch(base + "/appointments", {
        method: "POST",
        headers: {
          Origin: process.env.FRONTEND_URL || "http://localhost:3003",
          "Content-Type": "application/json",
          Cookie: sc,
        },
        body: JSON.stringify({ slot_id: slot.id, motive: "Seguimiento" }),
      }).then((r) => r.status),
    ),
  );
  assert.deepEqual(statuses.sort(), [200, 409]);
  checks++;
  const appointment = (await call("/appointments", "GET", null, sc)).data[0];
  await call(
    `/appointments/${appointment.id}/notes`,
    "PUT",
    { notes: "Privadas", next_steps: "Seguimiento" },
    pc,
  );
  await call(`/appointments/${appointment.id}/notes`, "GET", null, sc, 403);
  await call(`/appointments/${appointment.id}/notes`, "GET", null, pc2, 404);
  await call(
    `/appointments/${appointment.id}`,
    "PATCH",
    { status: "completed" },
    sc,
    403,
  );
  await call(
    `/appointments/${appointment.id}`,
    "PATCH",
    { status: "completed" },
    pc,
    409,
  );
  assert.equal((await call("/patients", "GET", null, pc)).data.length, 1);
  const post = (
    await call(
      "/posts",
      "POST",
      { body: "Mensaje para revisión", category: "Apoyo" },
      sc,
    )
  ).data;
  assert.equal(
    (await call("/posts", "GET", null, pc)).data.some((p) => p.id === post.id),
    false,
  );
  await call(
    "/moderation",
    "POST",
    { kind: "post", id: post.id, status: "published" },
    ac,
  );
  await call("/posts/" + post.id + "/like", "PUT", null, pc);
  await call(
    "/posts/" + post.id + "/comments",
    "POST",
    { body: "Respuesta de apoyo" },
    pc,
  );
  await call(
    "/posts/" + post.id + "/reports",
    "POST",
    { reason: "Revisar texto" },
    pc,
  );
  const moderation = (await call("/moderation", "GET", null, ac)).data;
  assert.ok(moderation.comments.length);
  assert.ok(moderation.reports.length);
  const resource = (
    await call(
      "/content",
      "POST",
      {
        kind: "resource",
        title: "Organización",
        category: "Estudio",
        body: "Divide tus actividades en pasos.",
      },
      pc,
    )
  ).data;
  await call("/content/" + resource.id + "/favorite", "PUT", null, sc);
  assert.ok(
    (await call("/content", "GET", null, sc)).data.find(
      (c) => c.id === resource.id,
    ).favorite,
  );
  await call(
    "/content/" + resource.id,
    "PUT",
    { kind: "resource", title: "Nuevo", category: "Estudio", body: "Texto" },
    pc2,
    404,
  );
  await call(
    "/users/" + student.data.id,
    "PATCH",
    { name: "Nombre actualizado" },
    ac,
  );
  assert.equal(
    (await call("/auth/me", "GET", null, sc)).data.name,
    "Nombre actualizado",
  );
  await call("/users/" + student.data.id, "PATCH", { active: false }, ac);
  await call("/auth/me", "GET", null, sc, 401);
  await call("/users/" + student.data.id, "PATCH", { active: true }, ac);
  const sc2 = (
    await call("/auth/login", "POST", {
      email: student.data.email,
      password: pass,
    })
  ).cookie;
  await call(
    "/auth/password",
    "PUT",
    { currentPassword: pass, password: "Nueva-Clave-123" },
    sc2,
  );
  await call("/auth/me", "GET", null, sc2, 401);
  await call("/auth/login", "POST", {
    email: student.data.email,
    password: "Nueva-Clave-123",
  });
  const reset = "a".repeat(64);
  await repo.insert("password_resets", {
    token_hash: digest(reset),
    user_id: student.data.id,
    expires_at: new Date(Date.now() + 300000),
  });
  await call("/auth/reset", "POST", { token: reset, password: pass });
  await call("/auth/reset", "POST", { token: reset, password: pass }, "", 400);
  await call("/users/" + admin.id, "DELETE", null, ac, 409);
  assert.ok((await call("/audit", "GET", null, ac)).data.length);
  const forbidden = await fetch(base + "/auth/logout", {
    method: "POST",
    headers: { Origin: "https://evil.example", Cookie: ac },
  });
  assert.equal(forbidden.status, 403);
  checks++;
  await call("/auth/logout", "POST", null, ac);
  await call("/auth/me", "GET", null, ac, 401);
  console.log(
    `OK: ${checks} comprobaciones de integración HTTP y SQL; roles, persistencia, concurrencia, moderación y sesiones.`,
  );
} finally {
  await new Promise((r) => server.close(r));
  await pool.end();
}
