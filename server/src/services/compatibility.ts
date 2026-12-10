export interface LifestyleProfileRecord {
  user_id: string;
  chronotype: string;
  sleep_hour: number;
  wake_hour: number;
  work_mode: string;
  weekend_routine: string;
  cleanliness_level: number;
  cleaning_frequency: string;
  kitchen_hygiene: number;
  chore_participation: number;
  social_level: number;
  guest_frequency: string;
  weekend_visitors: number;
  party_preference: string;
  overnight_guests: string;
  smoking: string;
  drinking: string;
  diet: string;
  cooking_frequency: string;
  noise_tolerance: number;
  privacy_need: number;
  pets: string;
  ac_temp_c: number;
  monthly_budget: number;
  deposit_max: number;
  share_expenses: number;
  stay_duration_months: number;
  payment_mode: string;
  weight_sleep: number;
  weight_cleanliness: number;
  weight_guests: number;
  weight_noise: number;
  weight_financial: number;
  weight_privacy: number;
  weight_food: number;
  consent_given: number;
  profile_visibility: string;
  share_living_habits: number;
  allow_ai_matching: number;
}

export interface CompatibilityFactor {
  key: string;
  label: string;
  score: number;
  weight: number;
}

export interface CompatibilityReport {
  overallCompatibility: number;
  factors: CompatibilityFactor[];
  strengths: string[];
  differences: string[];
  dealbreakers: string[];
}

