import { useEffect, useMemo, useState } from 'react';
import { api } from './api';
import { signOut } from './auth';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ml', label: 'Malayalam' },
];

const EMPTY_TRIP = { start: '', end: '', km: '', material: '', vehicle: '' };

export default function Dashboard({ onLogout }) {
  const [tab, setTab] = useState('send');    // 'send' | 'owners' | 'history'
  const [banner, setBanner] = useState(null); // { type, text }

  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <div className="brand-mark">FC / v2.0</div>
          <div className="brand-title">Fleet Control</div>
        </div>
        <div className="top-right">
          <button className="btn-ghost" onClick={() => { signOut(); onLogout(); }}>
            Sign out
          </button>
        </div>
      </header>

      <nav className="tabs">
        <button className={`tab ${tab === 'send' ? 'active' : ''}`} onClick={() => setTab('send')}>
          Send trip alert
        </button>
        <button className={`tab ${tab === 'owners' ? 'active' : ''}`} onClick={() => setTab('owners')}>
          Manage owners
        </button>
        <button className={`tab ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
          Alert history
        </button>
      </nav>

      {banner && <div className={`banner ${banner.type}`}>{banner.text}</div>}

      {tab === 'send' && <SendTab setBanner={setBanner} />}
      {tab === 'owners' && <OwnersTab setBanner={setBanner} />}
      {tab === 'history' && <HistoryTab setBanner={setBanner} />}
    </div>
  );
}

/* =======================================================================
 * SEND TAB — trip composer + owner picker + live response tracker
 * ======================================================================= */
function SendTab({ setBanner }) {
  const [owners, setOwners] = useState([]);
  const [loadingOwners, setLoadingOwners] = useState(true);
  const [selected, setSelected] = useState(new Set());
  const [trip, setTrip] = useState(EMPTY_TRIP);
  const [language, setLanguage] = useState('en');
  const [sending, setSending] = useState(false);
  const [activeAlertId, setActiveAlertId] = useState(null);
  const [responses, setResponses] = useState(null);

  // Load owners once
  useEffect(() => {
    let cancelled = false;
    api.listOwners()
      .then((data) => { if (!cancelled) setOwners(data.owners || []); })
      .catch((err) => setBanner({ type: 'error', text: `Failed to load owners: ${err.message}` }))
      .finally(() => { if (!cancelled) setLoadingOwners(false); });
    return () => { cancelled = true; };
  }, []);

  // Poll for responses while an alert is active
  useEffect(() => {
    if (!activeAlertId) return;
    let cancelled = false;
    async function tick() {
      try {
        const data = await api.getResponses(activeAlertId);
        if (!cancelled) setResponses(data);
      } catch (err) {
        console.error('Poll failed:', err);
      }
    }
    tick();
    const id = setInterval(tick, 4000);
    return () => { cancelled = true; clearInterval(id); };
  }, [activeAlertId]);

  function toggleOwner(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAll() { setSelected(new Set(owners.map((o) => o.owner_id))); }
  function clearSelection() { setSelected(new Set()); }

  function updateTrip(field, value) {
    setTrip((t) => ({ ...t, [field]: value }));
  }

  const tripComplete = useMemo(
    () => Object.values(trip).every((v) => v.trim().length > 0),
    [trip]
  );
  const canSend = tripComplete && selected.size > 0 && !sending;

  async function handleSend() {
    setSending(true);
    setBanner(null);
    try {
      const result = await api.sendAlert(trip, language, Array.from(selected));
      setActiveAlertId(result.alert_id);
      const msg = result.failed
        ? `Dispatched to ${result.dispatched} · ${result.failed} failed`
        : `Dispatched to ${result.dispatched} owner${result.dispatched === 1 ? '' : 's'}. Watching for replies…`;
      setBanner({ type: result.failed ? 'error' : 'success', text: msg });
      setTrip(EMPTY_TRIP);
      setSelected(new Set());
    } catch (err) {
      setBanner({ type: 'error', text: `Send failed: ${err.message}` });
    } finally {
      setSending(false);
    }
  }

  const summary = responses?.summary || { yes: 0, no: 0, sent: 0, failed: 0 };
  const responseRows = responses?.responses || [];

  return (
    <>
      {/* Trip composer */}
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">01 / Trip details</div>
          <div className="panel-meta">{tripComplete ? 'ready' : 'fill all fields'}</div>
        </div>
        <div className="panel-body">
          <div className="trip-grid">
            <div className="field">
              <label>Start location</label>
              <input
                type="text"
                placeholder="e.g. Mumbai"
                value={trip.start}
                onChange={(e) => updateTrip('start', e.target.value)}
              />
            </div>
            <div className="field">
              <label>End location</label>
              <input
                type="text"
                placeholder="e.g. Delhi"
                value={trip.end}
                onChange={(e) => updateTrip('end', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Distance (km)</label>
              <input
                type="text"
                placeholder="e.g. 1420"
                value={trip.km}
                onChange={(e) => updateTrip('km', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Material</label>
              <input
                type="text"
                placeholder="e.g. Steel rods"
                value={trip.material}
                onChange={(e) => updateTrip('material', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Vehicle required</label>
              <input
                type="text"
                placeholder="e.g. 14-wheeler"
                value={trip.vehicle}
                onChange={(e) => updateTrip('vehicle', e.target.value)}
              />
            </div>
            <div className="field">
              <label>Message language</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>{l.label}</option>
                ))}
              </select>
              <div className="field-hint">Same trip, different WhatsApp template per language.</div>
            </div>
          </div>

          {tripComplete && <TripPreview trip={trip} language={language} />}
        </div>
      </section>

      {/* Owner picker */}
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">02 / Select owners</div>
          <div className="panel-meta">{selected.size} of {owners.length} selected</div>
        </div>
        <div className="panel-body">
          <div className="bulk">
            <button onClick={selectAll} disabled={loadingOwners || owners.length === 0}>
              Select all
            </button>
            <button onClick={clearSelection} disabled={selected.size === 0}>
              Clear
            </button>
          </div>
          <div className="owners-list">
            {loadingOwners ? (
              <div className="empty">Loading owners…</div>
            ) : owners.length === 0 ? (
              <div className="empty">
                No owners yet. Switch to the <strong>Manage owners</strong> tab to add some.
              </div>
            ) : (
              owners.map((o) => {
                const sel = selected.has(o.owner_id);
                return (
                  <div
                    key={o.owner_id}
                    className={`owner-row clickable ${sel ? 'selected' : ''}`}
                    onClick={() => toggleOwner(o.owner_id)}
                  >
                    <input
                      type="checkbox"
                      className="checkbox"
                      checked={sel}
                      onChange={() => toggleOwner(o.owner_id)}
                      onClick={(e) => e.stopPropagation()}
                    />
                    <div>
                      <div className="owner-name">{o.name}</div>
                    </div>
                    <div className="owner-phone">+{o.phone}</div>
                    <span />
                  </div>
                );
              })
            )}
          </div>

          <div className="send-row">
            <div className="send-stats">
              <strong>{selected.size}</strong> recipient{selected.size === 1 ? '' : 's'} · language <strong>{language.toUpperCase()}</strong>
            </div>
            <button className="btn-primary" disabled={!canSend} onClick={handleSend}>
              {sending ? 'Dispatching…' : 'Dispatch to all selected'}
              <span className="arrow">→</span>
            </button>
          </div>
        </div>
      </section>

      {/* Live response tracker */}
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">03 / Live responses</div>
          <div className="panel-meta" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {activeAlertId && <span className="live-dot" />}
            {activeAlertId ? <span>polling · 4s</span> : <span>idle</span>}
          </div>
        </div>
        <div className="panel-body">
          {!activeAlertId ? (
            <div className="empty">No active alert. Dispatch one above to watch replies here.</div>
          ) : (
            <>
              <div className="summary">
                <div className="stat yes">
                  <div className="stat-num mono">{summary.yes || 0}</div>
                  <div className="stat-label">Yes</div>
                </div>
                <div className="stat no">
                  <div className="stat-num mono">{summary.no || 0}</div>
                  <div className="stat-label">No</div>
                </div>
                <div className="stat pending">
                  <div className="stat-num mono">{summary.sent || 0}</div>
                  <div className="stat-label">Pending</div>
                </div>
                <div className="stat">
                  <div className="stat-num mono">{summary.failed || 0}</div>
                  <div className="stat-label">Failed</div>
                </div>
              </div>

              <div style={{ border: '1px solid var(--line)', maxHeight: 480, overflowY: 'auto' }}>
                {responseRows.length === 0 ? (
                  <div className="empty">Dispatching…</div>
                ) : (
                  responseRows.map((r) => (
                    <div key={r.owner_id} className="response-row">
                      <div>
                        <div className="owner-name">{r.owner_name}</div>
                        <div className="owner-phone">+{r.phone}</div>
                      </div>
                      <div className={`status-tag ${r.status}`}>
                        {r.status === 'sent' ? 'Awaiting' : r.status}
                      </div>
                      <div className="mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                        {r.responded_at
                          ? new Date(r.responded_at * 1000).toLocaleTimeString()
                          : '—'}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

/* --- Inline preview of what owners will see on WhatsApp --- */
function TripPreview({ trip, language }) {
  const isMl = language === 'ml';
  return (
    <div className="preview">
      <div className="preview-label">WhatsApp preview ({language.toUpperCase()})</div>
      {isMl ? (
        <>
          <div className="preview-line">പുതിയ ട്രിപ്പ് ലഭ്യമാണ്:</div>
          <div className="preview-line"><strong>എവിടെ നിന്ന്:</strong> {trip.start}</div>
          <div className="preview-line"><strong>എവിടേക്ക്:</strong> {trip.end}</div>
          <div className="preview-line"><strong>ദൂരം:</strong> {trip.km} km</div>
          <div className="preview-line"><strong>സാധനം:</strong> {trip.material}</div>
          <div className="preview-line"><strong>വാഹനം:</strong> {trip.vehicle}</div>
          <div className="preview-line" style={{ marginTop: 8 }}>
            ഈ ട്രിപ്പിന് നിങ്ങൾക്ക് സാധിക്കുമോ?
          </div>
          <div className="preview-buttons">
            <div className="preview-btn">സാധിക്കും</div>
            <div className="preview-btn">സാധിക്കില്ല</div>
          </div>
        </>
      ) : (
        <>
          <div className="preview-line">New trip available:</div>
          <div className="preview-line"><strong>From:</strong> {trip.start}</div>
          <div className="preview-line"><strong>To:</strong> {trip.end}</div>
          <div className="preview-line"><strong>Distance:</strong> {trip.km} km</div>
          <div className="preview-line"><strong>Material:</strong> {trip.material}</div>
          <div className="preview-line"><strong>Vehicle required:</strong> {trip.vehicle}</div>
          <div className="preview-line" style={{ marginTop: 8 }}>
            Are you available for this trip?
          </div>
          <div className="preview-buttons">
            <div className="preview-btn">Yes, available</div>
            <div className="preview-btn">Not available</div>
          </div>
        </>
      )}
    </div>
  );
}

/* =======================================================================
 * OWNERS TAB — add / list / delete
 * ======================================================================= */
function OwnersTab({ setBanner }) {
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [adding, setAdding] = useState(false);

  async function refresh() {
    try {
      const data = await api.listOwners();
      setOwners(data.owners || []);
    } catch (err) {
      setBanner({ type: 'error', text: `Failed to load: ${err.message}` });
    }
  }

  useEffect(() => {
    refresh().finally(() => setLoading(false));
  }, []);

  async function handleAdd(e) {
    e.preventDefault();
    setAdding(true);
    setBanner(null);
    try {
      await api.addOwner(name.trim(), phone.trim());
      setName('');
      setPhone('');
      await refresh();
      setBanner({ type: 'success', text: `Added ${name}.` });
    } catch (err) {
      setBanner({ type: 'error', text: `Add failed: ${err.message}` });
    } finally {
      setAdding(false);
    }
  }

  async function handleDelete(owner) {
    if (!confirm(`Remove ${owner.name} (+${owner.phone})?`)) return;
    try {
      await api.deleteOwner(owner.owner_id);
      await refresh();
      setBanner({ type: 'success', text: `Removed ${owner.name}.` });
    } catch (err) {
      setBanner({ type: 'error', text: `Delete failed: ${err.message}` });
    }
  }

  return (
    <>
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">Add owner</div>
        </div>
        <div className="panel-body">
          <form onSubmit={handleAdd}>
            <div className="two-col">
              <div className="field">
                <label>Name</label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Kumar"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>WhatsApp number</label>
                <input
                  type="text"
                  placeholder="e.g. 919876543210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
                <div className="field-hint">
                  Country code + number, no spaces or "+". E.g. <span className="mono">919876543210</span>
                </div>
              </div>
            </div>
            <button type="submit" className="btn-primary" disabled={adding || !name.trim() || !phone.trim()}>
              {adding ? 'Adding…' : 'Add owner'}
              <span className="arrow">+</span>
            </button>
          </form>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">Fleet owners</div>
          <div className="panel-meta">{owners.length} total</div>
        </div>
        <div className="panel-body">
          {loading ? (
            <div className="empty">Loading…</div>
          ) : owners.length === 0 ? (
            <div className="empty">No owners yet. Add your first one above.</div>
          ) : (
            <div className="owners-list" style={{ maxHeight: 600 }}>
              {owners.map((o) => (
                <div key={o.owner_id} className="owner-row">
                  <span />
                  <div>
                    <div className="owner-name">{o.name}</div>
                  </div>
                  <div className="owner-phone">+{o.phone}</div>
                  <button className="delete-btn" onClick={() => handleDelete(o)}>
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}

/* =======================================================================
 * HISTORY TAB — past alerts, click to see responses
 * ======================================================================= */
function HistoryTab({ setBanner }) {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); // { alert, responses, summary }

  useEffect(() => {
    api.listAlerts()
      .then((data) => setAlerts(data.alerts || []))
      .catch((err) => setBanner({ type: 'error', text: `Failed to load: ${err.message}` }))
      .finally(() => setLoading(false));
  }, []);

  async function openAlert(alertId) {
    try {
      const data = await api.getResponses(alertId);
      setSelected(data);
    } catch (err) {
      setBanner({ type: 'error', text: `Failed to load: ${err.message}` });
    }
  }

  if (selected) {
    const { alert, responses, summary } = selected;
    const trip = alert.trip || {};
    return (
      <section className="panel">
        <div className="panel-head">
          <div className="panel-title">Alert details</div>
          <button className="btn-ghost" onClick={() => setSelected(null)}>
            ← Back to history
          </button>
        </div>
        <div className="panel-body">
          <div className="preview">
            <div className="preview-label">
              {new Date(alert.created_at * 1000).toLocaleString()} · {alert.language?.toUpperCase()}
            </div>
            <div className="preview-line"><strong>From:</strong> {trip.start}</div>
            <div className="preview-line"><strong>To:</strong> {trip.end}</div>
            <div className="preview-line"><strong>Distance:</strong> {trip.km} km</div>
            <div className="preview-line"><strong>Material:</strong> {trip.material}</div>
            <div className="preview-line"><strong>Vehicle:</strong> {trip.vehicle}</div>
          </div>

          <div className="sub-section-title">Response summary</div>
          <div className="summary">
            <div className="stat yes">
              <div className="stat-num mono">{summary.yes || 0}</div>
              <div className="stat-label">Yes</div>
            </div>
            <div className="stat no">
              <div className="stat-num mono">{summary.no || 0}</div>
              <div className="stat-label">No</div>
            </div>
            <div className="stat pending">
              <div className="stat-num mono">{summary.sent || 0}</div>
              <div className="stat-label">Pending</div>
            </div>
            <div className="stat">
              <div className="stat-num mono">{summary.failed || 0}</div>
              <div className="stat-label">Failed</div>
            </div>
          </div>

          <div style={{ border: '1px solid var(--line)' }}>
            {responses.map((r) => (
              <div key={r.owner_id} className="response-row">
                <div>
                  <div className="owner-name">{r.owner_name}</div>
                  <div className="owner-phone">+{r.phone}</div>
                </div>
                <div className={`status-tag ${r.status}`}>
                  {r.status === 'sent' ? 'Awaiting' : r.status}
                </div>
                <div className="mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                  {r.responded_at
                    ? new Date(r.responded_at * 1000).toLocaleTimeString()
                    : '—'}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <div className="panel-title">Alert history</div>
        <div className="panel-meta">{alerts.length} total</div>
      </div>
      <div className="panel-body">
        {loading ? (
          <div className="empty">Loading…</div>
        ) : alerts.length === 0 ? (
          <div className="empty">No alerts sent yet.</div>
        ) : (
          <div style={{ border: '1px solid var(--line)' }}>
            {alerts.map((a) => {
              const trip = a.trip || {};
              return (
                <div key={a.alert_id} className="history-row" onClick={() => openAlert(a.alert_id)}>
                  <div>
                    <div className="history-trip">{trip.start} → {trip.end}</div>
                    <div className="history-meta">
                      {trip.km} km · {trip.material} · {trip.vehicle}
                    </div>
                  </div>
                  <div className="pill">{a.language?.toUpperCase() || 'EN'}</div>
                  <div className="pill">{a.owner_count || 0} sent</div>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--ink-faint)' }}>
                    {new Date(a.created_at * 1000).toLocaleDateString()}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
