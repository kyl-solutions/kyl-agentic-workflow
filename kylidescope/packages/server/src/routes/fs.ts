import { Router } from 'express';
import fs from 'fs';
import path from 'path';

export const fsRouter = Router();

interface TreeEntry {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: TreeEntry[];
}

const IGNORED = new Set([
  'node_modules', '.git', '.DS_Store', 'dist', '.next', '.turbo',
  '__pycache__', '.cache', '.vscode', 'coverage', '.env',
]);

function buildTree(dirPath: string, depth: number = 0, maxDepth: number = 3): TreeEntry[] {
  if (depth >= maxDepth) return [];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    return entries
      .filter(e => !IGNORED.has(e.name) && !e.name.startsWith('.'))
      .sort((a, b) => {
        // Directories first
        if (a.isDirectory() && !b.isDirectory()) return -1;
        if (!a.isDirectory() && b.isDirectory()) return 1;
        return a.name.localeCompare(b.name);
      })
      .map(e => {
        const fullPath = path.join(dirPath, e.name);
        if (e.isDirectory()) {
          return {
            name: e.name,
            path: fullPath,
            type: 'directory' as const,
            children: buildTree(fullPath, depth + 1, maxDepth),
          };
        }
        return { name: e.name, path: fullPath, type: 'file' as const };
      });
  } catch {
    return [];
  }
}

// GET /api/fs/tree?root=/path&depth=3
fsRouter.get('/fs/tree', (req, res) => {
  const root = (req.query.root as string) || process.cwd();
  const depth = parseInt(req.query.depth as string) || 3;

  if (!fs.existsSync(root)) {
    res.status(404).json({ error: 'Path not found' });
    return;
  }

  const tree = buildTree(root, 0, depth);
  res.json({ root, tree });
});

// GET /api/fs/read?path=/path/to/file
fsRouter.get('/fs/read', (req, res) => {
  const filePath = req.query.path as string;
  if (!filePath) {
    res.status(400).json({ error: 'path query param required' });
    return;
  }

  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }

  const stat = fs.statSync(filePath);
  if (stat.isDirectory()) {
    res.status(400).json({ error: 'Path is a directory' });
    return;
  }

  // Cap at 1MB to avoid loading huge files
  if (stat.size > 1024 * 1024) {
    res.status(413).json({ error: 'File too large (>1MB)' });
    return;
  }

  const content = fs.readFileSync(filePath, 'utf-8');
  const ext = path.extname(filePath).slice(1);

  res.json({
    path: filePath,
    name: path.basename(filePath),
    ext,
    content,
    size: stat.size,
  });
});

// GET /api/fs/list?path=/path — flat directory listing
fsRouter.get('/fs/list', (req, res) => {
  const dirPath = (req.query.path as string) || process.cwd();

  if (!fs.existsSync(dirPath)) {
    res.status(404).json({ error: 'Path not found' });
    return;
  }

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true })
      .filter(e => !IGNORED.has(e.name))
      .map(e => ({
        name: e.name,
        path: path.join(dirPath, e.name),
        type: e.isDirectory() ? 'directory' : 'file',
      }));

    res.json({ path: dirPath, entries });
  } catch (e) {
    res.status(500).json({ error: String(e) });
  }
});
