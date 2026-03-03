import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import '@xterm/xterm/css/xterm.css';

import { WS_BASE } from '@/lib/api';

const WS_URL = `${WS_BASE}/ws/terminal`;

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
        background: '#040A08',
        foreground: '#B8D8C8',
        cursor: '#3DFFA0',
        cursorAccent: '#040A08',
        selectionBackground: '#1A3D2C',
        black: '#040A08',
        red: '#FF6B6B',
        green: '#66E0A0',
        yellow: '#FFD93D',
        blue: '#66E0A0',
        magenta: '#88F0B8',
        cyan: '#4AE88F',
        white: '#B8D8C8',
        brightBlack: '#1A3D2C',
        brightRed: '#FF8A8A',
        brightGreen: '#3DFFA0',
        brightYellow: '#FFE066',
        brightBlue: '#88F0B8',
        brightMagenta: '#A8F0D0',
        brightCyan: '#3DFFA0',
        brightWhite: '#E0F5EA',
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
    <div className="h-full w-full bg-[#040A08] p-1">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}
