import { spawn } from 'node:child_process';
import process from 'node:process';

const PORT = Number(process.env.PORT ?? 3001);
const LOCAL_URL = `http://localhost:${PORT}`;
const TUNNEL_URL_REGEX = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/i;

function shutdown(children) {
  for (const child of children) {
    if (child && !child.killed) {
      child.kill('SIGINT');
    }
  }
}

const server = spawn('node', ['apps/server/dist/index.js'], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, PORT: String(PORT) },
});

const tunnel = spawn('cloudflared', ['tunnel', '--url', LOCAL_URL], {
  stdio: ['ignore', 'pipe', 'pipe'],
});

let printedUrl = false;
const handleTunnelOutput = (chunk) => {
  const text = chunk.toString();
  process.stderr.write(text);
  if (!printedUrl) {
    const match = text.match(TUNNEL_URL_REGEX);
    if (match) {
      printedUrl = true;
      const url = match[0];
      console.log('');
      console.log('==============================================================');
      console.log(`  LINQ PUBLIC URL (HTTPS / 4G / 5G / Wi-Fi)`);
      console.log(`  ${url}`);
      console.log('  Ouvre cette URL sur ton PC : le QR Code utilisera ce lien.');
      console.log('==============================================================');
      console.log('');
    }
  }
};

tunnel.stdout.on('data', handleTunnelOutput);
tunnel.stderr.on('data', handleTunnelOutput);

tunnel.on('error', (err) => {
  if (err && err.code === 'ENOENT') {
    console.error(
      '\n[linq-tunnel] cloudflared n’est pas installé.\n' +
        '  macOS   : brew install cloudflared\n' +
        '  Windows : winget install Cloudflare.cloudflared\n' +
        '  Linux   : https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/\n'
    );
  } else {
    console.error('[linq-tunnel] Erreur cloudflared :', err.message);
  }
  shutdown([server]);
  process.exit(1);
});

server.on('exit', (code) => {
  shutdown([tunnel]);
  process.exit(code ?? 0);
});

tunnel.on('exit', (code) => {
  shutdown([server]);
  process.exit(code ?? 0);
});

process.on('SIGINT', () => {
  shutdown([server, tunnel]);
  process.exit(0);
});

process.on('SIGTERM', () => {
  shutdown([server, tunnel]);
  process.exit(0);
});
