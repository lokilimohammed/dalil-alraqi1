import express, { type Request, type Response, type NextFunction } from "express";
import { registerRoutes } from "./routes";

export function log(message: string, source = "express") {
  const t = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true });
  console.log(`${t} [${source}] ${message}`);
}

// تطبيق Express نفسه يعمل محلياً (server/index.ts) وعلى Vercel (server/vercel.ts)
export async function createApp() {
  const app = express();
  app.set("trust proxy", true);
  // الاستعادة تقبل ملفاً أكبر (حد Vercel ٤٫٥ ميغابايت)
  const json = express.json({ limit: "3mb" }), bigJson = express.json({ limit: "4mb" });
  app.use((req, res, next) => (req.path === "/api/raqi/restore" ? bigJson : json)(req, res, next));
  app.use(express.urlencoded({ extended: false }));
  app.use((req, res, next) => {
    const start = Date.now();
    res.on("finish", () => {
      if (req.path.startsWith("/api")) log(`${req.method} ${req.path} ${res.statusCode} in ${Date.now() - start}ms`);
    });
    next();
  });
  await registerRoutes(app);
  return app;
}

export function errorHandler(err: any, _req: Request, res: Response, next: NextFunction) {
  const status = err.status || err.statusCode || 500;
  console.error("Internal Server Error:", err);
  if (res.headersSent) return next(err);
  return res.status(status).json({ message: status === 500 ? "حدث خطأ في الخادم، حاول مجدداً" : err.message });
}
