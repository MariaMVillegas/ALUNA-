import { useState } from "react";
import "./wall-composer.css";
import { StoryPlayer, storyCover } from "./StoryPlayer";
import { Play, Heart, Lock, Check, LoaderCircle, XCircle } from "lucide-react";
import { dataService, currentUser } from "../application/services";
import { useAction, useLoad } from "../application/hooks";
import { dateLabel, statusLabel, type Role, type Row } from "../domain/models";
import { Panel, Field, Feedback, Empty } from "./ui";
export function Wall() {
  const data = useLoad(() => dataService.list("posts")),
    action = useAction();
  const publish = useAction();
  const [body, setBody] = useState("");
  const [phase, setPhase] = useState<"idle" | "pending" | "success" | "error">("idle");
  const [comments, setComments] = useState<string | null>(null),
    [report, setReport] = useState<string | null>(null);
  return (
    <Panel title="Muro de la comunidad">
      <p>
        Tu nombre no se muestra a otros participantes. Las publicaciones y
        comentarios se revisan antes de publicarse.
      </p>
      <Feedback state={data} />
      <Feedback state={action} />
      <form className="wall-composer" onSubmit={async (e) => {
        e.preventDefault();
        if (publish.busy) return;
        const f = e.currentTarget;
        const d = Object.fromEntries(new FormData(f));
        setPhase("pending");
        const ok = await publish.run(async () => {
          if (!body.trim()) throw new Error("Escribe una publicación antes de enviar.");
          await dataService.add("posts", { ...d, body: body.trim() });
        }, "Publicación anónima enviada a moderación.");
        setPhase(ok ? "success" : "error");
        if (ok) {
          setBody("");
          void data.reload();
        }
      }}>
        <textarea name="body" aria-label="¿Qué deseas compartir?" placeholder="¿Qué deseas compartir?" required maxLength={500} value={body} disabled={publish.busy} onChange={(e) => { setBody(e.target.value); setPhase("idle"); }} onInvalid={() => setPhase("error")} />
        <div className="wall-composer-tools">
          <span className="wall-anonymous"><Lock size={14} aria-hidden="true" /> Anónimo</span>
          <select name="category" aria-label="Categoría" disabled={publish.busy}>
            {["Apoyo", "Logros", "Dudas", "Consejos"].map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <span className="wall-count">{body.length}/500</span>
          <button type="submit" className="wall-send" data-wall-state={phase} disabled={publish.busy} aria-busy={publish.busy}>
            {phase === "pending" ? <><LoaderCircle size={17} className="wall-spinner" aria-hidden="true" /> Enviando…</> : phase === "success" ? <>Enviada de forma anónima <Check size={18} aria-hidden="true" /></> : phase === "error" ? <>Reintentar envío <XCircle size={17} aria-hidden="true" /></> : "Publicar"}
          </button>
        </div>
        <span className="wall-result" role="status" aria-live="polite">{phase === "success" ? "Publicación enviada a moderación." : phase === "error" ? (publish.error || "Revisa el contenido antes de enviar.") : ""}</span>
      </form>
      <Empty items={data.data} />
      {data.data?.map((p) => (
        <article className="live-row" key={p.id}>
          <strong>
            {p.own ? "Tu publicación" : "Comunidad ALUNA"} · {p.category}
          </strong>
          <small>
            {dateLabel(p.created_at)} · {statusLabel[p.status]}
          </small>
          <p className="live-content" translate="no">{p.body}</p>
          <div className="live-actions">
            <button
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await dataService.like(p.id, !p.liked);
                  await data.reload();
                })
              }
            >
              {p.liked ? "Quitar apoyo" : "Apoyar"} · {p.likes}
            </button>
            <button
              onClick={() => setComments(comments === p.id ? null : p.id)}
            >
              Comentarios
            </button>
            <button onClick={() => setReport(report === p.id ? null : p.id)}>
              Reportar
            </button>
          </div>
          {comments === p.id && <Comments id={p.id} />}
          {report === p.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const d = new FormData(e.currentTarget);
                void action.run(async () => {
                  await dataService.report(p.id, String(d.get("reason")));
                  setReport(null);
                }, "Reporte enviado.");
              }}
            >
              <Field label="Motivo del reporte">
                <input name="reason" minLength={3} maxLength={500} required />
              </Field>
              <button disabled={action.busy}>Enviar reporte</button>
            </form>
          )}
        </article>
      ))}
      <button onClick={() => data.reload({ feedback: true })}>
        Actualizar muro
      </button>
    </Panel>
  );
}
function Comments({ id }: { id: string }) {
  const data = useLoad(() => dataService.comments(id), [id]),
    action = useAction();
  return (
    <div>
      <Feedback state={data} />
      <Feedback state={action} />
      {data.data?.map((c) => (
        <p className="live-row" key={c.id}>
          {c.body} · {statusLabel[c.status]}
        </p>
      ))}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const f = e.currentTarget;
          const body = String(new FormData(f).get("body"));
          void action.run(async () => {
            await dataService.comment(id, body);
            f.reset();
            await data.reload();
          }, "Comentario enviado a revisión.");
        }}
      >
        <Field label="Comentario">
          <input name="body" required maxLength={2000} />
        </Field>
        <button disabled={action.busy}>Comentar</button>
      </form>
    </div>
  );
}
export function Moderation() {
  const data = useLoad(() => dataService.moderation()),
    action = useAction();
  return (
    <Panel title="Moderación">
      <Feedback state={data} />
      <Feedback state={action} />
      {(["posts", "comments", "reports"] as const).map((kind, i) => (
        <div key={kind}>
          <h3>
            {
              [
                "Publicaciones pendientes",
                "Comentarios pendientes",
                "Reportes",
              ][i]
            }
          </h3>
          <Empty items={data.data?.[kind] || null} />
          {data.data?.[kind].map((p) => (
            <div className="live-row" key={p.id}>
              <p>{p.body}</p>
              {p.reason && <p>Reporte: {p.reason}</p>}
              <div className="live-actions">
                {["published", "hidden"].map((status) => (
                  <button
                    key={status}
                    disabled={action.busy}
                    onClick={() =>
                      void action.run(async () => {
                        await dataService.moderate(
                          ["post", "comment", "report"][i],
                          p.id,
                          status,
                        );
                        await data.reload();
                      })
                    }
                  >
                    {status === "published" ? "Aprobar / conservar" : "Ocultar"}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
      <button onClick={() => data.reload({ feedback: true })}>Actualizar</button>
    </Panel>
  );
}
export function Content({
  kind,
  role,
}: {
  kind: "story" | "resource";
  role: Role;
}) {
  const data = useLoad(() => dataService.list("content")),
    action = useAction();
  const [query, setQuery] = useState(""),
    [favorites, setFavorites] = useState(false),
    [edit, setEdit] = useState<Row | null>(null),
    [show, setShow] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [category, setCategory] = useState("Todos");
  const rows =
    data.data?.filter(
      (c) =>
        c.kind === kind &&
        (c.title + " " + c.category)
          .toLowerCase()
          .includes(query.toLowerCase()) &&
        (!favorites || c.favorite) && (kind !== "story" || category === "Todos" || c.category === category),
    ) || [];
  const selectedStory = data.data?.find(c => c.id === selected && c.kind === "story");
  if (selectedStory) return <StoryPlayer key={selectedStory.id} story={selectedStory} close={()=>setSelected(null)} favorite={()=>void action.run(async()=>{await dataService.favorite(selectedStory.id,!selectedStory.favorite);await data.reload();})}/>;
  return (
    <Panel title={kind === "story" ? "Cuentos para tu bienestar" : "Recursos"}>
      <Feedback state={data} />
      <Feedback state={action} />
      <div className="live-actions">
        <input
          aria-label="Buscar contenido"
          className="live-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar título o categoría"
        />
        <button
          aria-pressed={favorites}
          onClick={() => setFavorites(!favorites)}
        >
          {favorites ? "Ver todos" : "Ver favoritos"}
        </button>
        {role !== "student" && (
          <button
            onClick={() => {
              setEdit(null);
              setShow(!show);
            }}
          >
            Crear contenido
          </button>
        )}
      </div>
      {show && (
        <form
          key={edit?.id || "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.currentTarget));
            void action.run(async () => {
              const file = d.audio;
              const url = kind === "story"
                ? file instanceof File && file.size > 0
                  ? await dataService.uploadStoryAudio(file)
                  : String(edit?.url || "")
                : String(d.url || "");
              const { audio: _audio, ...fields } = d;
              const input = { ...fields, url, kind, published: d.published === "on" };
              if (edit) await dataService.content(edit.id, input);
              else await dataService.add("content", input);
              setShow(false);
              await data.reload();
            });
          }}
        >
          <Field label="Título">
            <input
              name="title"
              required
              maxLength={180}
              defaultValue={edit?.title}
            />
          </Field>
          <Field label="Categoría">
            <input
              name="category"
              required
              maxLength={80}
              defaultValue={edit?.category}
            />
          </Field>
          <Field label="Contenido">
            <textarea
              name="body"
              required
              maxLength={50000}
              defaultValue={edit?.body}
            />
          </Field>
          {kind === "story" ? (
            <Field label="Subir audio desde tu computadora (MP3)">
              <input name="audio" type="file" accept=".mp3,audio/mpeg" disabled={action.busy} required={!edit?.url} />
              <small>Selecciona un archivo MP3 de hasta 30 MB. {edit?.url ? "Si no seleccionas otro archivo, se conservará el audio actual." : ""}</small>
              {edit?.url && <audio controls preload="none" src={String(edit.url)} />}
            </Field>
          ) : (
            <Field label="Enlace opcional">
              <input name="url" type="text" defaultValue={edit?.url} />
            </Field>
          )}
          <label>
            <input
              type="checkbox"
              name="published"
              defaultChecked={edit ? !!edit.published : true}
            />{" "}
            Publicado
          </label>
          <button disabled={action.busy}>Guardar contenido</button>
          <button type="button" onClick={() => setShow(false)}>
            Cancelar
          </button>
        </form>
      )}
      {kind === "story" && <div className="rf21-filters">{["Todos",...Array.from(new Set((data.data||[]).filter(c=>c.kind==="story").map(c=>String(c.category))))].map(name=><button key={name} aria-pressed={category===name} onClick={()=>setCategory(name)}>{name}</button>)}</div>}
      <Empty items={rows} />
      {kind === "story" && <div className="rf21-grid">{rows.map(c=><article key={c.id} className="rf21-card">
        <img src={storyCover(c)} alt="" />
        {!!c.published && <button className="rf21-heart" aria-label={c.favorite?"Quitar favorito":"Guardar favorito"} aria-pressed={!!c.favorite} disabled={action.busy} onClick={()=>void action.run(async()=>{await dataService.favorite(c.id,!c.favorite);await data.reload();})}><Heart size={18} fill={c.favorite?"#e11d48":"none"}/></button>}
        <h3 translate="no">{c.title}</h3><p>{c.category}{!c.published?" · Borrador":""}</p>
        <button className="rf21-open" onClick={()=>setSelected(c.id)}><Play size={16}/> {c.url?"Escuchar cuento":"Leer cuento"}</button>
        {(role === "admin" || c.created_by === currentUser?.id) && <button onClick={()=>{setEdit(c);setShow(true);}}>Editar / despublicar</button>}
      </article>)}</div>}
      {kind !== "story" && rows.map((c) => (
        <article className="live-row" key={c.id}>
          <h3 className="font-bold" translate="no">{c.title}</h3>
          <small>
            {c.category}
            {!c.published ? " · Borrador" : ""}
          </small>
          <details>
            <summary>Leer contenido</summary>
            <p className="live-content" translate="no">{c.body}</p>
            {/^https?:\/\//.test(c.url) && (
              <a href={c.url} target="_blank" rel="noopener noreferrer">
                Abrir recurso
              </a>
            )}
          </details>
          <div className="live-actions">
            {!!c.published && (
              <button
                disabled={action.busy}
                onClick={() =>
                  void action.run(async () => {
                    await dataService.favorite(c.id, !c.favorite);
                    await data.reload();
                  })
                }
              >
                {c.favorite ? "Quitar favorito" : "Guardar favorito"}
              </button>
            )}
            {(role === "admin" || c.created_by === currentUser?.id) && (
              <button
                onClick={() => {
                  setEdit(c);
                  setShow(true);
                }}
              >
                Editar / despublicar
              </button>
            )}
          </div>
        </article>
      ))}
      <button onClick={() => data.reload({ feedback: true })}>Actualizar</button>
    </Panel>
  );
}
