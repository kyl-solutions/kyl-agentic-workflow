import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

// Use same host:port as page (Vite proxies /ws → backend)
const WS_URL = `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/terminal`;

export function XTerminal() {
  const containerRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const fitRef = useRef<FitAddon | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const term = new Terminal({
      fontFamily: 'JetBrains Mono, Menlo, Monaco, monospace',
      fontSize: 13,
      lineHeight: 1.3,
      cursorBlink: true,
      cursorStyle: 'bar',
      theme: {
        background: '#0a0a1a',
        foreground: '#c8c8d8',
        cursor: '#66e0a0',
        cursorAccent: '#0a0a1a',
        selectionBackground: '#334455',
        black: '#0a0a1a',
        red: '#ff6b6b',
        green: '#66e0a0',
        yellow: '#ffd93d',
        blue: '#6b8aff',
        magenta: '#c084fc',
        cyan: '#67e8f9',
        white: '#c8c8d8',
        brightBlack: '#4a4a5a',
        brightRed: '#ff8a8a',
        brightGreen: '#88f0b8',
        brightYellow: '#ffe066',
        brightBlue: '#8aa8ff',
        brightMagenta: '#d8a0ff',
        brightCyan: '#88f0f0',
        brightWhite: '#f0f0ff',
      },
    });

    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(containerRef.current);
    fit.fit();

    termRef.current = term;
    fitRef.current = fit;

    // Connect WebSocket to PTY server
    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onopen = () => {
      // Send initial size
      ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === 'output') {
          term.write(msg.data);
        } else if (msg.type === 'exit') {
          term.write('\r\n\x1b[90m[Process exited]\x1b[0m\r\n');
        }
      } catch {
        // Raw data fallback
        term.write(event.data);
      }
    };

    ws.onerror = () => {
      term.write('\x1b[31m[Terminal connection error — is the server running?]\x1b[0m\r\n');
    };

    ws.onclose = () => {
      term.write('\r\n\x1b[90m[Connection closed]\x1b[0m\r\n');
    };

    // Terminal input → WebSocket
    term.onData((data) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'input', data }));
      }
    });

    // Handle resize
    const resizeObserver = new ResizeObserver(() => {
      try {
        fit.fit();
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'resize', cols: term.cols, rows: term.rows }));
        }
      } catch {
        // Ignore resize errors during teardown
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      ws.close();
      term.dispose();
      termRef.current = null;
      wsRef.current = null;
      fitRef.current = null;
    };
  }, []);

  return (
    <div className="h-full w-full bg-[#0a0a1a] p-1">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
