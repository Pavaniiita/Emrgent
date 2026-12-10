import type { DatabaseSync } from 'node:sqlite';
import { calculateCompatibility, type LifestyleProfileRecord } from './compatibility';
import { analyzeGroupGraph, type ProfileWithUser } from './groupGraph';

export interface ParsedAssistantIntent {
  city: string | null;
  locality: string | null;
  budgetPerPerson: number | null;
  roommatesNeeded: number | null;
  stayDurationMonths: number | null;
  chronotype: 'early_bird' | 'night_owl' | null;
  prefersQuiet: boolean;
  prefersClean: boolean;
}

export interface AgentToolDeclaration {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

export interface PropertyMatchItem {
  id: string;
  title: string;
  propertyType: string;
  city: string;
  locality: string;
  estimatedPerPersonRent: number;
  estimatedUtilities: number;
  estimatedGroceries: number;
  estimatedTotalMonthly: number;
  commuteMinutes: number;
  commuteHub: string;
  safetyScore: number;
  suitabilityScore: number;
  pros: string[];
  cons: string[];
}

export interface RoommateMatchItem {
  userId: string;
  fullName: string;
  occupation: string;
  preferredLocality: string;
  verifiedIdentity: boolean;
  monthlyBudget: number;
  chronotype: string;
  compatibility: number;
  strengths: string[];
  differences: string[];
}

const KNOWN_CITIES = ['Bengaluru', 'Hyderabad', 'Pune', 'Mumbai', 'Chennai', 'Delhi'];
const KNOWN_LOCALITIES = [
  'Whitefield',
  'Indiranagar',
  'Koramangala',
  'HSR Layout',
  'Bellandur',
  'Hitech City',
  'Gachibowli',
  'Madhapur',
  'Hinjewadi',
  'Baner'
];

export function parseAccommodationQuery(query: string): ParsedAssistantIntent {
  const lower = query.toLowerCase();

  const city =
    KNOWN_CITIES.find((c) => lower.includes(c.toLowerCase())) ||
    (lower.includes('bangalore') || /\bblr\b/.test(lower) ? 'Bengaluru' : null) ||
    (/\bhyd\b/.test(lower) ? 'Hyderabad' : null);

  const locality = KNOWN_LOCALITIES.find((loc) => lower.includes(loc.toLowerCase())) || null;

  let budgetPerPerson: number | null = null;
  const rupeeMatch = query.match(/(?:₹|rs\.?|inr|budget(?:\s+is)?|around|under|max)\s*([0-9][0-9,]{2,6})/i);
  const kMatch = query.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  const numericCandidates = Array.from(query.matchAll(/\b([0-9][0-9,]{3,6})\b/g))
    .map((m) => Number(m[1].replace(/,/g, '')))
    .filter((n) => Number.isFinite(n) && n >= 3000 && n <= 200000 && (n < 2020 || n > 2035));

  if (rupeeMatch) {
    budgetPerPerson = Number(rupeeMatch[1].replace(/,/g, ''));
  } else if (kMatch) {
    budgetPerPerson = Math.round(Number(kMatch[1]) * 1000);
  } else if (numericCandidates.length > 0) {
    budgetPerPerson = numericCandidates[0];
  }

  let roommatesNeeded: number | null = null;
  const wordNumMap: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4
  };
  const numRoommatesMatch = lower.match(
    /(\d+|one|two|three|four)\s+(?:compatible\s+)?(?:roommates?|flatmates?)/
  );
  if (numRoommatesMatch) {
    const token = numRoommatesMatch[1];
    roommatesNeeded = Math.max(1, Math.min(4, wordNumMap[token] ?? Number(token)));
  }

  let stayDurationMonths: number | null = null;
  const durMatch = lower.match(/(\d+|six|twelve)\s*[- ]?months?/);
  if (durMatch) {
    const token = durMatch[1];
    stayDurationMonths = token === 'six' ? 6 : token === 'twelve' ? 12 : Number(token);
  }

  let chronotype: ParsedAssistantIntent['chronotype'] = null;
  if (lower.includes('morning') || lower.includes('early')) {
    chronotype = 'early_bird';
  } else if (lower.includes('night') || lower.includes('late')) {
    chronotype = 'night_owl';
  }

