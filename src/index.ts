import "dotenv/config";
import app from "./app.js";

const PORT = Number(process.env.PORT ?? 3000);

// Di Vercel, file ini dipakai sebagai handler serverless (export default app).
// Di lokal (npm run dev / npm start), jalankan server HTTP biasa.
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

export default app;
