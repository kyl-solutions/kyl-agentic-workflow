import { useState, useEffect, useCallback } from 'react';

const BASE = '/api';

interface TreeEntry {
  name: string;
  path: string;
  type: 'file' | 'directory';
  children?: TreeEntry[];
}

interface Props {
  rootPath?: string;
  label?: string;
  onFileSelect: (filePath: string) => void;
  selectedFile: string | null;
  onPathCopy?: (path: string) => void;
}

export function FileTree({ rootPath, label, onFileSelect, selectedFile, onPathCopy }: Props) {
  const [tree, setTree] = useState<TreeEntry[]>([]);
  const [root, setRoot] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandSignal, setExpandSignal] = useState(0);
  const [collapseSignal, setCollapseSignal] = useState(0);

  const fetchTree = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ depth: '4' });
      if (rootPath) params.set('root', rootPath);
      const res = await fetch(`${BASE}/fs/tree?${params}`);
      if (!res.ok) throw new Error('Failed to load');
      const data = await res.json();
      setTree(data.tree);
      setRoot(data.root);
    } catch (e) {
      setError(String(e));
    }
    setLoading(false);
  }, [rootPath]);

  useEffect(() => {
    fetchTree();
  }, [fetchTree]);

  if (loading) {
    return (
      <div className="py-4 flex items-center justify-center">
        <span className="text-signal-data/20 text-xs font-mono">Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-4 flex items-center justify-center px-3">
        <span className="text-signal-error/50 text-[10px] font-mono">{error}</span>
      </div>
    );
  }

  const displayRoot = root.split('/').slice(-2).join('/');

  return (
    <div className="flex flex-col h-full">
      {/* Root path + controls */}
      <div className="px-3 py-1 flex items-center gap-1 shrink-0">
        <span className="text-[9px] font-mono text-signal-data/20 truncate flex-1" title={root}>
          {displayRoot}
        </span>
        <button
          onClick={() => setExpandSignal(s => s + 1)}
          className="text-[10px] font-mono text-signal-data/20 hover:text-signal-data/50 transition-colors px-1"
          title="Expand all"
        >
          ⊞
        </button>
        <button
          onClick={() => setCollapseSignal(s => s + 1)}
          className="text-[10px] font-mono text-signal-data/20 hover:text-signal-data/50 transition-colors px-1"
          title="Collapse all"
        >
          ⊟
        </button>
        <button
          onClick={fetchTree}
          className="text-[10px] font-mono text-signal-data/20 hover:text-signal-data/50 transition-colors px-1"
          title="Refresh"
        >
          ↻
        </button>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto px-1 py-1">
        {tree.length === 0 ? (
          <div className="text-signal-data/15 text-xs font-mono px-2 py-4 text-center">Empty</div>
        ) : (
          tree.map(entry => (
            <TreeNode
              key={entry.path}
              entry={entry}
              depth={0}
              onFileSelect={onFileSelect}
              selectedFile={selectedFile}
              onPathCopy={onPathCopy}
              expandSignal={expandSignal}
              collapseSignal={collapseSignal}
            />
          ))
        )}
      </div>
    </div>
  );
}

function TreeNode({
  entry,
  depth,
  onFileSelect,
  selectedFile,
  onPathCopy,
  expandSignal,
  collapseSignal,
}: {
  entry: TreeEntry;
  depth: number;
  onFileSelect: (path: string) => void;
  selectedFile: string | null;
  onPathCopy?: (path: string) => void;
  expandSignal: number;
  collapseSignal: number;
}) {
  const [expanded, setExpanded] = useState(depth < 1);

  useEffect(() => {
    if (expandSignal > 0) setExpanded(true);
  }, [expandSignal]);

  useEffect(() => {
    if (collapseSignal > 0) setExpanded(false);
  }, [collapseSignal]);
  const isDir = entry.type === 'directory';
  const isSelected = entry.path === selectedFile;

  const icon = isDir
    ? expanded ? '▾' : '▸'
    : extIcon(entry.name);

  const copyPath = (e: React.MouseEvent) => {
    e.stopPropagation();
    const formatted = `@${entry.path}`;
    navigator.clipboard.writeText(formatted);
    onPathCopy?.(formatted);
  };

  return (
    <div>
      <div
        className={`group w-full flex items-center gap-1.5 py-[3px] rounded transition-colors cursor-pointer ${
          isSelected
            ? 'bg-signal-data/10 text-signal-data/90'
            : 'text-signal-data/45 hover:bg-signal-data/[0.04] hover:text-signal-data/70'
        }`}
        style={{ paddingLeft: `${depth * 14 + 8}px`, paddingRight: '8px' }}
        onClick={() => {
          if (isDir) {
            setExpanded(!expanded);
          } else {
            onFileSelect(entry.path);
          }
        }}
      >
        <span className={`text-[10px] w-3 text-center shrink-0 ${isDir ? 'text-signal-data/30' : 'text-signal-data/20'}`}>
          {icon}
        </span>
        <span className="text-[11px] font-mono truncate flex-1">{entry.name}</span>
        {/* Copy path button — appears on hover */}
        <button
          onClick={copyPath}
          className="opacity-0 group-hover:opacity-100 text-[8px] font-mono text-signal-data/25 hover:text-signal-data/60 transition-opacity shrink-0"
          title="Copy path"
        >
          @
        </button>
      </div>

      {isDir && expanded && entry.children && entry.children.length > 0 && (
        <div>
          {entry.children.map(child => (
            <TreeNode
              key={child.path}
              entry={child}
              depth={depth + 1}
              onFileSelect={onFileSelect}
              selectedFile={selectedFile}
              onPathCopy={onPathCopy}
              expandSignal={expandSignal}
              collapseSignal={collapseSignal}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function extIcon(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'ts': case 'tsx': return '◇';
    case 'js': case 'jsx': return '◆';
    case 'json': return '{}';
    case 'css': return '◈';
    case 'md': return '¶';
    case 'html': return '◁';
    case 'svg': case 'png': case 'jpg': return '◎';
    default: return '·';
  }
}
