import fs from 'node:fs';
import path from 'node:path';
import { createSeedData } from './seed-data.mjs';

export class LocalStorageEngine {
  constructor(dataFilePath) {
    this.dataFilePath = dataFilePath;
    this.ensureInitialized();
  }

  ensureInitialized() {
    const dir = path.dirname(this.dataFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.dataFilePath)) {
      const seed = createSeedData();
      this.writeRaw(seed);
    }
  }

  read() {
    this.ensureInitialized();
    const content = fs.readFileSync(this.dataFilePath, 'utf-8');
    return JSON.parse(content);
  }

  write(data) {
    const nextData = {
      ...data,
      meta: {
        ...(data.meta || {}),
        schemaVersion: '0.0.1',
        updatedAt: new Date().toISOString()
      }
    };
    this.writeRaw(nextData);
    return nextData;
  }

  writeRaw(data) {
    const dir = path.dirname(this.dataFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.dataFilePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.dataFilePath);
  }

  resetToSeed() {
    const seed = createSeedData();
    this.writeRaw(seed);
    return seed;
  }
}
