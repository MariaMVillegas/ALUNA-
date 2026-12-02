-- ALUNA - PostgreSQL
-- Migración desde MySQL 8.0 / MariaDB 10.4+
-- Ejecutar en la base de datos PostgreSQL creada en Render.
-- No elimina tablas ni datos existentes.

BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id CHAR(36) PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'professional', 'admin')),
    active BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at TIMESTAMP NULL,
    phone VARCHAR(30) NOT NULL DEFAULT '',
    career VARCHAR(120) NOT NULL DEFAULT '',
    specialty VARCHAR(120) NOT NULL DEFAULT '',
    license VARCHAR(60) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash CHAR(64) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
    token_hash CHAR(64) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS moods (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    mood SMALLINT NOT NULL CHECK (mood BETWEEN 1 AND 5),
    note TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_completions (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    activity VARCHAR(100) NOT NULL,
    day DATE NOT NULL,
    UNIQUE (user_id, activity, day)
);

CREATE TABLE IF NOT EXISTS questionnaires (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    answers JSON NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS slots (
    id CHAR(36) PRIMARY KEY,
    professional_id CHAR(36) NOT NULL REFERENCES users(id),
    starts_at TIMESTAMP NOT NULL,
    ends_at TIMESTAMP NOT NULL,
    modality VARCHAR(20) NOT NULL CHECK (modality IN ('Videollamada', 'Presencial')),
    location VARCHAR(500) NOT NULL DEFAULT '',
    UNIQUE (professional_id, starts_at),
    CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS appointments (
    id CHAR(36) PRIMARY KEY,
    slot_id CHAR(36) NOT NULL REFERENCES slots(id),
    student_id CHAR(36) NOT NULL REFERENCES users(id),
    motive VARCHAR(500) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('confirmed', 'cancelled', 'completed')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_appointments_slot_status
    ON appointments(slot_id, status);
CREATE INDEX IF NOT EXISTS idx_appointments_student_status
    ON appointments(student_id, status);

CREATE TABLE IF NOT EXISTS session_notes (
    id CHAR(36) PRIMARY KEY,
    appointment_id CHAR(36) NOT NULL UNIQUE REFERENCES appointments(id),
    notes TEXT NOT NULL,
    next_steps TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS posts (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    category VARCHAR(60) NOT NULL,
    body TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'published', 'hidden')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS comments (
    id CHAR(36) PRIMARY KEY,
    post_id CHAR(36) NOT NULL REFERENCES posts(id),
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    body TEXT NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'published', 'hidden')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS likes (
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    post_id CHAR(36) NOT NULL REFERENCES posts(id),
    PRIMARY KEY (user_id, post_id)
);

CREATE TABLE IF NOT EXISTS reports (
    id CHAR(36) PRIMARY KEY,
    post_id CHAR(36) NOT NULL REFERENCES posts(id),
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    reason VARCHAR(500) NOT NULL,
    resolved BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS content (
    id CHAR(36) PRIMARY KEY,
    kind VARCHAR(20) NOT NULL CHECK (kind IN ('story', 'resource')),
    title VARCHAR(180) NOT NULL,
    category VARCHAR(80) NOT NULL,
    body TEXT NOT NULL,
    url VARCHAR(500) NOT NULL DEFAULT '',
    published BOOLEAN NOT NULL DEFAULT TRUE,
    created_by CHAR(36) NOT NULL REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS favorites (
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    content_id CHAR(36) NOT NULL REFERENCES content(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, content_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id CHAR(36) PRIMARY KEY,
    user_id CHAR(36) NOT NULL REFERENCES users(id),
    message VARCHAR(500) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_log (
    id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    actor_id CHAR(36) NULL REFERENCES users(id),
    action VARCHAR(100) NOT NULL,
    target_id CHAR(36) NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

COMMIT;

-- ------------------------------------------------------------
-- Cuentas de demostración
-- Solo para entornos de demostración/desarrollo.
-- ------------------------------------------------------------

BEGIN;

INSERT INTO users
    (id, name, email, password_hash, role, active, career, specialty)
VALUES
('10000000-0000-4000-8000-000000000001','Administrador ALUNA','admin@aluna.test','1f0a2213901462ba675831a334c3226f:1df7622056eb2535a693e9cfad5d97317898761783746a0a4e2b990e119a8f9cfd0b306ba5fc91d0be7e2df34af1e161695a276c23e737f8fbbd7dcc6f98a92d','admin',TRUE,'',''),
('10000000-0000-4000-8000-000000000002','Profesional Demo 1','profesional1@aluna.test','9460b661d279b2e4327f41eadb8abaf0:062e3bbb8920db0f9d10e1bb4b476708587e28af194b6291f4817992364535e8a3a69ae1afd93e9faa5a599dd08bc4ef9e891f9ecbd2890eaae3f5a6f4169f6a','professional',TRUE,'','Psicología educativa'),
('10000000-0000-4000-8000-000000000003','Profesional Demo 2','profesional2@aluna.test','2c8c38748e0ea346fc4ab7a029443093:bbe45c1ebda2216be91679b3e57dae0d54522c2104f6b40cbe71327c2fd6daa9af4fadb91de49003d0077bb919abc0eaaeb457febaaa189a3314a8c3dcc471c9','professional',TRUE,'','Orientación psicológica'),
('10000000-0000-4000-8000-000000000004','Estudiante Demo 1','estudiante1@aluna.test','25a457dcf0e6a0dddaafb55adea9483d:505cd1200e5dacc753df6de0a5718cdb7ad38739833a60a21bd9c3f62a5790c393c555d73e1a65458244bec13a5f11ac03999375042c4788c8dd93f9314d874f','student',TRUE,'Ingeniería Informática',''),
('10000000-0000-4000-8000-000000000005','Estudiante Demo 2','estudiante2@aluna.test','c598f4e698f824939d21f2a814dca9d1:cf1f18bb81251b74cb718eb13cfb22177b021895c353bbe35c6221e446d673348c3e5fab8cd8617fc8851f76a22fe0197921b1e602dac35648f63f3bc39b7a7c','student',TRUE,'Ingeniería Informática','')
ON CONFLICT (email) DO UPDATE SET
    password_hash = EXCLUDED.password_hash,
    active = TRUE,
    deleted_at = NULL,
    role = EXCLUDED.role;

COMMIT;

-- Verificar cuentas de demostración
SELECT email, role, active, deleted_at
FROM users
WHERE email IN (
    'admin@aluna.test',
    'profesional1@aluna.test',
    'profesional2@aluna.test',
    'estudiante1@aluna.test',
    'estudiante2@aluna.test'
);

-- ------------------------------------------------------------
-- Contenido de demostración
-- ------------------------------------------------------------

INSERT INTO content
    (id, kind, title, category, body, url, published, created_by)
SELECT
    '10000000-0000-4000-8000-000000000071',
    'story',
    'El faro entre la niebla',
    'Para dormir',
    'En una pequeña isla, un faro iluminaba el mar cada noche. Cuando la niebla cubría el horizonte, su luz seguía girando, tranquila y constante. Un viajero encontró refugio junto a la ventana del faro. Escuchó las olas y dejó que sus pensamientos pasaran sin perseguirlos. No tenía que resolver nada aquella noche. Poco a poco, el viento se hizo suave. El viajero cerró los ojos, sabiendo que podía descansar hasta la mañana.',
    '/aluna/audio/faro.mp3',
    TRUE,
    u.id
FROM users u
WHERE u.role IN ('admin', 'professional')
  AND u.id = (
      SELECT id FROM users
      WHERE role IN ('admin', 'professional')
      ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id
      LIMIT 1
  )
ON CONFLICT (id) DO NOTHING;

INSERT INTO content
    (id, kind, title, category, body, url, published, created_by)
SELECT
    '10000000-0000-4000-8000-000000000072',
    'story',
    'Un nuevo amanecer',
    'Autoestima',
    'Una joven caminaba por la orilla del río cuando vio aparecer los primeros rayos del sol. Recordó que cada día tiene un comienzo distinto. No necesitaba hacerlo todo perfecto. Podía avanzar a su ritmo, apreciar las pequeñas cosas y aprender de sus pasos. Se sentó junto al agua y observó cómo la luz cambiaba lentamente. Al regresar a casa, llevó consigo una idea sencilla: hoy podía empezar de nuevo.',
    '/aluna/audio/amanecer.mp3',
    TRUE,
    u.id
FROM users u
WHERE u.id = (
    SELECT id FROM users
    WHERE role IN ('admin', 'professional')
    ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id
    LIMIT 1
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO content
    (id, kind, title, category, body, url, published, created_by)
SELECT
    '10000000-0000-4000-8000-000000000073',
    'story',
    'El bosque tranquilo',
    'Ansiedad',
    'En un bosque de árboles altos, un sendero llevaba a un claro silencioso. Allí, las hojas se movían con la brisa y un arroyo recorría las piedras. Una caminante se sentó a escuchar. Respiró a su propio ritmo y observó los colores del paisaje. No había prisa por llegar a ningún sitio. Cuando decidió seguir, guardó el recuerdo de aquel pequeño espacio de tranquilidad.',
    '/aluna/audio/bosque.mp3',
    TRUE,
    u.id
FROM users u
WHERE u.id = (
    SELECT id FROM users
    WHERE role IN ('admin', 'professional')
    ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id
    LIMIT 1
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO content
    (id, kind, title, category, body, url, published, created_by)
SELECT
    '10000000-0000-4000-8000-000000000074',
    'story',
    'Cielo de lavanda',
    'Naturaleza',
    'Al caer la tarde, el cielo se tiñó de lavanda sobre un jardín de flores. Un pequeño colibrí encontró una rama donde reposar. Desde allí miró las nubes y escuchó el sonido de las hojas. La noche llegó lentamente, mientras las estrellas aparecían una a una. El jardín quedó en calma. El colibrí recogió sus alas y descansó, esperando la luz del nuevo día.',
    '/aluna/audio/cielo.mp3',
    TRUE,
    u.id
FROM users u
WHERE u.id = (
    SELECT id FROM users
    WHERE role IN ('admin', 'professional')
    ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, id
    LIMIT 1
)
ON CONFLICT (id) DO NOTHING;

-- Verificación final
SELECT 'users' AS tabla, COUNT(*) AS registros FROM users
UNION ALL SELECT 'content', COUNT(*) FROM content;
