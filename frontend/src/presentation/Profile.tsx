import { authService, currentUser, dataService } from "../application/services";
import { useLoad, useAction } from "../application/hooks";
import { dateLabel } from "../domain/models";
import { Panel, Field, Feedback, Empty } from "./ui";
export function Profile() {
  const data = useLoad(() => authService.me()),
    action = useAction();
  return (
    <>
      <Panel title="Mi perfil">
        <Feedback state={data} />
        <Feedback state={action} />
        {data.data && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.currentTarget));
              void action.run(() => authService.profile(d));
            }}
          >
            {[
              ["name", "Nombre"],
              ["phone", "Teléfono"],
              ["career", "Carrera"],
              ...(currentUser?.role === "professional"
                ? [
                    ["specialty", "Especialidad"],
                    ["license", "Colegiatura"],
                  ]
                : []),
            ].map(([key, label]) => (
              <Field key={key} label={label}>
                <input
                  name={key}
                  required={key === "name"}
                  defaultValue={String((data.data as any)[key] || "")}
                />
              </Field>
            ))}
            <p>Correo: {data.data.email}</p>
            <button disabled={action.busy}>Guardar perfil</button>
          </form>
        )}
      </Panel>
      <Panel title="Cambiar contraseña">
        <p>
          La contraseña que creó el administrador sigue siendo válida hasta que
          decidas cambiarla.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            void action.run(async () => {
              if (d.password !== d.confirm)
                throw Error("Las contraseñas no coinciden.");
              await authService.password({
                currentPassword: d.currentPassword,
                password: d.password,
              });
              window.dispatchEvent(new Event("aluna:unauthorized"));
            });
          }}
        >
          <Field label="Contraseña actual">
            <input
              name="currentPassword"
              type="password"
              required
              autoComplete="current-password"
            />
          </Field>
          <Field label="Nueva contraseña">
            <input
              name="password"
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
            />
          </Field>
          <Field label="Confirmar nueva contraseña">
            <input
              name="confirm"
              type="password"
              required
              autoComplete="new-password"
            />
          </Field>
          <button disabled={action.busy}>
            Cambiar y volver a iniciar sesión
          </button>
        </form>
      </Panel>
    </>
  );
}
export function Notifications() {
  const data = useLoad(() => dataService.list("notifications")),
    action = useAction();
  return (
    <Panel title="Notificaciones">
      <Feedback state={data} />
      <Feedback state={action} />
      <Empty items={data.data} />
      {data.data?.map((n) => (
        <div className="live-row" key={n.id}>
          <p>{n.message}</p>
          <small>{dateLabel(n.created_at)}</small>
          {!n.is_read && (
            <button
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await dataService.read(n.id);
                  await data.reload();
                })
              }
            >
              Marcar como leída
            </button>
          )}
        </div>
      ))}
      <button onClick={() => data.reload({ feedback: true })}>Actualizar</button>
    </Panel>
  );
}
export function Audit() {
  const data = useLoad(() => dataService.list("audit"));
  return (
    <Panel title="Auditoría de operaciones">
      <Feedback state={data} />
      <Empty items={data.data} />
      <div className="live-scroll">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Usuario</th>
              <th>Operación</th>
            </tr>
          </thead>
          <tbody>
            {data.data?.map((r) => (
              <tr key={r.id}>
                <td>{dateLabel(r.created_at)}</td>
                <td>{r.actor}</td>
                <td>{r.action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}
export function ResetPassword({
  token,
  done,
}: {
  token: string;
  done: () => void;
}) {
  const action = useAction();
  return (
    <main className="mx-auto max-w-lg p-8">
      <Panel title="Restablecer contraseña">
        <Feedback state={action} />
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const d = new FormData(e.currentTarget);
            void action.run(async () => {
              if (d.get("password") !== d.get("confirm"))
                throw Error("Las contraseñas no coinciden.");
              await authService.reset(token, String(d.get("password")));
              done();
            });
          }}
        >
          <Field label="Nueva contraseña">
            <input type="password" name="password" minLength={8} required />
          </Field>
          <Field label="Confirmar contraseña">
            <input type="password" name="confirm" required />
          </Field>
          <button disabled={action.busy}>Guardar contraseña</button>
        </form>
      </Panel>
    </main>
  );
}