  const prefersQuiet =
    lower.includes('quiet') || lower.includes('peaceful') || lower.includes('study');
  const prefersClean =
    lower.includes('clean') || lower.includes('tidy') || lower.includes('hygien');

  return {
    city,
    locality,
    budgetPerPerson,
    roommatesNeeded,
    stayDurationMonths,
    chronotype,
    prefersQuiet,
    prefersClean
  };
}

export function buildReferenceProfile(
  db: DatabaseSync,
  intent: ParsedAssistantIntent,
  requesterUserId: string | null
): LifestyleProfileRecord {
  const targetBudget = intent.budgetPerPerson || 12000;
  let baseProfile: LifestyleProfileRecord | null = null;

  if (requesterUserId) {
    const row = db
      .prepare('SELECT * FROM lifestyle_profiles WHERE user_id = ?')
      .get(requesterUserId) as unknown as LifestyleProfileRecord | undefined;
    if (row) baseProfile = { ...row };
  }

  if (!baseProfile) {
    return {
      user_id: 'query-user',
      chronotype: intent.chronotype || 'early_bird',
      sleep_hour: intent.chronotype === 'night_owl' ? 1 : 23,
      wake_hour: intent.chronotype === 'night_owl' ? 9 : 7,
      work_mode: 'office',
      weekend_routine: 'quiet_recharge',
      cleanliness_level: intent.prefersClean ? 5 : 4,
      cleaning_frequency: 'twice_weekly',
      kitchen_hygiene: 4,
      chore_participation: 5,
      social_level: 3,
      guest_frequency: 'occasional',
      weekend_visitors: 1,
      party_preference: intent.prefersQuiet ? 'quiet_gatherings' : 'casual_dinners',
      overnight_guests: 'with_notice',
      smoking: 'non_smoker',
      drinking: 'occasional',
      diet: 'vegetarian',
      cooking_frequency: 'daily',
      noise_tolerance: intent.prefersQuiet ? 1 : 3,
      privacy_need: 4,
      pets: 'no_pets',
      ac_temp_c: 24,
      monthly_budget: targetBudget,
      deposit_max: targetBudget * 3,
      share_expenses: 1,
      stay_duration_months: intent.stayDurationMonths || 6,
      payment_mode: 'upi_split',
      weight_sleep: intent.chronotype ? 5 : 4,
      weight_cleanliness: intent.prefersClean ? 5 : 4,
      weight_guests: 3,
      weight_noise: intent.prefersQuiet ? 5 : 4,
      weight_financial: 5,
      weight_privacy: 4,
      weight_food: 3,
      consent_given: 1,
      profile_visibility: 'public',
      share_living_habits: 1,
      allow_ai_matching: 1
    };
  }

  if (intent.chronotype) {
    baseProfile.chronotype = intent.chronotype;
    baseProfile.sleep_hour = intent.chronotype === 'night_owl' ? 1 : 23;
  }
  if (intent.budgetPerPerson) baseProfile.monthly_budget = intent.budgetPerPerson;
  if (intent.prefersQuiet) baseProfile.noise_tolerance = 1;
  if (intent.prefersClean) baseProfile.cleanliness_level = 5;
  return baseProfile;
}

