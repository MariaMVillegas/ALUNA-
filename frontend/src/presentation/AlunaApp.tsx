import type { Role } from "../domain/models";
import { RolePage } from "./RolePage";
import { SearchResults } from "./SearchResults";
import { RegionalFormats } from "./Accessibility";
import { ResetPassword } from "./Profile";
import { authService, currentUser, dataService } from "../application/services";
import { useLoad } from "../application/hooks";
import type { SearchRequest } from "../application/search";
import {
  emitFeedback,
  getFeedbackSource,
} from "../application/feedback";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Label,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  TextInput,
} from "flowbite-react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  CircleHelp,
  Eye,
  EyeOff,
  FolderOpen,
  Heart,
  HeartHandshake,
  Home,
  Leaf,
  LockKeyhole,
  LogOut,
  Mail,
  Menu,
  MessageCircleHeart,
  Settings,
  ShieldCheck,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

type PublicView = "landing" | "login" | "register" | "recover";
type UiState = "ideal" | "empty" | "loading" | "error" | "partial";
type Dialog = "urgent" | "privacy" | "terms" | null;
function InteractionShell({ children }: { children: ReactNode }) {
  const [dialog, setDialog] = useState<Dialog>(null);

  const handleAction = (event: MouseEvent<HTMLDivElement>) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-policy-dialog]");
    if (button?.dataset.policyDialog === "privacy") setDialog("privacy");
    if (button?.dataset.policyDialog === "terms") setDialog("terms");
  };

  return (
    <div onClick={handleAction}>
      {children}
      <Modal show={dialog !== null} onClose={() => setDialog(null)}>
        <ModalHeader>
          {dialog === "urgent"
            ? "Ayuda inmediata"
            : dialog === "privacy"
              ? "Aviso de privacidad"
              : "Términos de uso"}
        </ModalHeader>
        <ModalBody>
          {dialog === "urgent" ? (
            <div className="space-y-4">
              <Alert color="failure">
                Si existe peligro inmediato, acércate al servicio de emergencia
                de tu universidad o al establecimiento de salud más cercano.
              </Alert>
              <Card className="soft-card">
                <MiniTitle>Opciones seguras en este momento</MiniTitle>
                <div className="text-sm leading-6 text-muted">
                  Busca a una persona de confianza, permanece acompañado/a y
                  contacta al servicio de bienestar universitario. Aluna no
                  reemplaza un servicio de emergencia.
                </div>
              </Card>
            </div>
          ) : (
            <div className="space-y-3 text-sm leading-6 text-muted">
              <div>
                Aluna protege la información personal y de bienestar. Los datos
                solo se muestran a personas autorizadas según su rol.
              </div>
              <div>
                No compartimos contenido sensible en notificaciones y puedes
                revisar o actualizar tus preferencias desde tu cuenta.
              </div>
              {dialog === "terms" && (
                <div>
                  El contenido de orientación no constituye un diagnóstico. El
                  uso de la plataforma debe respetar la confidencialidad y las
                  normas de la comunidad universitaria.
                </div>
              )}
            </div>
          )}
        </ModalBody>
        <ModalFooter>
          <Button className="btn-primary" onClick={() => setDialog(null)}>
            Entendido
          </Button>
        </ModalFooter>
      </Modal>
    </div>
  );
}

const roleLabels: Record<Role, string> = {
  student: "Estudiante",
  professional: "Profesional",
  admin: "Administración",
};

const studentNav = [
  ["Inicio", Home],
  ["Bienestar", Heart],
  ["Mis citas", CalendarDays],
  ["Muro", MessageCircleHeart],
  ["Cuentos", BookOpen],
  ["Recursos", FolderOpen],
] as const;

const studentFooterNav = [
  ["Notificaciones", Bell],
  ["Configuración", Settings],
  ["Ayuda", CircleHelp],
] as const;
const emptyNav = [] as const;

