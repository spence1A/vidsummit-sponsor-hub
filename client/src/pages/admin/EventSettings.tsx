import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Loader2, Plus, Trash2, Calendar, Building, Phone, ChevronDown, ChevronUp, GripVertical, FileText, Mic2, Tag, Monitor, Zap, Ticket, Building2 } from "lucide-react";
import { useState, useEffect } from "react";
import { toast } from "sonner";

export default function AdminEventSettings() {
  const utils = trpc.useUtils();
  const { data: eventData, isLoading } = trpc.event.getSettings.useQuery();

  const updateMutation = trpc.event.updateSettings.useMutation({
    onSuccess: () => { utils.event.getSettings.invalidate(); toast.success("Event settings saved"); },
    onError: (e) => toast.error(e.message),
  });

  const upsertAnchorMutation = trpc.event.upsertAnchor.useMutation({
    onSuccess: () => { utils.event.getSettings.invalidate(); setAnchorOpen(false); toast.success("Anchor saved"); },
    onError: (e) => toast.error(e.message),
  });

  const deleteAnchorMutation = trpc.event.deleteAnchor.useMutation({
    onSuccess: () => { utils.event.getSettings.invalidate(); toast.success("Anchor deleted"); },
    onError: (e) => toast.error(e.message),
  });

  const [form, setForm] = useState({
    eventName: "",
    publicStartDate: "",
    publicEndDate: "",
    venueName: "",
    venueAddress: "",
    supportContactPrimary: "",
    supportContactSecondary: "",
    defaultLockReason: "",
    defaultLockFallback: "",
  });

  const [constraints, setConstraints] = useState({
    noFreightElevator: true,
    elevatorDoorW: "",
    elevatorDoorH: "",
    elevatorCarW: "",
    elevatorCarD: "",
    elevatorCarH: "",
  });

  const [anchorOpen, setAnchorOpen] = useState(false);
  const [anchorForm, setAnchorForm] = useState({ id: undefined as number | undefined, name: "", calendarDate: "", description: "" });

  type StdTask = { title: string; description?: string; dueDaysBeforeEvent?: number };
  const [standardBoothTasks, setStandardBoothTasks] = useState<StdTask[]>([]);
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDays, setNewTaskDays] = useState("");

  // Catalog items — admin-configurable agreement item catalog
  type SubTask = { id: string; title: string; description?: string };
  type DeliverableTemplate = { id: string; name: string; inputType: string; specifications?: string };
  type CatalogItem = {
    id: string;
    label: string;
    category: string;
    itemCategory: string;
    notes?: string;
    hasQty?: boolean;
    defaultQty?: number;
    customSeconds?: boolean;
    adDurationSeconds?: number;
    discountPercent?: number;
    subTasks?: SubTask[];
    deliverables?: DeliverableTemplate[];
    // UI-only: expanded state
    _open?: boolean;
  };
  const DEFAULT_CATALOG: CatalogItem[] = [
    // Tickets
    { id: "ga_tickets", label: "General Admission Pass", category: "Tickets", itemCategory: "ga_tickets", hasQty: true, defaultQty: 5, subTasks: [], deliverables: [] },
    { id: "vip_tickets", label: "VIP Ticket", category: "Tickets", itemCategory: "vip_tickets", hasQty: true, defaultQty: 2, subTasks: [], deliverables: [] },
    { id: "virtual_passes", label: "Virtual Pass", category: "Tickets", itemCategory: "virtual_passes", hasQty: true, defaultQty: 5, subTasks: [], deliverables: [] },
    { id: "staff_badge", label: "Staff Badge", category: "Tickets", itemCategory: "staff_badge", hasQty: true, defaultQty: 2, subTasks: [], deliverables: [] },
    // Speaking
    { id: "workshop", label: "Workshop", category: "Speaking", itemCategory: "workshop",
      subTasks: [
        { id: "ws_bio", title: "Speaker bio submitted" },
        { id: "ws_headshot", title: "Headshot submitted" },
        { id: "ws_topic", title: "Session topic & description submitted" },
        { id: "ws_slides", title: "Slide deck submitted" },
      ],
      deliverables: [
        { id: "ws_bio_d", name: "Speaker Bio", inputType: "text", specifications: "150-300 words, third-person" },
        { id: "ws_headshot_d", name: "Headshot", inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
        { id: "ws_topic_d", name: "Session Topic & Description", inputType: "text", specifications: "Title + 2-3 sentence description" },
      ]
    },
    { id: "keynote_stage", label: "1st Floor Keynote Stage", category: "Speaking", itemCategory: "keynote_stage",
      subTasks: [
        { id: "ks_bio", title: "Speaker bio submitted" },
        { id: "ks_headshot", title: "Headshot submitted" },
        { id: "ks_topic", title: "Session topic & description submitted" },
      ],
      deliverables: [
        { id: "ks_bio_d", name: "Speaker Bio", inputType: "text", specifications: "150-300 words, third-person" },
        { id: "ks_headshot_d", name: "Headshot", inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
        { id: "ks_topic_d", name: "Session Topic & Description", inputType: "text", specifications: "Title + 2-3 sentence description" },
      ]
    },
    { id: "main_stage", label: "4th Floor Mainstage", category: "Speaking", itemCategory: "main_stage",
      subTasks: [
        { id: "ms_bio", title: "Speaker bio submitted" },
        { id: "ms_headshot", title: "Headshot submitted" },
        { id: "ms_topic", title: "Session topic & description submitted" },
      ],
      deliverables: [
        { id: "ms_bio_d", name: "Speaker Bio", inputType: "text", specifications: "150-300 words, third-person" },
        { id: "ms_headshot_d", name: "Headshot", inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
        { id: "ms_topic_d", name: "Session Topic & Description", inputType: "text", specifications: "Title + 2-3 sentence description" },
      ]
    },
    { id: "fireside_chat", label: "Fireside Chat", category: "Speaking", itemCategory: "fireside_chat",
      subTasks: [
        { id: "fc_bio", title: "Speaker bio submitted" },
        { id: "fc_headshot", title: "Headshot submitted" },
        { id: "fc_topic", title: "Session topic & description submitted" },
      ],
      deliverables: [
        { id: "fc_bio_d", name: "Speaker Bio", inputType: "text", specifications: "150-300 words, third-person" },
        { id: "fc_headshot_d", name: "Headshot", inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
        { id: "fc_topic_d", name: "Session Topic & Description", inputType: "text", specifications: "Title + 2-3 sentence description" },
      ]
    },
    { id: "panel_session", label: "Panel Session", category: "Speaking", itemCategory: "panel_session",
      subTasks: [
        { id: "ps_bio", title: "Speaker bio submitted" },
        { id: "ps_headshot", title: "Headshot submitted" },
        { id: "ps_topic", title: "Session topic & description submitted" },
      ],
      deliverables: [
        { id: "ps_bio_d", name: "Speaker Bio", inputType: "text", specifications: "150-300 words, third-person" },
        { id: "ps_headshot_d", name: "Headshot", inputType: "file_upload", specifications: "High-res JPG/PNG, min 1000x1000px" },
        { id: "ps_topic_d", name: "Session Topic & Description", inputType: "text", specifications: "Title + 2-3 sentence description" },
      ]
    },
    // Digital & Ads
    { id: "ad_slot", label: "Digital Ad", category: "Digital & Ads", itemCategory: "ad_slot", customSeconds: true, adDurationSeconds: 15, hasQty: true, defaultQty: 1,
      subTasks: [
        { id: "ad_video", title: "Ad video submitted" },
        { id: "ad_approved", title: "Ad approved" },
      ],
      deliverables: [
        { id: "ad_video_d", name: "Ad Video", inputType: "file_upload", specifications: "MP4, 1920x1080" },
      ]
    },
    { id: "app_listing", label: "Whova App Sponsor Page", category: "Digital & Ads", itemCategory: "app_listing",
      subTasks: [
        { id: "app_logo", title: "Logo submitted" },
        { id: "app_bio", title: "Company bio submitted" },
      ],
      deliverables: [
        { id: "app_logo_d", name: "Logo (Full Color)", inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
        { id: "app_logo_w", name: "Logo (White/Reversed)", inputType: "file_upload", specifications: "PNG/SVG, white version for dark backgrounds" },
      ]
    },
    { id: "website_listing", label: "Website Sponsor Listing", category: "Digital & Ads", itemCategory: "app_listing",
      subTasks: [
        { id: "web_logo", title: "Logo submitted" },
      ],
      deliverables: [
        { id: "web_logo_d", name: "Logo (Full Color)", inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
      ]
    },
    // Branding
    { id: "signage", label: "Signage Package", category: "Branding", itemCategory: "signage",
      subTasks: [
        { id: "sig_logo", title: "Logo submitted" },
        { id: "sig_approved", title: "Signage design approved" },
      ],
      deliverables: [
        { id: "sig_logo_d", name: "Logo (Full Color)", inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
        { id: "sig_logo_w", name: "Logo (White/Reversed)", inputType: "file_upload", specifications: "PNG/SVG, white version for dark backgrounds" },
      ]
    },
    { id: "swag_bag", label: "Swag Bag Item", category: "Branding", itemCategory: "swag_bag",
      subTasks: [
        { id: "swag_confirm", title: "Item confirmed" },
        { id: "swag_shipped", title: "Items shipped to venue" },
      ],
      deliverables: []
    },
    { id: "lanyard", label: "Lanyard Sponsor", category: "Branding", itemCategory: "signage",
      subTasks: [
        { id: "lan_logo", title: "Logo submitted" },
        { id: "lan_approved", title: "Lanyard design approved" },
      ],
      deliverables: [
        { id: "lan_logo_d", name: "Logo (Full Color)", inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
      ]
    },
    { id: "badge", label: "Badge Sponsor", category: "Branding", itemCategory: "signage",
      subTasks: [
        { id: "badge_logo", title: "Logo submitted" },
        { id: "badge_approved", title: "Badge design approved" },
      ],
      deliverables: [
        { id: "badge_logo_d", name: "Logo (Full Color)", inputType: "file_upload", specifications: "PNG/SVG, transparent background, min 2000px wide" },
      ]
    },
    // Events & Perks
    { id: "vip_party", label: "VIP Party Co-Sponsor", category: "Events & Perks", itemCategory: "vip_party", subTasks: [], deliverables: [] },
    { id: "vip_dinner", label: "VIP Dinner Seat", category: "Events & Perks", itemCategory: "vip_party", hasQty: true, defaultQty: 1, subTasks: [], deliverables: [] },
    { id: "after_party", label: "After Party Sponsor", category: "Events & Perks", itemCategory: "special_activation", subTasks: [], deliverables: [] },
    { id: "discount_15", label: "Ticket Discount 15%", category: "Events & Perks", itemCategory: "ticket_discount", discountPercent: 15, subTasks: [], deliverables: [] },
    { id: "discount_25", label: "Ticket Discount 25%", category: "Events & Perks", itemCategory: "ticket_discount", discountPercent: 25, subTasks: [], deliverables: [] },
    { id: "discount_30", label: "Ticket Discount 30%", category: "Events & Perks", itemCategory: "ticket_discount", discountPercent: 30, subTasks: [], deliverables: [] },
  ];
  const [catalogItems, setCatalogItems] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [newCatalogLabel, setNewCatalogLabel] = useState("");
  const [newCatalogCategory, setNewCatalogCategory] = useState("Custom");
  const [newCatalogItemCategory, setNewCatalogItemCategory] = useState("custom");
  const CATALOG_CATEGORIES = ["Tickets", "Speaking", "Digital & Ads", "Branding", "Events & Perks", "Custom"];

  useEffect(() => {
    if (!eventData) return;
    setForm({
      eventName: eventData.eventName ?? "",
      publicStartDate: eventData.publicStartDate ?? "",
      publicEndDate: eventData.publicEndDate ?? "",
      venueName: eventData.venueName ?? "",
      venueAddress: eventData.venueAddress ?? "",
      supportContactPrimary: eventData.supportContactPrimary ?? "",
      supportContactSecondary: eventData.supportContactSecondary ?? "",
      defaultLockReason: eventData.defaultLockReason ?? "",
      defaultLockFallback: eventData.defaultLockFallback ?? "",
    });
    const vc = eventData.venueConstraints as any;
    if (vc) {
      setConstraints({
        noFreightElevator: vc.noFreightElevator ?? true,
        elevatorDoorW: vc.elevatorDoorW ?? "",
        elevatorDoorH: vc.elevatorDoorH ?? "",
        elevatorCarW: vc.elevatorCarW ?? "",
        elevatorCarD: vc.elevatorCarD ?? "",
        elevatorCarH: vc.elevatorCarH ?? "",
      });
    }
    const sbt = eventData.standardBoothTasks as StdTask[] | null;
    if (sbt && Array.isArray(sbt)) setStandardBoothTasks(sbt);
    else setStandardBoothTasks([
      { title: "Booth Design Approved", dueDaysBeforeEvent: 30 },
      { title: "Booth Setup Form Submitted", dueDaysBeforeEvent: 21 },
      { title: "Electrical & AV Order", dueDaysBeforeEvent: 21 },
      { title: "Shipping Labels Requested", dueDaysBeforeEvent: 14 },
      { title: "Staff Badge Names Submitted", dueDaysBeforeEvent: 14 },
      { title: "Booth Teardown Scheduled", dueDaysBeforeEvent: 7 },
    ]);
    const ci = eventData.catalogItems as CatalogItem[] | null;
    if (ci && Array.isArray(ci) && ci.length > 0) setCatalogItems(ci);
    else setCatalogItems(DEFAULT_CATALOG);
  }, [eventData]);

  if (isLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  const handleSave = () => {
    updateMutation.mutate({
      ...form,
      venueConstraints: constraints,
      standardBoothTasks,
      catalogItems: catalogItems.map(({ _open: _, ...rest }) => rest),
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Event Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Single source of truth — all deadlines reference these anchors.</p>
      </div>

      {/* Basic info */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Calendar className="h-4 w-4 text-primary" /> Event Details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Event Name</Label>
            <Input value={form.eventName} onChange={(e) => setForm(f => ({ ...f, eventName: e.target.value }))} className="bg-input border-border" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Public Start Date</Label>
              <Input type="date" value={form.publicStartDate} onChange={(e) => setForm(f => ({ ...f, publicStartDate: e.target.value }))} className="bg-input border-border" />
            </div>
            <div className="space-y-1.5">
              <Label>Public End Date</Label>
              <Input type="date" value={form.publicEndDate} onChange={(e) => setForm(f => ({ ...f, publicEndDate: e.target.value }))} className="bg-input border-border" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Venue */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Building className="h-4 w-4 text-primary" /> Venue</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Venue Name</Label>
            <Input value={form.venueName} onChange={(e) => setForm(f => ({ ...f, venueName: e.target.value }))} className="bg-input border-border" />
          </div>
          <div className="space-y-1.5">
            <Label>Venue Address</Label>
            <Input value={form.venueAddress} onChange={(e) => setForm(f => ({ ...f, venueAddress: e.target.value }))} className="bg-input border-border" />
          </div>
          <Separator />
          <p className="text-sm font-medium text-foreground">Venue Constraints</p>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="noFreight"
              checked={constraints.noFreightElevator}
              onChange={(e) => setConstraints(c => ({ ...c, noFreightElevator: e.target.checked }))}
              className="rounded"
            />
            <Label htmlFor="noFreight" className="cursor-pointer">No freight elevator</Label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { key: "elevatorDoorW", label: "Door Width" },
              { key: "elevatorDoorH", label: "Door Height" },
              { key: "elevatorCarW", label: "Car Width" },
              { key: "elevatorCarD", label: "Car Depth" },
              { key: "elevatorCarH", label: "Car Height" },
            ].map(({ key, label }) => (
              <div key={key} className="space-y-1">
                <Label className="text-xs">{label}</Label>
                <Input
                  value={(constraints as any)[key]}
                  onChange={(e) => setConstraints(c => ({ ...c, [key]: e.target.value }))}
                  placeholder={`e.g. 3'11"`}
                  className="bg-input border-border h-8 text-sm"
                />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Support contacts */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><Phone className="h-4 w-4 text-primary" /> Support Contacts</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Primary Contact Email</Label>
            <Input value={form.supportContactPrimary} onChange={(e) => setForm(f => ({ ...f, supportContactPrimary: e.target.value }))} placeholder="caroline@vidsummit.com" className="bg-input border-border" />
          </div>
          <div className="space-y-1.5">
            <Label>Secondary Contact Email</Label>
            <Input value={form.supportContactSecondary} onChange={(e) => setForm(f => ({ ...f, supportContactSecondary: e.target.value }))} placeholder="ginger@vidsummit.com" className="bg-input border-border" />
          </div>
        </CardContent>
      </Card>

      {/* Lock messages */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Default Lock Messages</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Lock Reason (shown to sponsors)</Label>
            <Textarea value={form.defaultLockReason} onChange={(e) => setForm(f => ({ ...f, defaultLockReason: e.target.value }))} className="bg-input border-border min-h-[80px]" />
          </div>
          <div className="space-y-1.5">
            <Label>Fallback Message (if they think it's an error)</Label>
            <Textarea value={form.defaultLockFallback} onChange={(e) => setForm(f => ({ ...f, defaultLockFallback: e.target.value }))} className="bg-input border-border min-h-[80px]" />
          </div>
        </CardContent>
      </Card>

      {/* Anchors */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Deadline Anchors</CardTitle>
            <Button size="sm" variant="outline" className="gap-1.5 h-8" onClick={() => { setAnchorForm({ id: undefined, name: "", calendarDate: "", description: "" }); setAnchorOpen(true); }}>
              <Plus className="h-3.5 w-3.5" /> Add Anchor
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {(eventData?.anchors ?? []).map((a) => (
            <div key={a.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/20 border border-border/50">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{a.name}</p>
                <p className="text-xs text-muted-foreground">{a.calendarDate} {a.description ? `— ${a.description}` : ""}</p>
              </div>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => { setAnchorForm({ id: a.id, name: a.name, calendarDate: a.calendarDate, description: a.description ?? "" }); setAnchorOpen(true); }}>
                  ✏️
                </Button>
                <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive hover:text-destructive" onClick={() => deleteAnchorMutation.mutate({ id: a.id })}>
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Standard Booth Tasks */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Standard Booth Tasks</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">These tasks are automatically added to every sponsor when a booth is assigned to their agreement. Edit the list and click Save Settings.</p>
        </CardHeader>
        <CardContent className="space-y-3">
          {standardBoothTasks.map((t, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input
                value={t.title}
                onChange={e => setStandardBoothTasks(ts => ts.map((x, j) => j === i ? { ...x, title: e.target.value } : x))}
                className="bg-input border-border flex-1 h-8 text-sm"
                placeholder="Task title"
              />
              <div className="flex items-center gap-1 shrink-0">
                <Input
                  type="number"
                  value={t.dueDaysBeforeEvent ?? ""}
                  onChange={e => setStandardBoothTasks(ts => ts.map((x, j) => j === i ? { ...x, dueDaysBeforeEvent: e.target.value ? parseInt(e.target.value) : undefined } : x))}
                  className="bg-input border-border w-20 h-8 text-sm text-right"
                  placeholder="days"
                />
                <span className="text-xs text-muted-foreground whitespace-nowrap">days before</span>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive shrink-0"
                onClick={() => setStandardBoothTasks(ts => ts.filter((_, j) => j !== i))}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))}
          <div className="flex items-center gap-2 pt-1">
            <Input
              value={newTaskTitle}
              onChange={e => setNewTaskTitle(e.target.value)}
              placeholder="New task title..."
              className="bg-input border-border flex-1 h-8 text-sm"
              onKeyDown={e => {
                if (e.key === "Enter" && newTaskTitle.trim()) {
                  setStandardBoothTasks(ts => [...ts, { title: newTaskTitle.trim(), dueDaysBeforeEvent: newTaskDays ? parseInt(newTaskDays) : undefined }]);
                  setNewTaskTitle(""); setNewTaskDays("");
                }
              }}
            />
            <Input
              type="number"
              value={newTaskDays}
              onChange={e => setNewTaskDays(e.target.value)}
              placeholder="days"
              className="bg-input border-border w-20 h-8 text-sm text-right"
            />
            <span className="text-xs text-muted-foreground whitespace-nowrap">days before</span>
            <Button size="sm" variant="outline" className="h-8 shrink-0" disabled={!newTaskTitle.trim()}
              onClick={() => {
                setStandardBoothTasks(ts => [...ts, { title: newTaskTitle.trim(), dueDaysBeforeEvent: newTaskDays ? parseInt(newTaskDays) : undefined }]);
                setNewTaskTitle(""); setNewTaskDays("");
              }}>
              <Plus className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Agreement Item Catalog */}
      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-primary" /> Agreement Item Catalog</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">Configure every item that appears in the agreement picker. For each item you can set the label, notes shown to the sponsor, sub-tasks (checklist items auto-created when the item is added to a sponsor), and deliverables (files/text the sponsor must submit).</p>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Group by category */}
          {CATALOG_CATEGORIES.map(cat => {
            const items = catalogItems.filter(i => i.category === cat);
            if (items.length === 0) return null;
            return (
              <div key={cat} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{cat}</p>
                  <div className="flex-1 h-px bg-border" />
                  <span className="text-[10px] text-muted-foreground">{items.length} item{items.length !== 1 ? 's' : ''}</span>
                </div>
                {items.map((item) => {
                  const globalIdx = catalogItems.findIndex(i => i.id === item.id);
                  const subTasks = item.subTasks ?? [];
                  const delivs = item.deliverables ?? [];
                  const update = (patch: Partial<CatalogItem>) =>
                    setCatalogItems(ci => ci.map((c, i) => i === globalIdx ? { ...c, ...patch } : c));
                  return (
                    <div key={item.id} className="border border-border rounded-lg overflow-hidden">
                      {/* Row header */}
                      <div className="flex items-center gap-2 px-3 py-2.5 bg-muted/20 hover:bg-muted/30 cursor-pointer"
                        onClick={() => update({ _open: !item._open })}>
                        <div className="flex-1 min-w-0 flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{item.label}</span>
                          {subTasks.length > 0 && (
                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 border border-blue-200">{subTasks.length} task{subTasks.length !== 1 ? 's' : ''}</span>
                          )}
                          {delivs.length > 0 && (
                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-purple-600 border border-purple-200">{delivs.length} deliverable{delivs.length !== 1 ? 's' : ''}</span>
                          )}
                          {item.notes && (
                            <span className="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-amber-50 text-amber-600 border border-amber-200">notes</span>
                          )}
                        </div>
                        <button
                          onClick={e => { e.stopPropagation(); setCatalogItems(ci => ci.filter((_, i) => i !== globalIdx)); }}
                          className="p-1 text-muted-foreground hover:text-destructive transition-colors shrink-0">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        {item._open ? <ChevronUp className="h-3.5 w-3.5 text-muted-foreground shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 text-muted-foreground shrink-0" />}
                      </div>

                      {item._open && (
                        <div className="px-4 pb-4 pt-3 space-y-4 bg-card border-t border-border/50">

                          {/* Basic fields */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-xs">Label</Label>
                              <Input value={item.label} onChange={e => update({ label: e.target.value })} className="h-8 text-sm bg-input border-border" />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs">Category</Label>
                              <select value={item.category} onChange={e => update({ category: e.target.value })}
                                className="w-full h-8 text-sm px-2 rounded-md border border-border bg-input focus:outline-none">
                                {CATALOG_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                              </select>
                            </div>
                          </div>

                          {/* Notes */}
                          <div className="space-y-1">
                            <Label className="text-xs">Notes / Instructions <span className="text-muted-foreground font-normal">(shown to sponsor)</span></Label>
                            <Textarea value={item.notes ?? ""} onChange={e => update({ notes: e.target.value })}
                              rows={2} placeholder="e.g. Please provide your session topic and speaker bio..."
                              className="text-sm resize-none bg-input border-border" />
                          </div>

                          {/* Flags */}
                          <div className="flex flex-wrap gap-4">
                            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                              <input type="checkbox" checked={!!item.hasQty} onChange={e => update({ hasQty: e.target.checked })} className="rounded" />
                              Has Quantity
                            </label>
                            {item.hasQty && (
                              <div className="flex items-center gap-1.5">
                                <Label className="text-xs">Default Qty:</Label>
                                <Input type="number" min={1} value={item.defaultQty ?? 1}
                                  onChange={e => update({ defaultQty: parseInt(e.target.value) || 1 })}
                                  className="h-7 w-16 text-sm text-center bg-input border-border" />
                              </div>
                            )}
                            <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                              <input type="checkbox" checked={!!item.customSeconds} onChange={e => update({ customSeconds: e.target.checked })} className="rounded" />
                              Custom Ad Duration
                            </label>
                            {item.customSeconds && (
                              <div className="flex items-center gap-1.5">
                                <Label className="text-xs">Seconds:</Label>
                                <Input type="number" min={1} value={item.adDurationSeconds ?? 15}
                                  onChange={e => update({ adDurationSeconds: parseInt(e.target.value) || 15 })}
                                  className="h-7 w-16 text-sm text-center bg-input border-border" />
                              </div>
                            )}
                          </div>

                          {/* Sub-tasks */}
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-semibold text-foreground">Sub-tasks</p>
                              <span className="text-[10px] text-muted-foreground">Auto-created as checklist items when this item is added to a sponsor</span>
                            </div>
                            {subTasks.length === 0 && (
                              <p className="text-xs text-muted-foreground italic">No sub-tasks yet. Add one below.</p>
                            )}
                            {subTasks.map((st, stIdx) => (
                              <div key={st.id} className="flex items-center gap-2">
                                <div className="h-4 w-4 rounded border-2 border-stone-300 shrink-0" />
                                <Input value={st.title}
                                  onChange={e => update({ subTasks: subTasks.map((s, j) => j === stIdx ? { ...s, title: e.target.value } : s) })}
                                  className="h-7 text-xs flex-1 bg-input border-border" placeholder="Task title" />
                                <Input value={st.description ?? ""}
                                  onChange={e => update({ subTasks: subTasks.map((s, j) => j === stIdx ? { ...s, description: e.target.value } : s) })}
                                  className="h-7 text-xs w-40 bg-input border-border" placeholder="Description (optional)" />
                                <button onClick={() => update({ subTasks: subTasks.filter((_, j) => j !== stIdx) })}
                                  className="p-1 text-muted-foreground hover:text-destructive transition-colors shrink-0">
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => update({ subTasks: [...subTasks, { id: `st_${Date.now()}`, title: "" }] })}
                              className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors">
                              <Plus className="h-3 w-3" /> Add sub-task
                            </button>
                          </div>

                          {/* Deliverables */}
                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <p className="text-xs font-semibold text-foreground">Deliverables</p>
                              <span className="text-[10px] text-muted-foreground">Files/text the sponsor must submit when this item is in their agreement</span>
                            </div>
                            {delivs.length === 0 && (
                              <p className="text-xs text-muted-foreground italic">No deliverables yet. Add one below.</p>
                            )}
                            {delivs.map((d, dIdx) => (
                              <div key={d.id} className="flex items-center gap-2">
                                <Input value={d.name}
                                  onChange={e => update({ deliverables: delivs.map((x, j) => j === dIdx ? { ...x, name: e.target.value } : x) })}
                                  className="h-7 text-xs flex-1 bg-input border-border" placeholder="Deliverable name" />
                                <select value={d.inputType}
                                  onChange={e => update({ deliverables: delivs.map((x, j) => j === dIdx ? { ...x, inputType: e.target.value } : x) })}
                                  className="h-7 text-xs px-2 rounded-md border border-border bg-input focus:outline-none shrink-0 w-28">
                                  <option value="file_upload">File Upload</option>
                                  <option value="text">Text</option>
                                  <option value="link">Link</option>
                                  <option value="acknowledgment">Acknowledgment</option>
                                </select>
                                <Input value={d.specifications ?? ""}
                                  onChange={e => update({ deliverables: delivs.map((x, j) => j === dIdx ? { ...x, specifications: e.target.value } : x) })}
                                  className="h-7 text-xs w-44 bg-input border-border" placeholder="Specs (optional)" />
                                <button onClick={() => update({ deliverables: delivs.filter((_, j) => j !== dIdx) })}
                                  className="p-1 text-muted-foreground hover:text-destructive transition-colors shrink-0">
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() => update({ deliverables: [...delivs, { id: `d_${Date.now()}`, name: "", inputType: "file_upload" }] })}
                              className="flex items-center gap-1.5 text-xs text-primary hover:text-primary/80 transition-colors">
                              <Plus className="h-3 w-3" /> Add deliverable
                            </button>
                          </div>

                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Add new catalog item */}
          <Separator />
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground">Add New Item</p>
            <div className="flex items-center gap-2">
              <Input
                value={newCatalogLabel}
                onChange={e => setNewCatalogLabel(e.target.value)}
                placeholder="Item label (e.g. Keynote Sponsor)"
                className="h-8 text-sm flex-1 bg-input border-border"
                onKeyDown={e => {
                  if (e.key === "Enter" && newCatalogLabel.trim()) {
                    const id = `custom_${Date.now()}`;
                    const isTicketCat = newCatalogCategory === "Tickets";
                    setCatalogItems(ci => [...ci, { id, label: newCatalogLabel.trim(), category: newCatalogCategory, itemCategory: newCatalogItemCategory || newCatalogCategory.toLowerCase().replace(/[^a-z0-9]/g, '_'), hasQty: isTicketCat ? true : undefined, defaultQty: isTicketCat ? 1 : undefined, subTasks: [], deliverables: [] }]);
                    setNewCatalogLabel("");
                  }
                }}
              />
              <select
                value={newCatalogCategory}
                onChange={e => setNewCatalogCategory(e.target.value)}
                className="h-8 text-sm px-2 rounded-md border border-border bg-input focus:outline-none shrink-0">
                {CATALOG_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
              <Button size="sm" variant="outline" className="h-8 shrink-0" disabled={!newCatalogLabel.trim()}
                onClick={() => {
                  if (!newCatalogLabel.trim()) return;
                  const id = `custom_${Date.now()}`;
                  const isTicketCat = newCatalogCategory === "Tickets";
                  setCatalogItems(ci => [...ci, { id, label: newCatalogLabel.trim(), category: newCatalogCategory, itemCategory: newCatalogItemCategory || newCatalogCategory.toLowerCase().replace(/[^a-z0-9]/g, '_'), hasQty: isTicketCat ? true : undefined, defaultQty: isTicketCat ? 1 : undefined, subTasks: [], deliverables: [] }]);
                  setNewCatalogLabel("");
                }}>
                <Plus className="h-3.5 w-3.5" /> Add
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={updateMutation.isPending} className="gap-2">
          {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Save Settings
        </Button>
      </div>

      {/* Anchor dialog */}
      <Dialog open={anchorOpen} onOpenChange={setAnchorOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader><DialogTitle>{anchorForm.id ? "Edit Anchor" : "Add Anchor"}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Anchor Name *</Label>
              <Input value={anchorForm.name} onChange={(e) => setAnchorForm(f => ({ ...f, name: e.target.value }))} placeholder="Load-In Day 1" className="bg-input border-border" />
            </div>
            <div className="space-y-1.5">
              <Label>Calendar Date *</Label>
              <Input type="date" value={anchorForm.calendarDate} onChange={(e) => setAnchorForm(f => ({ ...f, calendarDate: e.target.value }))} className="bg-input border-border" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Input value={anchorForm.description} onChange={(e) => setAnchorForm(f => ({ ...f, description: e.target.value }))} placeholder="Mon Sept 28 — Load-in begins" className="bg-input border-border" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAnchorOpen(false)}>Cancel</Button>
            <Button
              disabled={!anchorForm.name.trim() || !anchorForm.calendarDate || upsertAnchorMutation.isPending}
              onClick={() => upsertAnchorMutation.mutate({
                id: anchorForm.id,
                eventSettingsId: eventData!.id,
                name: anchorForm.name.trim(),
                calendarDate: anchorForm.calendarDate,
                description: anchorForm.description.trim() || undefined,
              })}
            >
              {upsertAnchorMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