export const AGENT_TOOL_DECLARATIONS: AgentToolDeclaration[] = [
  {
    name: 'search_properties',
    description:
      'Search verified PGs, hostels, co-living spaces, and shared apartments matching city, locality, budget per person, and roommate group size.',
    parameters: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'Target city, e.g. Bengaluru or Hyderabad' },
        locality: { type: 'string', description: 'Optional preferred locality, e.g. Whitefield' },
        budgetPerPerson: { type: 'number', description: 'Monthly rent budget per person in INR' },
        roommatesNeeded: { type: 'number', description: 'Number of roommates to share with (1-4)' }
      },
      required: ['city', 'budgetPerPerson']
    }
  },
  {
    name: 'find_compatible_roommates',
    description:
      'Find consented roommates in the target city and score 7-factor lifestyle compatibility against the user profile and constraints.',
    parameters: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'Target city' },
        locality: { type: 'string', description: 'Preferred locality' },
        budgetPerPerson: { type: 'number', description: 'Target budget per person in INR' },
        roommatesNeeded: { type: 'number', description: 'How many compatible roommates to select' },
        chronotype: { type: 'string', description: 'Optional early_bird or night_owl' },
        prefersQuiet: { type: 'boolean', description: 'Whether user prioritizes quiet surroundings' },
        prefersClean: { type: 'boolean', description: 'Whether user prioritizes high cleanliness' }
      },
      required: ['city']
    }
  },
  {
    name: 'evaluate_group_graph',
    description:
      'Analyze pairwise graph compatibility across the requester and selected roommate candidate IDs to surface weakest edges or hidden conflicts.',
    parameters: {
      type: 'object',
      properties: {
        candidateUserIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'User IDs of the selected roommate candidates'
        },
        city: { type: 'string', description: 'Target city' }
      },
      required: ['candidateUserIds', 'city']
    }
  },
  {
    name: 'estimate_living_costs',
    description:
      'Estimate total monthly co-living budget (rent share + utilities + Wi-Fi + groceries) for a recommended property against target budget.',
    parameters: {
      type: 'object',
      properties: {
        perPersonRent: { type: 'number', description: 'Monthly rent share per resident in INR' },
        targetBudget: { type: 'number', description: 'User target monthly accommodation budget' },
        stayDurationMonths: { type: 'number', description: 'Expected stay duration in months' }
      },
      required: ['perPersonRent', 'targetBudget']
    }
  }
];

export function executeSearchProperties(
  db: DatabaseSync,
  args: { city: string; locality?: string | null; budgetPerPerson: number; roommatesNeeded?: number }
): PropertyMatchItem[] {
  const roommatesNeeded = Math.max(1, Math.min(4, args.roommatesNeeded || 2));
  const targetBudget = Math.max(3000, args.budgetPerPerson || 12000);
  const propRows = db
    .prepare('SELECT * FROM properties WHERE LOWER(city) = LOWER(?)')
    .all(args.city) as Array<Record<string, unknown>>;

  return propRows
    .map((p) => {
      const rent = Number(p.monthly_rent);
      const beds = Math.max(1, Number(p.available_beds));
      const estimatedPerPersonRent =
        String(p.property_type).includes('Apartment') || String(p.property_type).includes('House')
          ? Math.round(rent / Math.max(roommatesNeeded + 1, 2))
          : rent;

      const localityMatch =
        args.locality &&
        String(p.locality).toLowerCase().includes(args.locality.toLowerCase());

      let score = 70;
      if (localityMatch) score += 20;
      if (estimatedPerPersonRent <= targetBudget * 1.1) score += 15;
      else
        score -= Math.min(
          30,
          Math.round(((estimatedPerPersonRent - targetBudget) / targetBudget) * 40)
        );

      score += Math.round(Number(p.safety_score) * 2);
      if (Number(p.commute_minutes) <= 20) score += 5;

      const estimatedUtilities = 1800;
      const estimatedGroceries = 3200;
      const estimatedTotalMonthly = estimatedPerPersonRent + estimatedUtilities + estimatedGroceries;

      const pros: string[] = [];
      const cons: string[] = [];

      if (localityMatch) {
        pros.push(`Directly in ${p.locality} (${p.commute_minutes} min to ${p.commute_hub})`);
      } else {
        pros.push(`${p.commute_minutes} min commute to ${p.commute_hub}`);
      }

      if (estimatedPerPersonRent <= targetBudget) {
        pros.push(
          `Rent share (₹${estimatedPerPersonRent.toLocaleString('en-IN')}) fits within ₹${targetBudget.toLocaleString('en-IN')} budget`
        );
      } else {
        cons.push(
          `Rent share (₹${estimatedPerPersonRent.toLocaleString('en-IN')}) is slightly above ₹${targetBudget.toLocaleString('en-IN')}`
        );
      }

      if (Number(p.wifi_speed_mbps) >= 100) pros.push(`${p.wifi_speed_mbps} Mbps Wi-Fi verified`);
      if (beds < roommatesNeeded + 1 && String(p.property_type).includes('PG')) {
        cons.push(`Limited beds (${beds} available)`);
      }

      return {
        id: String(p.id),
        title: String(p.title),
        propertyType: String(p.property_type),
        city: String(p.city),
        locality: String(p.locality),
        estimatedPerPersonRent,
        estimatedUtilities,
        estimatedGroceries,
        estimatedTotalMonthly,
        commuteMinutes: Number(p.commute_minutes),
        commuteHub: String(p.commute_hub),
        safetyScore: Number(p.safety_score),
        suitabilityScore: Math.max(0, Math.min(100, score)),
        pros,
        cons
      };
    })
    .sort((a, b) => b.suitabilityScore - a.suitabilityScore)
    .slice(0, 3);
}

