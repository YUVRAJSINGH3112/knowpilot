import express from "express";
import documentRoutes from './routes/document.routes'
import chatRoutes from "./routes/chat.routes";
import pipelineRoutes from "./routes/pipeline.routes";
const app = express();

app.use(express.json());
app.use(express.urlencoded({extended:true}))

app.use("/api/documents",documentRoutes)
app.use("/api/chat", chatRoutes);
app.use("/api/pipeline", pipelineRoutes);

app.get("/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

export default app;
