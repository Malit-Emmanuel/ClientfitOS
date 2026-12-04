import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn", "log"] });
  const allowedOrigin = process.env.WEB_ORIGIN;
  app.enableCors(allowedOrigin ? { origin: allowedOrigin, credentials: true } : { origin: false });
  app.setGlobalPrefix("v1");
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, "0.0.0.0");
}

void bootstrap();
