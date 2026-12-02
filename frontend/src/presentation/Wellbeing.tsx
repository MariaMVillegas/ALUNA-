import { useState } from "react";
import { dataService } from "../application/services";
import { useLoad, useAction } from "../application/hooks";
import { activities, questions, dateLabel } from "../domain/models";
import { Panel, Field, Feedback, Empty } from "./ui";
export function Wellbeing() {
  const [tab, setTab] = useState("Ánimo");
  const moods = useLoad(() => dataService.list("moods")),
    completed = useLoad(() => dataService.list("activities")),
    answers = useLoad(() => dataService.list("questionnaires"));
  const action = useAction();
  return (
    <>
      <Panel title="Mi bienestar">
        <div className="live-actions">
          {["Ánimo", "Actividades", "Cuestionario"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
        <Feedback state={action} />
        {tab === "Ánimo" && (
          <>
            <Feedback state={moods} />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = e.currentTarget;
                const d = Object.fromEntries(new FormData(f));
                void action.run(async () => {
                  await dataService.add("moods", {
                    mood: Number(d.mood),
                    note: d.note,
                  });
                  f.reset();
                  await moods.reload();
                }, "Estado de ánimo registrado.");
              }}
            >
              <Field label="¿Cómo te sientes hoy?">
                <select name="mood">
                  {["Muy mal", "Mal", "Regular", "Bien", "Muy bien"].map(
                    (m, i) => (
                      <option value={i + 1} key={m}>
                        {m}
                      </option>
                    ),
                  )}
                </select>
              </Field>
              <Field label="Nota personal (opcional)">
                <textarea name="note" maxLength={4000} />
              </Field>
              <button disabled={action.busy}>Guardar mi estado</button>
            </form>
            <Empty items={moods.data} />
            {moods.data?.map((m) => (
              <article className="live-row" key={m.id}>
                <strong>
                  {
                    ["", "Muy mal", "Mal", "Regular", "Bien", "Muy bien"][
                      m.mood
                    ]
                  }
                </strong>
                <small>{dateLabel(m.created_at)}</small>
                <p className="live-content">{m.note}</p>
              </article>
            ))}
          </>
        )}
        {tab === "Actividades" && (
          <>
            <Feedback state={completed} />
            <p>Marca las actividades que hayas realizado hoy.</p>
            {activities.map((a) => (
              <div className="live-row" key={a}>
                <strong>{a}</strong>
                <button
                  disabled={
                    action.busy ||
                    !!completed.data?.some(
                      (r) =>
                        r.activity === a &&
                        r.day ===
                          new Intl.DateTimeFormat("en-CA", {
                            timeZone: "America/Lima",
                          }).format(new Date()),
                    )
                  }
                  onClick={() =>
                    void action.run(async () => {
                      await dataService.add("activities", { activity: a });
                      await completed.reload();
                    })
                  }
                >
                  Marcar como realizada
                </button>
              </div>
            ))}
            <h3>Historial</h3>
            {completed.data?.map((a) => (
              <p key={a.id}>
                {a.day} · {a.activity}
              </p>
            ))}
          </>
        )}
        {tab === "Cuestionario" && (
          <>
            <p>
              Estas respuestas se guardan para tu seguimiento personal. Este
              cuestionario no calcula un diagnóstico ni un nivel clínico de
              riesgo.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void action.run(async () => {
                  await dataService.add("questionnaires", {
                    answers: questions.map((_, i) => Number(d.get("q" + i))),
                  });
                  await answers.reload();
                }, "Respuestas guardadas. Puedes solicitar una cita si deseas acompañamiento.");
              }}
            >
              {questions.map((q, i) => (
                <Field key={q} label={`${i + 1}. ${q}`}>
                  <select name={"q" + i} required defaultValue="">
                    <option value="" disabled>
                      Selecciona una respuesta
                    </option>
                    {[
                      "Nunca",
                      "Algunas veces",
                      "Frecuentemente",
                      "Siempre",
                    ].map((a, n) => (
                      <option value={n} key={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
              <button disabled={action.busy}>Guardar respuestas</button>
            </form>
            <Feedback state={answers} />
            <h3>Cuestionarios anteriores</h3>
            {answers.data?.map((a) => (
              <details key={a.id}>
                <summary>{dateLabel(a.created_at)}</summary>
                {(typeof a.answers === "string"
                  ? JSON.parse(a.answers)
                  : a.answers
                ).map((v: number, i: number) => (
                  <p key={i}>
                    {questions[i]} —{" "}
                    {["Nunca", "Algunas veces", "Frecuentemente", "Siempre"][v]}
                  </p>
                ))}
              </details>
            ))}
          </>
        )}
      </Panel>
    </>
  );
}