export function executeFindCompatibleRoommates(
  db: DatabaseSync,
  intent: ParsedAssistantIntent,
  requesterUserId: string | null
): { selected: RoommateMatchItem[]; profiles: ProfileWithUser[] } {
  const targetCity = intent.city || 'Bengaluru';
  const roommatesNeeded = Math.max(1, Math.min(4, intent.roommatesNeeded || 2));
  const baseProfile = buildReferenceProfile(db, intent, requesterUserId);

  const userRows = db
    .prepare(
      `SELECT u.id, u.full_name, u.occupation, u.city, u.preferred_locality, u.verified_identity,
              lp.*
       FROM users u
       JOIN lifestyle_profiles lp ON lp.user_id = u.id
       WHERE LOWER(u.city) = LOWER(?)
         AND lp.consent_given = 1
         AND lp.allow_ai_matching = 1
         AND u.id != ?`
    )
    .all(targetCity, requesterUserId || '') as Array<Record<string, unknown>>;

  const scored = userRows
    .map((row) => {
      const profile = row as unknown as LifestyleProfileRecord;
      const report = calculateCompatibility(baseProfile, profile, false);
      const localityBonus =
        intent.locality &&
        String(row.preferred_locality).toLowerCase().includes(intent.locality.toLowerCase())
          ? 5
          : 0;
      return {
        user: {
          id: String(row.id),
          full_name: String(row.full_name),
          occupation: String(row.occupation),
          city: String(row.city)
        },
        preferredLocality: String(row.preferred_locality),
        verifiedIdentity: Boolean(row.verified_identity),
        profile,
        report,
        rankScore: Math.min(100, report.overallCompatibility + localityBonus)
      };
    })
    .sort((a, b) => b.rankScore - a.rankScore)
    .slice(0, roommatesNeeded);

  return {
    selected: scored.map((r) => ({
      userId: r.user.id,
      fullName: r.user.full_name,
      occupation: r.user.occupation,
      preferredLocality: r.preferredLocality,
      verifiedIdentity: r.verifiedIdentity,
      monthlyBudget: r.profile.monthly_budget,
      chronotype: r.profile.chronotype,
      compatibility: r.report.overallCompatibility,
      strengths: r.report.strengths,
      differences: r.report.differences
    })),
    profiles: scored.map((r) => ({ user: r.user, profile: r.profile }))
  };
}

export function executeEvaluateGroupGraph(
  db: DatabaseSync,
  intent: ParsedAssistantIntent,
  requesterUserId: string | null,
  candidateUserIds: string[]
) {
  const targetCity = intent.city || 'Bengaluru';
  const baseProfile = buildReferenceProfile(db, intent, requesterUserId);

  const placeholders = candidateUserIds.map(() => '?').join(',');
  const candidateRows =
    candidateUserIds.length > 0
      ? (db
          .prepare(
            `SELECT u.id, u.full_name, u.occupation, u.city, lp.*
             FROM users u
             JOIN lifestyle_profiles lp ON lp.user_id = u.id
             WHERE u.id IN (${placeholders})`
          )
          .all(...candidateUserIds) as Array<Record<string, unknown>>)
      : [];

  const groupPool: ProfileWithUser[] = [
    {
      user: {
        id: baseProfile.user_id,
        full_name: 'You',
        occupation: 'Requester',
        city: targetCity
      },
      profile: baseProfile
    },
    ...candidateRows.map((row) => ({
      user: {
        id: String(row.id),
        full_name: String(row.full_name),
        occupation: String(row.occupation),
        city: String(row.city)
      },
      profile: row as unknown as LifestyleProfileRecord
    }))
  ];

  const analysis = analyzeGroupGraph(groupPool);
  return {
    groupSize: groupPool.length,
    averageCompatibility: analysis.averageCompatibility,
    minPairwiseCompatibility: analysis.minPairwiseCompatibility,
    groupHealth: analysis.groupHealth,
    conflictSummary: analysis.conflictSummary,
    edges: analysis.edges
  };
}
