import "dotenv/config";
import { createServer } from "node:http";
import { createApp, errorHandler, log } from "./app";
import { serveStatic } from "./static";

(async () => {
  const app = await createApp();
  const httpServer = createServer(app);
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }
  app.use(errorHandler);
  // ALWAYS serve the app on the port specified in the environment variable PORT (default 5000)
  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => log(`serving on port ${port}`));
})();
