// Simulador LOCAL de Supabase (solo pruebas): RPC estilo PostgREST + Auth mínima. Ejecuta con SET ROLE service_role.
import http from 'node:http';
import crypto from 'node:crypto';
import pg from 'pg';
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:local@127.0.0.1:5432/fx_test', max: 8 });
const SECRETA = 'sb_secret_dummy';
const usuarios = new Map(); // email -> {id,email,password,meta}
const tokens = new Map();   // token -> id
const firmas = new Map();
async function firma(fn) {
  if (firmas.has(fn)) return firmas.get(fn);
  const r = await pool.query(`select unnest(proargnames) n, unnest(proargtypes::regtype[]::text[]) t from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and proname=$1`, [fn]);
  const e = await pool.query(`select 1 from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='public' and proname=$1`, [fn]);
  const v = e.rowCount ? r.rows : null; firmas.set(fn, v); return v;
}
const pub = (u) => ({ id: u.id, aud: 'authenticated', role: 'authenticated', email: u.email, user_metadata: u.meta, app_metadata: {}, created_at: new Date().toISOString() });
const sesion = (u) => { const t = crypto.randomBytes(24).toString('hex'); tokens.set(t, u.id); return { access_token: t, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: 'r' + t, user: pub(u) }; };
const env = (res, s, b) => { res.writeHead(s, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' }); res.end(b === undefined ? '' : JSON.stringify(b)); };

http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return env(res, 204);
  let c = ''; for await (const x of req) c += x; const b = c ? JSON.parse(c) : {};
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname.startsWith('/rest/v1/rpc/')) {
      if (req.headers.apikey !== SECRETA) return env(res, 401, { message: 'clave no válida' });
      const fn = u.pathname.split('/').pop(); const f = await firma(fn);
      if (!f) return env(res, 404, { message: 'no existe ' + fn });
      const vals = f.map((a) => (b[a.n] === undefined ? null : a.t === 'jsonb' && b[a.n] !== null ? JSON.stringify(b[a.n]) : b[a.n]));
      const cli = await pool.connect();
      try {
        await cli.query('begin'); await cli.query('set local role service_role');
        const r = await cli.query(`select to_jsonb(public.${fn}(${f.map((a, i) => `${a.n} => $${i + 1}::${a.t}`).join(',')})) r`, vals);
        await cli.query('commit'); return env(res, 200, r.rows[0].r);
      } catch (e) { await cli.query('rollback'); return env(res, 400, { code: e.code, message: e.message }); } finally { cli.release(); }
    }
    if (u.pathname === '/auth/v1/signup') {
      if (usuarios.has(b.email)) return env(res, 422, { code: 'user_already_exists', msg: 'User already registered' });
      const n = { id: crypto.randomUUID(), email: b.email, password: b.password, meta: b.data ?? {} };
      usuarios.set(b.email, n); await pool.query('insert into auth.users(id,email) values ($1,$2)', [n.id, n.email]);
      return env(res, 200, sesion(n));
    }
    if (u.pathname === '/auth/v1/token') {
      const n = usuarios.get(b.email);
      if (!n || n.password !== b.password) return env(res, 400, { code: 'invalid_credentials', error: 'invalid_grant', error_description: 'Invalid login credentials', msg: 'Invalid login credentials' });
      return env(res, 200, sesion(n));
    }
    if (u.pathname === '/auth/v1/logout') return env(res, 204);
    if (u.pathname === '/auth/v1/user') {
      const id = tokens.get(String(req.headers.authorization ?? '').replace('Bearer ', ''));
      const n = [...usuarios.values()].find((x) => x.id === id);
      if (!n) return env(res, 401, { msg: 'invalid' });
      if (req.method === 'PUT' && b.password) n.password = b.password;
      return env(res, 200, pub(n));
    }
    if (u.pathname.startsWith('/auth/v1/admin/users/') && req.method === 'DELETE') {
      if (req.headers.apikey !== SECRETA) return env(res, 401, {});
      const id = u.pathname.split('/').pop();
      await pool.query('delete from auth.users where id=$1', [id]);
      for (const [k, v] of usuarios) if (v.id === id) usuarios.delete(k);
      return env(res, 200, {});
    }
    env(res, 404, { message: 'no implementado ' + u.pathname });
  } catch (e) { env(res, 500, { message: String(e) }); }
}).listen(54321, '127.0.0.1', () => console.log('mock supabase :54321'));
