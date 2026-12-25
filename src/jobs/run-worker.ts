import "dotenv/config";
import { startBackgroundWorkers } from "./worker";

async function main() {
  console.log("[CAMPUSGIT Worker] Starting pg-boss background job processor...");
  await startBackgroundWorkers();
  console.log("[CAMPUSGIT Worker] Workers active.");
}

main().catch((err) => {
  console.error("[CAMPUSGIT Worker] Fatal error:", err);
  process.exit(1);
});
