import fs from 'fs';
import path from 'path';

export interface TreeEntry {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: TreeEntry[];
}

export const IGNORED = new Set([
  'node_modules', '.git', '.DS_Store', 'dist', '.next', '.turbo',
  '__pycache__', '.cache', '.vscode', 'coverage', '.env',
]);

export function buildTree(dirPath: string, depth: number = 0, maxDepth: number = 3): TreeEntry[] {
  if (depth >= maxDepth) return [];

  try {
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    return entries
      .filter(e => !IGNORED.has(e.name) && !e.name.startsWith('.'))
      .sort((a, b) => {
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
