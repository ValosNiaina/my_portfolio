// Static demo build for GitHub Pages. The order/contact API routes need a server,
// so they are set aside during the export and forms run in demo mode.
import { execSync } from "node:child_process";
import { renameSync, existsSync, writeFileSync } from "node:fs";

const api = "src/app/api", tmp = ".api-stash";
renameSync(api, tmp);
try {
  execSync("next build", { stdio: "inherit", env: { ...process.env, PAGES_EXPORT: "1" } });
  writeFileSync("out/.nojekyll", "");
} finally {
  if (existsSync(tmp)) renameSync(tmp, api);
}
