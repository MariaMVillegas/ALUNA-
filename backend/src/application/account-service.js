import { repo } from "../infrastructure/repository.js";
import { transaction } from "../infrastructure/database.js";
import { hashPassword } from "../infrastructure/security.js";
import { ensure } from "../domain/errors.js";
import * as s from "../domain/schemas.js";
import { publicUser } from "./auth-service.js";
export const accounts = {
  async list(role) {
    s.role.parse(role);
    return (await repo.execute("account_1", [role])).map(publicUser);
  },
  async create(actor, input) {
    const d = s.account.parse(input);
    const { password, ...values } = d;
    return transaction(async (db) => {
      const user = await repo.create(
        "users",
        {
          ...values,
          active: d.active ?? true,
          password_hash: await hashPassword(password),
        },
        db,
      );
      await repo.audit(actor.id, "account.create", user.id, db);
      return publicUser(user);
    });
  },
  async update(actor, id, input, remove = false) {
    s.uuid.parse(id);
    const d = remove
      ? {}
      : s.account
          .pick({ name: true, email: true, active: true })
          .partial()
          .parse(input);
    return transaction(async (db) => {
      // Bloquear administradores siempre en el mismo orden evita desactivar simultáneamente los dos últimos.
      const admins = await repo.execute("account_2", [], db);
      const [u] = await repo.execute("account_3", [id], db);
      ensure(u, 404, "Cuenta no encontrada.");
      if (remove || d.active === false) {
        ensure(
          id !== actor.id,
          409,
          "No puedes eliminar ni desactivar tu propia cuenta.",
        );
        ensure(
          !(u.role === "admin" && u.active && admins.length <= 1),
          409,
          "Debe quedar al menos un administrador activo.",
        );
      }
      await repo.update(
        "users",
        id,
        remove ? { active: false, deleted_at: new Date() } : d,
        db,
      );
      if (remove || d.active === false)
        await repo.execute("account_4", [id], db);
      await repo.audit(
        actor.id,
        remove ? "account.delete" : "account.update",
        id,
        db,
      );
      return publicUser({ ...u, ...d });
    });
  },
};
