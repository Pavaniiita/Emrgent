import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCompatibility, type LifestyleProfileRecord } from '../services/compatibility';
import { computeEqualSplits, computeHouseholdBalances } from '../services/expenses';
import { analyzeGroupGraph, recommendGroupCandidates } from '../services/groupGraph';
import { parseAccommodationQuery } from '../services/assistant';

function makeProfile(overrides: Partial<LifestyleProfileRecord> = {}): LifestyleProfileRecord {
  return {
    user_id: 'u-1',
    chronotype: 'early_bird',
    sleep_hour: 23,
    wake_hour: 7,
    work_mode: 'office',
    weekend_routine: 'quiet_recharge',
    cleanliness_level: 5,
    cleaning_frequency: 'twice_weekly',
    kitchen_hygiene: 5,
    chore_participation: 5,
    social_level: 3,
    guest_frequency: 'rarely',
    weekend_visitors: 1,
    party_preference: 'quiet_gatherings',
    overnight_guests: 'with_notice',
    smoking: 'non_smoker',
    drinking: 'never',
    diet: 'vegetarian',
    cooking_frequency: 'daily',
    noise_tolerance: 2,
    privacy_need: 4,
    pets: 'no_pets',
    ac_temp_c: 24,
    monthly_budget: 12000,
    deposit_max: 35000,
    share_expenses: 1,
    stay_duration_months: 6,
    payment_mode: 'upi_split',
    weight_sleep: 4,
    weight_cleanliness: 5,
    weight_guests: 3,
    weight_noise: 4,
    weight_financial: 4,
    weight_privacy: 4,
    weight_food: 3,
    consent_given: 1,
    profile_visibility: 'verified_only',
    share_living_habits: 1,
    allow_ai_matching: 1,
    ...overrides
  };
}

test('calculateCompatibility scores aligned early birds highly and flags smoking dealbreakers', () => {
  const a = makeProfile({ user_id: 'a' });
  const b = makeProfile({ user_id: 'b', monthly_budget: 12500 });
  const c = makeProfile({
    user_id: 'c',
    chronotype: 'night_owl',
    sleep_hour: 2,
    wake_hour: 10,
    smoking: 'regular',
    cleanliness_level: 2,
    noise_tolerance: 5
  });

  const aligned = calculateCompatibility(a, b);
  assert.ok(aligned.overallCompatibility >= 90, `Expected >=90, got ${aligned.overallCompatibility}`);
  assert.equal(aligned.dealbreakers.length, 0);

  const mismatched = calculateCompatibility(a, c);
  assert.ok(mismatched.overallCompatibility <= 58, `Expected <=58, got ${mismatched.overallCompatibility}`);
  assert.ok(mismatched.dealbreakers.length >= 1);
});

test('analyzeGroupGraph identifies weakest pairwise edge even if group average looks decent', () => {
  const a = { user: { id: 'a', full_name: 'A', occupation: 'Eng', city: 'BLR' }, profile: makeProfile({ user_id: 'a' }) };
  const b = { user: { id: 'b', full_name: 'B', occupation: 'Eng', city: 'BLR' }, profile: makeProfile({ user_id: 'b' }) };
  const d = {
    user: { id: 'd', full_name: 'D', occupation: 'Design', city: 'BLR' },
    profile: makeProfile({
      user_id: 'd',
      chronotype: 'night_owl',
      sleep_hour: 2,
      smoking: 'regular',
      noise_tolerance: 5,
      cleanliness_level: 2
    })
  };

  const analysis = analyzeGroupGraph([a, b, d]);
  assert.equal(analysis.edges.length, 3);
  assert.ok(analysis.minPairwiseCompatibility < 60);
  assert.equal(analysis.groupHealth, 'Conflict Risk');
  assert.ok(analysis.conflictSummary.length >= 1);

  const recs = recommendGroupCandidates([a, b], [d, {
    user: { id: 'e', full_name: 'E', occupation: 'Analyst', city: 'BLR' },
    profile: makeProfile({ user_id: 'e' })
  }]);
  assert.equal(recs[0].userId, 'e');
  assert.ok(recs[0].minEdgeWithGroup >= 90);
});

test('computeHouseholdBalances simplifies debts accurately', () => {
  const splits = computeEqualSplits(28000, ['A', 'B', 'C', 'D']);
  assert.equal(splits.reduce((s, x) => s + x.amount, 0), 28000);

  const result = computeHouseholdBalances([
    {
      id: '1',
      title: 'Rent',
      category: 'Rent',
      total_amount: 28000,
      paid_by: 'A',
      split_type: 'equal',
      splits,
      settled: 0
    }
  ]);

  assert.equal(result.totalSpent, 28000);
  assert.equal(result.settlements.length, 3);
  assert.equal(result.settlements[0].to, 'A');
  assert.equal(result.settlements[0].amount, 7000);
});

test('parseAccommodationQuery extracts city, locality, budget, roommates and chronotype', () => {
  const parsed = parseAccommodationQuery(
    'I am moving to Bengaluru for a six-month internship. My office is in Whitefield, budget is ₹12,000 per month, I am a morning person, prefer clean and quiet surroundings, and want two roommates.'
  );
  assert.equal(parsed.city, 'Bengaluru');
  assert.equal(parsed.locality, 'Whitefield');
  assert.equal(parsed.budgetPerPerson, 12000);
  assert.equal(parsed.roommatesNeeded, 2);
  assert.equal(parsed.stayDurationMonths, 6);
  assert.equal(parsed.chronotype, 'early_bird');
  assert.equal(parsed.prefersQuiet, true);
  assert.equal(parsed.prefersClean, true);

  const shortReply = parseAccommodationQuery('Bengaluru,and 10000');
  assert.equal(shortReply.city, 'Bengaluru');
  assert.equal(shortReply.budgetPerPerson, 10000);

  const commaReply = parseAccommodationQuery('12,500');
  assert.equal(commaReply.budgetPerPerson, 12500);
});
