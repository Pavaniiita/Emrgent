import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getConfig } from '../config/env';
import {
  AGENT_TOOL_DECLARATIONS,
  executeEvaluateGroupGraph,
  executeFindCompatibleRoommates,
  executeSearchProperties,
  parseAccommodationQuery,
  type ParsedAssistantIntent,
  type PropertyMatchItem,
  type RoommateMatchItem
} from './agentTools';

export { parseAccommodationQuery };

export interface AgentTraceStep {
  step: number;
  tool: string;
  input: Record<string, unknown>;
  observation: string;
  durationMs: number;
}

export interface AgentRunResult {
  sessionId: string;
  engine: 'gemini-function-calling' | 'deterministic-agent-loop';
  status: 'completed' | 'needs_clarification';
  assistantSummary: string;
  clarifyingQuestions: string[];
  parsedIntent: ParsedAssistantIntent;
  targetCity: string;
  targetBudget: number;
  recommendedProperties: PropertyMatchItem[];
  recommendedRoommates: RoommateMatchItem[];
  groupCompatibility: {
    groupSize: number;
    averageCompatibility: number;
    minPairwiseCompatibility: number;
    groupHealth: string;
    conflictSummary: string[];
    edges: unknown[];
  };
  costBreakdown: {
    rentShare: number;
    utilitiesAndWifi: number;
    groceriesEstimate: number;
    totalMonthlyEstimate: number;
    withinBudget: boolean;
  } | null;
  actionPlan: string[];
  trace: AgentTraceStep[];
}

function mergeIntents(
  prev: Partial<ParsedAssistantIntent>,
  next: ParsedAssistantIntent
): ParsedAssistantIntent {
  return {
    city: next.city || prev.city || null,
    locality: next.locality || prev.locality || null,
    budgetPerPerson: next.budgetPerPerson ?? prev.budgetPerPerson ?? null,
    roommatesNeeded: next.roommatesNeeded ?? prev.roommatesNeeded ?? null,
    stayDurationMonths: next.stayDurationMonths ?? prev.stayDurationMonths ?? null,
    chronotype: next.chronotype || prev.chronotype || null,
    prefersQuiet: Boolean(next.prefersQuiet || prev.prefersQuiet),
    prefersClean: Boolean(next.prefersClean || prev.prefersClean)
  };
}

