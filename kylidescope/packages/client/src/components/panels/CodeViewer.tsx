import { useState, useEffect } from 'react';

const BASE = '/api';

interface FileData {
  path: string;
  name: string;
  ext: string;
  content: string;
  size: number;
}

interface Props {
  filePath: string | null;
}

export function CodeViewer({ filePath }: Props) {
  const [file, setFile] = useState<FileData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!filePath) {
      setFile(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`${BASE}/fs/read?path=${encodeURIComponent(filePath)}`)
      .then(res => {
        if (!res.ok) throw new Error(`${res.status}: ${res.statusText}`);
        return res.json();
      })
      .then(data => {
        if (!cancelled) {
          setFile(data);
          setLoading(false);
        }
      })
      .catch(e => {
        if (!cancelled) {
          setError(String(e));
          setLoading(false);
        }
      });

    return () => { cancelled = true; };
  }, [filePath]);

  if (!filePath) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-signal-data/15 text-sm font-mono mb-1">SELECT A FILE</div>
          <div className="text-signal-data/10 text-xs font-mono">Click a file in the tree to view it</div>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <span className="text-signal-data/20 text-xs font-mono">Loading...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-full flex items-center justify-center px-4">
        <span className="text-signal-error/60 text-xs font-mono">{error}</span>
      </div>
    );
  }

  if (!file) return null;

  const lines = file.content.split('\n');

  return (
    <div className="h-full flex flex-col">
      {/* File header */}
      <div className="px-3 py-1.5 border-b border-signal-data/5 flex items-center gap-2 shrink-0">
        <span className="text-[10px] font-mono text-signal-data/60 font-bold">{file.name}</span>
        <span className="text-[8px] font-mono text-signal-data/25">{file.ext.toUpperCase()}</span>
        <span className="text-[8px] font-mono text-signal-data/15 ml-auto">
          {lines.length} lines · {formatSize(file.size)}
        </span>
      </div>

      {/* Code content */}
      <div className="flex-1 overflow-auto">
        <div className="flex min-w-0">
          {/* Line numbers */}
          <div className="shrink-0 select-none text-right pr-3 pl-2 py-2 border-r border-signal-data/5">
            {lines.map((_, i) => (
              <div key={i} className="text-[10px] font-mono text-signal-data/15 leading-[1.6]">
                {i + 1}
              </div>
            ))}
          </div>

          {/* Code */}
          <pre className="flex-1 px-3 py-2 overflow-x-auto">
            <code className="text-[11px] font-mono text-signal-data/60 leading-[1.6] block">
              {file.content}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
