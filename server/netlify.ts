// نقطة الدخول على Netlify: دالة واحدة تخدم كل مسارات /api
import serverless from "serverless-http";
import { createApp, errorHandler } from "./app";
import { ready } from "./storage";

const appP = createApp().then((app) => { app.use(errorHandler); return serverless(app as any, { binary: false }); });

export const handler = async (event: any, context: any) => {
  const [h] = await Promise.all([appP, ready]);
  return (h as any)(event, context);
};