const professionalNav = [
  ["Inicio", Home],
  ["Agenda", CalendarDays],
  ["Consultas y alertas", Bell],
  ["Pacientes", UsersRound],
  ["Atención", HeartHandshake],
  ["Recursos", Leaf],
  ["Cuentos", BookOpen],
  ["Muro", MessageCircleHeart],
] as const;

const adminNav = [
  ["Inicio", Home],
  ["Estudiantes", UsersRound],
  ["Profesionales", HeartHandshake],
  ["Administradores", ShieldCheck],
  ["Moderación", MessageCircleHeart],
  ["Recursos", FolderOpen],
  ["Cuentos", BookOpen],
  ["Configuración", Settings],
] as const;

const navByRole = {
  student: studentNav,
  professional: professionalNav,
  admin: adminNav,
};

function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <div className="logo-mark">
        <Leaf size={compact ? 18 : 21} strokeWidth={2.5} />
      </div>
      {!compact && (
        <div className="font-title text-xl font-bold text-ink">aluna</div>
      )}
    </div>
  );
}

function Title({
  children,
  eyebrow,
  subtitle,
}: {
  children: ReactNode;
  eyebrow?: string;
  subtitle?: string;
}) {
  return (
    <div>
      {eyebrow && (
        <div className="mb-2 text-xs font-bold uppercase tracking-widest text-primary">
          {eyebrow}
        </div>
      )}
      <div className="font-title text-2xl font-bold tracking-tight text-ink md:text-3xl">
        {children}
      </div>
      {subtitle && (
        <div className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {subtitle}
        </div>
      )}
    </div>
  );
}

function MiniTitle({ children }: { children: ReactNode }) {
  return <h3 className="font-title text-lg font-bold">{children}</h3>;
}
function UiStateBoundary({
  children,
}: {
  children: ReactNode;
  state?: UiState;
  label?: string;
  role?: Role;
  onReset?: () => void;
}) {
  return <>{children}</>;
}

const scrollToSection = (id: string) =>
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

