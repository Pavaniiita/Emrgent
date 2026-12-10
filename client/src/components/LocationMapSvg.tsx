import type { PropertyListing } from '../types';

export function LocationMapSvg({ property }: { property: PropertyListing }) {
  return (
    <svg
      viewBox="0 0 380 180"
      style={{
        width: '100%',
        background: 'var(--bg-subtle)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-sm)'
      }}
      role="img"
      aria-label={`Locality map around ${property.locality}`}
    >
      {/* Subtle grid roads */}
      <line x1="0" y1="90" x2="380" y2="90" stroke="#dad6cc" strokeWidth="4" />
      <line x1="190" y1="0" x2="190" y2="180" stroke="#dad6cc" strokeWidth="4" />

      {/* Radius ring */}
      <circle cx="190" cy="90" r="65" fill="none" stroke="#c9c4b8" strokeDasharray="4 4" />

      {/* Connecting spokes */}
      <line x1="190" y1="90" x2="70" y2="42" stroke="#9ea49f" strokeWidth="1" />
      <line x1="190" y1="90" x2="310" y2="42" stroke="#9ea49f" strokeWidth="1" />
      <line x1="190" y1="90" x2="72" y2="142" stroke="#9ea49f" strokeWidth="1" />
      <line x1="190" y1="90" x2="305" y2="142" stroke="#9ea49f" strokeWidth="1" />

      {/* Center property marker */}
      <circle cx="190" cy="90" r="9" fill="#495f55" />
      <text x="190" y="75" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1f2320">
        {property.locality} Property
      </text>

      {/* Nearby amenities */}
      <g>
        <circle cx="70" cy="42" r="5" fill="#5a605b" />
        <text x="70" y="31" textAnchor="middle" fontSize="9.5" fill="#1f2320">
          Metro Station
        </text>
      </g>
      <g>
        <circle cx="310" cy="42" r="5" fill="#5a605b" />
        <text x="310" y="31" textAnchor="middle" fontSize="9.5" fill="#1f2320">
          Work Hub ({property.commuteMinutes}m)
        </text>
      </g>
      <g>
        <circle cx="72" cy="142" r="5" fill="#5a605b" />
        <text x="72" y="160" textAnchor="middle" fontSize="9.5" fill="#1f2320">
          Grocery &amp; Pharmacy
        </text>
      </g>
      <g>
        <circle cx="305" cy="142" r="5" fill="#5a605b" />
        <text x="305" y="160" textAnchor="middle" fontSize="9.5" fill="#1f2320">
          Hospital &amp; Gym
        </text>
      </g>
    </svg>
  );
}
