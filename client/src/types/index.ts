export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
  full_name?: string;
  role: string;
  city: string;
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

export interface RoommateCandidate {
  id: string;
  fullName: string;
  city: string;
  preferredLocality: string;
  occupation: string;
  institutionOrCompany: string;
  verifiedIdentity: boolean;
  verificationBadge: string;
  expectedMoveDate: string;
  bio: string;
  monthlyBudget: number;
  lifestyle: {
    chronotype: string;
    sleepHour: number;
    wakeHour: number;
    workMode: string;
    cleanlinessLevel: number;
    guestFrequency: string;
    smoking: string;
    diet: string;
    noiseTolerance: number;
    stayDurationMonths: number;
  } | null;
  compatibility: CompatibilityReport | null;
  reviewSummary: { count: number; avgRating: number | null };
  matchStatus: { id: string; status: string; direction: 'sent' | 'received' } | null;
}

export interface PropertyListing {
  id: string;
  title: string;
  propertyType: string;
  city: string;
  locality: string;
  address: string;
  monthlyRent: number;
  securityDeposit: number;
  electricityWater: string;
  wifiSpeedMbps: number;
  foodFacility: string;
  roomOccupancy: string;
  availableBeds: number;
  furnishing: string;
  parking: string;
  guestPolicy: string;
  entryExitTiming: string;
  safetyScore: number;
  commuteHub: string;
  commuteMinutes: number;
  locationIntel: {
    metroStation: string;
    busStop: string;
    grocery: string;
    hospital: string;
    gym: string;
    neighborhoodNotes: string;
  };
  virtualTour: {
    dimensions: string;
    floorplanRooms: Array<{ name: string; size: string; x: number; y: number; w: number; h: number }>;
    spaces: Array<{ label: string; viewNote: string; aspect: string }>;
    liveWalkthroughSlots: string[];
  };
  residentPreferences: { consentedToDisplay: boolean; summary: string };
  ownerName: string;
  verifiedListing: boolean;
  reviews: Array<{ id: string; author_name: string; rating: number; comment: string }>;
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

export interface GroupAnalysis {
  nodes: Array<{
    userId: string;
    fullName: string;
    occupation: string;
    city: string;
    monthlyBudget: number;
    chronotype: string;
  }>;
  edges: GroupEdge[];
  averageCompatibility: number;
  minPairwiseCompatibility: number;
  weakestEdge: GroupEdge | null;
  groupHealth: 'Harmonious' | 'Needs Alignment' | 'Conflict Risk';
  conflictSummary: string[];
}
