# Copias de seguridad de la base de datos

El plan gratuito de Supabase no hace copias automáticas. Este repositorio hace una **cada domingo a las
03:17 UTC** con GitHub Actions (`.github/workflows/copia-seguridad.yml`), gratis.

- Método recomendado por Supabase: `supabase db dump` (roles, esquema y datos, incluidos `auth.users`).
- El repositorio es **público**, así que la copia se **cifra con AES-256** (gpg, contraseña) antes de
  guardarse. Nunca se sube al código. Se guarda **90 días** en *Actions › Copia de seguridad › Artifacts*.
- Sin la contraseña de cifrado la copia es ilegible, también para quien la descargue.

## Puesta en marcha (una vez)

1. **Cadena de conexión.** Supabase › tu proyecto › botón **Connect** › **Session pooler** › copia la URI
   (`postgresql://postgres.vyiydiydzjvehhzpyrky:[YOUR-PASSWORD]@aws-…pooler.supabase.com:5432/postgres`).
   Sustituye `[YOUR-PASSWORD]` por la contraseña de la base de datos. Si no la recuerdas, cámbiala en
   **Database › Settings › Reset database password** (la web de FintradeX no la usa, no se rompe nada).
2. **Contraseña de cifrado.** Inventa una larga (20+ caracteres) y guárdala en tu gestor de contraseñas.
   **Si la pierdes, las copias no se pueden abrir.**
3. GitHub › `Fintradeapp/fintradex-web` › **Settings › Secrets and variables › Actions › New repository secret**:
   - `SUPABASE_DB_URL` = la cadena del paso 1
   - `BACKUP_PASSPHRASE` = la contraseña del paso 2
4. **Actions › Copia de seguridad › Run workflow** para hacer la primera copia y comprobar que sale en verde.

## Restaurar

```bash
gpg -d fintradex-bd-AAAA-MM-DD.tar.gz.gpg | tar -xz
```

```bash
psql --single-transaction --variable ON_ERROR_STOP=1 --file copia/roles.sql --file copia/schema.sql --command 'SET session_replication_role = replica' --file copia/data.sql --dbname "<cadena Session pooler del proyecto NUEVO>"
```

Restaura siempre en un **proyecto nuevo** de Supabase, nunca encima del de producción. Después hay que
volver a configurar en el proyecto nuevo: claves de la API (en Vercel), SMTP de Resend, plantillas de
correo y URL del sitio (ver `docs/CORREOS.md`). Guía oficial:
https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore

## Prueba realizada (9/12/2026)

Copia local → cifrado → descifrado → restauración en una base vacía: mismos usuarios, operaciones,
diario y claves. Con una contraseña incorrecta no se descifra y el archivo cifrado no contiene texto legible.
La primera ejecución real en GitHub se comprueba tras añadir los secretos.
