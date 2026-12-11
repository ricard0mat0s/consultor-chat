import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';
import { MotosService } from './motos.service.js';

describe('MotosService', () => {
  let tempDir: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'motos-service-test-'));
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('should load at least 10 motorcycles from the default api/products.json catalog', async () => {
    const service = new MotosService();

    const motos = await service.findAll();

    expect(motos.length).toBeGreaterThanOrEqual(10);
    for (const moto of motos) {
      expect(typeof moto.nome).toBe('string');
      expect(moto.nome.length).toBeGreaterThan(0);
      expect(typeof moto.categoria).toBe('string');
      expect(typeof moto.prazo).toBe('number');
      expect(typeof moto.valorParcela).toBe('number');
    }
  });

  it('should cache the parsed catalog in memory after the first read', async () => {
    const filePath = join(tempDir, 'products.json');
    const initialCatalog = [
      {
        nome: 'Moto Teste 250',
        categoria: 'street',
        prazo: 60,
        valorParcela: 450,
      },
    ];
    await writeFile(filePath, JSON.stringify(initialCatalog), 'utf-8');

    const service = new MotosService(filePath);
    const firstCatalog = await service.findAll();

    // Mutate file on disk; cached catalog should still be returned
    await writeFile(filePath, '[]', 'utf-8');
    const secondCatalog = await service.findAll();

    expect(firstCatalog).toEqual(initialCatalog);
    expect(secondCatalog).toEqual(initialCatalog);
  });

  it('should throw when the catalog file does not contain a valid array of motos', async () => {
    const filePath = join(tempDir, 'invalid.json');
    await writeFile(filePath, JSON.stringify({ notAnArray: true }), 'utf-8');

    const service = new MotosService(filePath);

    await expect(service.findAll()).rejects.toThrow(/catalog/i);
  });

  it('should throw when a catalog entry is missing required fields', async () => {
    const filePath = join(tempDir, 'malformed-entry.json');
    await writeFile(
      filePath,
      JSON.stringify([{ nome: 'Sem Preco', categoria: 'street' }]),
      'utf-8',
    );

    const service = new MotosService(filePath);

    await expect(service.findAll()).rejects.toThrow(/catalog/i);
  });

  it('should throw when the catalog file is missing', async () => {
    const service = new MotosService(join(tempDir, 'does-not-exist.json'));

    await expect(service.findAll()).rejects.toThrow();
  });
});
