import "dotenv/config";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { requestLogger } from "./middleware/request-logger.js";
import helloRouter from "./routes/hello.routes.js";

const app = express();

// Built-in middleware untuk membaca request body berformat JSON.
app.use(express.json());

// Custom middleware dijalankan sebelum request masuk ke route.
app.use(requestLogger);

// Menyajikan halaman HTML, CSS, dan JavaScript dari folder public.
app.use(express.static("public"));

// Semua endpoint pada helloRouter diawali dengan /hello.
app.use("/hello", helloRouter);

// Body JSON yang rusak ditolak parser Express sebelum mencapai controller.
// Kembalikan error dalam format JSON yang sama dengan endpoint lainnya.
app.use((error: unknown, _req: Request, res: Response, next: NextFunction): void => {
  if (error instanceof SyntaxError && "status" in error && error.status === 400) {
    res.status(400).json({ message: "Body JSON tidak valid" });
    return;
  }

  // Error lain (misalnya database tidak terjangkau): balas JSON 500 agar
  // respons konsisten dan tidak menggantung di lingkungan serverless.
  console.error(error);
  if (res.headersSent) {
    next(error);
    return;
  }
  res.status(500).json({ message: "Terjadi kesalahan pada server" });
});

export default app;