function clampScore(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

function circularHourDiff(h1: number, h2: number): number {
  const diff = Math.abs((h1 % 24) - (h2 % 24));
  return Math.min(diff, 24 - diff);
}

const FREQ_SCORE: Record<string, number> = {
  daily: 4,
  twice_weekly: 3,
  weekly: 2,
  biweekly: 1
};

const GUEST_SCORE: Record<string, number> = {
  rarely: 1,
  occasional: 2,
  frequent: 3
};

export function calculateCompatibility(
  a: LifestyleProfileRecord,
  b: LifestyleProfileRecord,
  symmetric = false
): CompatibilityReport {
  const strengths: string[] = [];
  const differences: string[] = [];
  const dealbreakers: string[] = [];

  // 1. Sleeping schedule (0-100)
  const sleepDiff = circularHourDiff(a.sleep_hour, b.sleep_hour);
  const wakeDiff = circularHourDiff(a.wake_hour, b.wake_hour);
  let sleepScore = 100 - sleepDiff * 14 - wakeDiff * 8;
  if (a.chronotype === b.chronotype) {
    sleepScore = Math.min(100, sleepScore + 10);
    strengths.push(
      `Aligned ${a.chronotype.replace('_', ' ')} sleep schedule (${formatHour(a.sleep_hour)} vs ${formatHour(b.sleep_hour)})`
    );
  } else if (sleepDiff >= 3) {
    differences.push(
      `Sleep schedule gap: ${formatHour(a.sleep_hour)} vs ${formatHour(b.sleep_hour)}`
    );
  }
  sleepScore = clampScore(sleepScore);

  // 2. Cleanliness (0-100)
  const cleanDiff = Math.abs(a.cleanliness_level - b.cleanliness_level);
  const kitchenDiff = Math.abs(a.kitchen_hygiene - b.kitchen_hygiene);
  const choreDiff = Math.abs(a.chore_participation - b.chore_participation);
  const freqDiff = Math.abs(
    (FREQ_SCORE[a.cleaning_frequency] ?? 2) - (FREQ_SCORE[b.cleaning_frequency] ?? 2)
  );
  const cleanlinessScore = clampScore(
    100 - cleanDiff * 16 - kitchenDiff * 10 - choreDiff * 8 - freqDiff * 7
  );
  if (cleanlinessScore >= 85) {
    strengths.push('Similar expectations around cleanliness and shared chores');
  } else if (cleanDiff >= 2) {
    differences.push(
      `Cleanliness standard differs (${a.cleanliness_level}/5 vs ${b.cleanliness_level}/5)`
    );
  }

  // 3. Guest frequency (0-100)
  const gDiff = Math.abs(
    (GUEST_SCORE[a.guest_frequency] ?? 2) - (GUEST_SCORE[b.guest_frequency] ?? 2)
  );
  const visitorDiff = Math.abs(a.weekend_visitors - b.weekend_visitors);
  const partyMismatch = a.party_preference !== b.party_preference ? 18 : 0;
  const overnightMismatch = a.overnight_guests !== b.overnight_guests ? 10 : 0;
  const guestScore = clampScore(100 - gDiff * 20 - visitorDiff * 7 - partyMismatch - overnightMismatch);
  if (guestScore >= 80) {
    strengths.push(`Matching visitor comfort (${a.party_preference.replace('_', ' ')})`);
  } else if (guestScore < 65) {
    differences.push(
      `Guest & gathering expectations differ (${a.guest_frequency} / ${a.party_preference.replace('_', ' ')} vs ${b.guest_frequency} / ${b.party_preference.replace('_', ' ')})`
    );
  }

  // 4. Noise tolerance (0-100)
  const noiseDiff = Math.abs(a.noise_tolerance - b.noise_tolerance);
  const workModePenalty =
    (a.work_mode === 'wfh' && b.noise_tolerance >= 4) ||
    (b.work_mode === 'wfh' && a.noise_tolerance >= 4)
      ? 14
      : 0;
  const noiseScore = clampScore(100 - noiseDiff * 20 - workModePenalty);
  if (noiseScore >= 82) {
    strengths.push('Compatible ambient noise tolerance');
  } else if (noiseDiff >= 2 || workModePenalty > 0) {
    differences.push('Different quiet-hours / noise tolerance expectations');
  }

  // 5. Financial preferences (0-100)
  const maxB = Math.max(a.monthly_budget, b.monthly_budget, 1);
  const minB = Math.min(a.monthly_budget, b.monthly_budget);
  const budgetRatio = minB / maxB; // 0..1
  const shareMismatch = a.share_expenses !== b.share_expenses ? 20 : 0;
  const stayDiff = Math.abs(a.stay_duration_months - b.stay_duration_months);
  const stayPenalty = stayDiff > 6 ? 12 : stayDiff > 3 ? 5 : 0;
  const financialScore = clampScore(budgetRatio * 100 - shareMismatch - stayPenalty);
  if (financialScore >= 85) {
    strengths.push(
      `Aligned budget range (₹${a.monthly_budget.toLocaleString('en-IN')} & ₹${b.monthly_budget.toLocaleString('en-IN')})`
    );
  } else if (budgetRatio < 0.7) {
    differences.push(
      `Monthly budget gap: ₹${a.monthly_budget.toLocaleString('en-IN')} vs ₹${b.monthly_budget.toLocaleString('en-IN')}`
    );
  }

  // 6. Privacy preferences (0-100)
  const privacyDiff = Math.abs(a.privacy_need - b.privacy_need);
  const socialDiff = Math.abs(a.social_level - b.social_level);
  const privacyScore = clampScore(100 - privacyDiff * 17 - socialDiff * 9);
  if (privacyScore >= 82) {
    strengths.push('Balanced personal space and social interaction boundaries');
  } else if (privacyDiff >= 2) {
    differences.push('Different personal privacy vs social interaction needs');
  }

  // 7. Food habits & lifestyle substances (0-100)
  let foodScore = 100;
  if (a.diet !== b.diet) {
    const strictVeg =
      (a.diet === 'strict_veg' && b.diet !== 'strict_veg') ||
      (b.diet === 'strict_veg' && a.diet !== 'strict_veg');
    foodScore -= strictVeg ? 35 : 15;
    if (strictVeg) {
      differences.push(`Dietary kitchen preference: ${a.diet} vs ${b.diet}`);
    }
  } else {
    strengths.push(`Shared dietary preference (${a.diet.replace('_', ' ')})`);
  }

  if (a.smoking !== b.smoking) {
    const nonVsRegular =
      (a.smoking === 'non_smoker' && b.smoking === 'regular') ||
      (b.smoking === 'non_smoker' && a.smoking === 'regular');
    foodScore -= nonVsRegular ? 40 : 18;
    if (nonVsRegular) {
      dealbreakers.push('Smoking preference conflict (strict non-smoker vs regular smoker)');
      differences.push('Smoking habits do not align');
    }
  }
  if (a.pets !== b.pets && (a.pets === 'allergic' || b.pets === 'allergic')) {
    foodScore -= 25;
    dealbreakers.push('Pet allergy conflict');
  }
  foodScore = clampScore(foodScore);

  const w = (keyA: number, keyB: number) => (symmetric ? (keyA + keyB) / 2 : keyA);

  const factors: CompatibilityFactor[] = [
    {
      key: 'sleeping_schedule',
      label: 'Sleeping schedule',
      score: sleepScore,
      weight: w(a.weight_sleep, b.weight_sleep)
    },
    {
      key: 'cleanliness',
      label: 'Cleanliness',
      score: cleanlinessScore,
      weight: w(a.weight_cleanliness, b.weight_cleanliness)
    },
    {
      key: 'guest_frequency',
      label: 'Guest frequency',
      score: guestScore,
      weight: w(a.weight_guests, b.weight_guests)
    },
    {
      key: 'noise_tolerance',
      label: 'Noise tolerance',
      score: noiseScore,
      weight: w(a.weight_noise, b.weight_noise)
    },
    {
      key: 'financial_preferences',
      label: 'Financial preferences',
      score: financialScore,
      weight: w(a.weight_financial, b.weight_financial)
    },
    {
      key: 'privacy_preferences',
      label: 'Privacy preferences',
      score: privacyScore,
      weight: w(a.weight_privacy, b.weight_privacy)
    },
    {
      key: 'food_habits',
      label: 'Food & lifestyle habits',
      score: foodScore,
      weight: w(a.weight_food, b.weight_food)
    }
  ];

  const totalWeight = factors.reduce((acc, f) => acc + f.weight, 0) || 1;
  const weightedSum = factors.reduce((acc, f) => acc + f.score * f.weight, 0);
  let overallCompatibility = Math.round(weightedSum / totalWeight);

  if (dealbreakers.length > 0) {
    overallCompatibility = Math.min(overallCompatibility, 58);
  }

  return {
    overallCompatibility: clampScore(overallCompatibility),
    factors,
    strengths: strengths.slice(0, 4),
    differences: differences.slice(0, 4),
    dealbreakers
  };
}

function formatHour(hour: number): string {
  const h = ((hour % 24) + 24) % 24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve}:00 ${suffix}`;
}
