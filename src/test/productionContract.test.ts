import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (path: string) => readFileSync(resolve(root, path), "utf8");

describe("production contract", () => {
  it("keeps the core schema migration ahead of menu and hardening migrations", () => {
    const migrations = readdirSync(resolve(root, "supabase/migrations")).sort();
    expect(migrations.indexOf("20260615000000_complete_core_schema.sql")).toBeLessThan(
      migrations.indexOf("20260826000000_replace_menu_from_pdf.sql"),
    );
    expect(migrations.indexOf("20260826000000_replace_menu_from_pdf.sql")).toBeLessThan(
      migrations.indexOf("20260826010000_production_hardening.sql"),
    );
  });

  it("creates every table and column required by server-authoritative ordering", () => {
    const schema = read("supabase/migrations/20260615000000_complete_core_schema.sql");
    for (const token of ["create table if not exists public.menu_items", "customer_name", "customer_mobile", "subtotal", "delivery_fee", "dine_in_only"]) {
      expect(schema.toLowerCase()).toContain(token);
    }
  });

  it("revokes direct order inserts and exposes only the validated order RPC", () => {
    const hardening = read("supabase/migrations/20260826010000_production_hardening.sql").toLowerCase();
    expect(hardening).toContain("revoke insert, update, delete on public.orders from anon, authenticated");
    expect(hardening).toContain("create or replace function public.place_order");
    expect(hardening).toContain("security definer");
    expect(hardening).toContain("grant execute on function public.place_order");
  });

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
