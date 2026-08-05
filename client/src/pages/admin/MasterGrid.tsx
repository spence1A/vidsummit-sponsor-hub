import { trpc } from "@/lib/trpc";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, Search, Download, CheckCircle2, Clock, AlertCircle, XCircle, Minus } from "lucide-react";
import { useState, useMemo } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";

// ─── Status cell ─────────────────────────────────────────────────────────────
function StatusCell({ status }: { status: string | null }) {
  if (!status || status === "not_started") {
    return (
      <div className="flex items-center justify-center h-full w-full">
        <Minus className="h-3.5 w-3.5 text-muted-foreground/30" />
      </div>
    );
  }
  if (status === "approved") {
    return (
      <div className="flex items-center justify-center h-full w-full bg-emerald-500/10">
        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
      </div>
    );
  }
  if (status === "submitted") {
    return (
      <div className="flex items-center justify-center h-full w-full bg-amber-500/10">
        <Clock className="h-4 w-4 text-amber-400" />
      </div>
    );
  }
  if (status === "needs_revision") {
    return (
      <div className="flex items-center justify-center h-full w-full bg-red-500/10">
        <AlertCircle className="h-4 w-4 text-red-400" />
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center h-full w-full bg-muted/10">
      <XCircle className="h-3.5 w-3.5 text-muted-foreground/40" />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminMasterGrid() {
  const [, navigate] = useLocation();
  const { data: sponsorData, isLoading } = trpc.admin.masterDashboard.useQuery();
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState<string>("all");

  // Collect all unique deliverable names across all sponsors (column headers)
  const allDeliverableNames = useMemo(() => {
    if (!sponsorData) return [];
    const nameSet = new Set<string>();
    for (const s of sponsorData) {
      for (const d of s.deliverables ?? []) {
        if (d.name) nameSet.add(d.name); // filter empty names to prevent key="" duplicates
      }
    }
    return Array.from(nameSet);
  }, [sponsorData]);

  // Filtered sponsors
  const filteredSponsors = useMemo(() => {
    if (!sponsorData) return [];
    return sponsorData.filter(s => {
      const name = (s.displayName || s.legalName).toLowerCase();
      if (search && !name.includes(search.toLowerCase())) return false;
      if (stageFilter !== "all" && String(s.currentStageId ?? "none") !== stageFilter) return false;
      return true;
    });
  }, [sponsorData, search, stageFilter]);

  // All unique stages for filter
  const stages = useMemo(() => {
    if (!sponsorData) return [];
    const seen = new Map<string, string>();
    for (const s of sponsorData) {
      if (s.currentStage) seen.set(String(s.currentStage.id), s.currentStage.name);
    }
    return Array.from(seen.entries()).map(([id, name]) => ({ id, name }));
  }, [sponsorData]);

  // CSV export
  const handleExport = () => {
    if (!filteredSponsors.length) return;
    const headers = ["Sponsor", "Amount", "Stage", ...allDeliverableNames];
    const rows = filteredSponsors.map(s => {
      const delivMap = Object.fromEntries((s.deliverables ?? []).map(d => [d.name, d.status]));
      return [
        s.displayName || s.legalName,
        (s as any).contractAmount ? `$${Number((s as any).contractAmount).toLocaleString()}` : "",
        s.currentStage?.name ?? "",
        ...allDeliverableNames.map(n => delivMap[n] ?? ""),
      ];
    });
    const csv = [headers, ...rows].map(r => r.map(c => `"${String(c ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "sponsor-master-grid.csv"; a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Master Grid</h1>
          <p className="text-sm text-muted-foreground">{filteredSponsors.length} sponsors · {allDeliverableNames.length} deliverable types</p>
        </div>
        <Button variant="outline" size="sm" onClick={handleExport}>
          <Download className="h-4 w-4 mr-2" /> Export CSV
        </Button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search sponsors…"
            className="pl-9 bg-input border-border h-8 text-sm"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <button
            className={`px-3 py-1 rounded text-xs font-medium transition-colors ${stageFilter === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => setStageFilter("all")}
          >All</button>
          {stages.map(st => (
            <button
              key={st.id}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${stageFilter === st.id ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
              onClick={() => setStageFilter(st.id)}
            >{st.name}</button>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Approved</span>
        <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-amber-400" /> Submitted / Pending Review</span>
        <span className="flex items-center gap-1.5"><AlertCircle className="h-3.5 w-3.5 text-red-400" /> Needs Revision</span>
        <span className="flex items-center gap-1.5"><Minus className="h-3.5 w-3.5 text-muted-foreground/30" /> Not Started</span>
      </div>

      {/* Grid table */}
      {filteredSponsors.length === 0 ? (
        <div className="text-center py-16 text-muted-foreground text-sm">No sponsors match your filters.</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-muted/20">
                {/* Frozen sponsor column */}
                <th className="sticky left-0 z-10 bg-muted/30 border-b border-r border-border px-3 py-2 text-left font-semibold text-foreground whitespace-nowrap min-w-[180px]">
                  Sponsor
                </th>
                <th className="border-b border-r border-border px-3 py-2 text-right font-semibold text-foreground whitespace-nowrap min-w-[90px]">
                  Amount
                </th>
                <th className="border-b border-r border-border px-3 py-2 text-left font-semibold text-foreground whitespace-nowrap min-w-[110px]">
                  Stage
                </th>
                {allDeliverableNames.map((name, ni) => (
                  <th
                    key={name || `col-${ni}`}
                    className="border-b border-r border-border px-2 py-2 text-center font-semibold text-foreground whitespace-nowrap min-w-[90px] max-w-[120px]"
                    title={name}
                  >
                    <span className="block truncate max-w-[100px]">{name}</span>
                  </th>
                ))}
                <th className="border-b border-border px-3 py-2 text-center font-semibold text-foreground whitespace-nowrap min-w-[80px]">
                  Progress
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredSponsors.map((sponsor, rowIdx) => {
                const delivMap = Object.fromEntries((sponsor.deliverables ?? []).map(d => [d.name, d]));
                const total = sponsor.deliverableSummary?.total ?? 0;
                const approved = sponsor.deliverableSummary?.approved ?? 0;
                const pct = total > 0 ? Math.round((approved / total) * 100) : 0;
                const rowBg = rowIdx % 2 === 0 ? "" : "bg-muted/5";

                return (
                  <tr
                    key={sponsor.id}
                    className={`${rowBg} hover:bg-primary/5 cursor-pointer group`}
                    onClick={() => navigate(`/sponsors/${sponsor.id}`)}
                  >
                    {/* Sponsor name */}
                    <td className="sticky left-0 z-10 border-b border-r border-border px-3 py-2 font-medium text-foreground whitespace-nowrap group-hover:bg-primary/5" style={{ backgroundColor: rowIdx % 2 === 0 ? "hsl(var(--card))" : "hsl(var(--muted) / 0.05)" }}>
                      <div className="flex items-center gap-2">
                        <div
                          className="h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: `hsl(${(sponsor.id * 47) % 360}, 60%, 55%)` }}
                        />
                        <span className="truncate max-w-[155px]" title={sponsor.displayName || sponsor.legalName}>
                          {sponsor.displayName || sponsor.legalName}
                        </span>
                      </div>
                    </td>
                    {/* Amount */}
                    <td className="border-b border-r border-border px-3 py-2 text-right text-muted-foreground tabular-nums whitespace-nowrap">
                      {(sponsor as any).contractAmount ? `$${Number((sponsor as any).contractAmount).toLocaleString()}` : <span className="opacity-30">—</span>}
                    </td>
                    {/* Stage */}
                    <td className="border-b border-r border-border px-3 py-2 whitespace-nowrap">
                      {sponsor.currentStage
                        ? <Badge variant="outline" className="text-[10px] py-0 px-1.5 border-primary/30 text-primary/80">{sponsor.currentStage.name}</Badge>
                        : <span className="text-muted-foreground/30">—</span>}
                    </td>
                    {/* Deliverable status cells */}
                    {allDeliverableNames.map((name, ni) => {
                      const d = delivMap[name];
                      return (
                        <td
                          key={name || `col-${ni}`}
                          className="border-b border-r border-border p-0 h-8 w-[90px]"
                          title={d ? `${name}: ${d.status}` : `${name}: not assigned`}
                          onClick={e => {
                            if (d) {
                              e.stopPropagation();
                              navigate(`/sponsors/${sponsor.id}`);
                            }
                          }}
                        >
                          {d ? <StatusCell status={d.status} /> : (
                            <div className="flex items-center justify-center h-full w-full opacity-10">
                              <Minus className="h-3 w-3" />
                            </div>
                          )}
                        </td>
                      );
                    })}
                    {/* Progress */}
                    <td className="border-b border-border px-3 py-2 text-center whitespace-nowrap">
                      <div className="flex items-center gap-2 justify-center">
                        <div className="h-1.5 w-12 bg-muted/30 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-muted-foreground tabular-nums">{approved}/{total}</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
