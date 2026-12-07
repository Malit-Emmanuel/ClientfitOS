import { Module } from "@nestjs/common";
import { AiController } from "./ai/ai.controller";
import { HealthController } from "./health/health.controller";

@Module({
  controllers: [HealthController, AiController],
})
export class AppModule {}