const resourceItems = [
  {
    name: "Manejo de la ansiedad",
    desc: "Ejercicios y estrategias",
  },
  {
    name: "Meditación guiada",
    desc: "Pausa para la calma",
  },
  {
    name: "Higiene del sueño",
    desc: "Ideas para tu descanso",
  },
  {
    name: "Organización académica",
    desc: "Organiza tus actividades",
  },
];
function Landing({ go }: { go: (view: PublicView) => void }) {
  const wall = useLoad(() => dataService.publicPosts());
  return (
    <div className="aluna-landing min-h-screen bg-page">
      <div className="public-nav">
        <Logo />
        <div className="hidden items-center gap-1 lg:flex">
          {[
            ["Cómo te acompaña", "acompanamiento"],
            ["Para profesionales", "profesionales"],
            ["Recursos", "recursos"],
          ].map(([item, target]) => (
            <Button
              key={item}
              color="light"
              size="sm"
              className="nav-ghost"
              onClick={() => scrollToSection(target)}
            >
              {item}
            </Button>
          ))}
          <Button
            color="light"
            size="sm"
            className="nav-ghost"
            onClick={() => go("login")}
          >
            Iniciar sesión
          </Button>
        </div>
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <Button
            color="light"
            size="sm"
            className="nav-ghost lg:hidden"
            onClick={() => go("login")}
          >
            Iniciar sesión
          </Button>
          <Button
            size="sm"
            className="btn-primary"
            onClick={() => go("register")}
          >
            Crear mi cuenta
          </Button>
        </div>
      </div>

      <main className="mx-auto max-w-7xl px-5 pb-16 pt-4 md:px-8">
        <section className="aluna-intro grid items-center gap-6 rounded-2xl border border-line bg-surface p-6 md:grid-cols-2 md:p-10">
          <div className="min-w-0">
            <h1 className="font-title text-3xl font-bold leading-tight tracking-tight text-ink md:text-5xl">
              Tu bienestar merece un lugar donde puedas ser tú.
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-muted md:text-lg">
              Orientación, sesiones con profesionales y recursos para cuidar tu
              salud emocional durante tu vida universitaria.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                size="lg"
                className="btn-primary"
                onClick={() => go("register")}
              >
                Comenzar ahora <ArrowRight className="ml-2" size={18} />
              </Button>
              <Button
                size="lg"
                color="light"
                className="btn-secondary"
                onClick={() => scrollToSection("acompanamiento")}
              >
                Conocer la plataforma
              </Button>
            </div>
          </div>
          <img
            className="fade-edges mx-auto h-auto w-full max-w-112"
            src="/aluna/hero.png"
            alt="Ilustración de una estudiante abrazándose con calma rodeada de hojas"
            width={636}
            height={714}
            fetchPriority="high"
          />
        </section>

        <section id="acompanamiento" className="mt-16 scroll-mt-6 md:mt-24">
          <div className="text-center">
            <Title eyebrow="Cómo te acompaña Aluna">
              Un espacio para cada momento
            </Title>
          </div>
          <div className="mt-9 grid grid-cols-1 gap-5 md:grid-cols-3">
            {[
              {
                title: "Comprende cómo te sientes",
                text: "Registra tu estado de ánimo y descubre patrones con calma, sin juicios.",
              },
              {
                title: "Habla con profesionales",
                text: "Encuentra acompañamiento y reserva una cita de manera sencilla y privada.",
              },
              {
                title: "Encuentra un momento de calma",
                text: "Explora ejercicios, cuentos y recursos creados para tu bienestar cotidiano.",
              },
            ].map((item) => (
              <Card key={item.title} className="soft-card">
                <MiniTitle>{item.title}</MiniTitle>
                <div className="text-sm leading-6 text-muted">{item.text}</div>
              </Card>
            ))}
          </div>
        </section>

        <section id="recursos" className="mt-16 scroll-mt-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Title subtitle="Explora las categorías de bienestar de ALUNA.">
              Recursos para tu día a día
            </Title>
            <Button
              color="light"
              size="sm"
              className="nav-ghost hidden sm:flex"
              onClick={() => go("register")}
            >
              Ver todos <ArrowRight size={15} className="ml-1" />
            </Button>
          </div>
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {resourceItems.map((item) => (
              <Card key={item.name} className="soft-card">
                <div className="font-semibold text-ink">{item.name}</div>
                <div className="text-sm text-muted">{item.desc}</div>
              </Card>
            ))}
          </div>
        </section>

        <section
          id="muro-anonimo"
          className="mt-12 mb-12 scroll-mt-6"
          aria-label="Muro anónimo de ALUNA"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <Title
              eyebrow="Comunidad ALUNA"
              subtitle="Lee mensajes aprobados por el equipo de bienestar. No mostramos nombres."
            >
              Muro anónimo
            </Title>
            <Button
              className="btn-primary shrink-0"
              onClick={() => go("register")}
            >
              Escribir en el muro
            </Button>
          </div>
          {wall.loading ? (
            <p className="mt-5 text-sm text-muted" role="status">
              Cargando mensajes aprobados…
            </p>
          ) : wall.error ? (
            <p className="mt-5 text-sm text-danger" role="alert">
              No se pudieron cargar los mensajes: {wall.error}
            </p>
          ) : wall.data?.length ? (
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {wall.data.map((post) => (
                <Card key={post.id} className="soft-card min-w-0">
                  <div>
                    <div className="font-semibold text-ink">Participante anónimo</div>
                    <div className="text-sm text-muted">{post.category}</div>
                  </div>
                  <p translate="no" className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-muted">
                    {post.body}
                  </p>
                </Card>
              ))}
            </div>
          ) : (
            <p className="mt-5 text-sm text-muted">
              Aún no hay mensajes aprobados. Vuelve pronto para leer a la
              comunidad.
            </p>
          )}
        </section>

        <section id="profesionales" className="support-banner scroll-mt-6">
          <div>
            <div className="font-title text-2xl font-bold text-ink">
              ¿Eres profesional de la salud mental?
            </div>
            <div className="mt-2 max-w-xl text-sm leading-6 text-muted">
              Gestiona tu agenda, da seguimiento a tus pacientes y responde
              consultas de la comunidad desde un mismo lugar.
            </div>
          </div>
          <Button className="btn-primary" onClick={() => go("register")}>
            Unirme como profesional
          </Button>
        </section>
      </main>
      <footer className="border-t border-line bg-surface px-6 py-8">
        <div className="mx-auto flex max-w-7xl flex-col flex-wrap justify-between gap-5 md:flex-row md:items-center">
          <Logo />
          <div className="flex flex-wrap gap-1 text-sm text-muted">
            <Button color="light" size="xs" className="nav-ghost" data-policy-dialog="privacy">
              Privacidad
            </Button>
            <Button color="light" size="xs" className="nav-ghost" data-policy-dialog="terms">
              Términos
            </Button>
          </div>
          <div className="text-xs text-muted">
            Prototipo visual · Sin conexión clínica real
          </div>
          <RegionalFormats />
        </div>
      </footer>
    </div>
  );
}

