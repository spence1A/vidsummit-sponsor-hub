import { trpc } from "@/lib/trpc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, GripVertical, Layers, Unlock, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const PRESET_COLORS = ["#6366f1","#8b5cf6","#ec4899","#f59e0b","#10b981","#3b82f6","#ef4444","#14b8a6"];

// Common deliverable/item names that can be unlocked at each stage
const COMMON_UNLOCK_ITEMS = [
  "Sponsor Logo",
  "Replay Ad",
  "Whova App Sponsor Page",
  "Panel Title",
  "Panel Speakers",
  "Panel Speaker Headshots",
  "Panel Bio",
  "Workshop Title",
  "Workshop Speakers",
  "Workshop Speaker Headshots",
  "Workshop Bio",
  "Booth Number",
  "Booth Staff",
  "General Attendee Passes",
  "VIP Party Tickets",
  "VIP Tickets",
  "Lanyard Art File",
  "Swag Bag Item",
  "Adobe Lunch Invite List",
  "Social Media Handles",
  "Contact Information",
];

type FormState = {
  id: number | undefined;
  name: string;
  color: string;
  isTerminal: boolean;
  unlockItems: string[];
};

export default function AdminPipelineStages() {
  const utils = trpc.useUtils();
  const { data: stages, isLoading } = trpc.sponsor.listStages.useQuery();

  const upsertMutation = trpc.sponsor.upsertStage.useMutation({
    onSuccess: () => { utils.sponsor.listStages.invalidate(); setOpen(false); toast.success("Stage saved"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.sponsor.deleteStage.useMutation({
    onSuccess: () => { utils.sponsor.listStages.invalidate(); toast.success("Stage deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const reorderMutation = trpc.sponsor.reorderStages.useMutation({
    onSuccess: () => utils.sponsor.listStages.invalidate(),
    onError: (e) => toast.error(e.message),
  });

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>({ id: undefined, name: "", color: "#6366f1", isTerminal: false, unlockItems: [] });
  const [customItem, setCustomItem] = useState("");

  const [dragIdx, setDragIdx] = useState<number | null>(null);

  const handleKeyboardMove = (idx: number, direction: "up" | "down") => {
    const list = stages ?? [];
    const targetIdx = direction === "up" ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const reordered = [...list];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    reorderMutation.mutate({ orderedIds: reordered.map((s) => s.id) });
  };
  const [overIdx, setOverIdx] = useState<number | null>(null);

  const handleDrop = (targetIdx: number) => {
    if (dragIdx === null || dragIdx === targetIdx) return;
    const reordered = [...(stages ?? [])];
    const [moved] = reordered.splice(dragIdx, 1);
    reordered.splice(targetIdx, 0, moved);
    reorderMutation.mutate({ orderedIds: reordered.map((s) => s.id) });
    setDragIdx(null);
    setOverIdx(null);
  };

  const openEdit = (stage: typeof stages extends (infer T)[] | undefined ? T : never) => {
    if (!stage) return;
    setForm({
      id: stage.id,
      name: stage.name,
      color: stage.color,
      isTerminal: stage.isTerminal,
      unlockItems: Array.isArray((stage as { unlockItems?: unknown }).unlockItems) ? ((stage as { unlockItems?: string[] }).unlockItems ?? []) : [],
    });
    setOpen(true);
  };

  const toggleUnlockItem = (item: string) => {
    setForm(f => ({
      ...f,
      unlockItems: f.unlockItems.includes(item)
        ? f.unlockItems.filter(i => i !== item)
        : [...f.unlockItems, item],
    }));
  };

  const addCustomItem = () => {
    const trimmed = customItem.trim();
    if (!trimmed || form.unlockItems.includes(trimmed)) return;
    setForm(f => ({ ...f, unlockItems: [...f.unlockItems, trimmed] }));
    setCustomItem("");
  };

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Pipeline Stages</h1>
          <p className="text-muted-foreground text-sm mt-1">Drag to reorder. Set which items unlock at each stage.</p>
        </div>
        <Button
          className="gap-2"
          onClick={() => { setForm({ id: undefined, name: "", color: "#6366f1", isTerminal: false, unlockItems: [] }); setOpen(true); }}
        >
          <Plus className="h-4 w-4" /> Add Stage
        </Button>
      </div>

      <Card className="bg-card border-border">
        <CardContent className="p-0">
          {(stages ?? []).length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              <Layers className="h-10 w-10 mx-auto mb-3 opacity-20" />
              <p>No stages yet. Add your first pipeline stage.</p>
            </div>
          ) : (
            <div>
              {(stages ?? []).map((stage, idx) => {
                const unlockItems: string[] = Array.isArray((stage as { unlockItems?: unknown }).unlockItems)
                  ? ((stage as { unlockItems?: string[] }).unlockItems ?? [])
                  : [];
                return (
                  <div
                    key={stage.id}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => { e.preventDefault(); setOverIdx(idx); }}
                    onDrop={() => handleDrop(idx)}
                    onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                    className={`flex items-start gap-3 px-4 py-3 border-b border-border/50 last:border-0 transition-colors ${overIdx === idx ? "bg-primary/10" : "hover:bg-muted/20"}`}
                  >
                    <div className="flex flex-col items-center gap-0.5 shrink-0 mt-0.5">
                      <button
                        aria-label="Move stage up"
                        disabled={idx === 0 || reorderMutation.isPending}
                        onClick={() => handleKeyboardMove(idx, "up")}
                        className="h-3.5 w-4 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-20 transition-all text-[9px]"
                      >&#9650;</button>
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab" />
                      <button
                        aria-label="Move stage down"
                        disabled={idx === (stages ?? []).length - 1 || reorderMutation.isPending}
                        onClick={() => handleKeyboardMove(idx, "down")}
                        className="h-3.5 w-4 flex items-center justify-center rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-20 transition-all text-[9px]"
                      >&#9660;</button>
                    </div>
                    <div
                      className="h-3 w-3 rounded-full shrink-0 mt-1"
                      style={{ backgroundColor: stage.color }}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium text-foreground">{stage.name}</p>
                        {stage.isTerminal && (
                          <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-400">Terminal</Badge>
                        )}
                      </div>
                      {unlockItems.length > 0 && (
                        <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                          <Unlock className="h-3 w-3 text-emerald-500 shrink-0" />
                          {unlockItems.map(item => (
                            <Badge key={item} variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      )}
                      {unlockItems.length === 0 && (
                        <p className="text-xs text-muted-foreground/50 mt-0.5">No items unlock at this stage</p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground"
                        onClick={() => openEdit(stage)}
                      >
                        ✏️
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive"
                        onClick={() => deleteMutation.mutate({ id: stage.id })}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="bg-card border-border max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Edit Stage" : "Add Stage"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-5 py-2">
            {/* Name */}
            <div className="space-y-1.5">
              <Label>Stage Name *</Label>
              <Input
                value={form.name}
                onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Contract Sent"
                className="bg-input border-border"
              />
            </div>

            {/* Color */}
            <div className="space-y-1.5">
              <Label>Color</Label>
              <div className="flex items-center gap-2 flex-wrap">
                {PRESET_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`h-7 w-7 rounded-full border-2 transition-all ${form.color === c ? "border-white scale-110" : "border-transparent"}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setForm(f => ({ ...f, color: c }))}
                  />
                ))}
                <Input
                  type="color"
                  value={form.color}
                  onChange={(e) => setForm(f => ({ ...f, color: e.target.value }))}
                  className="h-7 w-12 p-0.5 bg-input border-border cursor-pointer"
                />
              </div>
            </div>

            {/* Terminal */}
            <div className="flex items-center gap-3">
              <Switch
                checked={form.isTerminal}
                onCheckedChange={(v) => setForm(f => ({ ...f, isTerminal: v }))}
              />
              <Label>Terminal stage (e.g. "Paid" — marks pipeline complete)</Label>
            </div>

            {/* Unlock Items */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Unlock className="h-4 w-4 text-emerald-500" />
                <Label>Items that unlock at this stage</Label>
              </div>
              <p className="text-xs text-muted-foreground">Select which deliverables or items become available when a sponsor reaches this stage.</p>

              {/* Selected items */}
              {form.unlockItems.length > 0 && (
                <div className="flex flex-wrap gap-1.5 p-2 bg-muted/20 rounded-md border border-border/50">
                  {form.unlockItems.map(item => (
                    <span key={item} className="flex items-center gap-1 text-xs bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 rounded px-2 py-0.5">
                      {item}
                      <button type="button" onClick={() => toggleUnlockItem(item)} className="hover:text-white">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              {/* Common items grid */}
              <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-1">
                {COMMON_UNLOCK_ITEMS.filter(i => !form.unlockItems.includes(i)).map(item => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleUnlockItem(item)}
                    className="text-left text-xs px-2 py-1.5 rounded border border-border/40 text-muted-foreground hover:border-emerald-500/40 hover:text-emerald-400 hover:bg-emerald-500/5 transition-colors"
                  >
                    + {item}
                  </button>
                ))}
              </div>

              {/* Custom item */}
              <div className="flex gap-2">
                <Input
                  value={customItem}
                  onChange={(e) => setCustomItem(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addCustomItem()}
                  placeholder="Add custom item..."
                  className="bg-input border-border text-sm h-8"
                />
                <Button size="sm" variant="outline" onClick={addCustomItem} disabled={!customItem.trim()} className="h-8 px-3">
                  Add
                </Button>
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button
              disabled={!form.name.trim() || upsertMutation.isPending}
              onClick={() => upsertMutation.mutate({
                id: form.id,
                name: form.name.trim(),
                color: form.color,
                isTerminal: form.isTerminal,
                unlockItems: form.unlockItems,
              })}
            >
              {upsertMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
