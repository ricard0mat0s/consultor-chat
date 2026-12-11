import { Inject, Injectable, Optional } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { CatalogMoto } from './worker.types.js';

export const MOTOS_CATALOG_PATH = 'MOTOS_CATALOG_PATH';

const DEFAULT_CATALOG_PATH = resolve(import.meta.dirname, '../../products.json');

function isCatalogMoto(entry: unknown): entry is CatalogMoto {
  if (typeof entry !== 'object' || entry === null) return false;
  const motoCandidate = entry as Record<string, unknown>;
  return (
    typeof motoCandidate.nome === 'string' &&
    motoCandidate.nome.trim().length > 0 &&
    typeof motoCandidate.categoria === 'string' &&
    motoCandidate.categoria.trim().length > 0 &&
    typeof motoCandidate.prazo === 'number' &&
    Number.isFinite(motoCandidate.prazo) &&
    typeof motoCandidate.valorParcela === 'number' &&
    Number.isFinite(motoCandidate.valorParcela)
  );
}

@Injectable()
export class MotosService {
  private readonly filePath: string;
  private cachedMotos: CatalogMoto[] | null = null;

  constructor(
    @Optional()
    @Inject(MOTOS_CATALOG_PATH)
    catalogPath?: string,
  ) {
    this.filePath =
      catalogPath ?? process.env.MOTOS_CATALOG_PATH ?? DEFAULT_CATALOG_PATH;
  }

  async findAll(): Promise<CatalogMoto[]> {
    if (this.cachedMotos !== null) {
      return this.cachedMotos;
    }

    const rawCatalogJson = await readFile(this.filePath, 'utf-8');
    const parsedCatalog: unknown = JSON.parse(rawCatalogJson);

    if (
      !Array.isArray(parsedCatalog) ||
      parsedCatalog.length === 0 ||
      !parsedCatalog.every(isCatalogMoto)
    ) {
      throw new Error(
        `Invalid moto catalog at ${this.filePath}: expected a non-empty array of motorcycles`,
      );
    }

    this.cachedMotos = parsedCatalog;
    return this.cachedMotos;
  }
}
