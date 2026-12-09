# Materiales de formación (ebook, curso de Claude, prompts y casos)

Solo los usuarios registrados pueden leer el texto completo y descargar los PDF.

- **En el repositorio (público)** solo está `src/contenido/indices.json`: títulos, estructura y la ficha corta de cada prompt.
- **En Supabase** (migración `supabase/014_materiales_privados.sql`) están el HTML de cada sección (`fx.materiales`) y los PDF, en partes de 1 MB (`fx.materiales_pdf`). Las tablas no tienen acceso para `anon` ni `authenticated`; solo el servidor las lee con la clave secreta.
- **La API** (`/api/lectura/<libro>/<seccion>`, `/api/lectura/prompts`, `/api/descargas/<id>`) responde 401 si no hay sesión.
- **Quién tiene acceso** se decide en un único sitio: `exigirAccesoMateriales` en `src/lib/servidor/contenido.ts`. Para exigir un plan de pago, se comprueba ahí y se responde 403 con `codigo: 'plan'`.

## Actualizar el contenido

1. Pon las ediciones originales (HTML y PDF) en `../FINTRADEX`.
2. `npm run materiales:importar`: genera `src/contenido/indices.json` (se sube a git) y `.materiales/` (contenido completo; está en `.gitignore`, nunca se sube).
3. Sube el contenido a la base de datos con un token personal de Supabase (Account › Access Tokens), sin escribirlo en ningún archivo:

   ```bash
   SUPABASE_ACCESS_TOKEN=... node scripts/subir-materiales.mjs vyiydiydzjvehhzpyrky
   ```

   El script vacía las tablas, sube todo y muestra el número de secciones y bytes de cada libro para comprobarlo.
4. Si cambian los títulos o el número de secciones, haz commit de `indices.json` y despliega.
