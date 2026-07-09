const os = require("os");
const { exec } = require("child_process");

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        return net.address;
      }
    }
  }
  return "localhost";
}

const ip = getLanIp();
const port = process.env.EXPO_PORT ?? "8081";
const expoUrl = `exp://${ip}:${port}`;
const devToolsUrl = `http://localhost:${port}`;

console.log("");
console.log("============================================================");
console.log("  Pharos Mobile — connect with Expo Go");
console.log("============================================================");
console.log("");
console.log("  QR code (open in browser):");
console.log(`  ${devToolsUrl}`);
console.log("");
console.log("  Or enter this URL manually in Expo Go:");
console.log(`  ${expoUrl}`);
console.log("");
console.log("  API server must be running: npm run dev:web");
console.log(`  API URL for phone: http://${ip}:3000`);
console.log("");
console.log("============================================================");
console.log("");

if (process.argv.includes("--open")) {
  const cmd =
    process.platform === "win32"
      ? `start "" "${devToolsUrl}"`
      : process.platform === "darwin"
        ? `open "${devToolsUrl}"`
        : `xdg-open "${devToolsUrl}"`;
  exec(cmd);
}
