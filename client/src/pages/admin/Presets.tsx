import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, Trash2, Package, ChevronDown } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const CATEGORIES: Record<string, string> = {
  A: "Headline",
  B: "Premium Hospitality",
  C: "Speaking",
  D: "Activation/Booth",
  E: "Advertising & Digital",
  F: "Swag",
  G: "Passes",
  custom: "Custom",
};

const INPUT_TYPES = [
  { value: "file_upload", label: "File Upload" },
  { value: "text", label: "Text" },
  { value: "link", label: "Link / URL" },
  { value: "list", label: "List" },
  { value: "external_form", label: "External Form" },
  { value: "acknowledgment", label: "Acknowledgment" },
  { value: "pass_list", label: "Pass List" },
];

export default function AdminPresets() {
  const utils = trpc.useUtils();
  const { data: presets, isLoading } = trpc.preset.list.useQuery();

  const upsertPresetMutation = trpc.preset.upsert.useMutation({
    onSuccess: () => { utils.preset.list.invalidate(); setPresetOpen(false); toast.success("Preset saved"); },
    onError: (e) => toast.error(e.message),
  });

  const deletePresetMutation = trpc.preset.delete.useMutation({
    onSuccess: () => { utils.preset.list.invalidate(); toast.success("Preset deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const upsertTemplateMutation = trpc.preset.upsertTemplate.useMutation({
    onSuccess: () => { utils.preset.list.invalidate(); setTemplateOpen(false); toast.success("Deliverable template saved"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteTemplateMutation = trpc.preset.deleteTemplate.useMutation({
    onSuccess: () => { utils.preset.list.invalidate(); toast.success("Template deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const [presetOpen, setPresetOpen] = useState(false);
  const [presetForm, setPresetForm] = useState({
    id: undefined as number | undefined,
    name: "",
    category: "custom" as string,
    description: "",
    isWhiteGlove: false,
  });

  const [templateOpen, setTemplateOpen] = useState(false);
  const [templatePresetId, setTemplatePresetId] = useState<number | null>(null);
  const [templateForm, setTemplateForm] = useState({
    id: undefined as number | undefined,
    name: "",
    inputType: "file_upload" as string,
    deadlineAnchorName: "",
    deadlineOffsetDays: "",
    lockReasonMessage: "",
  });

  const { data: anchors } = trpc.event.getSettings.useQuery(undefined, {
    select: (d) => d?.anchors ?? [],
  });

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Preset Library</h1>
          <p className="text-muted-foreground text-sm mt-1">Reusable deliverable bundles attached to sponsors.</p>
        </div>
        <Button
          className="gap-2"
          onClick={() => { setPresetForm({ id: undefined, name: "", category: "custom", description: "", isWhiteGlove: false }); setPresetOpen(true); }}
        >
          <Plus className="h-4 w-4" /> New Preset
        </Button>
      </div>

      {(presets ?? []).length === 0 ? (
        <Card className="bg-card border-border">
          <CardContent className="py-16 text-center text-muted-foreground">
            <Package className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No presets yet. Create your first package preset.</p>
          </CardContent>
        </Card>
      ) : (
        <Accordion type="multiple" className="space-y-3">
          {(presets ?? []).map((preset) => (
            <AccordionItem key={preset.id} value={String(preset.id)} className="bg-card border border-border rounded-lg overflow-hidden">
              {/* Header row: trigger + action buttons side by side (not nested) */}
              <div className="flex items-center">
                <AccordionTrigger className="flex-1 px-5 py-4 hover:no-underline hover:bg-muted/20 [&>svg]:ml-auto">
                  <div className="flex items-center gap-3 flex-1 min-w-0 text-left">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-foreground">{preset.name}</p>
                        <Badge variant="outline" className="text-xs">{CATEGORIES[preset.category] ?? preset.category}</Badge>
                        {preset.isWhiteGlove && <Badge className="text-xs bg-amber-500/20 text-amber-400 border-amber-500/30">White Glove</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{preset.templates?.length ?? 0} deliverables</p>
                    </div>
                  </div>
                </AccordionTrigger>
                {/* Action buttons sit OUTSIDE the AccordionTrigger to avoid nested <button> */}
                <div className="flex items-center gap-1 px-3 shrink-0">
                  <button
                    type="button"
                    className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-muted/40 transition-colors text-sm"
                    onClick={() => {
                      setPresetForm({ id: preset.id, name: preset.name, category: preset.category, description: preset.description ?? "", isWhiteGlove: preset.isWhiteGlove });
                      setPresetOpen(true);
                    }}
                    title="Edit preset"
                  >
                    ✏️
                  </button>
                  <button
                    type="button"
                    className="h-7 w-7 inline-flex items-center justify-center rounded hover:bg-destructive/10 text-destructive transition-colors"
                    onClick={() => deletePresetMutation.mutate({ id: preset.id })}
                    title="Delete preset"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <AccordionContent className="px-5 pb-4">
                <div className="space-y-2 mt-2">
                  {(preset.templates ?? []).map((t) => (
                    <div key={t.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/20 border border-border/50">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground">{t.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-muted-foreground capitalize">{t.inputType.replace("_", " ")}</span>
                          {t.deadlineAnchorName && (
                            <span className="text-xs text-muted-foreground">
                              · {t.deadlineOffsetDays != null && t.deadlineOffsetDays < 0 ? `${Math.abs(t.deadlineOffsetDays)}d before` : `${t.deadlineOffsetDays}d after`} {t.deadlineAnchorName}
                            </span>
                          )}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-destructive hover:text-destructive shrink-0"
                        onClick={() => deleteTemplateMutation.mutate({ id: t.id })}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full gap-2 mt-2 border-dashed"
                    onClick={() => {
                      setTemplatePresetId(preset.id);
                      setTemplateForm({ id: undefined, name: "", inputType: "file_upload", deadlineAnchorName: "", deadlineOffsetDays: "", lockReasonMessage: "" });
                      setTemplateOpen(true);
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Deliverable Template
                  </Button>
                </div>
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      )}

      {/* Preset dialog */}
      <Dialog open={presetOpen} onOpenChange={setPresetOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle>{presetForm.id ? "Edit Preset" : "New Preset"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={presetForm.name} onChange={(e) => setPresetForm(f => ({ ...f, name: e.target.value }))} placeholder="Headline Sponsor Package" className="bg-input border-border" />
            </div>
            <div className="space-y-1.5">
              <Label>Category</Label>
              <Select value={presetForm.category} onValueChange={(v) => setPresetForm(f => ({ ...f, category: v }))}>
                <SelectTrigger className="bg-input border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries(CATEGORIES).map(([k, v]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea value={presetForm.description} onChange={(e) => setPresetForm(f => ({ ...f, description: e.target.value }))} className="bg-input border-border min-h-[60px]" />
            </div>
            <div className="flex items-center gap-3">
              <Switch checked={presetForm.isWhiteGlove} onCheckedChange={(v) => setPresetForm(f => ({ ...f, isWhiteGlove: v }))} />
              <Label>White Glove (high-touch sponsor)</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPresetOpen(false)}>Cancel</Button>
            <Button
              disabled={!presetForm.name.trim() || upsertPresetMutation.isPending}
              onClick={() => upsertPresetMutation.mutate({ id: presetForm.id, name: presetForm.name.trim(), category: presetForm.category as any, description: presetForm.description || undefined, isWhiteGlove: presetForm.isWhiteGlove })}
            >
              {upsertPresetMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Template dialog */}
      <Dialog open={templateOpen} onOpenChange={setTemplateOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle>Add Deliverable Template</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Name *</Label>
              <Input value={templateForm.name} onChange={(e) => setTemplateForm(f => ({ ...f, name: e.target.value }))} placeholder="Logo Package" className="bg-input border-border" />
            </div>
            <div className="space-y-1.5">
              <Label>Input Type</Label>
              <Select value={templateForm.inputType} onValueChange={(v) => setTemplateForm(f => ({ ...f, inputType: v }))}>
                <SelectTrigger className="bg-input border-border"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {INPUT_TYPES.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Deadline Anchor</Label>
                <Select value={templateForm.deadlineAnchorName || "__none__"} onValueChange={(v) => setTemplateForm(f => ({ ...f, deadlineAnchorName: v === "__none__" ? "" : v }))}>
                  <SelectTrigger className="bg-input border-border"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {(anchors ?? []).map((a) => <SelectItem key={a.id} value={a.name}>{a.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Offset Days</Label>
                <Input
                  type="number"
                  value={templateForm.deadlineOffsetDays}
                  onChange={(e) => setTemplateForm(f => ({ ...f, deadlineOffsetDays: e.target.value }))}
                  placeholder="-14 (before)"
                  className="bg-input border-border"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Lock Reason Message</Label>
              <Input value={templateForm.lockReasonMessage} onChange={(e) => setTemplateForm(f => ({ ...f, lockReasonMessage: e.target.value }))} placeholder="This deliverable is locked until..." className="bg-input border-border" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTemplateOpen(false)}>Cancel</Button>
            <Button
              disabled={!templateForm.name.trim() || !templatePresetId || upsertTemplateMutation.isPending}
              onClick={() => upsertTemplateMutation.mutate({
                presetId: templatePresetId!,
                name: templateForm.name.trim(),
                inputType: templateForm.inputType as any,
                deadlineAnchorName: templateForm.deadlineAnchorName || undefined,
                deadlineOffsetDays: templateForm.deadlineOffsetDays ? parseInt(templateForm.deadlineOffsetDays) : undefined,
                lockReasonMessage: templateForm.lockReasonMessage || undefined,
              })}
            >
              {upsertTemplateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
