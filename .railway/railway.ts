import { defineRailway, github, project, service } from "railway/iac";

export default defineRailway(() => {
  const api = service("api", {
    // Deploying on push also needs Railway's GitHub access. See docs/DEPLOYMENT.md.
    source: github("RaphaelWright/allegedly", { branch: "main" }),
    build: { builder: "RAILPACK", buildCommand: "npm run api:build" },
    start: "npm run api:start",
    healthcheck: "/v1/health",
    healthcheckTimeout: 60,
    // US East, beside the Neon database.
    replicas: { "us-east4-eqdc4a": 1 },
  });
  return project("allegedly", {
    // Keys are set in Railway and never read or written from here.
    variables: { managed: false },
    resources: [api],
  });
});
