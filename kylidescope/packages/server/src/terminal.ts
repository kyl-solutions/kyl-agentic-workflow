import { WebSocketServer, WebSocket } from 'ws';
import * as pty from 'node-pty';
import type { Server } from 'http';

const shells = new Map<string, pty.IPty>();

export function setupTerminalWs(server: Server) {
  const wss = new WebSocketServer({ server, path: '/ws/terminal' });

  wss.on('connection', (ws: WebSocket) => {
    const shell = process.env.SHELL || '/bin/zsh';
    const cwd = process.env.HOME || '/';

    let term: pty.IPty;
    try {
      term = pty.spawn(shell, [], {
        name: 'xterm-256color',
        cols: 120,
        rows: 30,
        cwd,
        env: {
          ...process.env,
          TERM: 'xterm-256color',
          COLORTERM: 'truecolor',
        },
      });
    } catch (err) {
      console.error('Failed to spawn PTY:', err);
      ws.send(JSON.stringify({ type: 'output', data: `\x1b[31mFailed to spawn shell: ${err}\x1b[0m\r\n` }));
      ws.close();
      return;
    }

    const id = `term-${Date.now()}`;
    shells.set(id, term);

    // PTY → client
    term.onData((data: string) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'output', data }));
      }
    });

    term.onExit(({ exitCode }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'exit', code: exitCode }));
      }
      shells.delete(id);
    });

    // Client → PTY
    ws.on('message', (msg: Buffer | string) => {
      try {
        const parsed = JSON.parse(msg.toString());
        if (parsed.type === 'input') {
          term.write(parsed.data);
        } else if (parsed.type === 'resize') {
          term.resize(parsed.cols || 120, parsed.rows || 30);
        }
      } catch {
        // Raw text fallback
        term.write(msg.toString());
      }
    });

    ws.on('close', () => {
      term.kill();
      shells.delete(id);
    });

    ws.on('error', () => {
      term.kill();
      shells.delete(id);
    });
  });

  return wss;
}
