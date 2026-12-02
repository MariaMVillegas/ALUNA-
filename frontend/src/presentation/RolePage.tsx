import type { Role } from "../domain/models";
import { currentUser, dataService } from "../application/services";
import { useLoad } from "../application/hooks";
import { Accounts } from "./Accounts";
import { Wellbeing } from "./Wellbeing";
import { Appointments, Patients } from "./Appointments";
import { Wall, Content, Moderation } from "./Community";
import { Profile, Notifications, Audit } from "./Profile";
import { Panel, Feedback } from "./ui";
import { RegionalFormats } from "./Accessibility";
export function RolePage({
  role,
  page,
  navigate,
}: {
  role: Role;
  page: string;
  navigate: (p: string) => void;
}) {
  if (page === "Inicio") return <Dashboard role={role} navigate={navigate} />;
  if (page === "Configuración" || page === "Mi perfil")
    return (
      <>
        <Profile />
        {role === "admin" && <Audit />}
      </>
    );
  if (page === "Muro") return <Wall />;
  if (page === "Recursos" || page === "Cuentos")
    return (
      <Content
        role={role}
        kind={page === "Cuentos" ? "story" : "resource"}
        key={page}
      />
    );
  if (page === "Notificaciones" || page === "Consultas y alertas")
    return <Notifications />;
  if (role === "student") {
    if (page === "Bienestar" || page === "Cuestionario") return <Wellbeing />;
    if (page === "Mis citas") return <Appointments role={role} />;
    if (page === "Muro") return <Wall />;
  }
  if (role === "professional") {
    if (page === "Agenda" || page === "Atención")
      return <Appointments role={role} care={page === "Atención"} key={page} />;
    if (page === "Pacientes") return <Patients />;
  }
  if (role === "admin") {
    if (page === "Moderación") return <Moderation />;
    const map: Record<string, Role> = {
      Estudiantes: "student",
      Profesionales: "professional",
      Administradores: "admin",
    };
    if (map[page]) return <Accounts role={map[page]} key={page} />;
  }
  return (
    <Panel title="Ayuda">
      <p>
        Registra tu estado de ánimo en Bienestar, consulta los horarios en Mis
        citas y encuentra material en Recursos. Para problemas con tu cuenta,
        contacta al administrador de tu institución.
      </p>
      <p>
        ALUNA no sustituye la atención profesional ni ofrece monitoreo de
        emergencias. Si necesitas ayuda inmediata, acude a un servicio de
        emergencia de tu localidad o a una persona de confianza.
      </p>
    </Panel>
  );
}
function Dashboard({
  role,
  navigate,
}: {
  role: Role;
  navigate: (p: string) => void;
}) {
  const data = useLoad(() => dataService.dashboard());
  const labels: Record<string, string> = {
    students: "Estudiantes",
    professionals: "Profesionales",
    admins: "Administradores",
    pending: "Publicaciones pendientes",
    upcoming: "Próximas citas",
  };
  return (
    <Panel title={`Bienvenido/a, ${currentUser?.name || ""}`}>
      <RegionalFormats />
      <Feedback state={data} />
      <div className="live-grid">
        {Object.entries(data.data || {}).map(([k, v]) => (
          <div key={k}>
            <p>{labels[k] || k}</p>
            <p className="live-stat">{v || 0}</p>
          </div>
        ))}
      </div>
      <div className="live-actions">
        {(role === "student"
          ? ["Bienestar", "Mis citas", "Recursos"]
          : role === "professional"
            ? ["Agenda", "Pacientes", "Atención"]
            : ["Estudiantes", "Profesionales", "Moderación"]
        ).map((p) => (
          <button key={p} onClick={() => navigate(p)}>
            {p}
          </button>
        ))}
      </div>
    </Panel>
  );
}
