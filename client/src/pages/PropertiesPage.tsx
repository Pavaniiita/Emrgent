import { useCallback, useEffect, useState } from 'react';
import { MapPin, Wifi, ShieldCheck, Compass } from 'lucide-react';
import { LocationMapSvg } from '../components/LocationMapSvg';
import { VirtualTourModal } from '../components/VirtualTourModal';
import { apiRequest } from '../services/api';
import type { PropertyListing } from '../types';

export function PropertiesPage() {
  const [city, setCity] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [properties, setProperties] = useState<PropertyListing[]>([]);
  const [tourProperty, setTourProperty] = useState<PropertyListing | null>(null);

  const loadProperties = useCallback(async () => {
    const params = new URLSearchParams();
    if (city) params.set('city', city);
    if (typeFilter) params.set('type', typeFilter);
    if (search) params.set('q', search);
    const res = await apiRequest<{ properties: PropertyListing[] }>(
      `/api/properties?${params.toString()}`
    );
    setProperties(res.properties);
  }, [city, typeFilter, search]);

  useEffect(() => {
    void loadProperties();
  }, [loadProperties]);

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Location Intelligence &amp; Accommodation Discovery</h1>
          <p className="page-desc">
            Evaluate PGs, hostels, co-living spaces, and shared apartments by commute time, transit
            access, safety score, resident consent preferences, and remote virtual tours.
          </p>
        </div>
      </div>

      <div className="card grid-3">
        <div className="field">
          <label htmlFor="prop-city">City</label>
          <select id="prop-city" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">All cities</option>
            <option value="Bengaluru">Bengaluru</option>
            <option value="Hyderabad">Hyderabad</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="prop-type">Property Type</label>
          <select id="prop-type" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All types</option>
            <option value="Shared Apartment">Shared Apartment</option>
            <option value="Co-Living">Co-Living Space</option>
            <option value="Hostel">Student Hostel / PG</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="prop-search">Search Locality or Work Hub</label>
          <input
            id="prop-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="e.g. Whitefield, ITPL, Hitech City..."
          />
        </div>
      </div>

      <div className="stack" style={{ gap: 18 }}>
        {properties.map((p) => (
          <article key={p.id} className="card stack">
            <div className="row-between">
              <div>
                <div className="row">
                  <h2 style={{ fontSize: 17, margin: 0 }}>{p.title}</h2>
                  <span className="badge">{p.propertyType}</span>
                  {p.verifiedListing && (
                    <span className="badge badge-ok">
                      <ShieldCheck size={12} /> Verified Listing
                    </span>
                  )}
                </div>
                <div className="muted" style={{ marginTop: 3 }}>
                  <MapPin size={13} style={{ verticalAlign: 'middle' }} /> {p.address}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div className="mono" style={{ fontSize: 19, fontWeight: 600 }}>
                  ₹{p.monthlyRent.toLocaleString('en-IN')}/mo
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {p.roomOccupancy} · Deposit ₹{p.securityDeposit.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="grid-2">
              <div className="stack" style={{ gap: 8, fontSize: 13 }}>
                <div>
                  <strong>Commute:</strong> {p.commuteMinutes} min to {p.commuteHub}
                </div>
                <div>
                  <strong>Transit:</strong> {p.locationIntel.metroStation} · {p.locationIntel.busStop}
                </div>
                <div>
                  <strong>Essentials:</strong> {p.locationIntel.grocery} · {p.locationIntel.hospital}
                </div>
                <div>
                  <strong>Facilities:</strong> <Wifi size={13} /> {p.wifiSpeedMbps} Mbps ·{' '}
                  {p.foodFacility}
                </div>
                <div>
                  <strong>Policies:</strong> {p.entryExitTiming} · {p.guestPolicy}
                </div>
                <div className="card-subtle" style={{ padding: '10px 12px' }}>
                  <div style={{ fontWeight: 600, fontSize: 12 }}>
                    Existing Resident Preferences (Consent-Gated)
                  </div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {p.residentPreferences.summary}
                  </div>
                </div>
              </div>

              <div className="stack" style={{ gap: 10 }}>
                <LocationMapSvg property={p} />
                <div className="row-between">
                  <span className="badge">Safety Score: {p.safetyScore}/5</span>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setTourProperty(p)}
                  >
                    <Compass size={14} /> Open Virtual Tour &amp; Floor Plan
                  </button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {tourProperty && (
        <VirtualTourModal property={tourProperty} onClose={() => setTourProperty(null)} />
      )}
    </div>
  );
}
