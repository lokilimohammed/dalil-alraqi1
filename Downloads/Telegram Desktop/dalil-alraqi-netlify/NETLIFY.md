# النشر على Netlify
1. ارفع المجلد إلى مستودع GitHub، ثم في Netlify: Add new site > Import from Git.
2. الإعدادات جاهزة في netlify.toml (أمر البناء ومجلد dist/public وتحويل /api).
3. أضف في Site configuration > Environment variables:
   TURSO_DATABASE_URL و TURSO_AUTH_TOKEN
4. Deploy. ثم استعد النسخة الاحتياطية من الإعدادات إن كانت القاعدة جديدة.
