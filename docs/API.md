# API REST de ALUNA

Base local: `http://localhost:3000/api`.

Respuestas de éxito: `{ "data": ... }`. Errores: `{ "error": "mensaje" }`.

La autenticación utiliza cookie `aluna_session`, HttpOnly. En el navegador el cliente usa `credentials: "include"`. En Postman conserva la cookie que recibes al iniciar sesión. Para POST, PUT, PATCH y DELETE envía `Origin: http://localhost:3003`. Para cuerpos JSON añade `Content-Type: application/json`.

## Autenticación

| Método | Ruta | Acceso / cuerpo |
|---|---|---|
| GET | /health | Público: verifica la base |
| POST | /auth/register | `{name,email,password,role,accepted:true}`; role student o professional |
| POST | /auth/login | `{email,password,remember:true}` |
| POST | /auth/logout | Revoca la sesión actual |
| GET | /auth/me | Sesión: perfil actual |
| PATCH | /auth/me | Sesión: `{name,phone,career,specialty,license}` |
| PUT | /auth/password | Sesión: `{currentPassword,password}`; revoca todas sus sesiones |
| POST | /auth/recover | `{email}`; requiere SMTP |
| POST | /auth/reset | `{token,password}`; token recibido por correo |

## Administración y panel

| Método | Ruta | Acceso / cuerpo |
|---|---|---|
| GET | /dashboard | Sesión: indicadores del rol |
| GET | /users?role=student | Admin; roles student, professional, admin |
| POST | /users | Admin: `{name,email,password,role,active:true}` |
| PATCH | /users/:id | Admin: campos opcionales `{name,email,active}` |
| DELETE | /users/:id | Admin: baja lógica y revocación de sesiones |
| GET | /audit | Admin: últimas 200 operaciones |

## Bienestar y notificaciones

| Método | Ruta | Acceso / cuerpo |
|---|---|---|
| GET / POST | /moods | Estudiante; crear `{mood:1..5,note}` |
| GET / POST | /activities | Estudiante; crear `{activity}` usando una actividad del catálogo |
| GET / POST | /questionnaires | Estudiante; crear `{answers:[0,1,2,3,0,1,2,3]}` |
| GET | /notifications | Sesión: últimas 100 notificaciones propias |
| PATCH | /notifications/:id | Sesión: marcar notificación propia como leída |

Actividades: Respirar conscientemente, Caminar, Tomar agua, Pausa de descanso. Una finalización por actividad, usuario y día. Las ocho respuestas del cuestionario corresponden al orden definido en `frontend/src/domain/models.ts`.

## Citas y atención

| Método | Ruta | Acceso / cuerpo |
|---|---|---|
| GET | /professionals | Sesión: profesionales activos |
| GET | /slots | Sesión: horarios futuros disponibles |
| POST | /slots | Profesional: `{starts_at,ends_at,modality,location}` |
| GET | /appointments | Estudiante/profesional: citas propias |
| POST | /appointments | Estudiante: `{slot_id,motive}` |
| PATCH | /appointments/:id | Participante: `{status:"cancelled"}`; profesional asignado puede completar con `completed` |
| GET | /patients | Profesional: estudiantes con citas vinculadas no canceladas |
| GET / PUT | /appointments/:id/notes | Profesional asignado; guardar `{notes,next_steps}` |

Los identificadores son UUID. `starts_at` y `ends_at` se envían en ISO 8601 con zona UTC, por ejemplo `2027-01-20T15:00:00.000Z`. `modality` acepta `Videollamada` o `Presencial`.

## Comunidad y contenido

| Método | Ruta | Acceso / cuerpo |
|---|---|---|
| GET | /posts | Sesión: publicaciones aprobadas y propias |
| POST | /posts | Sesión: `{body,category}`; queda pendiente |
| PUT / DELETE | /posts/:id/like | Sesión: agregar/quitar apoyo |
| GET / POST | /posts/:id/comments | Sesión; crear `{body}`; queda pendiente |
| POST | /posts/:id/reports | Sesión: `{reason}` |
| GET | /moderation | Admin: publicaciones, comentarios y reportes pendientes |
| POST | /moderation | Admin: `{kind,id,status}`; kind post/comment/report, status published/hidden |
| GET | /content | Sesión: contenido publicado y borradores propios |
| POST | /content | Profesional/admin: `{kind,title,category,body,url,published}` |
| PUT | /content/:id | Autor profesional o admin: editar/publicar/despublicar |
| PUT / DELETE | /content/:id/favorite | Sesión: agregar/quitar favorito |

`category` del muro: Apoyo, Logros, Dudas o Consejos. `kind` de contenido: story o resource. `url` puede ser vacío o una URL http/https. Para retirar un recurso de la vista pública, guarda `published:false`.

## Ejemplo: crear un estudiante como administrador

Inicia sesión y conserva su cookie. Después:

```http
POST /api/users
Origin: http://localhost:3003
Content-Type: application/json
Cookie: aluna_session=TOKEN_DE_TU_SESION
```

```json
{
  "name": "María López",
  "email": "maria@tu-institucion.edu",
  "password": "UnaClavePropia123",
  "role": "student",
  "active": true
}
```

El frontend nunca obtiene `password_hash`. La contraseña no aparece en el listado ni puede recuperarse en texto plano.

## Códigos de respuesta

- 200: operación completada (incluidas las creaciones).
- 400: validación fallida o token de recuperación inválido.
- 401: sesión ausente/vencida, o credenciales incorrectas.
- 403: rol/origen no permitido o cuenta inactiva.
- 404: ruta o recurso no disponible para ese usuario.
- 409: duplicado, horario ocupado o estado incompatible.
- 429: demasiadas solicitudes.
- 503: SMTP no configurado.

Los listados de cuentas, citas y contenido son apropiados para el proyecto académico. Antes de un despliegue grande, añade paginación del servidor y políticas de archivo. El muro limita el resultado a 200 publicaciones; ánimo y actividades a 365 registros, auditoría a 200 y notificaciones a 100.
