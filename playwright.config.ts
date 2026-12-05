import { defineConfig, devices } from "@playwright/test";
import { testDatabaseUrl } from "./tests/database";

const url = "http://localhost:3100";
export default defineConfig({
  testDir:"./tests/e2e",
  workers:1,
  fullyParallel:false,
  timeout:60_000,
  expect:{timeout:10000},
  use:{baseURL:url,actionTimeout:10000,navigationTimeout:20000,trace:"retain-on-failure",screenshot:"only-on-failure", ...devices["Desktop Chrome"]},
  webServer:{
    command:"node scripts/serve-standalone.mjs",
    url:url + "/api/health",
    env:{DATABASE_URL:testDatabaseUrl(),SITE_URL:url,COOKIE_SECURE:"0",HOSTNAME:"localhost",PORT:"3100",MEDIA_DIR:"storage/test-uploads",TRUST_PROXY:"0",NEXT_TELEMETRY_DISABLED:"1"},
    reuseExistingServer:false,
  },
});
