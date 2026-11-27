// نقطة الدخول على Vercel: دالة واحدة تخدم كل مسارات /api
import type { IncomingMessage, ServerResponse } from "node:http";
import { createApp, errorHandler } from "./app";
import { ready } from "./storage";

const appP = createApp().then((app) => { app.use(errorHandler); return app; });

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const [app] = await Promise.all([appP, ready]);
  return (app as any)(req, res);
}
