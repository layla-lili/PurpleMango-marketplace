import express, { Express, Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import { initializeDatabase, closeDatabase } from "./config/database";
import { initializeSolana } from "./config/solana";
import routes from "./routes";

dotenv.config();

const app: Express = express();
const PORT = process.env.PORT || 8080;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Error handling middleware
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error("Error:", err);
  res.status(500).json({
    success: false,
    error: err.message || "Internal server error",
  });
});

// Routes
app.use(routes);

// Initialize services and start server
async function start() {
  try {
    console.log("📦 Starting NFT Marketplace Backend...\n");

    // Initialize database
    initializeDatabase();

    // Initialize Solana
    const { connection, metaplex } = initializeSolana();
    console.log("");

    // Start Express server
    const server = app.listen(PORT, () => {
      console.log(`\n✅ Server running on http://localhost:${PORT}`);
      console.log(`🔗 API: http://localhost:${PORT}/api`);
      console.log(`💚 Health: http://localhost:${PORT}/health\n`);
    });

    // Graceful shutdown
    process.on("SIGINT", () => {
      console.log("\n📴 Shutting down gracefully...");
      server.close(async () => {
        await closeDatabase();
        process.exit(0);
      });
    });

    process.on("SIGTERM", () => {
      console.log("\n📴 SIGTERM received, shutting down...");
      server.close(async () => {
        await closeDatabase();
        process.exit(0);
      });
    });
  } catch (error) {
    console.error("❌ Failed to start server:", error);
    process.exit(1);
  }
}

start();
