import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Loader2, Activity } from "lucide-react";
import { useState } from "react";

export default function AdminActivityLog() {
  const [search, setSearch] = useState("");
  const { data: log, isLoading } = trpc.admin.activityLog.useQuery({ limit: 100 });

  const filtered = (log ?? []).filter(
    (e) =>
      !search ||
      e.action.toLowerCase().includes(search.toLowerCase()) ||
      (e.actorName ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (e.entityLabel ?? "").toLowerCase().includes(search.toLowerCase())
  );

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Activity Log</h1>
        <p className="text-muted-foreground text-sm mt-1">Full audit trail of all actions across the platform.</p>
      </div>

      <Input
        placeholder="Search actions, users, entities..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="bg-card border-border max-w-md"
      />

      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Activity className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p>No activity yet.</p>
            </div>
          ) : (
            <div>
              {filtered.map((entry) => (
                <div key={entry.id} className="flex items-start gap-4 px-5 py-3.5 border-b border-border/50 last:border-0">
                  <div className="h-2 w-2 rounded-full bg-primary/50 mt-2 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-foreground">{entry.actorName ?? "System"}</span>
                      <span className="text-xs text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded font-mono">
                        {entry.action}
                      </span>
                      {entry.entityLabel && (
                        <span className="text-sm text-muted-foreground">— {entry.entityLabel}</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {new Date(entry.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
