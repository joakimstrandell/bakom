import { describe, expect, it } from "vitest";
import { connectionConfig } from "./client.js";

describe("connectionConfig", () => {
  it("connects to a local database without a certificate", () => {
    const DATABASE_URL = "postgres://u:p@localhost:5432/bakom";
    expect(connectionConfig({ DATABASE_URL })).toEqual({ connectionString: DATABASE_URL });
  });

  it("refuses a remote database without a certificate", () => {
    expect(() => connectionConfig({ DATABASE_URL: "postgres://u:p@db.example.com/x" })).toThrow(
      "DATABASE_CA_CERT"
    );
  });

  it("verifies a remote database even when the URL has an sslmode", () => {
    expect(
      connectionConfig({
        DATABASE_URL: "postgres://u:p@db.example.com/x?sslmode=no-verify",
        DATABASE_CA_CERT: "cert",
      })
    ).toEqual({ connectionString: "postgres://u:p@db.example.com/x", ssl: { ca: "cert" } });
  });
});
