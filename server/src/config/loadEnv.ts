import dotenv from 'dotenv';
import path from 'node:path';

// Neon CLI writes project credentials at the repository root by default.
// Load those first so they take precedence over the local SQLite server/.env.
dotenv.config({ path: path.resolve(process.cwd(), '../.env.local') });
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
