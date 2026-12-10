import { Router } from 'express';
import { getDb } from '../db/connection';

export const propertiesRouter = Router();

propertiesRouter.get('/', (req, res) => {
  const db = getDb();
  const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
  const propertyType = typeof req.query.type === 'string' ? req.query.type.trim().toLowerCase() : '';
  const maxRent = Number(req.query.maxRent || 0);
  const query = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

  const rows = db.prepare('SELECT * FROM properties ORDER BY safety_score DESC').all() as Array<
    Record<string, unknown>
  >;

  const reviewRows = db
    .prepare('SELECT * FROM property_reviews ORDER BY created_at DESC')
    .all() as Array<Record<string, unknown>>;

  const reviewsByProperty = new Map<string, Array<Record<string, unknown>>>();
  for (const r of reviewRows) {
    const pid = String(r.property_id);
    if (!reviewsByProperty.has(pid)) reviewsByProperty.set(pid, []);
    reviewsByProperty.get(pid)!.push(r);
  }

  const filtered = rows
    .filter((p) => {
      if (city && String(p.city).toLowerCase() !== city) return false;
      if (propertyType && !String(p.property_type).toLowerCase().includes(propertyType)) return false;
      if (maxRent > 0) {
        const beds = Math.max(1, Number(p.available_beds));
        const perPerson =
          String(p.property_type).includes('Apartment')
            ? Math.round(Number(p.monthly_rent) / beds)
            : Number(p.monthly_rent);
        if (perPerson > maxRent) return false;
      }
      if (query) {
        const hay = `${p.title} ${p.locality} ${p.city} ${p.commute_hub}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    })
    .map((p) => {
      const residentPrefs = JSON.parse(String(p.resident_preferences_json)) as {
        consentedToDisplay: boolean;
        summary: string;
      };
      return {
        id: String(p.id),
        title: String(p.title),
        propertyType: String(p.property_type),
        city: String(p.city),
        locality: String(p.locality),
        address: String(p.address),
        monthlyRent: Number(p.monthly_rent),
        securityDeposit: Number(p.security_deposit),
        electricityWater: String(p.electricity_water),
        wifiSpeedMbps: Number(p.wifi_speed_mbps),
        foodFacility: String(p.food_facility),
        roomOccupancy: String(p.room_occupancy),
        availableBeds: Number(p.available_beds),
        furnishing: String(p.furnishing),
        parking: String(p.parking),
        guestPolicy: String(p.guest_policy),
        entryExitTiming: String(p.entry_exit_timing),
        safetyScore: Number(p.safety_score),
        commuteHub: String(p.commute_hub),
        commuteMinutes: Number(p.commute_minutes),
        locationIntel: JSON.parse(String(p.location_intel_json)),
        virtualTour: JSON.parse(String(p.virtual_tour_json)),
        residentPreferences: residentPrefs.consentedToDisplay
          ? residentPrefs
          : { consentedToDisplay: false, summary: 'Resident preferences hidden by consent settings.' },
        ownerName: String(p.owner_name),
        verifiedListing: Boolean(p.verified_listing),
        reviews: reviewsByProperty.get(String(p.id)) || []
      };
    });

  res.json({ properties: filtered });
});
