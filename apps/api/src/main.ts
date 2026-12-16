import "reflect-metadata";
import { HttpAdapterHost, NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ReportingExceptionFilter, SlowRequestInterceptor } from "./telemetry/telemetry";

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn", "log"] });
  const allowedOrigin = process.env.WEB_ORIGIN;
  app.enableCors(allowedOrigin ? { origin: allowedOrigin, credentials: true } : { origin: false });
  app.setGlobalPrefix("v1");
  // Self-improvement loop: record crashes and slow requests in app_events.
  app.useGlobalFilters(new ReportingExceptionFilter(app.get(HttpAdapterHost).httpAdapter));
  app.useGlobalInterceptors(new SlowRequestInterceptor());
  const port = Number(process.env.PORT ?? 3001);
  await app.listen(port, "0.0.0.0");
}

void bootstrap();
