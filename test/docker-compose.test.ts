import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "fs";
import { join } from "path";

const root = join(import.meta.dir, "..");
const composePath = join(root, "docker-compose.yml");
const dockerfilePath = join(root, "Dockerfile");
const entrypointPath = join(root, "docker-entrypoint.sh");

describe("full-stack docker compose", () => {
  test("Dockerfile builds the Bun app (frontend + API)", () => {
    expect(existsSync(dockerfilePath)).toBe(true);
    const dockerfile = readFileSync(dockerfilePath, "utf8");
    expect(dockerfile).toMatch(/oven\/bun:1\.5/i);
    expect(dockerfile).toMatch(/EXPOSE\s+3000/);
  });

  test("entrypoint migrates and seeds the database before serving", () => {
    expect(existsSync(entrypointPath)).toBe(true);
    const sh = readFileSync(entrypointPath, "utf8");
    expect(sh).toMatch(/db:push/);
    expect(sh).toMatch(/db:seed/);
    expect(sh).toMatch(/server\/index\.ts/);
  });

  test("compose wires app -> db with internal DATABASE_URL and published UI port", () => {
    const yaml = readFileSync(composePath, "utf8");
    expect(yaml).toMatch(/^\s*db:/m);
    expect(yaml).toMatch(/^\s*app:/m);
    expect(yaml).toMatch(/image:\s*postgres:17/);
    expect(yaml).toMatch(/postgres:\/\/postgres:postgres@db:5432\/seats/);
    expect(yaml).toMatch(/depends_on:/);
    expect(yaml).toMatch(/condition:\s*service_healthy/);
    expect(yaml).toMatch(/["']?3000:3000["']?/);
  });
});