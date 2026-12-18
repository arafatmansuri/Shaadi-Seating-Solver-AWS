import cors from "cors";
import express, { type Express } from "express";

const app: Express = express();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: ["http://localhost:5173"],
  }),
);

app.get("/", (req, res) => {
  res.json({ message: "Server is running!" });
});

export default app;
