import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("production contract", () => {
  it("ships HTTPS security headers and a constrained container", () => {
    const caddy = read("Caddyfile");
    const compose = read("compose.yaml");
    for (const header of ["Strict-Transport-Security", "Content-Security-Policy", "X-Frame-Options", "Permissions-Policy"]) {
      expect(caddy).toContain(header);
    }
    expect(compose).toContain("read_only: true");
    expect(compose).toContain("no-new-privileges:true");
    expect(compose).toContain("cap_drop:");
  });

  it("excludes local secrets and runs release checks in CI", () => {
    const gitignore = read(".gitignore");
    const workflow = read(".github/workflows/production-check.yml");
    expect(gitignore).toMatch(/^\.env$/m);
    expect(workflow).toContain("npm audit --audit-level=moderate");
    expect(workflow).toContain("docker/build-push-action");
  });
});
