import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";

function isVirtualIface(name) {
  return /vpn|tailscale|wsl|vethernet|virtual|docker|loopback|hyper-v|radmin/i.test(
    name,
  );
}

function pickLanIp() {
  const nets = networkInterfaces();
  /** @type {{ name: string, address: string }[]} */
  const candidates = [];

  for (const [name, entries] of Object.entries(nets)) {
    if (isVirtualIface(name) || !entries) continue;
    for (const net of entries) {
      const family = String(net.family);
      if ((family === "IPv4" || family === "4") && !net.internal) {
        candidates.push({ name, address: net.address });
      }
    }
  }

  const preferred =
    candidates.find((c) => c.address.startsWith("192.168.")) ||
    candidates.find((c) => c.address.startsWith("10.")) ||
    candidates.find((c) => /^172\.(1[6-9]|2\d|3[0-1])\./.test(c.address)) ||
    candidates[0];

  return preferred;
}

const picked = pickLanIp();
if (!picked) {
  console.error(
    "Não encontrei um IP de LAN. Conecte-se ao Wi‑Fi e tente de novo.",
  );
  process.exit(1);
}

const publicAppUrl = `http://${picked.address}:5173`;

console.log("");
console.log("=== Rifa Card · LAN ===");
console.log(`Interface: ${picked.name}`);
console.log(`No celular abra:  ${publicAppUrl}`);
console.log(`Dashboard:        ${publicAppUrl}/dashboard`);
console.log(`API direta:       http://${picked.address}:3001/api/health`);
console.log("");
console.log(
  "PC e celular devem estar na mesma rede Wi‑Fi. Se não abrir, libere as portas 5173 e 3001 no firewall do Windows.",
);
console.log("");

const child = spawn("pnpm", ["dev"], {
  stdio: "inherit",
  shell: true,
  env: {
    ...process.env,
    PUBLIC_APP_URL: publicAppUrl,
    HOST: "0.0.0.0",
  },
});

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 1);
});
