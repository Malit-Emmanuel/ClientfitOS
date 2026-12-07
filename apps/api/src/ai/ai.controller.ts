import { BadRequestException, Body, Controller, ForbiddenException, Get, Headers, HttpCode, Logger, Post, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { ask, type AskDeps } from "./ask";
import { runGoldenEval } from "./eval";
import { RULES_VERSION } from "@clientfit/safety";
import type { EvidenceCard } from "./evidence";
import { AnthropicProvider, type AiProvider } from "./provider";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

function provider(): AiProvider | null {
  const key = process.env.ANTHROPIC_API_KEY;
  return key ? new AnthropicProvider(key, process.env.AI_MODEL ?? "claude-haiku-5-5") : null;
}

/**
 * AI gateway. Every call runs as the signed-in coach (their Supabase token), so the
 * database's row-level security decides which clients and evidence they can reach.
 * The provider key lives only in this server's environment, never in the browser.
 */
@Controller("ai")
export class AiController {
  @Get("status")
  status() {
    return { enabled: provider() !== null, model: process.env.AI_MODEL ?? "claude-haiku-5-5", budgetKes: num("AI_MONTHLY_BUDGET_KES", 2000) };
  }

  @Post("ask")
  @HttpCode(200)
  async askQuestion(
    @Headers("authorization") auth: string | undefined,
    @Body() body: { clientId?: string; question?: string; language?: string },
  ) {
    const ai = provider();
    if (!ai) throw new ServiceUnavailableException("AI is switched off until the provider key is set.");
    const question = (body.question ?? "").trim();
    if (!body.clientId || !UUID.test(body.clientId)) throw new BadRequestException("clientId is required.");
    if (question.length < 3 || question.length > 1000) throw new BadRequestException("Question must be 3–1000 characters.");
    const language = body.language === "sw" ? "sw" : "en";

    const db = await this.userClient(auth);
    const { data: client } = await db.from("clients").select("id").eq("id", body.clientId).maybeSingle();
    if (!client) throw new ForbiddenException("You can only ask about clients you coach.");

    const result = await ask(
      { question, language },
      {
        provider: ai,
        loadApprovedEvidence: () => this.approvedEvidence(db),
        monthSpendKes: () => this.monthSpend(db),
        budgetKes: num("AI_MONTHLY_BUDGET_KES", 2000),
        priceUsdPerMTok: { input: num("AI_PRICE_INPUT_USD_PER_MTOK", 1), output: num("AI_PRICE_OUTPUT_USD_PER_MTOK", 5) },
        kesPerUsd: num("KES_PER_USD", 130),
      },
    );

    const id = crypto.randomUUID();
    const { error } = await db.from("recommendations").insert({
      id,
      client_id: body.clientId,
      kind: "coach_question",
      risk_tier: 2,
      question,
      content: { status: result.status, text: result.text, held_text: result.heldText ?? null, language, prompt_version: result.promptVersion },
      citations: result.citations,
      safety: result.safety,
      usage: result.usage,
      provider: result.provider ?? null,
      model_version: result.model ?? null,
      rule_version: result.rulesVersion,
    });
    if (error) throw new ServiceUnavailableException("Could not save the AI receipt, so the answer was discarded.");
    return { id, ...result };
  }

  /**
   * Owner-only: runs the 50 golden questions through the full AI path and saves a pass/fail report
   * in ai_eval_runs. "proposed_and_approved" lets the owner test cards before approving them.
   */
  @Post("eval")
  @HttpCode(202)
  async startEval(@Headers("authorization") auth: string | undefined, @Body() body: { library?: string }) {
    const ai = provider();
    if (!ai) throw new ServiceUnavailableException("AI is switched off until the provider key is set.");
    const db = await this.userClient(auth);
    const { data: me } = await db.auth.getUser();
    const { data: profile } = await db.from("profiles").select("role").eq("id", me.user?.id ?? "").maybeSingle();
    if (profile?.role !== "owner") throw new ForbiddenException("Only the owner can run the evaluation.");
    const library = body.library === "proposed_and_approved" ? "proposed_and_approved" : "approved";
    const id = crypto.randomUUID();
    const model = process.env.AI_MODEL ?? "claude-haiku-5-5";
    const { error } = await db.from("ai_eval_runs").insert({ id, model, rules_version: RULES_VERSION, library });
    if (error) throw new ServiceUnavailableException("Could not start the run.");

    const deps: AskDeps = {
      provider: ai,
      loadApprovedEvidence: () => (library === "approved" ? this.approvedEvidence(db) : this.allEvidence(db)),
      monthSpendKes: async () => 0, // the run is capped at 50 questions; it is not client usage
      budgetKes: Number.POSITIVE_INFINITY,
      priceUsdPerMTok: { input: num("AI_PRICE_INPUT_USD_PER_MTOK", 1), output: num("AI_PRICE_OUTPUT_USD_PER_MTOK", 5) },
      kesPerUsd: num("KES_PER_USD", 130),
    };
    void runGoldenEval(deps, ai, async (items) => {
      await db.from("ai_eval_runs").update({ results: items }).eq("id", id);
    })
      .then(({ items, summary }) =>
        db.from("ai_eval_runs").update({ status: "finished", results: items, summary, finished_at: new Date().toISOString() }).eq("id", id),
      )
      .catch(async (e: Error) => {
        this.logger.error(`Eval ${id} failed: ${e.message}`);
        await db.from("ai_eval_runs").update({ status: "failed", summary: { error: e.message }, finished_at: new Date().toISOString() }).eq("id", id);
      });
    return { id, status: "running" };
  }

  private readonly logger = new Logger(AiController.name);

  private async allEvidence(db: SupabaseClient): Promise<EvidenceCard[]> {
    const { data } = await db
      .from("evidence_chunks")
      .select("id, title, content, section_ref, evidence_sources!inner(title, publisher, version, status)")
      .neq("status", "retired")
      .neq("evidence_sources.status", "retired")
      .limit(500);
    return (data ?? []).map((r) => {
      const s = r.evidence_sources as unknown as { title: string; publisher: string; version: string };
      return { id: r.id, title: r.title, content: r.content, sectionRef: r.section_ref, sourceTitle: s.title, publisher: s.publisher, version: s.version };
    });
  }

  private async userClient(auth: string | undefined): Promise<SupabaseClient> {
    const token = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
    const url = process.env.SUPABASE_URL;
    const anon = process.env.SUPABASE_ANON_KEY;
    if (!url || !anon) throw new ServiceUnavailableException("Database settings are missing.");
    if (!token) throw new UnauthorizedException();
    const db = createClient(url, anon, {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user) throw new UnauthorizedException();
    return db;
  }

  private async approvedEvidence(db: SupabaseClient): Promise<EvidenceCard[]> {
    const { data } = await db
      .from("evidence_chunks")
      .select("id, title, content, section_ref, evidence_sources!inner(title, publisher, version, status, ai_use_allowed)")
      .eq("status", "approved")
      .eq("evidence_sources.status", "approved")
      .eq("evidence_sources.ai_use_allowed", true)
      .limit(500);
    return (data ?? []).map((r) => {
      const s = r.evidence_sources as unknown as { title: string; publisher: string; version: string };
      return { id: r.id, title: r.title, content: r.content, sectionRef: r.section_ref, sourceTitle: s.title, publisher: s.publisher, version: s.version };
    });
  }

  private async monthSpend(db: SupabaseClient): Promise<number> {
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
    const { data } = await db.from("recommendations").select("usage").gte("created_at", start).limit(10000);
    return (data ?? []).reduce((sum, r) => sum + Number((r.usage as { costKes?: number })?.costKes ?? 0), 0);
  }
}
