import { spawn } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const root = process.cwd();
const releaseRoot = resolve(root, "release");
const signedConfigPath = resolve(releaseRoot, "electron-builder.signed.json");

function run(command, args) {
  return new Promise((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd: root,
      env: process.env,
      stdio: "inherit"
    });

    child.on("error", rejectPromise);
    child.on("close", (code) => {
      if (code === 0) {
        resolvePromise();
      } else {
        rejectPromise(new Error(`${command} ${args.join(" ")} exited with ${code ?? "unknown"}.`));
      }
    });
  });
}

async function main() {
  const packageJson = JSON.parse(await readFile(resolve(root, "package.json"), "utf8"));
  const signedBuild = structuredClone(packageJson.build ?? {});

  signedBuild.mac = {
    ...(signedBuild.mac ?? {})
  };
  signedBuild.dmg = {
    ...(signedBuild.dmg ?? {}),
    sign: true
  };

  delete signedBuild.mac.identity;

  if (process.env.CSC_NAME?.trim()) {
    signedBuild.mac.identity = process.env.CSC_NAME.trim();
  }

  await mkdir(releaseRoot, { recursive: true });
  await writeFile(signedConfigPath, `${JSON.stringify(signedBuild, null, 2)}\n`, "utf8");

  const pnpmCommand = process.platform === "win32" ? "pnpm.cmd" : "pnpm";
  await run(pnpmCommand, ["exec", "electron-builder", "--mac", "--config", signedConfigPath, "--publish", "never"]);
}

await main();