function AuthFrame({
  title,
  text,
  register,
  go,
  children,
}: {
  title: string;
  text?: string;
  register: boolean;
  go: (view: PublicView) => void;
  children: ReactNode;
}) {
  return (
    <div className="auth-page">
      <div className="auth-shell">
        <div className="auth-visual-panel">
          <Button
            color="light"
            size="sm"
            className="nav-ghost w-fit -ml-3"
            onClick={() => go("landing")}
          >
            <ArrowLeft size={16} className="mr-2" /> Volver
          </Button>
          <Logo />
          <div className="mt-8 max-w-sm font-title text-3xl font-bold leading-tight text-ink">
            {title}
          </div>
          {text && (
            <div className="mt-3 max-w-xs text-sm leading-6 text-muted">
              {text}
            </div>
          )}
          <img
            className="fade-edges mx-auto mt-5 h-auto w-full max-w-36 md:max-w-56"
            src={register ? "/aluna/register.png" : "/aluna/login.png"}
            alt={register
              ? "Ilustración de una estudiante usando su portátil con tranquilidad"
              : "Ilustración de un estudiante respirando con los ojos cerrados"}
            width={register ? 354 : 348}
            height={register ? 426 : 570}
          />
        </div>
        <div className="flex items-center justify-center p-5 md:p-10">
          <Card className="soft-card w-full max-w-md">{children}</Card>
        </div>
      </div>
    </div>
  );
}

