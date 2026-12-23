import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, inject, it } from 'vitest';
import { createApp } from '../src/app.js';
import { createContainer } from '../src/container.js';
import { createConnection } from '../src/db/pool.js';
import { setupDatabase } from '../src/db/setup.js';

describe('Chạy trên máy chủ công khai', () => {
  const db = { ...inject('db'), database: `test_deploy_${process.pid}` };
  let dir;
  let container;
  let http;

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), '14group-'));
    await mkdir(join(dir, 'assets'));
    await writeFile(join(dir, 'index.html'), '<div id="root"></div>');
    await writeFile(join(dir, 'assets', 'app.js'), 'export {};');
    await setupDatabase(db, { bcryptRounds: 4, passwords: { staff: 'bi-mat-nv', manager: 'bi-mat-ql' } });
    container = createContainer({
      config: { db, staticDir: dir, jwtSecret: 'x', jwtExpiresIn: '8h', bcryptRounds: 4, airlineTimeoutMs: 5000, testSwitches: false },
    });
    http = request(createApp(container));
  });

  afterAll(async () => {
    await container?.close();
    const conn = await createConnection(inject('db'));
    await conn.query(`DROP DATABASE IF EXISTS ${db.database}`);
    await conn.end();
    await rm(dir, { recursive: true, force: true });
  });

  it('trả index.html cho mọi đường dẫn của giao diện', async () => {
    for (const path of ['/', '/admin/login', '/dang-nhap']) {
      const res = await http.get(path);
      expect(res.status).toBe(200);
      expect(res.text).toContain('id="root"');
    }
  });

  it('phục vụ tệp tĩnh, còn tệp và API không tồn tại trả 404', async () => {
    expect((await http.get('/assets/app.js')).status).toBe(200);
    expect((await http.get('/assets/khong-co.js')).status).toBe(404);
    expect((await http.get('/api/khong-co')).body.code).toBe('NOT_FOUND');
    expect((await http.get('/api/test-switches')).status).toBe(404);
  });

  it('dùng mật khẩu quản trị được cấp thay cho mật khẩu mẫu', async () => {
    const rows = await container.db.query('SELECT role, password_hash AS hash FROM staff_account');
    const hashes = Object.fromEntries(rows.map((r) => [r.role, r.hash]));
    expect(await bcrypt.compare('bi-mat-nv', hashes.STAFF)).toBe(true);
    expect(await bcrypt.compare('bi-mat-ql', hashes.MANAGER)).toBe(true);
    const login = await http.post('/api/admin/login').send({ email: 'quanly@14group.example', password: 'quanly123' });
    expect(login.status).toBe(401);
  });
});
