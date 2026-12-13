import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from './db.js';
import { createApp } from './app.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const dbPath = process.env.DB_PATH || path.join(rootDir, 'data', 'jimma-science-cafe.sqlite');
const port = Number(process.env.PORT || 3001);

const db = createDatabase(dbPath);
const app = createApp(db, { distDir: path.join(rootDir, 'dist') });

app.listen(port, () => {
  console.log(`Jimma Science Cafe API listening on http://localhost:${port}`);
});