function Auth({
  view,
  go,
  enter,
}: {
  view: Exclude<PublicView, "landing">;
  go: (view: PublicView) => void;
  enter: (role: Role) => void;
}) {
  const [sent, setSent] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [accountType, setAccountType] = useState<"Persona" | "Profesional">(
    "Persona",
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [remember, setRemember] = useState(true);
  const [formError, setFormError] = useState("");

  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setFormError("");
    const source = getFeedbackSource();
    emitFeedback("progress", "Procesando solicitud.", source);
    try {
      if (view === "recover") {
        await authService.recover(email);
        setSent(true);
        emitFeedback("success", "Solicitud de recuperación enviada.", source);
        return;
      }
      if (view === "register") {
        if (!accepted)
          throw Error(
            "Debes aceptar los términos y la política de privacidad.",
          );
        await authService.register({
          name: fullName,
          email,
          password,
          role: accountType === "Profesional" ? "professional" : "student",
          accepted,
        });
        setRegistered(true);
        emitFeedback("success", "Registro completado correctamente.", source);
        return;
      }
      const user = await authService.login({ email, password, remember });
      enter(user.role);
      emitFeedback("success", "Inicio de sesión correcto.", source);
    } catch (e) {
      const message = (e as Error).message;
      setFormError(message);
      emitFeedback("error", message, source);
    } finally {
      setBusy(false);
    }
  };

  if ((view === "recover" && sent) || (view === "register" && registered)) {
    const professional = accountType === "Profesional";
    return (
      <div className="auth-page">
        <Card className="soft-card auth-card text-center">
          <div className="success-ring mx-auto">
            {view === "recover" ? <Mail size={30} /> : <Check size={32} />}
          </div>
          <Title>
            {view === "recover"
              ? "Revisa tu correo"
              : professional
                ? "Solicitud enviada"
                : "Tu cuenta está lista"}
          </Title>
          <div className="text-sm leading-6 text-muted">
            {view === "recover"
              ? "Si existe una cuenta asociada, recibirás instrucciones para restablecer tu contraseña."
              : professional
                ? "El equipo de administración verificará tus credenciales antes de activar tu acceso profesional."
                : "Te damos la bienvenida a Aluna. Puedes comenzar con tu cuestionario de orientación."}
          </div>
          <Button
            className="btn-primary"
            onClick={() =>
              view === "recover" || professional
                ? go("login")
                : enter("student")
            }
          >
            {view === "recover" || professional
              ? "Volver al inicio de sesión"
              : "Ir a mi espacio"}
          </Button>
        </Card>
      </div>
    );
  }

  const login = view === "login";
  const register = view === "register";

  return (
    <AuthFrame
      go={go}
      register={register}
      title={
        register
          ? "Crea tu cuenta y comienza tu camino de bienestar"
          : login
            ? "Bienvenido/a de nuevo"
            : "Recupera tu acceso"
      }
      text={
        login
          ? "Tu espacio seguro también te extraña."
          : view === "recover"
            ? "Te enviaremos instrucciones seguras a tu correo."
            : undefined
      }
    >
      <div className="font-title text-xl font-bold text-ink">
        {register
          ? "Crear mi cuenta"
          : login
            ? "Iniciar sesión"
            : "Recuperar contraseña"}
      </div>
      <div className="space-y-4">
        {register && (
          <div className="segmented" role="tablist" aria-label="Tipo de cuenta">
            {(["Persona", "Profesional"] as const).map((type) => (
              <Button
                key={type}
                color="light"
                size="sm"
                role="tab"
                aria-selected={accountType === type}
                className={accountType === type ? "segment-active" : "segment"}
                onClick={() => setAccountType(type)}
              >
                {type}
              </Button>
            ))}
          </div>
        )}
        {register && accountType === "Profesional" && (
          <Alert color="info">
            Las cuentas profesionales se activan después de verificar tus
            credenciales.
          </Alert>
        )}
        {register && (
          <Field label="Nombre completo">
            <TextInput
              placeholder="Ingresa tu nombre"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </Field>
        )}
        <Field label="Correo electrónico">
          <TextInput
            type="email"
            placeholder="tu@correo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </Field>
        {view !== "recover" && (
          <Field label="Contraseña">
            <PasswordInput
              value={password}
              onChange={setPassword}
              placeholder={
                register ? "Mínimo 8 caracteres" : "Ingresa tu contraseña"
              }
            />
          </Field>
        )}
        {login && (
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center gap-2">
              <Checkbox
                id="remember"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              <Label htmlFor="remember">Recordarme</Label>
            </div>
            <Button
              color="light"
              size="xs"
              className="nav-ghost"
              onClick={() => go("recover")}
            >
              ¿Olvidaste tu contraseña?
            </Button>
          </div>
        )}
        {register && (
          <div className="flex items-start gap-2">
            <Checkbox
              id="terms"
              className="mt-1"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
            />
            <Label htmlFor="terms" className="text-xs leading-5 text-muted">
              Acepto los Términos y Condiciones y la Política de Privacidad.
            </Label>
          </div>
        )}
        {formError && (
          <Alert color="failure" role="alert">
            {formError}
          </Alert>
        )}
        <Button disabled={busy} className="btn-primary w-full" onClick={submit}>
          {login
            ? "Iniciar sesión"
            : register
              ? "Crear cuenta"
              : "Enviar instrucciones"}
        </Button>
        <div className="text-center text-sm text-muted">
          {login ? "¿Aún no tienes cuenta?" : "¿Ya tienes una cuenta?"}
          <Button
            color="light"
            size="xs"
            className="ml-1 inline-flex nav-ghost"
            onClick={() => go(login ? "register" : "login")}
          >
            {login ? "Regístrate" : "Inicia sesión"}
          </Button>
        </div>
      </div>
    </AuthFrame>
  );
}

