import { useState } from 'react';
import { X, Compass, LayoutGrid, Video } from 'lucide-react';
import type { PropertyListing } from '../types';

export function VirtualTourModal({
  property,
  onClose
}: {
  property: PropertyListing;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<'panorama' | 'floorplan' | 'live'>('panorama');
  const [panOffset, setPanOffset] = useState(50);
  const [activeSpaceIdx, setActiveSpaceIdx] = useState(0);
  const [bookedSlot, setBookedSlot] = useState<string | null>(null);

  const activeSpace = property.virtualTour.spaces[activeSpaceIdx] || property.virtualTour.spaces[0];

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Virtual property tour">
      <div className="modal-panel stack">
        <div className="row-between">
          <div>
            <h3 style={{ margin: 0 }}>{property.title} — Virtual Tour</h3>
            <p className="muted" style={{ margin: 0 }}>
              {property.virtualTour.dimensions}
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={15} /> Close
          </button>
        </div>

        <div className="row">
          <button
            type="button"
            className={`btn btn-sm ${tab === 'panorama' ? 'btn-primary' : ''}`}
            onClick={() => setTab('panorama')}
          >
            <Compass size={14} /> 360° Room Views
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'floorplan' ? 'btn-primary' : ''}`}
            onClick={() => setTab('floorplan')}
          >
            <LayoutGrid size={14} /> Floor Plan &amp; Dimensions
          </button>
          <button
            type="button"
            className={`btn btn-sm ${tab === 'live' ? 'btn-primary' : ''}`}
            onClick={() => setTab('live')}
          >
            <Video size={14} /> Live Walkthrough
          </button>
        </div>

        {tab === 'panorama' && activeSpace && (
          <div className="stack">
            <div className="row">
              {property.virtualTour.spaces.map((sp, idx) => (
                <button
                  key={sp.label}
                  type="button"
                  className={`btn btn-sm ${idx === activeSpaceIdx ? 'btn-primary' : ''}`}
                  onClick={() => setActiveSpaceIdx(idx)}
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <div
              style={{
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)',
                background: 'var(--bg-subtle)',
                padding: 14,
                overflow: 'hidden'
              }}
            >
              <svg
                viewBox="0 0 600 210"
                style={{
                  width: '100%',
                  background: '#faf9f6',
                  border: '1px solid var(--border)',
                  borderRadius: 4
                }}
              >
                {/* Architectural interior pan schematic */}
                <g transform={`translate(${(50 - panOffset) * 1.8}, 0)`}>
                  <rect x="30" y="25" width="540" height="150" fill="#f3f1ec" stroke="#c9c4b8" />
                  <line x1="30" y1="135" x2="570" y2="135" stroke="#c9c4b8" />
                  <rect x="80" y="45" width="110" height="75" fill="#ffffff" stroke="#8f9690" />
                  <line x1="135" y1="45" x2="135" y2="120" stroke="#c9c4b8" />
                  <rect x="240" y="88" width="120" height="47" fill="#e6e4dd" stroke="#7a807b" />
                  <rect x="410" y="40" width="95" height="95" fill="#eaece7" stroke="#495f55" />
                  <text x="135" y="160" textAnchor="middle" fontSize="11" fill="#5a605b">
                    Natural Window Light
                  </text>
                  <text x="300" y="160" textAnchor="middle" fontSize="11" fill="#5a605b">
                    Furnished Zone
                  </text>
                  <text x="457" y="160" textAnchor="middle" fontSize="11" fill="#495f55">
                    Storage / Desk
                  </text>
                </g>
              </svg>
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="pan-slider">
                  360° Horizontal Pan Angle ({panOffset}°) · {activeSpace.aspect}
                </label>
                <input
                  id="pan-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={panOffset}
                  onChange={(e) => setPanOffset(Number(e.target.value))}
                />
              </div>
              <p className="muted" style={{ marginTop: 6, marginBottom: 0 }}>
                <strong>{activeSpace.label}:</strong> {activeSpace.viewNote}
              </p>
            </div>
          </div>
        )}

        {tab === 'floorplan' && (
          <div className="stack">
            <svg
              viewBox="0 0 360 280"
              style={{
                width: '100%',
                maxHeight: 300,
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius)'
              }}
            >
              {property.virtualTour.floorplanRooms.map((rm) => (
                <g key={rm.name}>
                  <rect
                    x={rm.x}
                    y={rm.y}
                    width={rm.w}
                    height={rm.h}
                    fill="#ffffff"
                    stroke="#495f55"
                    strokeWidth={1.5}
                  />
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + rm.h / 2 - 4}
                    textAnchor="middle"
                    fontSize="10.5"
                    fontWeight="600"
                    fill="#1f2320"
                  >
                    {rm.name}
                  </text>
                  <text
                    x={rm.x + rm.w / 2}
                    y={rm.y + rm.h / 2 + 12}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontFamily="var(--font-mono)"
                    fill="#5a605b"
                  >
                    {rm.size}
                  </text>
                </g>
              ))}
            </svg>
          </div>
        )}

        {tab === 'live' && (
          <div className="stack">
            <p className="muted">
              Schedule a live video walkthrough with {property.ownerName} to inspect water pressure,
              ambient street noise, and room lighting remotely before committing.
            </p>
            <div className="row">
              {property.virtualTour.liveWalkthroughSlots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  className={`btn btn-sm ${bookedSlot === slot ? 'btn-primary' : ''}`}
                  onClick={() => setBookedSlot(slot)}
                >
                  {slot}
                </button>
              ))}
            </div>
            {bookedSlot && (
              <div className="badge badge-ok" style={{ padding: '8px 12px' }}>
                Walkthrough request queued for {bookedSlot}. Confirmation details sent securely.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
