import {
  calculateCompatibility,
  type CompatibilityReport,
  type LifestyleProfileRecord
} from './compatibility';

export interface GroupNode {
  userId: string;
  fullName: string;
  occupation: string;
  city: string;
  monthlyBudget: number;
  chronotype: string;
}

export interface GroupEdge {
  fromUserId: string;
  fromName: string;
  toUserId: string;
  toName: string;
  compatibility: number;
  differences: string[];
  dealbreakers: string[];
  strengths: string[];
}

export interface GroupGraphAnalysis {
  nodes: GroupNode[];
  edges: GroupEdge[];
  averageCompatibility: number;
  minPairwiseCompatibility: number;
  weakestEdge: GroupEdge | null;
  groupHealth: 'Harmonious' | 'Needs Alignment' | 'Conflict Risk';
  conflictSummary: string[];
}

export interface GroupCandidateMatch {
  userId: string;
  fullName: string;
  occupation: string;
  monthlyBudget: number;
  minEdgeWithGroup: number;
  avgEdgeWithGroup: number;
  compositeScore: number;
  pairwiseDetails: Array<{
    memberId: string;
    memberName: string;
    score: number;
    differences: string[];
  }>;
  resultingGroupAverage: number;
}

export interface ProfileWithUser {
  user: {
    id: string;
    full_name: string;
    occupation: string;
    city: string;
  };
  profile: LifestyleProfileRecord;
}

export function analyzeGroupGraph(members: ProfileWithUser[]): GroupGraphAnalysis {
  const nodes: GroupNode[] = members.map((m) => ({
    userId: m.user.id,
    fullName: m.user.full_name,
    occupation: m.user.occupation,
    city: m.user.city,
    monthlyBudget: m.profile.monthly_budget,
    chronotype: m.profile.chronotype
  }));

  const edges: GroupEdge[] = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const a = members[i];
      const b = members[j];
      const report: CompatibilityReport = calculateCompatibility(a.profile, b.profile, true);
      edges.push({
        fromUserId: a.user.id,
        fromName: a.user.full_name,
        toUserId: b.user.id,
        toName: b.user.full_name,
        compatibility: report.overallCompatibility,
        differences: report.differences,
        dealbreakers: report.dealbreakers,
        strengths: report.strengths
      });
    }
  }

  if (edges.length === 0) {
    return {
      nodes,
      edges: [],
      averageCompatibility: 100,
      minPairwiseCompatibility: 100,
      weakestEdge: null,
      groupHealth: 'Harmonious',
      conflictSummary: []
    };
  }

  const avg = Math.round(edges.reduce((sum, e) => sum + e.compatibility, 0) / edges.length);
  const sorted = [...edges].sort((x, y) => x.compatibility - y.compatibility);
  const weakestEdge = sorted[0];
  const minPairwiseCompatibility = weakestEdge.compatibility;

  const conflictSummary: string[] = [];
  for (const edge of sorted) {
    if (edge.compatibility < 65 || edge.dealbreakers.length > 0) {
      const reason =
        edge.dealbreakers[0] || edge.differences[0] || 'Lifestyle divergence across habits';
      conflictSummary.push(
        `${edge.fromName} & ${edge.toName} (${edge.compatibility}%): ${reason}`
      );
    }
  }

  let groupHealth: GroupGraphAnalysis['groupHealth'] = 'Harmonious';
  if (minPairwiseCompatibility < 55 || conflictSummary.some((c) => c.includes('conflict'))) {
    groupHealth = 'Conflict Risk';
  } else if (minPairwiseCompatibility < 72 || avg < 75) {
    groupHealth = 'Needs Alignment';
  }

  return {
    nodes,
    edges,
    averageCompatibility: avg,
    minPairwiseCompatibility,
    weakestEdge,
    groupHealth,
    conflictSummary
  };
}

export function recommendGroupCandidates(
  existingMembers: ProfileWithUser[],
  candidates: ProfileWithUser[]
): GroupCandidateMatch[] {
  if (existingMembers.length === 0) return [];

  const existingIds = new Set(existingMembers.map((m) => m.user.id));
  const baseAnalysis = analyzeGroupGraph(existingMembers);
  const baseEdgeSum = baseAnalysis.edges.reduce((s, e) => s + e.compatibility, 0);
  const baseEdgeCount = baseAnalysis.edges.length;

  const results: GroupCandidateMatch[] = [];

  for (const candidate of candidates) {
    if (existingIds.has(candidate.user.id)) continue;
    if (!candidate.profile.allow_ai_matching || !candidate.profile.consent_given) continue;

    const pairwiseDetails = existingMembers.map((member) => {
      const report = calculateCompatibility(member.profile, candidate.profile, true);
      return {
        memberId: member.user.id,
        memberName: member.user.full_name,
        score: report.overallCompatibility,
        differences: [...report.dealbreakers, ...report.differences]
      };
    });

    const minEdgeWithGroup = Math.min(...pairwiseDetails.map((d) => d.score));
    const avgEdgeWithGroup = Math.round(
      pairwiseDetails.reduce((s, d) => s + d.score, 0) / pairwiseDetails.length
    );

    // Constrained optimization: heavily weight the lowest pairwise edge so no hidden conflict slips in
    const compositeScore = Math.round(minEdgeWithGroup * 0.6 + avgEdgeWithGroup * 0.4);

    const newSum = baseEdgeSum + pairwiseDetails.reduce((s, d) => s + d.score, 0);
    const newCount = baseEdgeCount + pairwiseDetails.length;
    const resultingGroupAverage = Math.round(newSum / Math.max(newCount, 1));

    results.push({
      userId: candidate.user.id,
      fullName: candidate.user.full_name,
      occupation: candidate.user.occupation,
      monthlyBudget: candidate.profile.monthly_budget,
      minEdgeWithGroup,
      avgEdgeWithGroup,
      compositeScore,
      pairwiseDetails,
      resultingGroupAverage
    });
  }

  return results.sort((a, b) => b.compositeScore - a.compositeScore);
}
