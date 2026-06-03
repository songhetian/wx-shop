const dotenv = require("dotenv");
const { DataSource } = require("typeorm");
const path = require("path");

// Load environment variables
dotenv.config({ path: __dirname + "/.env" });

// Get Medusa entities
const medusaEntities = require("@medusajs/medusa/dist/models");

const AppDataSource = new DataSource({
  type: "mysql",
  host: process.env.DATABASE_HOST || "localhost",
  port: parseInt(process.env.DATABASE_PORT) || 3306,
  username: process.env.DATABASE_USERNAME || "root",
  password: process.env.DATABASE_PASSWORD || "root",
  database: process.env.DATABASE_NAME || "wx_shop",
  entities: [
    ...Object.values(medusaEntities),
    path.join(__dirname, "src/models/*.ts"),
    path.join(__dirname, "src/models/*.js"),
  ],
  migrations: [
    path.join(__dirname, "src/migrations/*.ts"),
    path.join(__dirname, "src/migrations/*.js"),
  ],
  synchronize: false,
  logging: process.env.DATABASE_LOGGING === "true",
  charset: "utf8mb4",
  extra: {
    charset: "utf8mb4_unicode_ci",
  },
});

module.exports = { AppDataSource };
