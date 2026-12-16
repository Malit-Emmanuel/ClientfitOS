import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExecutionContext,
  HttpException,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { BaseExceptionFilter } from "@nestjs/core";
import { finalize, type Observable } from "rxjs";
import { describeError, reportEvent, type AppEvent } from "@clientfit/telemetry";

/** The parts of an Express request we read. */
export interface Request {
  method: string;
  baseUrl?: string;
  path?: string;
  route?: unknown;
}

/** Requests slower than this are recorded so the agent can look at them. */
export const SLOW_REQUEST_MS = Number(process.env.SLOW_REQUEST_MS ?? 3000);

function config() {
  return { supabaseUrl: process.env.SUPABASE_URL, publicKey: process.env.SUPABASE_ANON_KEY };
}

function release() {
  return process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 12);
}

/** Use the matched route (/v1/ai/:id), never the real URL with ids in it. */
export function routeOf(req: Request): string {
  const routePath = (req.route as { path?: string } | undefined)?.path;
  return `${req.method} ${routePath ? `${req.baseUrl ?? ""}${routePath}` : (req.path ?? "unknown")}`;
}

export function send(event: Omit<AppEvent, "source" | "release">): void {
  void reportEvent({ ...event, source: "api", release: release() }, config());
}

/**
 * Records crashes (500s and anything that is not a normal HTTP error), then lets
 * Nest answer exactly as it did before. Expected errors such as 401 or 404 are
 * not recorded: they are the app working correctly.
 */
@Catch()
export class ReportingExceptionFilter extends BaseExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const status = exception instanceof HttpException ? exception.getStatus() : 500;
    if (status >= 500 && host.getType() === "http") {
      const req = host.switchToHttp().getRequest<Request>();
      send({ kind: "error", message: describeError(exception), route: routeOf(req), statusCode: status });
    }
    super.catch(exception, host);
  }
}

@Injectable()
export class SlowRequestInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = performance.now();
    return next.handle().pipe(
      finalize(() => {
        const ms = performance.now() - started;
        if (ms < SLOW_REQUEST_MS || context.getType() !== "http") return;
        const req = context.switchToHttp().getRequest<Request>();
        send({ kind: "slow", message: `Slow request: took ${Math.round(ms)}ms`, route: routeOf(req), durationMs: ms });
      }),
    );
  }
}
