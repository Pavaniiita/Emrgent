import type { DatabaseSync } from 'node:sqlite';
import { canonicalizeEmail, hashPassword, normalizeName } from '../services/security';

export function seedDatabaseIfEmpty(db: DatabaseSync): void {
  const existing = db.prepare('SELECT COUNT(*) as cnt FROM users').get() as { cnt: number };
  if (existing.cnt > 0) return;

  const now = new Date().toISOString();
  const demoPassHash = hashPassword('CoLiving@2026!');

  const users = [
    {
      id: 'u-aarav',
      email: 'aarav.mehta@example.com',
      full_name: 'Aarav Mehta',
      role: 'resident',
      city: 'Bengaluru',
      preferred_locality: 'Whitefield',
      occupation: 'Software Intern',
      institution_or_company: 'IIIT Hyderabad / Whitefield Tech Park',
      verified_identity: 1,
      verification_badge: 'Aadhaar & Work ID Verified',
      expected_move_date: '2026-01-15',
      bio: 'Moving to Bengaluru for a 6-month internship. Morning runner, prefers quiet evenings and clean shared spaces.',
      profile: {
        chronotype: 'early_bird',
        sleep_hour: 23,
        wake_hour: 6,
        work_mode: 'office',
        weekend_routine: 'morning_exercise',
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
        payment_mode: 'upi_split'
      }
    },
    {
      id: 'u-ananya',
      email: 'ananya.rao@example.com',
      full_name: 'Ananya Rao',
      role: 'resident',
      city: 'Bengaluru',
      preferred_locality: 'Whitefield',
      occupation: 'Product Analyst',
      institution_or_company: 'Bengaluru Tech Hub',
      verified_identity: 1,
      verification_badge: 'Govt ID & Employer Verified',
      expected_move_date: '2026-01-10',
      bio: 'Early riser who works hybrid in Whitefield. Enjoys cooking simple vegetarian meals and keeping shared spaces organized.',
      profile: {
        chronotype: 'early_bird',
        sleep_hour: 23,
        wake_hour: 7,
        work_mode: 'hybrid',
        weekend_routine: 'quiet_recharge',
        cleanliness_level: 5,
        cleaning_frequency: 'twice_weekly',
        kitchen_hygiene: 5,
        chore_participation: 5,
        social_level: 3,
        guest_frequency: 'occasional',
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
        monthly_budget: 12500,
        deposit_max: 38000,
        share_expenses: 1,
        stay_duration_months: 11,
        payment_mode: 'upi_split'
      }
    },
    {
      id: 'u-rohan',
      email: 'rohan.kapoor@example.com',
      full_name: 'Rohan Kapoor',
      role: 'resident',
      city: 'Bengaluru',
      preferred_locality: 'Whitefield',
      occupation: 'Backend Engineer',
      institution_or_company: 'ITPL Bengaluru',
      verified_identity: 1,
      verification_badge: 'Aadhaar & Work ID Verified',
      expected_move_date: '2026-01-20',
      bio: 'Quiet, structured routine during weekdays. Happy to split groceries and rotate kitchen duties.',
      profile: {
        chronotype: 'early_bird',
        sleep_hour: 23,
        wake_hour: 7,
        work_mode: 'office',
        weekend_routine: 'reading_and_errands',
        cleanliness_level: 4,
        cleaning_frequency: 'twice_weekly',
        kitchen_hygiene: 4,
        chore_participation: 5,
        social_level: 2,
        guest_frequency: 'rarely',
        weekend_visitors: 1,
        party_preference: 'quiet_gatherings',
        overnight_guests: 'rarely',
        smoking: 'non_smoker',
        drinking: 'occasional',
        diet: 'vegetarian',
        cooking_frequency: 'few_times_week',
        noise_tolerance: 2,
        privacy_need: 5,
        pets: 'no_pets',
        ac_temp_c: 23,
        monthly_budget: 11500,
        deposit_max: 35000,
        share_expenses: 1,
        stay_duration_months: 12,
        payment_mode: 'upi_split'
      }
    },
    {
      id: 'u-kabir',
      email: 'kabir.verma@example.com',
      full_name: 'Kabir Verma',
      role: 'resident',
      city: 'Bengaluru',
      preferred_locality: 'Koramangala',
      occupation: 'UI/UX Designer',
      institution_or_company: 'Design Studio Koramangala',
      verified_identity: 1,
      verification_badge: 'Passport Verified',
      expected_move_date: '2026-02-01',
      bio: 'Night owl designer who loves hosting friends on weekends and playing acoustic music.',
      profile: {
        chronotype: 'night_owl',
        sleep_hour: 2,
        wake_hour: 10,
        work_mode: 'wfh',
        weekend_routine: 'social_outings',
        cleanliness_level: 2,
        cleaning_frequency: 'biweekly',
        kitchen_hygiene: 2,
        chore_participation: 2,
        social_level: 5,
        guest_frequency: 'frequent',
        weekend_visitors: 5,
        party_preference: 'social_hosting',
        overnight_guests: 'frequent',
        smoking: 'regular',
        drinking: 'regular',
        diet: 'non_vegetarian',
        cooking_frequency: 'rarely',
        noise_tolerance: 5,
        privacy_need: 2,
        pets: 'pet_friendly',
        ac_temp_c: 20,
        monthly_budget: 18000,
        deposit_max: 60000,
        share_expenses: 1,
        stay_duration_months: 12,
        payment_mode: 'bank_transfer'
      }
    },
    {
      id: 'u-diya',
      email: 'diya.nair@example.com',
      full_name: 'Diya Nair',
      role: 'resident',
      city: 'Hyderabad',
      preferred_locality: 'Hitech City',
      occupation: 'M.Tech Intern',
      institution_or_company: 'BITS / Hitech City Lab',
      verified_identity: 1,
      verification_badge: 'University ID Verified',
      expected_move_date: '2026-01-12',
      bio: 'Graduate student relocating to Hyderabad for a 6-month research internship. Need a calm study environment.',
      profile: {
        chronotype: 'early_bird',
        sleep_hour: 22,
        wake_hour: 6,
        work_mode: 'office',
        weekend_routine: 'study_and_walk',
        cleanliness_level: 5,
        cleaning_frequency: 'twice_weekly',
        kitchen_hygiene: 5,
        chore_participation: 5,
        social_level: 3,
        guest_frequency: 'rarely',
        weekend_visitors: 0,
        party_preference: 'quiet_gatherings',
        overnight_guests: 'rarely',
        smoking: 'non_smoker',
        drinking: 'never',
        diet: 'vegetarian',
        cooking_frequency: 'daily',
        noise_tolerance: 1,
        privacy_need: 5,
        pets: 'no_pets',
        ac_temp_c: 25,
        monthly_budget: 10000,
        deposit_max: 25000,
        share_expenses: 1,
        stay_duration_months: 6,
        payment_mode: 'upi_split'
      }
    },
    {
      id: 'u-siddharth',
      email: 'siddharth.joshi@example.com',
      full_name: 'Siddharth Joshi',
      role: 'resident',
      city: 'Hyderabad',
      preferred_locality: 'Gachibowli',
      occupation: 'Data Analyst',
      institution_or_company: 'Financial District Hyderabad',
      verified_identity: 1,
      verification_badge: 'Employer ID Verified',
      expected_move_date: '2026-01-15',
      bio: 'Calm, dependable roommate looking for 2 flatmates near Hitech City / Gachibowli.',
      profile: {
        chronotype: 'early_bird',
        sleep_hour: 23,
        wake_hour: 7,
        work_mode: 'hybrid',
        weekend_routine: 'quiet_recharge',
        cleanliness_level: 4,
        cleaning_frequency: 'twice_weekly',
        kitchen_hygiene: 4,
        chore_participation: 4,
        social_level: 3,
        guest_frequency: 'occasional',
        weekend_visitors: 1,
        party_preference: 'quiet_gatherings',
        overnight_guests: 'with_notice',
        smoking: 'non_smoker',
        drinking: 'never',
        diet: 'vegetarian',
        cooking_frequency: 'few_times_week',
        noise_tolerance: 2,
        privacy_need: 4,
        pets: 'no_pets',
        ac_temp_c: 24,
        monthly_budget: 10500,
        deposit_max: 25000,
        share_expenses: 1,
        stay_duration_months: 11,
        payment_mode: 'upi_split'
      }
    }
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (
      id, email, canonical_email, password_hash, full_name, normalized_name, role, city, preferred_locality,
      occupation, institution_or_company, verified_identity, verification_badge,
      expected_move_date, bio, token_version, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  const insertProfile = db.prepare(`
    INSERT INTO lifestyle_profiles (
      user_id, chronotype, sleep_hour, wake_hour, work_mode, weekend_routine,
      cleanliness_level, cleaning_frequency, kitchen_hygiene, chore_participation,
      social_level, guest_frequency, weekend_visitors, party_preference, overnight_guests,
      smoking, drinking, diet, cooking_frequency, noise_tolerance, privacy_need, pets, ac_temp_c,
      monthly_budget, deposit_max, share_expenses, stay_duration_months, payment_mode,
      weight_sleep, weight_cleanliness, weight_guests, weight_noise, weight_financial, weight_privacy, weight_food,
      consent_given, profile_visibility, share_living_habits, allow_ai_matching, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 4, 5, 3, 4, 4, 4, 3, 1, 'verified_only', 1, 1, ?)
  `);

  for (const u of users) {
    insertUser.run(
      u.id,
      u.email,
      canonicalizeEmail(u.email),
      demoPassHash,
      u.full_name,
      normalizeName(u.full_name),
      u.role,
      u.city,
      u.preferred_locality,
      u.occupation,
      u.institution_or_company,
      u.verified_identity,
      u.verification_badge,
      u.expected_move_date,
      u.bio,
      now
    );

    const p = u.profile;
    insertProfile.run(
      u.id,
      p.chronotype,
      p.sleep_hour,
      p.wake_hour,
      p.work_mode,
      p.weekend_routine,
      p.cleanliness_level,
      p.cleaning_frequency,
      p.kitchen_hygiene,
      p.chore_participation,
      p.social_level,
      p.guest_frequency,
      p.weekend_visitors,
      p.party_preference,
      p.overnight_guests,
      p.smoking,
      p.drinking,
      p.diet,
      p.cooking_frequency,
      p.noise_tolerance,
      p.privacy_need,
      p.pets,
      p.ac_temp_c,
      p.monthly_budget,
      p.deposit_max,
      p.share_expenses,
      p.stay_duration_months,
      p.payment_mode,
      now
    );
  }

  // Seed Properties with Location Intelligence + Virtual Tours
  const properties = [
    {
      id: 'prop-whitefield-1',
      title: 'Cedar Grove 3BHK Shared Apartment',
      property_type: 'Shared Apartment',
      city: 'Bengaluru',
      locality: 'Whitefield',
      address: '14th Cross, Brookefield Main Road, Whitefield, Bengaluru',
      monthly_rent: 34500,
      security_deposit: 90000,
      electricity_water: 'Shared equally (~₹1,200/person/month)',
      wifi_speed_mbps: 200,
      food_facility: 'Fully equipped modular kitchen + optional cook',
      room_occupancy: '3 Private Bedrooms (11,500/person)',
      available_beds: 3,
      furnishing: 'Semi-Furnished (Beds, Wardrobes, Washing Machine, Fridge)',
      parking: 'Covered 2-Wheeler & 1 Car Slot',
      guest_policy: 'Daytime guests welcome; overnight guests with flatmate notice',
      entry_exit_timing: '24/7 independent access',
      safety_score: 4.8,
      commute_hub: 'ITPL / Whitefield Tech Park',
      commute_minutes: 12,
      location_intel: {
        metroStation: 'Kundalahalli Metro (1.1 km / 6 min walk)',
        busStop: 'Brookefield Bus Stop (350 m)',
        grocery: 'Nature’s Basket & local market (400 m)',
        hospital: 'Manipal Hospital Whitefield (1.8 km)',
        gym: 'Cult.fit Brookefield (500 m)',
        neighborhoodNotes: 'Well-lit residential lane with 24/7 security guard and CCTV.'
      },
      virtual_tour: {
        dimensions: '1,480 sq ft total · Bedrooms 12x11 ft each',
        floorplanRooms: [
          { name: 'Living & Dining', size: '18 x 14 ft', x: 20, y: 20, w: 180, h: 120 },
          { name: 'Bedroom 1 (Balcony)', size: '12 x 11 ft', x: 210, y: 20, w: 120, h: 110 },
          { name: 'Bedroom 2', size: '12 x 11 ft', x: 210, y: 140, w: 120, h: 110 },
          { name: 'Bedroom 3', size: '11 x 11 ft', x: 20, y: 150, w: 110, h: 100 },
          { name: 'Kitchen & Utility', size: '10 x 9 ft', x: 140, y: 150, w: 60, h: 100 }
        ],
        spaces: [
          { label: 'Main Living Room', viewNote: 'North-facing window with natural light and study nook', aspect: '360° Pan Available' },
          { label: 'Private Bedroom 1', viewNote: 'Queen bed frame, built-in wardrobe, desk setup', aspect: '360° Pan Available' },
          { label: 'Kitchen & Utility', viewNote: 'Chimney, RO purifier, dual-sink prep area', aspect: 'Walkthrough Clip' },
          { label: 'Entrance & Street', viewNote: 'Gated entry, security desk, paved residential road', aspect: 'Locality View' }
        ],
        liveWalkthroughSlots: ['Tomorrow 11:00 AM IST', 'Tomorrow 5:30 PM IST', 'Saturday 10:30 AM IST']
      },
      resident_preferences: {
        consentedToDisplay: true,
        summary: 'Current lead resident prefers early sleepers, vegetarian kitchen, and quiet study hours after 10 PM.'
      },
      owner_name: 'Suresh Deshmukh (Verified Owner)'
    },
    {
      id: 'prop-whitefield-2',
      title: 'Alder Residence Co-Living Studio & Twin',
      property_type: 'Co-Living Space',
      city: 'Bengaluru',
      locality: 'Whitefield',
      address: 'ECC Road, Near Hopefarm Junction, Whitefield, Bengaluru',
      monthly_rent: 11800,
      security_deposit: 24000,
      electricity_water: 'Included up to ₹1,000/month',
      wifi_speed_mbps: 150,
      food_facility: 'Breakfast & Dinner available (optional ₹3,200/mo) + pantry',
      room_occupancy: 'Twin Sharing & Single Pods (₹11,800/bed)',
      available_beds: 4,
      furnishing: 'Fully Furnished with Work Desk & Chair',
      parking: '2-Wheeler Parking',
      guest_policy: 'Common lounge open to visitors until 9 PM',
      entry_exit_timing: '24/7 biometric access',
      safety_score: 4.7,
      commute_hub: 'Whitefield Metro & ITPL',
      commute_minutes: 9,
      location_intel: {
        metroStation: 'Hopefarm Channasandra Metro (700 m)',
        busStop: 'Hopefarm Signal (500 m)',
        grocery: 'Fresh Mart (250 m)',
        hospital: 'Sri Sathya Sai Hospital (1.4 km)',
        gym: 'In-house fitness room + nearby park',
        neighborhoodNotes: 'Popular with interns and early-career engineers; quiet side street.'
      },
      virtual_tour: {
        dimensions: 'Twin room 240 sq ft · Study lounge 600 sq ft',
        floorplanRooms: [
          { name: 'Twin Bedroom', size: '16 x 15 ft', x: 20, y: 20, w: 180, h: 130 },
          { name: 'En-suite Bath', size: '7 x 6 ft', x: 210, y: 20, w: 90, h: 70 },
          { name: 'Balcony Desk', size: '8 x 4 ft', x: 210, y: 100, w: 90, h: 50 },
          { name: 'Shared Co-Work Lounge', size: '24 x 20 ft', x: 20, y: 165, w: 280, h: 80 }
        ],
        spaces: [
          { label: 'Twin Room Layout', viewNote: 'Two separated ergonomic desks with privacy partition', aspect: '360° Pan Available' },
          { label: 'Co-Working Lounge', viewNote: 'Quiet floor with high-speed backup fiber', aspect: 'Walkthrough Clip' },
          { label: 'Attached Bathroom', viewNote: 'Geyser, exhaust, weekly housekeeping included', aspect: 'Photo Set' }
        ],
        liveWalkthroughSlots: ['Today 6:00 PM IST', 'Tomorrow 12:30 PM IST']
      },
      resident_preferences: {
        consentedToDisplay: false,
        summary: 'Residents have chosen private preference visibility until mutual match.'
      },
      owner_name: 'Alder Hospitality Pvt Ltd'
    },
    {
      id: 'prop-hyderabad-1',
      title: 'Banyan Courtyard 3BHK Flat',
      property_type: 'Shared Apartment',
      city: 'Hyderabad',
      locality: 'Hitech City',
      address: 'Kavuri Hills Phase 2, Madhapur - Hitech City, Hyderabad',
      monthly_rent: 28500,
      security_deposit: 57000,
      electricity_water: 'Metered actuals (~₹900/person/month)',
      wifi_speed_mbps: 250,
      food_facility: 'Full Kitchen with Gas Connection & Refrigerator',
      room_occupancy: '3 Rooms (₹9,500/person)',
      available_beds: 3,
      furnishing: 'Semi-Furnished',
      parking: 'Stilt Parking Included',
      guest_policy: 'Mutual flatmate consent policy',
      entry_exit_timing: '24/7 independent keycard',
      safety_score: 4.9,
      commute_hub: 'Cyber Towers / Mindspace',
      commute_minutes: 10,
      location_intel: {
        metroStation: 'Durgam Cheruvu Metro (950 m)',
        busStop: 'Madhapur Bus Stop (600 m)',
        grocery: 'Ratnadeep Supermarket (450 m)',
        hospital: 'Medicover Hospital (1.5 km)',
        gym: 'Gold’s Gym Madhapur (800 m)',
        neighborhoodNotes: 'Quiet tree-lined residential enclave close to Mindspace IT Park.'
      },
      virtual_tour: {
        dimensions: '1,390 sq ft · 3 Bedrooms + 2 Balconies',
        floorplanRooms: [
          { name: 'Living Hall', size: '17 x 13 ft', x: 20, y: 20, w: 170, h: 115 },
          { name: 'Master Bedroom', size: '13 x 11 ft', x: 200, y: 20, w: 130, h: 115 },
          { name: 'Study Bedroom 2', size: '11 x 11 ft', x: 20, y: 145, w: 120, h: 105 },
          { name: 'Bedroom 3', size: '11 x 10 ft', x: 150, y: 145, w: 110, h: 105 }
        ],
        spaces: [
          { label: 'Living & Balcony', viewNote: 'Cross-ventilated living area with ceiling fans & study table', aspect: '360° Pan Available' },
          { label: 'Study Bedroom', viewNote: 'Quiet rear-facing bedroom ideal for focused study', aspect: '360° Pan Available' },
          { label: 'Kitchen Area', viewNote: 'Granite counter, piped gas, utility balcony', aspect: 'Walkthrough Clip' }
        ],
        liveWalkthroughSlots: ['Tomorrow 4:00 PM IST', 'Saturday 11:00 AM IST']
      },
      resident_preferences: {
        consentedToDisplay: true,
        summary: 'Ideal for students & interns seeking a quiet, non-smoking, budget-friendly 3-person home.'
      },
      owner_name: 'Kavitha Reddy (Verified Owner)'
    },
    {
      id: 'prop-koramangala-1',
      title: 'Linden Scholar Hostel & PG',
      property_type: 'Student Hostel',
      city: 'Bengaluru',
      locality: 'Koramangala',
      address: '4th Block, Near BDA Complex, Koramangala, Bengaluru',
      monthly_rent: 13500,
      security_deposit: 25000,
      electricity_water: 'Included',
      wifi_speed_mbps: 100,
      food_facility: '3 Home-Style Meals Included',
      room_occupancy: 'Double Sharing',
      available_beds: 2,
      furnishing: 'Fully Furnished',
      parking: 'Cycle & 2-Wheeler Stand',
      guest_policy: 'Day visitors in reception lobby (8 AM - 8 PM)',
      entry_exit_timing: '11:00 PM standard gate (late pass via app)',
      safety_score: 4.6,
      commute_hub: 'Koramangala / HSR Tech Corridor',
      commute_minutes: 14,
      location_intel: {
        metroStation: 'Indiranagar / Trinity (4.2 km, feeder bus)',
        busStop: 'Koramangala Water Tank (300 m)',
        grocery: 'MK Retail (350 m)',
        hospital: 'St. John’s Hospital (1.9 km)',
        gym: 'Koramangala Indoor Stadium (650 m)',
        neighborhoodNotes: 'Walkable neighbourhood with cafes, libraries, and pharmacies.'
      },
      virtual_tour: {
        dimensions: '210 sq ft room + rooftop dining',
        floorplanRooms: [
          { name: 'Double Room', size: '15 x 14 ft', x: 20, y: 20, w: 190, h: 130 },
          { name: 'Study Alcove', size: '10 x 6 ft', x: 220, y: 20, w: 90, h: 130 }
        ],
        spaces: [
          { label: 'Double Sharing Room', viewNote: 'Individual lockers, reading lamps, orthopedic mattresses', aspect: '360° Pan Available' },
          { label: 'Dining & Terrace', viewNote: 'Clean dining hall with hygienic kitchen certification', aspect: 'Photo Set' }
        ],
        liveWalkthroughSlots: ['Tomorrow 2:00 PM IST']
      },
      resident_preferences: {
        consentedToDisplay: true,
        summary: 'Mostly post-grad students and early-career analysts.'
      },
      owner_name: 'Linden Student Living'
    }
  ];

  const insertProp = db.prepare(`
    INSERT INTO properties (
      id, title, property_type, city, locality, address,
      monthly_rent, security_deposit, electricity_water, wifi_speed_mbps,
      food_facility, room_occupancy, available_beds, furnishing, parking,
      guest_policy, entry_exit_timing, safety_score, commute_hub, commute_minutes,
      location_intel_json, virtual_tour_json, resident_preferences_json,
      owner_name, verified_listing, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)
  `);

  for (const p of properties) {
    insertProp.run(
      p.id,
      p.title,
      p.property_type,
      p.city,
      p.locality,
      p.address,
      p.monthly_rent,
      p.security_deposit,
      p.electricity_water,
      p.wifi_speed_mbps,
      p.food_facility,
      p.room_occupancy,
      p.available_beds,
      p.furnishing,
      p.parking,
      p.guest_policy,
      p.entry_exit_timing,
      p.safety_score,
      p.commute_hub,
      p.commute_minutes,
      JSON.stringify(p.location_intel),
      JSON.stringify(p.virtual_tour),
      JSON.stringify(p.resident_preferences),
      p.owner_name,
      now
    );
  }

  // Property reviews
  db.prepare(`
    INSERT INTO property_reviews (id, property_id, author_name, rating, comment, verified_stay, created_at)
    VALUES
      ('pr-1', 'prop-whitefield-1', 'Vikram S. (Past Tenant)', 4.8, 'Calm street, zero water issues, and prompt deposit refund upon handover.', 1, ?),
      ('pr-2', 'prop-hyderabad-1', 'Neha K. (Past Tenant)', 4.9, '10 minutes to Mindspace and very responsive landlord.', 1, ?)
  `).run(now, now);

  // Roommate requirement post
  db.prepare(`
    INSERT INTO roommate_requirements (id, user_id, city, locality, budget_per_person, roommates_needed, summary, preferred_move_date, created_at)
    VALUES
      ('req-1', 'u-aarav', 'Bengaluru', 'Whitefield', 12000, 2, 'Looking for two roommates near my office in Whitefield, Bengaluru, with a monthly budget of ₹12,000 per person. I prefer a quiet environment, clean shared spaces and a similar early-bird sleeping schedule.', '2026-01-15', ?),
      ('req-2', 'u-diya', 'Hyderabad', 'Hitech City', 10000, 2, 'Relocating for a 6-month internship near Hitech City. Looking for two clean, quiet flatmates with ~₹10,000/month budget.', '2026-01-12', ?)
  `).run(now, now);

  // Mutual match between Aarav & Ananya (accepted so chat works out of the box)
  db.prepare(`
    INSERT INTO match_requests (id, from_user_id, to_user_id, status, intro_note, created_at, updated_at)
    VALUES ('mr-1', 'u-aarav', 'u-ananya', 'accepted', 'Hi Ananya! Saw our 94% compatibility in Whitefield — would love to check out Cedar Grove 3BHK.', ?, ?)
  `).run(now, now);

  db.prepare(`
    INSERT INTO messages (id, sender_id, receiver_id, body, created_at)
    VALUES
      ('msg-1', 'u-aarav', 'u-ananya', 'Hi Ananya, our sleep schedules and cleanliness preferences align really well. Are you open to touring Cedar Grove this week?', ?),
      ('msg-2', 'u-ananya', 'u-aarav', 'Hi Aarav! Yes, definitely. Let us also invite Rohan to complete the 3BHK group check.', ?)
  `).run(now, now);

  // Default Group (includes Kabir to demonstrate graph conflict detection: B & D mismatch!)
  db.prepare(`
    INSERT INTO roommate_groups (id, name, city, target_locality, target_budget, created_by, created_at)
    VALUES ('grp-whitefield-1', 'Whitefield 3BHK Exploration Group', 'Bengaluru', 'Whitefield', 12000, 'u-aarav', ?)
  `).run(now);

  db.prepare(`
    INSERT INTO group_members (group_id, user_id, role, joined_at)
    VALUES
      ('grp-whitefield-1', 'u-aarav', 'organizer', ?),
      ('grp-whitefield-1', 'u-ananya', 'member', ?),
      ('grp-whitefield-1', 'u-rohan', 'member', ?)
  `).run(now, now, now);

  // Seed Shared Expenses (4 roommates sharing ₹28,000 monthly example from Section 9)
  db.prepare(`
    INSERT INTO shared_expenses (id, household_id, title, category, total_amount, paid_by, split_type, splits_json, is_recurring, due_date, settled, created_by, created_at)
    VALUES
      ('exp-1', 'hh-default', 'Monthly Apartment Rent (Cedar Grove)', 'Rent', 23000, 'Aarav Mehta', 'equal', ?, 1, '2026-01-05', 0, 'u-aarav', ?),
      ('exp-2', 'hh-default', 'Electricity & Water Utility Bill', 'Electricity & Water', 2400, 'Ananya Rao', 'equal', ?, 1, '2026-01-10', 0, 'u-ananya', ?),
      ('exp-3', 'hh-default', '200 Mbps Fiber Wi-Fi', 'Wi-Fi', 1100, 'Rohan Kapoor', 'equal', ?, 1, '2026-01-12', 0, 'u-rohan', ?),
      ('exp-4', 'hh-default', 'Shared Groceries & Kitchen Staples', 'Groceries', 1500, 'Ananya Rao', 'equal', ?, 0, '2026-01-14', 0, 'u-ananya', ?)
  `).run(
    JSON.stringify([
      { member: 'Aarav Mehta', amount: 7667 },
      { member: 'Ananya Rao', amount: 7667 },
      { member: 'Rohan Kapoor', amount: 7666 }
    ]),
    now,
    JSON.stringify([
      { member: 'Aarav Mehta', amount: 800 },
      { member: 'Ananya Rao', amount: 800 },
      { member: 'Rohan Kapoor', amount: 800 }
    ]),
    now,
    JSON.stringify([
      { member: 'Aarav Mehta', amount: 367 },
      { member: 'Ananya Rao', amount: 367 },
      { member: 'Rohan Kapoor', amount: 366 }
    ]),
    now,
    JSON.stringify([
      { member: 'Aarav Mehta', amount: 500 },
      { member: 'Ananya Rao', amount: 500 },
      { member: 'Rohan Kapoor', amount: 500 }
    ]),
    now
  );

  // Seed Household Chores (Section 10)
  const rotation = JSON.stringify(['Aarav Mehta', 'Ananya Rao', 'Rohan Kapoor']);
  db.prepare(`
    INSERT INTO household_chores (id, household_id, title, day_of_week, frequency, assigned_to, completed, swap_requested_with, rotation_order_json, updated_at)
    VALUES
      ('ch-1', 'hh-default', 'Kitchen cleaning & counter wipe', 'Monday', 'weekly', 'Aarav Mehta', 1, '', ?, ?),
      ('ch-2', 'hh-default', 'Garbage disposal & recycling', 'Tuesday', 'weekly', 'Ananya Rao', 0, '', ?, ?),
      ('ch-3', 'hh-default', 'Bathroom cleaning & supplies check', 'Wednesday', 'weekly', 'Rohan Kapoor', 0, '', ?, ?),
      ('ch-4', 'hh-default', 'Shared grocery & staples run', 'Thursday', 'weekly', 'Aarav Mehta', 0, '', ?, ?)
  `).run(rotation, now, rotation, now, rotation, now, rotation, now);

  // Seed Verified Roommate Reviews (Section 6)
  db.prepare(`
    INSERT INTO roommate_reviews (
      id, reviewer_id, reviewee_id, stay_property, stay_period, stay_verified,
      rent_punctuality, cleanliness_hygiene, privacy_respect, communication,
      noise_management, guest_compliance, chore_participation, property_respect,
      comment, response_text, appeal_status, appeal_reason, created_at
    ) VALUES (
      'rev-1', 'u-rohan', 'u-ananya', 'Maple Residency 2BHK, Indiranagar', 'Jan 2025 – Nov 2025', 1,
      5, 5, 5, 5, 5, 5, 5, 5,
      'Always paid rent on the 1st of the month, kept the shared kitchen spotless, and respected quiet work hours.',
      'Thank you Rohan! Really appreciated our smooth chore rotation.',
      'none', '', ?
    ),
    (
      'rev-2', 'u-ananya', 'u-aarav', 'Verified Summer Co-Living Stay', 'May 2025 – Aug 2025', 1,
      5, 5, 5, 4, 5, 5, 5, 5,
      'Very considerate roommate during internship season. Communicated guest visits well in advance.',
      '',
      'none', '', ?
    )
  `).run(now, now);

  // Seed Notifications for demo readiness
  db.prepare(`
    INSERT INTO notifications (id, user_id, actor_id, type, title, body, related_id, action_url, is_read, created_at)
    VALUES
      ('notif-1', 'u-aarav', 'u-ananya', 'match_accepted', 'Ananya Rao accepted your roommate match!', 'Mutual match confirmed. Private messaging is now unlocked.', 'mr-1', '/discover', 0, ?),
      ('notif-2', 'u-aarav', 'u-ananya', 'new_message', 'New message from Ananya Rao', 'Hi Aarav! Yes, definitely. Let us also invite Rohan to complete the 3BHK group check.', 'msg-2', '/discover', 0, ?)
  `).run(now, now);
}
