/** JSON save/load utilities for pipeline data. */

import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, renameSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));

export const DATA_DIR = join(__dirname, "..", ".data");
export const ARTICLES_DIR = join(DATA_DIR, "articles");
export const OPTIMIZED_DIR = join(DATA_DIR, "optimized");

function ensureDir(dir: string): void {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

/** Write via a temporary file, so a crash can't leave a half-written one. */
function writeAtomic(path: string, content: string): void {
  const temp = `${path}.tmp`;
  writeFileSync(temp, content);
  renameSync(temp, path);
}

/** Save articles to pipeline/.data/articles/{filename} */
export function saveArticles(filename: string, data: unknown): void {
  ensureDir(ARTICLES_DIR);
  const path = join(ARTICLES_DIR, filename);
  writeAtomic(path, JSON.stringify(data, null, 2));
  console.log(`  Saved ${path}`);
}

/** Load articles from pipeline/.data/articles/{filename}. Returns null if missing. */
export function loadArticles<T>(filename: string): T | null {
  const path = join(ARTICLES_DIR, filename);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8"));
}

/** Save data to pipeline/.data/{filename} (top-level, not articles/) */
export function saveData(filename: string, data: unknown): void {
  ensureDir(DATA_DIR);
  const path = join(DATA_DIR, filename);
  writeAtomic(path, JSON.stringify(data, null, 2));
  console.log(`  Saved ${path}`);
}

/** Load data from pipeline/.data/{filename}. Returns null if missing. */
export function loadData<T>(filename: string): T | null {
  const path = join(DATA_DIR, filename);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8"));
}

/** When pipeline/.data/{filename} was last written. Returns null if missing. */
export function dataModifiedAt(filename: string): Date | null {
  const path = join(DATA_DIR, filename);
  return existsSync(path) ? statSync(path).mtime : null;
}

/** Save optimized frontend data to pipeline/.data/optimized/{filename} */
export function saveOptimized(filename: string, data: unknown): void {
  ensureDir(OPTIMIZED_DIR);
  const path = join(OPTIMIZED_DIR, filename);
  writeAtomic(path, JSON.stringify(data));
  console.log(`  Saved ${path}`);
}
