import { Controller, Get } from "@nestjs/common";

/** Liveness check for Railway. Returns no client data. */
@Controller("health")
export class HealthController {
  @Get()
  check() {
    return { status: "ok", service: "clientfit-api", time: new Date().toISOString() };
  }
}
