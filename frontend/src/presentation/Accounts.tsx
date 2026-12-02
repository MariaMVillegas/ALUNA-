import { useState } from "react";
import { accountService } from "../application/services";
import { useAction, useLoad } from "../application/hooks";
import type { Role, User } from "../domain/models";
import { Panel, Field, Feedback, Empty, Confirm } from "./ui";
export function Accounts({ role }: { role: Role }) {
  const list = useLoad(() => accountService.list(role), [role]),
    action = useAction();
  const [editing, setEditing] = useState<User | null>(null),
    [show, setShow] = useState(false),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState("all"),
    [confirm, setConfirm] = useState<{ user: User; remove: boolean } | null>(
      null,
    );
  async function save(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    if (
      await action.run(async () => {
        if (!editing && d.password !== d.confirm)
          throw Error("Las contraseñas no coinciden.");
        if (editing)
          await accountService.update(editing.id, {
            name: d.name,
            email: d.email,
          });
        else
          await accountService.create({
            name: d.name,
            email: d.email,
            password: d.password,
            role,
          });
        await list.reload();
      })
    ) {
      setShow(false);
      setEditing(null);
    }
  }
  const rows =
    list.data?.filter(
      (u) =>
        (u.name + " " + u.email).toLowerCase().includes(query.toLowerCase()) &&
        (filter === "all" || String(u.active) === filter),
    ) || [];
  return (
    <Panel title="Gestión de cuentas">
      <Feedback state={list} />
      <Feedback state={action} />
      <div className="live-actions">
        <button
          onClick={() => {
            setEditing(null);
            setShow(!show);
          }}
        >
          Crear cuenta
        </button>
        <input
          className="live-input"
          placeholder="Buscar nombre o correo"
          aria-label="Buscar cuenta"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select
          aria-label="Filtrar estado"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">Todos</option>
          <option value="true">Activos</option>
          <option value="false">Inactivos</option>
        </select>
      </div>
      {show && (
        <form key={editing?.id || "new"} onSubmit={save}>
          <Field label="Nombre completo">
            <input name="name" required defaultValue={editing?.name} />
          </Field>
          <Field label="Correo">
            <input
              name="email"
              type="email"
              required
              defaultValue={editing?.email}
            />
          </Field>
          {!editing && (
            <>
              <Field label="Contraseña permanente">
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  maxLength={128}
                  required
                  autoComplete="new-password"
                />
              </Field>
              <Field label="Confirmar contraseña">
                <input
                  name="confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                />
              </Field>
            </>
          )}
          <div className="live-actions">
            <button disabled={action.busy}>Guardar</button>
            <button type="button" onClick={() => setShow(false)}>
              Cancelar
            </button>
          </div>
        </form>
      )}
      <div className="live-scroll">
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Correo</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>{u.email}</td>
                <td>
                  <button
                    onClick={() => setConfirm({ user: u, remove: false })}
                  >
                    {u.active ? "Activo" : "Inactivo"}
                  </button>
                </td>
                <td>
                  <div className="live-actions">
                    <button
                      onClick={() => {
                        setEditing(u);
                        setShow(true);
                      }}
                    >
                      Editar
                    </button>
                    <button
                      onClick={() => setConfirm({ user: u, remove: true })}
                    >
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Empty items={rows} />
      <button onClick={() => list.reload({ feedback: true })}>Actualizar</button>
      {confirm && (
        <Confirm
          busy={action.busy}
          message={`¿Deseas ${confirm.remove ? "eliminar" : confirm.user.active ? "desactivar" : "activar"} la cuenta de ${confirm.user.name}?`}
          onCancel={() => setConfirm(null)}
          onConfirm={() =>
            void action.run(async () => {
              if (confirm.remove) await accountService.remove(confirm.user.id);
              else
                await accountService.update(confirm.user.id, {
                  active: !confirm.user.active,
                });
              setConfirm(null);
              await list.reload();
            })
          }
        />
      )}
    </Panel>
  );
}
