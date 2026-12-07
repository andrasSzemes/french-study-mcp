import { spawn } from "node:child_process";
import { createServer } from "node:net";

const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const npxCommand = process.platform === "win32" ? "npx.cmd" : "npx";
const runningProcesses = new Set();
let isShuttingDown = false;

function startProcess(label, command, args, environment = {}) {
  console.log(`\n[${label}] ${command} ${args.join(" ")}`);

  const child = spawn(command, args, {
    stdio: "inherit",
    env: { ...process.env, ...environment },
  });

  runningProcesses.add(child);
  child.once("exit", () => runningProcesses.delete(child));

  return child;
}

function findAvailablePort() {
  return new Promise((resolve, reject) => {
    const server = createServer();

    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();

      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not allocate a local development port."));
        return;
      }

      const { port } = address;
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

function waitForSuccessfulExit(child, label) {
  return new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(
        new Error(
          `${label} exited with ${signal ? `signal ${signal}` : `code ${code}`}.`,
        ),
      );
    });
  });
}

function stopAllProcesses(signal = "SIGTERM") {
  if (isShuttingDown) {
    return;
  }

  isShuttingDown = true;

  for (const child of runningProcesses) {
    child.kill(signal);
  }
}

process.once("SIGINT", () => stopAllProcesses("SIGINT"));
process.once("SIGTERM", () => stopAllProcesses("SIGTERM"));

try {
  const initialBuild = startProcess("build", npmCommand, ["run", "build"]);
  await waitForSuccessfulExit(initialBuild, "Initial build");

  const serverWatcher = startProcess("server", npmCommand, [
    "run",
    "build:server",
    "--",
    "--watch",
    "--preserveWatchOutput",
  ]);
  const uiWatcher = startProcess("ui", npmCommand, [
    "run",
    "build:ui",
    "--",
    "--watch",
  ]);
  const inspectorEnvironment = {
    CLIENT_PORT: String(await findAvailablePort()),
    MCP_SANDBOX_PORT: String(await findAvailablePort()),
    MCP_APP_ORIGIN_PORT: String(await findAvailablePort()),
    SERVER_PORT: String(await findAvailablePort()),
  };
  const inspector = startProcess("inspector", npxCommand, [
    "@modelcontextprotocol/inspector",
    "-e",
    "VOCABULARY_STUDY_ENABLE_DEMO=1",
    "node",
    "--watch",
    "dist/index.js",
  ], inspectorEnvironment);

  for (const [label, child] of [
    ["Server watcher", serverWatcher],
    ["UI watcher", uiWatcher],
    ["MCP Inspector", inspector],
  ]) {
    child.once("error", (error) => {
      console.error(`\n${label} failed to start:`, error);
      process.exitCode = 1;
      stopAllProcesses();
    });

    child.once("exit", (code, signal) => {
      if (isShuttingDown) {
        return;
      }

      console.error(
        `\n${label} stopped unexpectedly (${signal ? `signal ${signal}` : `code ${code}`}).`,
      );
      process.exitCode = code ?? 1;
      stopAllProcesses();
    });
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
  stopAllProcesses();
}
