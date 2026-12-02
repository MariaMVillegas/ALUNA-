import { useState } from "react";
import { dataService, currentUser } from "../application/services";
import { useLoad, useAction } from "../application/hooks";
import { dateLabel, statusLabel, type Role, type Row } from "../domain/models";
import { Panel, Field, Feedback, Empty, Confirm } from "./ui";
export function Appointments({
  role,
  care = false,
}: {
  role: Role;
  care?: boolean;
}) {
  const list = useLoad(() => dataService.list("appointments")),
    slots = useLoad(() => dataService.list("slots"));
  const action = useAction();
  const [cancel, setCancel] = useState<Row | null>(null),
    [selected, setSelected] = useState<string | null>(null);
  return (
    <>
      <Panel
        title={
          care
            ? "Atención profesional"
            : role === "student"
              ? "Mis citas"
              : "Agenda profesional"
        }
      >
        <Feedback state={action} />
        <Feedback state={list} />
        {!care && role === "student" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const d = Object.fromEntries(new FormData(e.currentTarget));
              void action.run(async () => {
                await dataService.add("appointments", d);
                await list.reload();
                await slots.reload();
              }, "Cita reservada.");
            }}
          >
            <Feedback state={slots} />
            <Field label="Horarios disponibles">
              <select name="slot_id" required defaultValue="">
                <option value="" disabled>
                  Elige un profesional y horario
                </option>
                {slots.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.professional_name} · {dateLabel(s.starts_at)} ·{" "}
                    {s.modality}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Motivo de la cita">
              <input name="motive" maxLength={500} required />
            </Field>
            <button disabled={action.busy || !slots.data?.length}>
              Reservar cita
            </button>
            {slots.data?.length === 0 && (
              <p>
                No hay horarios disponibles. Un profesional debe publicar su
                disponibilidad.
              </p>
            )}
          </form>
        )}
        {!care && role === "professional" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = e.currentTarget,
                d = Object.fromEntries(new FormData(f));
              void action.run(async () => {
                await dataService.add("slots", {
                  ...d,
                  starts_at: new Date(String(d.starts_at)).toISOString(),
                  ends_at: new Date(String(d.ends_at)).toISOString(),
                });
                f.reset();
                await slots.reload();
              }, "Horario publicado.");
            }}
          >
            <h3>Publicar disponibilidad</h3>
            <p>Selecciona las horas en la zona horaria de tu computadora.</p>
            <div className="live-grid">
              <Field label="Inicio">
                <input type="datetime-local" name="starts_at" required />
              </Field>
              <Field label="Fin">
                <input type="datetime-local" name="ends_at" required />
              </Field>
            </div>
            <Field label="Modalidad">
              <select name="modality">
                <option value="Videollamada">Videollamada</option>
                <option value="Presencial">Presencial</option>
              </select>
            </Field>
            <Field label="Dirección o enlace de reunión">
              <input name="location" maxLength={500} />
            </Field>
            <button disabled={action.busy}>Publicar horario</button>
          </form>
        )}
        <Empty items={list.data} />
        {list.data?.map((a) => (
          <article className="live-row" key={a.id}>
            <strong>
              {role === "student" ? a.professional_name : a.student_name}
            </strong>
            <p>
              {dateLabel(a.starts_at)} · {a.modality} · {statusLabel[a.status]}
            </p>
            <p>{a.motive}</p>
            <p>{a.location}</p>
            <div className="live-actions">
              {a.status === "confirmed" && (
                <>
                  <button disabled={action.busy} onClick={() => setCancel(a)}>
                    Cancelar cita
                  </button>
                  {role === "professional" && (
                    <button
                      disabled={action.busy}
                      onClick={() =>
                        void action.run(async () => {
                          await dataService.appointment(a.id, "completed");
                          await list.reload();
                        })
                      }
                    >
                      Completar cita
                    </button>
                  )}
                </>
              )}
              {role === "professional" && (
                <button onClick={() => setSelected(a.id)}>Abrir notas</button>
              )}
            </div>
          </article>
        ))}
        <button
          onClick={() => {
            void list.reload({ feedback: true });
            void slots.reload();
          }}
        >
          Actualizar
        </button>
        {!care && role === "professional" && (
          <details>
            <summary>Horarios libres publicados</summary>
            {slots.data
              ?.filter((s) => s.professional_id === currentUser?.id)
              .map((s) => (
                <p key={s.id}>
                  {dateLabel(s.starts_at)} · {s.modality}
                </p>
              ))}
          </details>
        )}
      </Panel>
      {selected && (
        <Notes id={selected} key={selected} close={() => setSelected(null)} />
      )}
      {cancel && (
        <Confirm
          message="¿Deseas cancelar esta cita? El horario volverá a estar disponible."
          busy={action.busy}
          onCancel={() => setCancel(null)}
          onConfirm={() =>
            void action.run(async () => {
              await dataService.appointment(cancel.id, "cancelled");
              setCancel(null);
              await list.reload();
              await slots.reload();
            }, "Cita cancelada.", "cancel")
          }
        />
      )}
    </>
  );
}
function Notes({ id, close }: { id: string; close: () => void }) {
  const data = useLoad(() => dataService.notes(id), [id]),
    action = useAction();
  return (
    <Panel title="Notas de atención">
      <Feedback state={data} />
      <Feedback state={action} />
      {data.data && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            void action.run(() => dataService.saveNotes(id, d));
          }}
        >
          <Field label="Notas privadas del profesional">
            <textarea
              name="notes"
              defaultValue={data.data.notes}
              maxLength={20000}
            />
          </Field>
          <Field label="Próximos pasos">
            <textarea
              name="next_steps"
              defaultValue={data.data.next_steps}
              maxLength={10000}
            />
          </Field>
          <button disabled={action.busy}>Guardar notas</button>
        </form>
      )}
      <button onClick={close}>Cerrar notas</button>
    </Panel>
  );
}
export function Patients() {
  const data = useLoad(() => dataService.list("patients"));
  return (
    <Panel title="Mis pacientes">
      <Feedback state={data} />
      <Empty items={data.data} />
      {data.data?.map((u) => (
        <div className="live-row" key={u.id}>
          <strong>{u.name}</strong>
          <span>{u.email}</span>
        </div>
      ))}
    </Panel>
  );
}
