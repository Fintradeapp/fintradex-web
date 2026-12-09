/* eslint-disable @typescript-eslint/no-explicit-any */
// Conector MCP: protocolo y garantía de SOLO LECTURA (sin base de datos).
import { describe, expect, it } from 'vitest';
import { atenderMensaje, HERRAMIENTAS, formatoClave, hashClave, nuevaClave, VERSIONES } from '@/lib/servidor/mcp';

const uid = '00000000-0000-0000-0000-000000000000';
const pedir = (method: string, params?: Record<string, unknown>) => atenderMensaje({ jsonrpc: '2.0', id: 1, method, params }, uid) as Promise<any>;

describe('conector MCP', () => {
  it('initialize negocia la versión y se presenta como solo lectura', async () => {
    const r = await pedir('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
    expect(r.result.protocolVersion).toBe('2025-06-18');
    expect(r.result.capabilities).toEqual({ tools: { listChanged: false } });
    expect(r.result.instructions).toMatch(/SOLO LECTURA/);
    const otra = await pedir('initialize', { protocolVersion: '1999-01-01' });
    expect(otra.result.protocolVersion).toBe(VERSIONES[0]);
  });
  it('todas las herramientas son de lectura y ninguna sirve para operar', async () => {
    const r = await pedir('tools/list');
    expect(r.result.tools.length).toBe(9);
    for (const t of r.result.tools) {
      expect(t.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false });
      expect(t.name).toMatch(/^(ver|consultar|listar|resumen)_/);
      expect(t.inputSchema.type).toBe('object');
    }
    expect(HERRAMIENTAS.map((h) => h.name)).toContain('ver_estadisticas');
  });
  it('rechaza herramientas inexistentes y peticiones mal formadas', async () => {
    expect((await pedir('tools/call', { name: 'crear_orden', arguments: {} })).error.code).toBe(-32602);
    expect((await pedir('metodo/raro')).error.code).toBe(-32601);
    expect(((await atenderMensaje({ id: 1, method: 'ping' } as any, uid)) as any).error.code).toBe(-32600);
    expect(await atenderMensaje({ jsonrpc: '2.0', method: 'notifications/initialized' }, uid)).toBeNull();
    expect((await pedir('ping')).result).toEqual({});
  });
  it('valida los argumentos sin llegar a la base de datos', async () => {
    const r = await pedir('tools/call', { name: 'consultar_precios', arguments: { simbolos: [] } });
    expect(r.result.isError).toBe(true);
  });
  it('claves: formato, aleatoriedad y hash', () => {
    const a = nuevaClave(), b = nuevaClave();
    expect(formatoClave(a)).toBe(true); expect(a).not.toBe(b);
    expect(formatoClave('fxmcp_corta')).toBe(false); expect(formatoClave('otra_' + a.slice(6))).toBe(false);
    expect(hashClave(a)).toMatch(/^[0-9a-f]{64}$/); expect(hashClave(a)).not.toContain(a);
  });
});
