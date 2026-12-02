"use client";

import React, { useState, useEffect, useCallback } from "react";

interface LandParcel {
  id: string;
  title: string;
  survey_number: string;
  area_sqft: number;
  price: number;
  location: string;
  zoning_code: string;
  status: "AVAILABLE" | "UNDER_ESCROW" | "VERIFIED" | "SOLD";
  features: string[];
}

interface EscrowTx {
  id: string;
  land_id: string;
  land_title: string;
  survey_number: string;
  buyer_name: string;
  amount: number;
  status: string;
  escrow_ref: string;
  date: string;
}

interface AuditEntry {
  id: string;
  action: string;
  actor: string;
  details: string;
  time: string;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");

export default function Home() {
  const [role, setRole] = useState<"BUYER" | "SELLER" | "VERIFIER" | "ADMIN">("BUYER");
  const [token, setToken] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"parcels" | "transactions" | "audits" | "new">("parcels");
  const [lands, setLands] = useState<LandParcel[]>([]);
  const [txs, setTxs] = useState<EscrowTx[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [notification, setNotification] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState("");
  const [newSurvey, setNewSurvey] = useState("");
  const [newArea, setNewArea] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newLocation, setNewLocation] = useState("");
  const [newZoning, setNewZoning] = useState("Heavy Logistics / Intermodal");

  const notify = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 3500);
  };

  const loadProtectedData = useCallback(async (jwt: string) => {
    const [landRes, txRes, audRes] = await Promise.all([
      fetch(`${API_BASE}/api/lands`),
      fetch(`${API_BASE}/api/transactions`, { headers: { Authorization: `Bearer ${jwt}` } }),
      fetch(`${API_BASE}/api/stats/audit`, { headers: { Authorization: `Bearer ${jwt}` } }),
    ]);
    if (landRes.ok) setLands((await landRes.json()).data || []);
    if (txRes.ok) setTxs((await txRes.json()).data || []);
    if (audRes.ok) setAudits((await audRes.json()).data || []);
  }, []);

  const authenticateDemoRole = useCallback(
    async (selectedRole: "BUYER" | "SELLER" | "VERIFIER" | "ADMIN") => {
      setRole(selectedRole);
      try {
        const res = await fetch(`${API_BASE}/api/auth/demo`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role: selectedRole }),
        });
        if (!res.ok) throw new Error("Role authentication failed");
        const payload = await res.json();
        setToken(payload.token);
        await loadProtectedData(payload.token);
      } catch (err) {
        notify(err instanceof Error ? err.message : "Backend unreachable");
      }
    },
    [loadProtectedData]
  );

  useEffect(() => {
    authenticateDemoRole("BUYER");
  }, [authenticateDemoRole]);

  const handleDepositEscrow = async (land: LandParcel) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/transactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ land_id: land.id, amount: land.price }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.message || "Escrow failed");
      return;
    }
    notify(`Escrow initiated for ${land.survey_number} (${data.data.escrow_ref})`);
    await loadProtectedData(token);
  };

  const handleVerify = async (land: LandParcel) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/lands/${land.id}/verify`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.message || "Verification denied");
      return;
    }
    notify(`Survey ${land.survey_number} verified and sealed!`);
    await loadProtectedData(token);
  };

  const handleReleaseTx = async (txId: string) => {
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/transactions/${txId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ status: "RELEASED" }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.message || "Settlement denied");
      return;
    }
    notify("Escrow released and deed transferred to SOLD.");
    await loadProtectedData(token);
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    const res = await fetch(`${API_BASE}/api/lands`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        title: newTitle,
        survey_number: newSurvey,
        area_sqft: Number(newArea),
        price: Number(newPrice),
        location: newLocation || "Intermodal Logistics Zone",
        zoning_code: newZoning,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.message || "Only SELLER or ADMIN can publish listings");
      return;
    }
    setNewTitle("");
    setNewSurvey("");
    setNewArea("");
    setNewPrice("");
    setNewLocation("");
    setActiveTab("parcels");
    notify(`Parcel ${newSurvey} listed cleanly in SQLite WAL registry.`);
    await loadProtectedData(token);
  };

  const filteredLands = lands.filter((l) => {
    const matchesStatus = filterStatus === "ALL" || l.status === filterStatus;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      l.title.toLowerCase().includes(q) ||
      l.survey_number.toLowerCase().includes(q) ||
      l.location.toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  const totalEscrowVolume = txs.reduce((sum, t) => sum + (t.status !== "CANCELLED" ? Number(t.amount) : 0), 0);
  const totalSqft = lands.reduce((sum, l) => sum + Number(l.area_sqft), 0);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      {notification && (
        <div className="fixed bottom-4 right-4 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-2xl border border-emerald-400 font-medium text-sm">
          {notification}
        </div>
      )}

      <header className="border-b border-slate-800 bg-slate-900/85 backdrop-blur sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center font-black text-xl text-white">
              Y
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">YARDD</h1>
                <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-400 border border-blue-500/30 font-semibold uppercase">
                  Logistics Exchange v1.0
                </span>
              </div>
              <p className="text-xs text-slate-400">RBAC Freight Terminal &amp; Cadastral Escrow Platform (SQLite WAL)</p>
            </div>
          </div>

          <div className="flex items-center gap-2 bg-slate-800/80 p-1.5 rounded-xl border border-slate-700">
            <span className="text-xs text-slate-400 px-2 font-medium">Demo JWT Role:</span>
            {(["BUYER", "SELLER", "VERIFIER", "ADMIN"] as const).map((r) => (
              <button
                key={r}
                id={`role-${r}`}
                type="button"
                onClick={() => authenticateDemoRole(r)}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-all ${
                  role === r ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </header>

      <section className="max-w-7xl mx-auto px-6 pt-8 pb-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">Total Staging Area</span>
            <p className="text-2xl font-black text-white mt-1">{totalSqft.toLocaleString()} sq ft</p>
            <span className="text-xs text-emerald-400 mt-1 inline-block">{lands.length} Persisted Terminals</span>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">Escrow Volume</span>
            <p className="text-2xl font-black text-blue-400 mt-1">${(totalEscrowVolume / 1000000).toFixed(2)}M</p>
            <span className="text-xs text-slate-400 mt-1 inline-block">{txs.length} Vault Transactions</span>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">Verified Titles</span>
            <p className="text-2xl font-black text-emerald-400 mt-1">
              {lands.filter((l) => l.status === "VERIFIED" || l.status === "SOLD").length}
            </p>
            <span className="text-xs text-slate-400 mt-1 inline-block">Cadastral Sealed</span>
          </div>
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-5">
            <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">Active Audit Events</span>
            <p className="text-2xl font-black text-white mt-1">{audits.length}</p>
            <span className="text-xs text-blue-400 mt-1 inline-block">Authenticated ({role})</span>
          </div>
        </div>
      </section>

      <main className="max-w-7xl mx-auto px-6 py-6">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 mb-6 pb-3">
          <button
            id="tabParcels"
            type="button"
            onClick={() => setActiveTab("parcels")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === "parcels" ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            Yard Parcels ({lands.length})
          </button>
          <button
            id="tabTxs"
            type="button"
            onClick={() => setActiveTab("transactions")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === "transactions" ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            Escrow Vault ({txs.length})
          </button>
          <button
            id="tabAudits"
            type="button"
            onClick={() => setActiveTab("audits")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === "audits" ? "bg-blue-600 text-white" : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            Audit Ledger
          </button>
          <button
            id="tabNew"
            type="button"
            onClick={() => setActiveTab("new")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold ${
              activeTab === "new" ? "bg-emerald-600 text-white" : "text-slate-400 hover:bg-slate-800"
            }`}
          >
            + List Freight Parcel
          </button>
        </div>

        {activeTab === "parcels" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-900/50 p-4 rounded-2xl border border-slate-800">
              <input
                type="text"
                placeholder="Search hub title, survey ID, or port location..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full sm:w-96 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2 text-sm text-white"
              />
              <div className="flex gap-2">
                {["ALL", "AVAILABLE", "VERIFIED", "UNDER_ESCROW", "SOLD"].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                      filterStatus === st ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {st.replace("_", " ")}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredLands.map((land) => (
                <div
                  key={land.id}
                  className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div>
                        <span className="text-xs font-mono text-blue-400 font-semibold">{land.survey_number}</span>
                        <h3 className="text-lg font-bold text-white mt-0.5">{land.title}</h3>
                        <p className="text-xs text-slate-400 mt-1">{land.location}</p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-800 text-blue-300 border border-slate-700">
                        {land.status.replace("_", " ")}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3 my-4 bg-slate-950/50 p-3.5 rounded-xl border border-slate-800">
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Total Area</span>
                        <p className="text-sm font-bold text-slate-200">{land.area_sqft.toLocaleString()} sq ft</p>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-500 uppercase font-semibold">Zoning</span>
                        <p className="text-sm font-bold text-slate-200">{land.zoning_code}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-5">
                      {(land.features || []).map((f) => (
                        <span key={f} className="text-[11px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md">
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-slate-400 uppercase font-semibold">Valuation</span>
                      <p className="text-xl font-black text-white">${land.price.toLocaleString()}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {(role === "VERIFIER" || role === "ADMIN") && land.status !== "VERIFIED" && land.status !== "SOLD" && (
                        <button
                          type="button"
                          onClick={() => handleVerify(land)}
                          className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-4 py-2 rounded-xl"
                        >
                          Verify Title
                        </button>
                      )}
                      {land.status === "AVAILABLE" && (
                        <button
                          type="button"
                          onClick={() => handleDepositEscrow(land)}
                          className="deposit-escrow-btn bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl"
                        >
                          Deposit Escrow
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === "transactions" && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-slate-300">
                <thead className="bg-slate-950/70 text-xs uppercase font-semibold text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="px-6 py-3.5">Escrow Ref</th>
                    <th className="px-6 py-3.5">Parcel / Survey</th>
                    <th className="px-6 py-3.5">Buyer</th>
                    <th className="px-6 py-3.5">Amount</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {txs.map((t) => (
                    <tr key={t.id}>
                      <td className="px-6 py-4 font-mono text-xs text-blue-400 font-bold">{t.escrow_ref}</td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-white">{t.land_title}</div>
                        <div className="text-xs text-slate-500 font-mono">{t.survey_number}</div>
                      </td>
                      <td className="px-6 py-4 text-slate-300">{t.buyer_name}</td>
                      <td className="px-6 py-4 font-mono font-bold text-white">${t.amount.toLocaleString()}</td>
                      <td className="px-6 py-4">
                        <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                          {t.status}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        {(role === "VERIFIER" || role === "ADMIN") && t.status !== "RELEASED" ? (
                          <button
                            type="button"
                            onClick={() => handleReleaseTx(t.id)}
                            className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                          >
                            Release Funds
                          </button>
                        ) : (
                          <span className="text-xs text-slate-500">--</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTab === "audits" && (
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-3">
            <h3 className="font-bold text-white">Cadastral Audit Trail</h3>
            {audits.map((a) => (
              <div key={a.id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800">
                <div className="flex justify-between">
                  <span className="text-xs font-mono font-bold text-blue-400">{a.action}</span>
                  <span className="text-xs text-slate-500">{a.time}</span>
                </div>
                <p className="text-sm text-slate-200 mt-1">{a.details}</p>
                <span className="text-xs text-slate-400">Actor: {a.actor}</span>
              </div>
            ))}
          </div>
        )}

        {activeTab === "new" && (
          <div className="max-w-2xl bg-slate-900/70 border border-slate-800 rounded-2xl p-8">
            <h3 className="text-xl font-bold text-white mb-4">List New Freight Terminal Parcel</h3>
            <form onSubmit={handleCreateListing} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Parcel / Terminal Title"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
              />
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="text"
                  required
                  placeholder="Survey # (e.g. SY-9920-X)"
                  value={newSurvey}
                  onChange={(e) => setNewSurvey(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="number"
                  required
                  placeholder="Area (sq ft)"
                  value={newArea}
                  onChange={(e) => setNewArea(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <input
                  type="number"
                  required
                  placeholder="Asking Price ($ USD)"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                />
                <input
                  type="text"
                  value={newZoning}
                  onChange={(e) => setNewZoning(e.target.value)}
                  className="bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
                />
              </div>
              <input
                type="text"
                placeholder="Geographic Location"
                value={newLocation}
                onChange={(e) => setNewLocation(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-white"
              />
              <button type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 rounded-xl">
                Submit Listing (Requires SELLER/ADMIN Role)
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