async function runGeminiToolLoop(params: {
  apiKey: string;
  query: string;
  history: Array<{ role: string; content: string }>;
  intent: ParsedAssistantIntent;
  db: DatabaseSync;
  requesterUserId: string | null;
  trace: AgentTraceStep[];
}): Promise<{
  summary: string;
  properties: PropertyMatchItem[];
  roommates: RoommateMatchItem[];
  group: ReturnType<typeof executeEvaluateGroupGraph> | null;
} | null> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(params.apiKey)}`;

  const contents: Array<Record<string, unknown>> = [
    ...params.history.slice(-6).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    })),
    {
      role: 'user',
      parts: [{ text: params.query }]
    }
  ];

  let collectedProperties: PropertyMatchItem[] = [];
  let collectedRoommates: RoommateMatchItem[] = [];
  let collectedGroup: ReturnType<typeof executeEvaluateGroupGraph> | null = null;

  for (let iter = 0; iter < 6; iter++) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: 'You are Hearth & Co, an agentic co-living assistant. Always call tools (search_properties, find_compatible_roommates, evaluate_group_graph, estimate_living_costs) before recommending properties or roommates. Keep final advice concise, factual, and grounded only in tool outputs.'
            }
          ]
        },
        contents,
        tools: [{ functionDeclarations: AGENT_TOOL_DECLARATIONS }]
      })
    });

    if (!response.ok) {
      return null;
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            functionCall?: { name: string; args?: Record<string, unknown> };
          }>;
        };
      }>;
    };

    const parts = payload.candidates?.[0]?.content?.parts || [];
    const functionCalls = parts.filter((p) => p.functionCall);
    contents.push({ role: 'model', parts });

    if (functionCalls.length === 0) {
      const text = parts
        .map((p) => p.text || '')
        .join('\n')
        .trim();
      return {
        summary: text,
        properties: collectedProperties,
        roommates: collectedRoommates,
        group: collectedGroup
      };
    }

    const functionResponses: Array<Record<string, unknown>> = [];
    for (const part of functionCalls) {
      const fc = part.functionCall!;
      const args = fc.args || {};
      const t0 = Date.now();
      let result: unknown = {};
      let observation = '';

      if (fc.name === 'search_properties') {
        collectedProperties = executeSearchProperties(params.db, {
          city: String(args.city || params.intent.city || 'Bengaluru'),
          locality: args.locality ? String(args.locality) : params.intent.locality,
          budgetPerPerson: Number(args.budgetPerPerson || params.intent.budgetPerPerson || 12000),
          roommatesNeeded: Number(args.roommatesNeeded || params.intent.roommatesNeeded || 2)
        });
        result = collectedProperties;
        observation = `Found ${collectedProperties.length} matching properties`;
      } else if (fc.name === 'find_compatible_roommates') {
        const res = executeFindCompatibleRoommates(
          params.db,
          {
            ...params.intent,
            city: String(args.city || params.intent.city || 'Bengaluru'),
            locality: args.locality ? String(args.locality) : params.intent.locality,
            budgetPerPerson: Number(args.budgetPerPerson || params.intent.budgetPerPerson || 12000),
            roommatesNeeded: Number(args.roommatesNeeded || params.intent.roommatesNeeded || 2)
          },
          params.requesterUserId
        );
        collectedRoommates = res.selected;
        result = collectedRoommates;
        observation = `Matched ${collectedRoommates.length} consented roommates`;
      } else if (fc.name === 'evaluate_group_graph') {
        const ids = Array.isArray(args.candidateUserIds)
          ? args.candidateUserIds.map(String)
          : collectedRoommates.map((r) => r.userId);
        collectedGroup = executeEvaluateGroupGraph(
          params.db,
          params.intent,
          params.requesterUserId,
          ids
        );
        result = collectedGroup;
        observation = `Group health ${collectedGroup.groupHealth} (min edge ${collectedGroup.minPairwiseCompatibility}%)`;
      } else if (fc.name === 'estimate_living_costs') {
        const rent = Number(args.perPersonRent || collectedProperties[0]?.estimatedPerPersonRent || 11500);
        const target = Number(args.targetBudget || params.intent.budgetPerPerson || 12000);
        result = {
          rentShare: rent,
          utilitiesAndWifi: 1800,
          groceriesEstimate: 3200,
          totalMonthlyEstimate: rent + 5000,
          withinBudget: rent <= target
        };
        observation = `Estimated total ₹${(rent + 5000).toLocaleString('en-IN')}/mo`;
      }

      params.trace.push({
        step: params.trace.length + 1,
        tool: fc.name,
        input: args,
        observation,
        durationMs: Math.max(1, Date.now() - t0)
      });

      functionResponses.push({
        functionResponse: {
          name: fc.name,
          response: { output: result }
        }
      });
    }

    contents.push({ role: 'user', parts: functionResponses });
  }

  return null;
}

export async function runAccommodationAssistant(
  db: DatabaseSync,
  query: string,
  requesterUserId: string | null,
  providedSessionId?: string
): Promise<AgentRunResult> {
  const now = new Date().toISOString();
  const sessionId = providedSessionId || `ags-${crypto.randomUUID()}`;

  // Load or create persistent agent session
  let existingSession = db
    .prepare('SELECT id, constraints_json FROM agent_sessions WHERE id = ?')
    .get(sessionId) as { id: string; constraints_json: string } | undefined;

  if (!existingSession) {
    db.prepare(
      'INSERT INTO agent_sessions (id, user_id, constraints_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
    ).run(sessionId, requesterUserId, '{}', now, now);
    existingSession = { id: sessionId, constraints_json: '{}' };
  }

  const prevConstraints = JSON.parse(existingSession.constraints_json || '{}') as Partial<ParsedAssistantIntent>;
  const history = db
    .prepare('SELECT role, content FROM agent_messages WHERE session_id = ? ORDER BY created_at ASC')
    .all(sessionId) as Array<{ role: string; content: string }>;

  const trace: AgentTraceStep[] = [];

  // Step 1: Parse & merge constraints across turns
  const tParse = Date.now();
  const parsedTurn = parseAccommodationQuery(query);
  const mergedIntent = mergeIntents(prevConstraints, parsedTurn);

  trace.push({
    step: 1,
    tool: 'parse_user_constraints',
    input: { query, mergedFromHistory: Object.keys(prevConstraints).length > 0 },
    observation: `City=${mergedIntent.city || 'missing'}, Locality=${mergedIntent.locality || 'any'}, Budget=${mergedIntent.budgetPerPerson ?? 'missing'}, Roommates=${mergedIntent.roommatesNeeded ?? 'default(2)'}`,
    durationMs: Math.max(1, Date.now() - tParse)
  });

  db.prepare('UPDATE agent_sessions SET constraints_json = ?, updated_at = ? WHERE id = ?').run(
    JSON.stringify(mergedIntent),
    now,
    sessionId
  );

  // Store user turn
  db.prepare(
    'INSERT INTO agent_messages (id, session_id, role, content, trace_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(`agm-${crypto.randomUUID()}`, sessionId, 'user', query, '[]', now);

  // Check if critical slots are missing -> Agentic clarification turn!
  const clarifyingQuestions: string[] = [];
  if (!mergedIntent.city) {
    clarifyingQuestions.push('Which city are you relocating to (e.g., Bengaluru or Hyderabad)?');
  }
  if (!mergedIntent.budgetPerPerson) {
    clarifyingQuestions.push('What is your monthly rent budget per person (e.g., ₹12,000)?');
  }

  if (clarifyingQuestions.length > 0) {
    const summary = `Before I search listings and score roommate groups, could you confirm: ${clarifyingQuestions.join(' ')}`;
    db.prepare(
      'INSERT INTO agent_messages (id, session_id, role, content, trace_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(`agm-${crypto.randomUUID()}`, sessionId, 'assistant', summary, JSON.stringify(trace), now);

    return {
      sessionId,
      engine: 'deterministic-agent-loop',
      status: 'needs_clarification',
      assistantSummary: summary,
      clarifyingQuestions,
      parsedIntent: mergedIntent,
      targetCity: mergedIntent.city || 'Unspecified',
      targetBudget: mergedIntent.budgetPerPerson || 0,
      recommendedProperties: [],
      recommendedRoommates: [],
      groupCompatibility: {
        groupSize: 1,
        averageCompatibility: 100,
        minPairwiseCompatibility: 100,
        groupHealth: 'Pending',
        conflictSummary: [],
        edges: []
      },
      costBreakdown: null,
      actionPlan: [],
      trace
    };
  }

  const targetCity = mergedIntent.city!;
  const targetBudget = mergedIntent.budgetPerPerson!;
  const roommatesNeeded = mergedIntent.roommatesNeeded ?? 2;
  const resolvedIntent: ParsedAssistantIntent = { ...mergedIntent, roommatesNeeded };

  let engine: AgentRunResult['engine'] = 'deterministic-agent-loop';
  let propertyRecommendations: PropertyMatchItem[] = [];
  let selectedRoommates: RoommateMatchItem[] = [];
  let groupAnalysis: ReturnType<typeof executeEvaluateGroupGraph> | null = null;
  let assistantSummary = '';

  const geminiKey = getConfig().geminiApiKey;
  if (geminiKey) {
    const llmResult = await runGeminiToolLoop({
      apiKey: geminiKey,
      query,
      history,
      intent: resolvedIntent,
      db,
      requesterUserId,
      trace
    });
    if (llmResult && (llmResult.properties.length > 0 || llmResult.roommates.length > 0)) {
      engine = 'gemini-function-calling';
      propertyRecommendations = llmResult.properties;
      selectedRoommates = llmResult.roommates;
      groupAnalysis = llmResult.group;
      assistantSummary = llmResult.summary;
    }
  }

  // Deterministic Plan-and-Execute Tool Loop (always guarantees complete grounded results)
  if (propertyRecommendations.length === 0) {
    const tProp = Date.now();
    propertyRecommendations = executeSearchProperties(db, {
      city: targetCity,
      locality: resolvedIntent.locality,
      budgetPerPerson: targetBudget,
      roommatesNeeded
    });
    trace.push({
      step: trace.length + 1,
      tool: 'search_properties',
      input: {
        city: targetCity,
        locality: resolvedIntent.locality,
        budgetPerPerson: targetBudget,
        roommatesNeeded
      },
      observation: `Ranked ${propertyRecommendations.length} properties; top match "${propertyRecommendations[0]?.title || 'none'}" (${propertyRecommendations[0]?.suitabilityScore ?? 0}% fit)`,
      durationMs: Math.max(1, Date.now() - tProp)
    });
  }

  if (selectedRoommates.length === 0) {
    const tRm = Date.now();
    const rmResult = executeFindCompatibleRoommates(db, resolvedIntent, requesterUserId);
    selectedRoommates = rmResult.selected;
    trace.push({
      step: trace.length + 1,
      tool: 'find_compatible_roommates',
      input: {
        city: targetCity,
        locality: resolvedIntent.locality,
        roommatesNeeded,
        chronotype: resolvedIntent.chronotype
      },
      observation: `Selected ${selectedRoommates.length} consented roommates: ${selectedRoommates.map((r) => `${r.fullName} (${r.compatibility}%)`).join(', ') || 'none'}`,
      durationMs: Math.max(1, Date.now() - tRm)
    });
  }

  if (!groupAnalysis) {
    const tGrp = Date.now();
    groupAnalysis = executeEvaluateGroupGraph(
      db,
      resolvedIntent,
      requesterUserId,
      selectedRoommates.map((r) => r.userId)
    );
    trace.push({
      step: trace.length + 1,
      tool: 'evaluate_group_graph',
      input: { candidateUserIds: selectedRoommates.map((r) => r.userId) },
      observation: `Group health=${groupAnalysis.groupHealth}, avg=${groupAnalysis.averageCompatibility}%, minEdge=${groupAnalysis.minPairwiseCompatibility}%`,
      durationMs: Math.max(1, Date.now() - tGrp)
    });
  }

  const topProp = propertyRecommendations[0];
  const tCost = Date.now();
  const costBreakdown = topProp
    ? {
        rentShare: topProp.estimatedPerPersonRent,
        utilitiesAndWifi: topProp.estimatedUtilities,
        groceriesEstimate: topProp.estimatedGroceries,
        totalMonthlyEstimate: topProp.estimatedTotalMonthly,
        withinBudget: topProp.estimatedPerPersonRent <= targetBudget
      }
    : null;
  trace.push({
    step: trace.length + 1,
    tool: 'estimate_living_costs',
    input: {
      perPersonRent: topProp?.estimatedPerPersonRent ?? targetBudget,
      targetBudget,
      stayDurationMonths: resolvedIntent.stayDurationMonths ?? 6
    },
    observation: costBreakdown
      ? `Rent ₹${costBreakdown.rentShare.toLocaleString('en-IN')} + living ₹5,000 = ₹${costBreakdown.totalMonthlyEstimate.toLocaleString('en-IN')}/mo`
      : 'No matching property cost to estimate',
    durationMs: Math.max(1, Date.now() - tCost)
  });

  if (!assistantSummary) {
    const rmNames = selectedRoommates.map((r) => `${r.fullName} (${r.compatibility}%)`).join(' & ');
    assistantSummary = topProp
      ? `Recommended ${topProp.title} in ${topProp.locality} (₹${topProp.estimatedPerPersonRent.toLocaleString('en-IN')}/person, ${topProp.commuteMinutes} min to ${topProp.commuteHub}) paired with ${rmNames || 'compatible peers'} — overall group health is ${groupAnalysis.groupHealth} (lowest pair ${groupAnalysis.minPairwiseCompatibility}%).`
      : `Found ${selectedRoommates.length} compatible roommates in ${targetCity}. Try widening your budget or locality to see more listings.`;
  }

  const actionPlan = [
    `Inspect ${topProp?.title || 'top listing'} virtual tour & ${topProp?.commuteMinutes ?? 15}-minute commute`,
    `Send mutual match requests to ${selectedRoommates.map((r) => r.fullName).join(' & ') || 'matched candidates'}`,
    `Verify group harmony (${groupAnalysis.groupHealth}, min pairwise edge ${groupAnalysis.minPairwiseCompatibility}%) in Group Graph`,
    `Track rent & bills in Shared Expenses and rotate weekly duties in Responsibilities after move-in`
  ];

  db.prepare(
    'INSERT INTO agent_messages (id, session_id, role, content, trace_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(
    `agm-${crypto.randomUUID()}`,
    sessionId,
    'assistant',
    assistantSummary,
    JSON.stringify(trace),
    new Date().toISOString()
  );

  return {
    sessionId,
    engine,
    status: 'completed',
    assistantSummary,
    clarifyingQuestions: [],
    parsedIntent: resolvedIntent,
    targetCity,
    targetBudget,
    recommendedProperties: propertyRecommendations,
    recommendedRoommates: selectedRoommates,
    groupCompatibility: groupAnalysis,
    costBreakdown,
    actionPlan,
    trace
  };
}
