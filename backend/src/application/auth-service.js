import { repo } from "../infrastructure/repository.js";
import { transaction } from "../infrastructure/database.js";
import {
  hashPassword,
  verifyPassword,
  token,
  digest,
  sqlDate,
} from "../infrastructure/security.js";
import { sendReset, requireMail } from "../infrastructure/mail.js";
import { ensure } from "../domain/errors.js";
import * as s from "../domain/schemas.js";
import { z } from "zod";
export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  active: !!u.active,
  phone: u.phone,
  career: u.career,
  specialty: u.specialty,
  license: u.license,
});
async function session(user, remember = false) {
  const raw = token();
  await repo.insert("sessions", {
    token_hash: digest(raw),
    user_id: user.id,
    expires_at: sqlDate(Date.now() + (remember ? 30 : 1) * 86400000),
  });
  return { user: publicUser(user), token: raw, remember };
}
export const auth = {
  async register(input) {
    const data = s.account
      .extend({
        role: z.enum(["student", "professional"]),
        accepted: z.literal(true),
      })
      .parse(input);
    const user = await repo.create("users", {
      name: data.name,
      email: data.email,
      role: data.role,
      active: data.role === "student",
      password_hash: await hashPassword(data.password),
    });
    return user.active ? session(user) : { pending: true };
  },
  async login(input) {
    const data = s.credentials
      .extend({ remember: z.boolean().optional() })
      .parse(input);
    const [user] = await repo.execute("auth_1", [data.email]);
    ensure(
      user && (await verifyPassword(data.password, user.password_hash)),
      401,
      "Correo o contraseña incorrectos.",
    );
    ensure(
      user.active,
      403,
      "Tu cuenta está inactiva o pendiente de aprobación.",
    );
    return session(user, data.remember);
  },
  async current(raw) {
    if (!raw) return null;
    const [user] = await repo.execute("auth_2", [digest(raw)]);
    return user ? publicUser(user) : null;
  },
  async logout(raw) {
    if (raw) await repo.execute("auth_3", [digest(raw)]);
  },
  async profile(user, input) {
    const data = s.profile.parse(input);
    await repo.update("users", user.id, data);
    return publicUser((await repo.execute("auth_4", [user.id]))[0]);
  },
  async password(user, input) {
    const d = z
      .object({ currentPassword: z.string().max(128), password: s.password })
      .parse(input);
    const [u] = await repo.execute("auth_5", [user.id]);
    ensure(
      await verifyPassword(d.currentPassword, u.password_hash),
      400,
      "La contraseña actual es incorrecta.",
    );
    await transaction(async (db) => {
      await repo.update(
        "users",
        user.id,
        { password_hash: await hashPassword(d.password) },
        db,
      );
      await repo.execute("auth_6", [user.id], db);
      await repo.audit(user.id, "password.change", user.id, db);
    });
  },
  async recover(input) {
    requireMail();
    const email = z
      .string()
      .email()
      .transform((v) => v.toLowerCase())
      .parse(input.email);
    const [u] = await repo.execute("auth_7", [email]);
    if (u) {
      const raw = token();
      await repo.insert("password_resets", {
        token_hash: digest(raw),
        user_id: u.id,
        expires_at: sqlDate(Date.now() + 1800000),
      });
      await sendReset(email, raw);
    }
    return {
      message: "Si la cuenta está activa, recibirás instrucciones por correo.",
    };
  },
  async reset(input) {
    const d = z
      .object({ token: z.string().length(64), password: s.password })
      .parse(input);
    await transaction(async (db) => {
      const [r] = await repo.execute("auth_8", [digest(d.token)], db);
      ensure(r, 400, "El enlace es inválido o ha vencido.");
      await repo.update(
        "users",
        r.user_id,
        { password_hash: await hashPassword(d.password) },
        db,
      );
      await repo.execute("auth_9", [r.user_id], db);
      await repo.execute("auth_10", [r.user_id], db);
    });
  },
};