function PasswordInput({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <TextInput
        icon={LockKeyhole}
        type={visible ? "text" : "password"}
        placeholder={placeholder}
        sizing="lg"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <Button
        color="light"
        className="password-toggle nav-ghost"
        aria-label={visible ? "Ocultar contraseña" : "Mostrar contraseña"}
        onClick={() => setVisible((current) => !current)}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </Button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      {children}
    </div>
  );
}

function Workspace({
  role,
  uiState,
  logout,
  search,
}: {
  role: Role;
  uiState: UiState;
  logout: () => void;
  search: ReactNode;
}) {
  const [page, setPage] = useState("Inicio");
  const [query, setQuery] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [profileMenu, setProfileMenu] = useState(false);
  const main = useRef<HTMLElement>(null);
  const nav = navByRole[role];
  const footerNav = role === "student" ? studentFooterNav : emptyNav;
  useEffect(() => {
    const available: string[] = [...nav, ...footerNav].map(([label]) => label);
    const searchContent = (event: Event) => {
      const request = (event as CustomEvent<SearchRequest>).detail;
      if (!request?.query?.trim()) return;
      if (request.section && !available.includes(request.section)) return;
      setQuery(request.query);
      setPage(request.section ?? "Búsqueda");
      setMobileNav(false);
      setProfileMenu(false);
      main.current?.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    };
    window.addEventListener("aluna:search", searchContent);
    return () => window.removeEventListener("aluna:search", searchContent);
  }, [nav, footerNav]);
  const activePage = page === "Cuestionario" ? "Bienestar" : page;
  const go = (target: string) => {
    setPage(target);
    setMobileNav(false);
    setProfileMenu(false);
  };
  const renderLink = ([label, Icon]: readonly [string, typeof Home]) => (
    <Button
      key={label}
      color="light"
      className={`side-link ${activePage === label ? "active" : ""}`}
      aria-current={activePage === label ? "page" : undefined}
      onClick={() => go(label)}
    >
      <Icon size={18} />
      <span>{label}</span>
    </Button>
  );
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "open" : ""}`}>
        <div className="flex items-center justify-between">
          <Logo />
          <Button
            color="light"
            size="xs"
            className="lg:hidden"
            aria-label="Cerrar menú"
            onClick={() => setMobileNav(false)}
          >
            <X size={18} />
          </Button>
        </div>
        {role !== "student" && (
          <div className="role-chip">{roleLabels[role]}</div>
        )}
        <nav
          className="mt-7 flex-1 space-y-1"
          aria-label="Navegación principal"
        >
          {nav.map(renderLink)}
        </nav>
        <div className="space-y-1 border-t border-line pt-4">
          {footerNav.map(renderLink)}
          <Button color="light" className="side-link" onClick={logout}>
            <LogOut size={18} /> Cerrar sesión
          </Button>
        </div>
      </aside>
      {mobileNav && (
        <div className="nav-scrim" onClick={() => setMobileNav(false)} />
      )}

      <div className="min-w-0 flex-1">
        <header
          className="topbar"
          data-search-sections={JSON.stringify([...nav, ...footerNav].map(([label]) => label))}
        >
          <Button
            color="light"
            className="lg:hidden"
            aria-label="Abrir menú"
            onClick={() => setMobileNav(true)}
          >
            <Menu size={20} />
          </Button>
          {search}
          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2">
            <Button
              color="light"
              className="icon-button nav-ghost relative"
              aria-label="Abrir notificaciones"
              onClick={() => {
                if (role === "student") go("Notificaciones");
                else if (role === "professional") go("Consultas y alertas");
                else go("Moderación");
              }}
            >
              <Bell size={19} />
            </Button>
            <div className="relative">
              <Button
                color="light"
                className="profile-pill nav-ghost"
                aria-expanded={profileMenu}
                onClick={() => setProfileMenu((current) => !current)}
              >
                <span className="avatar">
                  {(currentUser?.name || "U").charAt(0)}
                </span>
                <span translate="no" className="hidden text-sm font-bold text-ink sm:block">
                  {currentUser?.name}
                </span>
                <ChevronDown size={15} className="text-muted" />
              </Button>
              {profileMenu && (
                <Card className="soft-card profile-menu">
                  {
                    <>
                      <Button
                        color="light"
                        size="sm"
                        className="side-link"
                        onClick={() => go("Configuración")}
                      >
                        <UserRound size={16} /> Mi perfil
                      </Button>
                      <Button
                        color="light"
                        size="sm"
                        className="side-link"
                        onClick={() => go("Ayuda")}
                      >
                        <CircleHelp size={16} /> Ayuda y soporte
                      </Button>
                    </>
                  }
                  <Button
                    color="light"
                    size="sm"
                    className="side-link"
                    onClick={logout}
                  >
                    <LogOut size={16} /> Cerrar sesión
                  </Button>
                </Card>
              )}
            </div>
          </div>
        </header>
        <main className="workspace" ref={main} tabIndex={-1}>
          <UiStateBoundary state={uiState} label={page} role={role}>
            {page === "Búsqueda" ? (
              <SearchResults query={query} />
            ) : (
              <RolePage role={role} page={page} navigate={go} />
            )}
          </UiStateBoundary>
        </main>
      </div>
    </div>
  );
}

export default function App({ children }: { children?: ReactNode }) {
  const [publicView, setPublicView] = useState<PublicView>("landing");
  const [role, setRole] = useState<Role | null>(null);
  const uiState: UiState = "ideal";
  const [ready, setReady] = useState(false);
  const [reset, setReset] = useState<string | null>(null);
  const [profileVersion, refreshProfile] = useState(0);
  const [sessionError, setSessionError] = useState("");
  const loadingStatus = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    loadingStatus.current?.removeAttribute("data-i18n-pending");
    setReset(new URLSearchParams(window.location.search).get("reset"));
    authService
      .me({ allowAnonymous: true })
      .then((u) => setRole(u.role))
      .catch(() => {})
      .finally(() => setReady(true));
    const expired = () => {
      setRole(null);
      setPublicView("login");
    };
    const updated = () => refreshProfile((n) => n + 1);
    window.addEventListener("aluna:unauthorized", expired);
    window.addEventListener("aluna:profile", updated);
    return () => {
      window.removeEventListener("aluna:unauthorized", expired);
      window.removeEventListener("aluna:profile", updated);
    };
  }, []);
  const screen = useMemo(() => {
    if (role)
      return (
        <Workspace
          role={role}
          uiState={uiState}
          search={children}
          logout={() => {
            void authService
              .logout()
              .then(() => {
                setRole(null);
                setPublicView("landing");
              })
              .catch((e) => setSessionError(e.message));
          }}
        />
      );
    if (publicView === "landing") return <Landing go={setPublicView} />;
    return <Auth view={publicView} go={setPublicView} enter={setRole} />;
  }, [publicView, role, uiState, profileVersion, children]);

  if (!ready)
    return (
      <p ref={loadingStatus} data-i18n-pending="" className="p-8" role="status">
        Cargando ALUNA…
      </p>
    );
  if (reset)
    return (
      <ResetPassword
        token={reset}
        done={() => {
          window.history.replaceState({}, "", window.location.pathname);
          setReset(null);
          setPublicView("login");
        }}
      />
    );
  if (role)
    return (
      <InteractionShell>
        {sessionError && <p role="alert">{sessionError}</p>}
        {screen}
      </InteractionShell>
    );

  const publicLabel =
    publicView === "landing"
      ? "Página principal"
      : publicView === "login"
        ? "Inicio de sesión"
        : publicView === "register"
          ? "Registro"
          : "Recuperación de contraseña";

  return (
    <InteractionShell>
      <UiStateBoundary state={uiState} label={publicLabel}>
        {screen}
      </UiStateBoundary>
    </InteractionShell>
  );
}
