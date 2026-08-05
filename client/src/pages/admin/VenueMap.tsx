import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import {
  Loader2, Building2, Copy, X, Edit2, Plus, Trash2, ImagePlus,
  Grid3X3, List, AlertCircle, MapPin, RotateCw, Move, Square, MousePointer,
  ZoomIn, ZoomOut, Maximize2, StickyNote, Clock, CheckSquare
} from "lucide-react";
import { Textarea } from "@/components/ui/textarea";
import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import { toast } from "sonner";

// ─── Types ────────────────────────────────────────────────────────────────────
type BoothCoords = { x: number; y: number; w: number; h: number; rotation?: number };
type Booth = {
  id: number;
  venueFloorId: number | null;
  boothNumber: string;
  label?: string | null;
  sponsorCompanyId?: number | null;
  coordinates?: BoothCoords | null;
  status?: "pending" | "confirmed" | null;
  adminNotes?: string | null;
};
type Floor = {
  id: number;
  floorNumber: number;
  name: string;
  description?: string | null;
  imageUrl?: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
};

const SPONSOR_COLORS = [
  "#6366f1","#8b5cf6","#ec4899","#f59e0b","#10b981",
  "#3b82f6","#ef4444","#14b8a6","#f97316","#84cc16",
];
function getSponsorColor(id: number) { return SPONSOR_COLORS[id % SPONSOR_COLORS.length]; }

// ─── Add/Edit Floor Dialog ────────────────────────────────────────────────────
function FloorDialog({ open, onClose, floor }: {
  open: boolean;
  onClose: () => void;
  floor?: { id: number; floorNumber: number; name: string; description?: string | null };
}) {
  const utils = trpc.useUtils();
  const [floorNumber, setFloorNumber] = useState(floor?.floorNumber?.toString() ?? "");
  const [name, setName] = useState(floor?.name ?? "");
  const [description, setDescription] = useState(floor?.description ?? "");

  useEffect(() => {
    if (open) {
      setFloorNumber(floor?.floorNumber?.toString() ?? "");
      setName(floor?.name ?? "");
      setDescription(floor?.description ?? "");
    }
  }, [open, floor]);

  const upsert = trpc.venue.upsertFloor.useMutation({
    onSuccess: () => {
      utils.venue.listFloors.invalidate();
      utils.venue.getAllBooths.invalidate();
      toast.success(floor ? "Floor updated" : "Floor added");
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-sm">
        <DialogHeader><DialogTitle>{floor ? "Edit Floor" : "Add Floor"}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Floor Number *</Label>
            <Input type="number" value={floorNumber} onChange={e => setFloorNumber(e.target.value)} placeholder="e.g. 1, 3, 4" className="bg-input border-border" />
          </div>
          <div className="space-y-1.5">
            <Label>Floor Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Main Hall" className="bg-input border-border" />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input value={description} onChange={e => setDescription(e.target.value)} placeholder="Optional notes" className="bg-input border-border" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={upsert.isPending} onClick={() => {
            if (!floorNumber || !name.trim()) { toast.error("Floor number and name are required"); return; }
            upsert.mutate({ id: floor?.id, floorNumber: Number(floorNumber), name: name.trim(), description: description.trim() || undefined });
          }}>
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Add/Edit Booth Dialog ────────────────────────────────────────────────────
function BoothDialog({ open, onClose, floorId, booth, sponsors }: {
  open: boolean;
  onClose: () => void;
  floorId: number;
  booth?: Booth;
  sponsors: { id: number; displayName?: string | null; legalName: string }[];
}) {
  const utils = trpc.useUtils();
    const [boothNumber, setBoothNumber] = useState(booth?.boothNumber ?? "");
  const [label, setLabel] = useState(booth?.label ?? "");
  const [sponsorId, setSponsorId] = useState<string>(booth?.sponsorCompanyId ? String(booth.sponsorCompanyId) : "__unassigned__");
  const [status, setStatus] = useState<string>(booth?.status ?? "confirmed");
  const [adminNotes, setAdminNotes] = useState(booth?.adminNotes ?? "");
  useEffect(() => {
    if (open) {
      setBoothNumber(booth?.boothNumber ?? "");
      setLabel(booth?.label ?? "");
      setSponsorId(booth?.sponsorCompanyId ? String(booth.sponsorCompanyId) : "__unassigned__");
      setStatus(booth?.status ?? "confirmed");
      setAdminNotes(booth?.adminNotes ?? "");
    }
  }, [open, booth]);

  const upsert = trpc.venue.upsertBooth.useMutation({
    onSuccess: () => {
      utils.venue.getAllBooths.invalidate();
      toast.success(booth ? "Booth updated" : "Booth added");
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-sm">
        <DialogHeader><DialogTitle>{booth ? "Edit Booth" : "Add Booth"}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Booth Number / ID *</Label>
            <Input value={boothNumber} onChange={e => setBoothNumber(e.target.value)} placeholder="e.g. 1-5, A3, Booth 7" className="bg-input border-border" />
          </div>
          <div className="space-y-1.5">
            <Label>Label (optional)</Label>
            <Input value={label} onChange={e => setLabel(e.target.value)} placeholder="e.g. Corner booth, Premium" className="bg-input border-border" />
          </div>
          <div className="space-y-1.5">
            <Label>Assign Sponsor</Label>
            <Select value={sponsorId} onValueChange={setSponsorId}>
              <SelectTrigger className="bg-input border-border"><SelectValue placeholder="Unassigned" /></SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="__unassigned__">— Unassigned —</SelectItem>
                {sponsors.map(s => (
                  <SelectItem key={s.id} value={String(s.id)}>{s.displayName || s.legalName}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Booth Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="bg-input border-border"><SelectValue /></SelectTrigger>
              <SelectContent className="bg-popover border-border">
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="pending">⏳ Pending (shown in amber)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Admin Notes <span className="text-muted-foreground text-xs font-normal">(internal only)</span></Label>
            <Textarea value={adminNotes} onChange={e => setAdminNotes(e.target.value)} placeholder="Internal notes about this booth (not visible to sponsors)..." className="bg-input border-border text-sm min-h-[80px]" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={upsert.isPending} onClick={() => {
            if (!boothNumber.trim()) { toast.error("Booth number is required"); return; }
            upsert.mutate({
              id: booth?.id,
              venueFloorId: floorId,
              boothNumber: boothNumber.trim(),
              label: label.trim() || undefined,
              sponsorCompanyId: sponsorId === "__unassigned__" ? null : Number(sponsorId),
              coordinates: booth?.coordinates ?? undefined,
              status: (status as "pending" | "confirmed") || "confirmed",
              adminNotes: adminNotes.trim() || undefined,
            });
          }}>
            {upsert.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Bulk Add Dialog ──────────────────────────────────────────────────────────
function BulkAddDialog({ open, onClose, floorId }: { open: boolean; onClose: () => void; floorId: number }) {
  const utils = trpc.useUtils();
  const [prefix, setPrefix] = useState("");
  const [start, setStart] = useState("1");
  const [end, setEnd] = useState("10");
  const [adding, setAdding] = useState(false);
  const upsert = trpc.venue.upsertBooth.useMutation();

  const preview = useMemo(() => {
    const s = Number(start), e = Number(end);
    if (isNaN(s) || isNaN(e) || s > e) return [];
    const items: string[] = [];
    for (let i = s; i <= Math.min(e, s + 4); i++) items.push(prefix ? `${prefix}-${i}` : String(i));
    if (e - s + 1 > 5) items.push(`…${e - s + 1 - 5} more`);
    return items;
  }, [prefix, start, end]);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="bg-card border-border max-w-sm">
        <DialogHeader><DialogTitle>Bulk Add Booths</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-1.5">
            <Label>Prefix (optional)</Label>
            <Input value={prefix} onChange={e => setPrefix(e.target.value)} placeholder="e.g. 1 → produces 1-1, 1-2…" className="bg-input border-border" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Start #</Label><Input type="number" value={start} onChange={e => setStart(e.target.value)} className="bg-input border-border" /></div>
            <div className="space-y-1.5"><Label>End #</Label><Input type="number" value={end} onChange={e => setEnd(e.target.value)} className="bg-input border-border" /></div>
          </div>
          {preview.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {preview.map((p, i) => <span key={i} className="text-xs bg-muted/30 border border-border/50 px-2 py-0.5 rounded text-muted-foreground">{p}</span>)}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={adding} onClick={async () => {
            const s = Number(start), e = Number(end);
            if (isNaN(s) || isNaN(e) || s > e) { toast.error("Invalid range"); return; }
            setAdding(true);
            try {
              for (let i = s; i <= e; i++) {
                await upsert.mutateAsync({ venueFloorId: floorId, boothNumber: prefix ? `${prefix}-${i}` : String(i) });
              }
              utils.venue.getAllBooths.invalidate();
              toast.success(`Added ${e - s + 1} booths`);
              onClose();
            } catch (err: any) { toast.error(err.message); }
            finally { setAdding(false); }
          }}>
            {adding ? <Loader2 className="h-4 w-4 animate-spin" /> : `Add ${Math.max(0, Number(end) - Number(start) + 1)} Booths`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Interactive Floor Plan Map ───────────────────────────────────────────────
type MapTool = "select" | "draw";

function FloorPlanMap({ floor, booths, sponsors, onBoothUpdate, selectedBoothId: externalSelectedId, onSelectBooth, onDeleteBooth, onUnplaceBooth, readOnly }: {
  floor: Floor;
  booths: Booth[];
  sponsors: { id: number; displayName?: string | null; legalName: string }[];
  onBoothUpdate: (id: number, coords: BoothCoords) => void;
  selectedBoothId?: number | null;
  onSelectBooth?: (id: number | null) => void;
  onDeleteBooth?: (booth: Booth) => void;
  onUnplaceBooth?: (booth: Booth) => void;
  readOnly?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [tool, setTool] = useState<MapTool>("select");
  const [internalSelectedId, setInternalSelectedId] = useState<number | null>(null);
  const selectedBoothId = externalSelectedId !== undefined ? externalSelectedId : internalSelectedId;
  function setSelectedBoothId(id: number | null) {
    setInternalSelectedId(id);
    onSelectBooth?.(id);
  }
  // ── Zoom / Pan state (translate+scale, origin top-left) ──────────────────────────────
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef<{ mouseX: number; mouseY: number; panX: number; panY: number } | null>(null);
  // zoomRef / panRef keep latest values accessible inside the imperative wheel handler
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { panRef.current = pan; }, [pan]);

  function clampPan(z: number, px: number, py: number) {
    if (z <= 1) return { x: 0, y: 0 };
    const container = containerRef.current;
    if (!container) return { x: px, y: py };
    const cw = container.clientWidth;
    const ch = container.clientHeight;
    // origin 0,0: content occupies [panX, panX + cw*z]. Keep it filling the viewport.
    const minX = cw * (1 - z);
    const minY = ch * (1 - z);
    return { x: Math.max(minX, Math.min(0, px)), y: Math.max(minY, Math.min(0, py)) };
  }

  // Attach wheel listener imperatively so we can pass { passive: false }
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const prevZ = zoomRef.current;
      const prevP = panRef.current;
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      const nz = Math.max(1, Math.min(5, prevZ * factor));
      const newPanX = mx - (mx - prevP.x) * (nz / prevZ);
      const newPanY = my - (my - prevP.y) * (nz / prevZ);
      const clamped = clampPan(nz, newPanX, newPanY);
      zoomRef.current = nz;
      panRef.current = clamped;
      setZoom(nz);
      setPan(clamped);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleZoomIn() {
    const el = containerRef.current;
    if (!el) return;
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    setZoom(prevZ => {
      const nz = Math.min(5, prevZ * 1.4);
      setPan(prevP => clampPan(nz, cx - (cx - prevP.x) * (nz / prevZ), cy - (cy - prevP.y) * (nz / prevZ)));
      return nz;
    });
  }
  function handleZoomOut() {
    const el = containerRef.current;
    if (!el) return;
    const cx = el.clientWidth / 2;
    const cy = el.clientHeight / 2;
    setZoom(prevZ => {
      const nz = Math.max(1, prevZ / 1.4);
      setPan(prevP => clampPan(nz, cx - (cx - prevP.x) * (nz / prevZ), cy - (cy - prevP.y) * (nz / prevZ)));
      return nz;
    });
  }
  function handleZoomReset() { setZoom(1); setPan({ x: 0, y: 0 }); }
  const [drawState, setDrawState] = useState<{ startX: number; startY: number; curX: number; curY: number } | null>(null);
  const [dragState, setDragState] = useState<{ boothId: number; startMouseX: number; startMouseY: number; origX: number; origY: number } | null>(null);
  const [resizeState, setResizeState] = useState<{ boothId: number; handle: string; startMouseX: number; startMouseY: number; orig: BoothCoords } | null>(null);
  const [rotateState, setRotateState] = useState<{ boothId: number; centerX: number; centerY: number; startAngle: number; origRotation: number } | null>(null);
  const [pendingDraw, setPendingDraw] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [assignBoothNum, setAssignBoothNum] = useState("__none__");
  const [localCoords, setLocalCoords] = useState<Record<number, BoothCoords>>({});

  const iw = floor.imageWidth ?? 1000;
  const ih = floor.imageHeight ?? 600;

  // Merge server coords with local optimistic updates
  const getCoords = useCallback((booth: Booth): BoothCoords | null => {
    if (localCoords[booth.id]) return localCoords[booth.id];
    return booth.coordinates ?? null;
  }, [localCoords]);

  function pctToImg(pctX: number, pctY: number) {
    return { x: (pctX / 100) * iw, y: (pctY / 100) * ih };
  }
  function imgToPct(imgX: number, imgY: number) {
    return { xPct: (imgX / iw) * 100, yPct: (imgY / ih) * 100 };
  }
  function getMousePct(e: React.MouseEvent) {
    const rect = containerRef.current!.getBoundingClientRect();
    return {
      xPct: Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100)),
      yPct: Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100)),
    };
  }

  function handleMouseDown(e: React.MouseEvent) {
    if (tool === "draw") {
      const { xPct, yPct } = getMousePct(e);
      const { x, y } = pctToImg(xPct, yPct);
      setDrawState({ startX: x, startY: y, curX: x, curY: y });
      e.preventDefault();
    }
  }

  function handleMouseMove(e: React.MouseEvent) {
    if (drawState) {
      const { xPct, yPct } = getMousePct(e);
      const { x, y } = pctToImg(xPct, yPct);
      setDrawState(s => s ? { ...s, curX: x, curY: y } : null);
    } else if (dragState) {
      const { xPct, yPct } = getMousePct(e);
      const { x: mx, y: my } = pctToImg(xPct, yPct);
      const dx = mx - pctToImg(dragState.startMouseX, dragState.startMouseY).x;
      const dy = my - pctToImg(dragState.startMouseX, dragState.startMouseY).y;
      const booth = booths.find(b => b.id === dragState.boothId);
      if (!booth) return;
      const orig = getCoords(booth);
      if (!orig) return;
      setLocalCoords(lc => ({
        ...lc,
        [dragState.boothId]: {
          ...orig,
          x: Math.max(0, dragState.origX + dx),
          y: Math.max(0, dragState.origY + dy),
        },
      }));
    } else if (resizeState) {
      const { xPct, yPct } = getMousePct(e);
      const { x: mx, y: my } = pctToImg(xPct, yPct);
      const { x: sx, y: sy } = pctToImg(resizeState.startMouseX, resizeState.startMouseY);
      const dx = mx - sx;
      const dy = my - sy;
      const o = resizeState.orig;
      let nx = o.x, ny = o.y, nw = o.w, nh = o.h;
      if (resizeState.handle.includes("e")) nw = Math.max(20, o.w + dx);
      if (resizeState.handle.includes("s")) nh = Math.max(20, o.h + dy);
      if (resizeState.handle.includes("w")) { nx = o.x + dx; nw = Math.max(20, o.w - dx); }
      if (resizeState.handle.includes("n")) { ny = o.y + dy; nh = Math.max(20, o.h - dy); }
      setLocalCoords(lc => ({
        ...lc,
        [resizeState.boothId]: { ...o, x: nx, y: ny, w: nw, h: nh },
      }));
    } else if (rotateState) {
      const { xPct, yPct } = getMousePct(e);
      const { x: mx, y: my } = pctToImg(xPct, yPct);
      const angle = Math.atan2(my - rotateState.centerY, mx - rotateState.centerX) * (180 / Math.PI);
      const delta = angle - rotateState.startAngle;
      const booth = booths.find(b => b.id === rotateState.boothId);
      if (!booth) return;
      const orig = getCoords(booth);
      if (!orig) return;
      setLocalCoords(lc => ({
        ...lc,
        [rotateState.boothId]: { ...orig, rotation: (rotateState.origRotation + delta + 360) % 360 },
      }));
    }
  }

  function handleMouseUp(e: React.MouseEvent) {
    if (drawState) {
      const x = Math.min(drawState.startX, drawState.curX);
      const y = Math.min(drawState.startY, drawState.curY);
      const w = Math.abs(drawState.curX - drawState.startX);
      const h = Math.abs(drawState.curY - drawState.startY);
      setDrawState(null);
      if (w > 15 && h > 15) {
        setPendingDraw({ x, y, w, h });
        setAssignBoothNum("__none__");
      }
    } else if (dragState) {
      const booth = booths.find(b => b.id === dragState.boothId);
      if (booth) {
        const c = localCoords[dragState.boothId] ?? getCoords(booth);
        if (c) onBoothUpdate(dragState.boothId, c);
      }
      setDragState(null);
    } else if (resizeState) {
      const booth = booths.find(b => b.id === resizeState.boothId);
      if (booth) {
        const c = localCoords[resizeState.boothId] ?? getCoords(booth);
        if (c) onBoothUpdate(resizeState.boothId, c);
      }
      setResizeState(null);
    } else if (rotateState) {
      const booth = booths.find(b => b.id === rotateState.boothId);
      if (booth) {
        const c = localCoords[rotateState.boothId] ?? getCoords(booth);
        if (c) onBoothUpdate(rotateState.boothId, c);
      }
      setRotateState(null);
    }
  }

  const selectedBooth = booths.find(b => b.id === selectedBoothId);
  const unplacedBooths = booths.filter(b => !getCoords(b));

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center border border-border rounded-md overflow-hidden">
          <button
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${tool === "select" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => { setTool("select"); setPendingDraw(null); }}
          >
            <MousePointer className="h-3.5 w-3.5" /> Select
          </button>
          <button
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium transition-colors ${tool === "draw" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => { setTool("draw"); setSelectedBoothId(null); }}
          >
            <Square className="h-3.5 w-3.5" /> Draw Booth
          </button>
        </div>
        {tool === "draw" && (
          <p className="text-xs text-amber-500 font-medium">Click and drag on the floor plan to draw a booth box</p>
        )}
        {tool === "select" && selectedBooth && (
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-xs text-muted-foreground">
              Selected: <span className="font-semibold text-foreground">{selectedBooth.boothNumber}</span>
              {selectedBooth.label && ` — ${selectedBooth.label}`}
              {" · Drag to move · Drag handles to resize · Drag ⟳ to rotate"}
            </p>
            {!readOnly && onUnplaceBooth && selectedBooth.coordinates && (
              <button
                className="flex items-center gap-1 px-2 py-1 text-xs border border-border rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
                onClick={() => { onUnplaceBooth(selectedBooth); setSelectedBoothId(null); }}
                title="Remove from map (keeps booth record)"
              >
                <X className="h-3 w-3" /> Unplace
              </button>
            )}
            {!readOnly && onDeleteBooth && (
              <button
                className="flex items-center gap-1 px-2 py-1 text-xs border border-destructive/40 rounded hover:bg-destructive/10 transition-colors text-destructive"
                onClick={() => { onDeleteBooth(selectedBooth); setSelectedBoothId(null); }}
                title="Permanently delete this booth"
              >
                <Trash2 className="h-3 w-3" /> Delete Booth
              </button>
            )}
          </div>
        )}
      </div>

      {/* Map canvas */}
      <div
        ref={containerRef}
        className={`relative w-full rounded-lg overflow-hidden border select-none ${
          tool === "draw" ? "border-amber-500/50 cursor-crosshair" : isPanning ? "border-border/50 cursor-grabbing" : zoom > 1 ? "border-border/50 cursor-grab" : "border-border/50 cursor-default"
        }`}
        onMouseDown={e => {
          // Middle-click or space+drag to pan
          if (e.button === 1 || (zoom > 1 && tool === "select" && !dragState && !resizeState && !rotateState)) {
            // Only start pan if not clicking on a booth
            const target = e.target as HTMLElement;
            const isBoothEl = target.closest('[data-booth-id]');
            if (!isBoothEl || e.button === 1) {
              e.preventDefault();
              setIsPanning(true);
              panStartRef.current = { mouseX: e.clientX, mouseY: e.clientY, panX: pan.x, panY: pan.y };
              return;
            }
          }
          handleMouseDown(e);
        }}
        onMouseMove={e => {
          if (isPanning && panStartRef.current) {
            const dx = e.clientX - panStartRef.current.mouseX;
            const dy = e.clientY - panStartRef.current.mouseY;
            setPan(clampPan(zoom, panStartRef.current.panX + dx, panStartRef.current.panY + dy));
            return;
          }
          handleMouseMove(e);
        }}
        onMouseUp={e => {
          if (isPanning) { setIsPanning(false); panStartRef.current = null; return; }
          handleMouseUp(e);
        }}
        onMouseLeave={e => {
          if (isPanning) { setIsPanning(false); panStartRef.current = null; return; }
          handleMouseUp(e);
        }}
      >
        {/* Zoom controls overlay */}
        <div className="absolute top-2 right-2 z-30 flex flex-col gap-1">
          <button onClick={handleZoomIn} className="flex items-center justify-center h-7 w-7 bg-white/90 border border-border rounded shadow-sm hover:bg-white transition-colors" title="Zoom in">
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button onClick={handleZoomOut} className="flex items-center justify-center h-7 w-7 bg-white/90 border border-border rounded shadow-sm hover:bg-white transition-colors" title="Zoom out">
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button onClick={handleZoomReset} className="flex items-center justify-center h-7 w-7 bg-white/90 border border-border rounded shadow-sm hover:bg-white transition-colors" title="Reset zoom">
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          {zoom > 1 && (
            <div className="flex items-center justify-center h-6 w-7 bg-black/60 text-white text-[10px] font-bold rounded">{Math.round(zoom * 100)}%</div>
          )}
        </div>
        {/* Zoomable/pannable inner container */}
        <div style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: "0 0", transition: isPanning ? "none" : "transform 0.08s ease-out", willChange: "transform" }}>
        <img src={floor.imageUrl!} alt={`${floor.name} plan`} className="w-full h-auto block pointer-events-none" draggable={false} />

        {/* Placed booths */}
        {booths.map(booth => {
          const coords = getCoords(booth);
          if (!coords) return null;
          const sponsor = booth.sponsorCompanyId ? sponsors.find(s => s.id === booth.sponsorCompanyId) : null;
          const color = sponsor ? getSponsorColor(sponsor.id) : "#6b7280";
          const isSelected = selectedBoothId === booth.id;
          const leftPct = (coords.x / iw) * 100;
          const topPct = (coords.y / ih) * 100;
          const widthPct = (coords.w / iw) * 100;
          const heightPct = (coords.h / ih) * 100;
          const rotation = coords.rotation ?? 0;

          return (
            <div
              key={booth.id}
              className="absolute"
              style={{
                left: `${leftPct}%`,
                top: `${topPct}%`,
                width: `${widthPct}%`,
                height: `${heightPct}%`,
                transform: `rotate(${rotation}deg)`,
                transformOrigin: "center center",
              }}
            >
              {/* Main box */}
              <div
                className="absolute inset-0 flex items-center justify-center rounded text-xs font-bold shadow-md"
                style={{
                  backgroundColor: booth.status === "pending" ? "#f59e0bcc" : (color + "cc"),
                  border: `2px solid ${isSelected ? "#fff" : (booth.status === "pending" ? "#d97706" : color)}`,
                  boxShadow: isSelected ? `0 0 0 2px ${booth.status === "pending" ? "#d97706" : color}` : undefined,
                  color: "#fff",
                  cursor: tool === "select" ? "move" : "crosshair",
                  containerType: "size",
                }}
                onClick={tool === "select" ? (e) => { e.stopPropagation(); setSelectedBoothId(booth.id === selectedBoothId ? null : booth.id); } : undefined}
                onMouseDown={tool === "select" ? (e) => {
                  e.stopPropagation();
                  setSelectedBoothId(booth.id);
                  const { xPct, yPct } = getMousePct(e);
                  setDragState({ boothId: booth.id, startMouseX: xPct, startMouseY: yPct, origX: coords.x, origY: coords.y });
                } : undefined}
                title={`${booth.boothNumber}${sponsor ? ` — ${sponsor.displayName || sponsor.legalName}` : ""}`}
              >
                <div className="flex flex-col items-center justify-center w-full h-full overflow-hidden px-1 py-0.5 pointer-events-none" style={{ containerType: 'size' }}>
                  <span className="font-bold text-center leading-tight" style={{ fontSize: "clamp(7px, 2cqw, 13px)", wordBreak: "break-word", overflowWrap: "anywhere", maxWidth: "100%", lineHeight: 1.1 }}>{booth.boothNumber}</span>
                  {sponsor && (
                    <span className="text-center leading-tight opacity-90 mt-0.5" style={{ fontSize: "clamp(5px, 1.5cqw, 10px)", wordBreak: "break-word", overflowWrap: "anywhere", maxWidth: "100%", lineHeight: 1.1, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{sponsor.displayName || sponsor.legalName}</span>
                  )}
                  {booth.status === "pending" && (
                    <span className="leading-none mt-0.5 opacity-75" style={{ fontSize: "clamp(5px, 1.2cqw, 9px)" }}>⏳</span>
                  )}
                </div>
              </div>

              {/* Resize handles (only when selected) */}
              {isSelected && tool === "select" && (
                <>
                  {[
                    { handle: "nw", style: { top: "-4px", left: "-4px", cursor: "nw-resize" } },
                    { handle: "n",  style: { top: "-4px", left: "calc(50% - 4px)", cursor: "n-resize" } },
                    { handle: "ne", style: { top: "-4px", right: "-4px", cursor: "ne-resize" } },
                    { handle: "e",  style: { top: "calc(50% - 4px)", right: "-4px", cursor: "e-resize" } },
                    { handle: "se", style: { bottom: "-4px", right: "-4px", cursor: "se-resize" } },
                    { handle: "s",  style: { bottom: "-4px", left: "calc(50% - 4px)", cursor: "s-resize" } },
                    { handle: "sw", style: { bottom: "-4px", left: "-4px", cursor: "sw-resize" } },
                    { handle: "w",  style: { top: "calc(50% - 4px)", left: "-4px", cursor: "w-resize" } },
                  ].map(({ handle, style }) => (
                    <div
                      key={handle}
                      className="absolute h-2.5 w-2.5 bg-white border-2 border-primary rounded-sm z-10"
                      style={{ ...style, position: "absolute" } as any}
                      onMouseDown={e => {
                        e.stopPropagation();
                        const { xPct, yPct } = getMousePct(e);
                        setResizeState({ boothId: booth.id, handle, startMouseX: xPct, startMouseY: yPct, orig: { ...coords } });
                      }}
                    />
                  ))}
                  {/* Rotation handle */}
                  <div
                    className="absolute flex items-center justify-center h-5 w-5 bg-white border-2 border-primary rounded-full z-10 cursor-grab"
                    style={{ top: "-20px", left: "calc(50% - 10px)" }}
                    title="Drag to rotate"
                    onMouseDown={e => {
                      e.stopPropagation();
                      const { xPct, yPct } = getMousePct(e);
                      const { x: mx, y: my } = pctToImg(xPct, yPct);
                      const cx = coords.x + coords.w / 2;
                      const cy = coords.y + coords.h / 2;
                      const startAngle = Math.atan2(my - cy, mx - cx) * (180 / Math.PI);
                      setRotateState({ boothId: booth.id, centerX: cx, centerY: cy, startAngle, origRotation: coords.rotation ?? 0 });
                    }}
                  >
                    <RotateCw className="h-3 w-3 text-primary" />
                  </div>
                </>
              )}
            </div>
          );
        })}

        </div>{/* end zoomable inner */}
        {/* Draw preview */}
        {drawState && (() => {
          const x = Math.min(drawState.startX, drawState.curX);
          const y = Math.min(drawState.startY, drawState.curY);
          const w = Math.abs(drawState.curX - drawState.startX);
          const h = Math.abs(drawState.curY - drawState.startY);
          return (
            <div
              className="absolute border-2 border-dashed border-primary bg-primary/10 pointer-events-none"
              style={{
                left: `${(x / iw) * 100}%`,
                top: `${(y / ih) * 100}%`,
                width: `${(w / iw) * 100}%`,
                height: `${(h / ih) * 100}%`,
              }}
            />
          );
        })()}

        {/* Pending draw assignment popup */}
        {pendingDraw && (
          <div
            className="absolute z-20 flex flex-col gap-2 p-3 rounded-lg bg-card border border-primary shadow-xl"
            style={{
              left: `${Math.min((pendingDraw.x / iw) * 100, 65)}%`,
              top: `${Math.min((pendingDraw.y / ih) * 100, 65)}%`,
              minWidth: 180,
            }}
            onMouseDown={e => e.stopPropagation()}
          >
            <p className="text-xs font-semibold text-primary">Assign booth to this box</p>
            <select
              className="text-xs bg-input border border-border rounded px-2 py-1.5 text-foreground"
              value={assignBoothNum}
              onChange={e => setAssignBoothNum(e.target.value)}
            >
              <option value="__none__">Select booth number…</option>
              {unplacedBooths.map(b => (
                <option key={b.id} value={String(b.id)}>{b.boothNumber}{b.label ? ` (${b.label})` : ""}</option>
              ))}
              {unplacedBooths.length === 0 && <option disabled value="">All booths placed</option>}
            </select>
            <div className="flex gap-1.5">
              <button
                className="flex-1 text-xs px-2 py-1.5 rounded bg-primary text-primary-foreground font-medium disabled:opacity-50"
                disabled={assignBoothNum === "__none__"}
                onClick={() => {
                  if (assignBoothNum === "__none__") return;
                  const boothId = Number(assignBoothNum);
                  onBoothUpdate(boothId, { ...pendingDraw, rotation: 0 });
                  setLocalCoords(lc => ({ ...lc, [boothId]: { ...pendingDraw, rotation: 0 } }));
                  setPendingDraw(null);
                  setTool("select");
                  setSelectedBoothId(boothId);
                }}
              >
                Place
              </button>
              <button
                className="text-xs px-2 py-1.5 rounded border border-border text-muted-foreground hover:text-foreground"
                onClick={() => setPendingDraw(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Unplaced booths */}
      {unplacedBooths.length > 0 && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground font-medium">Not yet placed:</span>
          {unplacedBooths.map(b => (
            <span key={b.id} className="text-xs bg-muted/30 border border-border/50 px-2 py-0.5 rounded text-muted-foreground">{b.boothNumber}</span>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function AdminVenueMap() {
  const utils = trpc.useUtils();
  const { data: floors, isLoading: floorsLoading } = trpc.venue.listFloors.useQuery();
  const { data: allBooths } = trpc.venue.getAllBooths.useQuery();
  const { data: sponsors } = trpc.sponsor.list.useQuery({ includeInactive: false });
  const { data: eventData } = trpc.event.getSettings.useQuery();

  const [selectedFloorId, setSelectedFloorId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<"map" | "grid" | "list">("map");
  const [floorDialogOpen, setFloorDialogOpen] = useState(false);
  const [editFloor, setEditFloor] = useState<any>(null);
  const [boothDialogOpen, setBoothDialogOpen] = useState(false);
  const [editBooth, setEditBooth] = useState<Booth | null>(null);
  const [bulkAddOpen, setBulkAddOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  const [cloneEventName, setCloneEventName] = useState("");
  const [cloneSponsors, setCloneSponsors] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadingFloorId, setUploadingFloorId] = useState<number | null>(null);
  // Ref to avoid stale closure in handleFileUpload — state update may not flush before onChange fires
  const uploadingFloorIdRef = useRef<number | null>(null);
  // Shared selection state for list↔map sync
  const [sharedSelectedBoothId, setSharedSelectedBoothId] = useState<number | null>(null);
  // Multi-select for bulk sponsor assignment
  const [multiSelectMode, setMultiSelectMode] = useState(false);
  const [multiSelectedIds, setMultiSelectedIds] = useState<number[]>([]);
  const [bulkAssignOpen, setBulkAssignOpen] = useState(false);
  const [bulkAssignSponsorId, setBulkAssignSponsorId] = useState<string>("none");

  const upsertBooth = trpc.venue.upsertBooth.useMutation({
    onSuccess: () => utils.venue.getAllBooths.invalidate(),
    onError: (e: any) => toast.error(e.message),
  });
  const assignBooth = trpc.venue.assignBooth.useMutation({
    onSuccess: () => utils.venue.getAllBooths.invalidate(),
    onError: (e: any) => toast.error(e.message),
  });
  const deleteBooth = trpc.venue.deleteBooth.useMutation({
    onSuccess: () => { utils.venue.getAllBooths.invalidate(); toast.success("Booth removed"); },
    onError: (e: any) => toast.error(e.message),
  });
  const clearBoothCoords = trpc.venue.clearBoothCoordinates.useMutation({
    onSuccess: () => { utils.venue.getAllBooths.invalidate(); toast.success("Booth removed from map"); },
    onError: (e: any) => toast.error(e.message),
  });
  const deleteFloor = trpc.venue.deleteFloor.useMutation({
    onSuccess: () => { utils.venue.listFloors.invalidate(); utils.venue.getAllBooths.invalidate(); setSelectedFloorId(null); toast.success("Floor removed"); },
    onError: (e: any) => toast.error(e.message),
  });
  const uploadFloorPlan = trpc.venue.uploadFloorPlan.useMutation({
    onSuccess: () => { utils.venue.listFloors.invalidate(); toast.success("Floor plan uploaded"); },
    onError: (e: any) => toast.error(e.message),
  });
  const cloneEvent = trpc.admin.cloneEvent.useMutation({
    onSuccess: () => { toast.success("Event cloned!"); setCloneOpen(false); },
    onError: (e: any) => toast.error(e.message),
  });

  const activeFloor = useMemo(
    () => (floors ?? []).find(f => f.id === selectedFloorId) ?? floors?.[0] ?? null,
    [floors, selectedFloorId]
  );
  const activeFloorId = activeFloor?.id ?? null;

  const floorBooths = useMemo(
    () => (allBooths ?? [])
      .filter(b => b.venueFloorId === activeFloorId)
      .sort((a, b) => a.boothNumber.localeCompare(b.boothNumber, undefined, { numeric: true })),
    [allBooths, activeFloorId]
  );

  const sponsorMap = useMemo(
    () => Object.fromEntries((sponsors ?? []).map(s => [s.id, s])),
    [sponsors]
  );

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Use ref value (set synchronously) to avoid stale state closure
    const floorId = uploadingFloorIdRef.current ?? uploadingFloorId;
    if (!file || !floorId) { console.warn('[VenueMap] handleFileUpload: no floor id, aborting'); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const base64 = (reader.result as string).split(",")[1];
      const img = new Image();
      img.onload = () => {
        uploadFloorPlan.mutate({
          floorId: floorId,
          fileName: file.name,
          base64Data: base64,
          mimeType: file.type,
          width: img.naturalWidth,
          height: img.naturalHeight,
        });
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  function handleBoothUpdate(boothId: number, coords: BoothCoords) {
    const booth = (allBooths ?? []).find(b => b.id === boothId);
    if (!booth || !activeFloorId) return;
    upsertBooth.mutate({
      id: boothId,
      venueFloorId: activeFloorId,
      boothNumber: booth.boothNumber,
      label: booth.label ?? undefined,
      sponsorCompanyId: booth.sponsorCompanyId ?? null,
      coordinates: coords,
    });
  }

  if (floorsLoading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Venue Map</h1>
          <p className="text-sm text-muted-foreground">
            {(allBooths ?? []).filter(b => b.sponsorCompanyId).length}/{(allBooths ?? []).length} booths assigned
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => { setCloneEventName(eventData?.eventName ? `${eventData.eventName} (Clone)` : "VidSummit 2027"); setCloneOpen(true); }}>
            <Copy className="h-4 w-4 mr-2" /> Year-over-Year Clone
          </Button>
          <Button size="sm" onClick={() => { setEditFloor(null); setFloorDialogOpen(true); }}>
            <Plus className="h-4 w-4 mr-2" /> Add Floor
          </Button>
        </div>
      </div>

      {(floors ?? []).length === 0 ? (
        <div className="bg-card border border-border rounded-xl py-16 text-center">
          <Grid3X3 className="h-10 w-10 mx-auto mb-3 text-muted-foreground/20" />
          <p className="text-muted-foreground text-sm mb-4">No floors yet. Add a floor to get started.</p>
          <Button onClick={() => { setEditFloor(null); setFloorDialogOpen(true); }}><Plus className="h-4 w-4 mr-2" /> Add First Floor</Button>
        </div>
      ) : (
        <div className="flex gap-6">
          {/* Floor sidebar */}
          <div className="w-52 shrink-0 space-y-2">
            {(floors ?? []).map(floor => {
              const count = (allBooths ?? []).filter(b => b.venueFloorId === floor.id).length;
              const assigned = (allBooths ?? []).filter(b => b.venueFloorId === floor.id && b.sponsorCompanyId).length;
              const isActive = floor.id === activeFloorId;
              return (
                <div
                  key={floor.id}
                  className={`p-3 rounded-lg border cursor-pointer transition-colors ${isActive ? "bg-primary/10 border-primary/40 text-primary" : "bg-card border-border text-foreground hover:border-border/60"}`}
                  onClick={() => setSelectedFloorId(floor.id)}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium truncate">{floor.name}</p>
                    <div className="flex items-center gap-1 ml-1 shrink-0">
                      <button className="p-0.5 text-muted-foreground hover:text-foreground" onClick={e => { e.stopPropagation(); setEditFloor(floor); setFloorDialogOpen(true); }}>
                        <Edit2 className="h-3 w-3" />
                      </button>
                      <button className="p-0.5 text-muted-foreground hover:text-destructive" onClick={e => { e.stopPropagation(); if (confirm(`Delete floor "${floor.name}" and all its booths?`)) deleteFloor.mutate({ floorId: floor.id }); }}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{assigned}/{count} assigned</p>
                  {floor.imageUrl && <p className="text-[10px] text-emerald-600 mt-0.5">✓ Map uploaded</p>}
                </div>
              );
            })}
          </div>

          {/* Main content */}
          {activeFloor && (
            <div className="flex-1 min-w-0 space-y-4">
              {/* Floor header */}
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h2 className="text-base font-semibold text-foreground">{activeFloor.name}</h2>
                  <p className="text-xs text-muted-foreground">{floorBooths.length} booths · {floorBooths.filter(b => b.sponsorCompanyId).length} assigned · {floorBooths.filter(b => b.coordinates).length} placed on map</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {/* View mode toggle */}
                  <div className="flex items-center border border-border rounded-md overflow-hidden">
                    {activeFloor.imageUrl && (
                      <button className={`px-2.5 py-1.5 text-xs font-medium ${viewMode === "map" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`} onClick={() => setViewMode("map")}>
                        <MapPin className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button className={`px-2.5 py-1.5 ${viewMode === "grid" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`} onClick={() => setViewMode("grid")}><Grid3X3 className="h-3.5 w-3.5" /></button>
                    <button className={`px-2.5 py-1.5 ${viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`} onClick={() => setViewMode("list")}><List className="h-3.5 w-3.5" /></button>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => { uploadingFloorIdRef.current = activeFloor.id; setUploadingFloorId(activeFloor.id); fileInputRef.current?.click(); }} disabled={uploadFloorPlan.isPending}>
                    {uploadFloorPlan.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : <ImagePlus className="h-3.5 w-3.5 mr-1.5" />}
                    {activeFloor.imageUrl ? "Replace Map" : "Upload Map"}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setBulkAddOpen(true)}><Copy className="h-3.5 w-3.5 mr-1.5" /> Bulk Add</Button>
                  <Button
                    variant={multiSelectMode ? "default" : "outline"}
                    size="sm"
                    onClick={() => { setMultiSelectMode(m => !m); setMultiSelectedIds([]); }}
                  >
                    {multiSelectMode ? <X className="h-3.5 w-3.5 mr-1.5" /> : <Grid3X3 className="h-3.5 w-3.5 mr-1.5" />}
                    {multiSelectMode ? "Cancel Select" : "Multi-Select"}
                  </Button>
                  {multiSelectMode && multiSelectedIds.length > 0 && (
                    <Button size="sm" onClick={() => setBulkAssignOpen(true)}>
                      Assign {multiSelectedIds.length} Booth{multiSelectedIds.length > 1 ? "s" : ""}
                    </Button>
                  )}
                  <Button size="sm" onClick={() => { setEditBooth(null); setBoothDialogOpen(true); }}><Plus className="h-3.5 w-3.5 mr-1.5" /> Add Booth</Button>
                </div>
              </div>

              {/* Map view */}
              {viewMode === "map" && activeFloor.imageUrl && (
                <div className="bg-card border border-border rounded-xl p-4">
                  <FloorPlanMap
                    floor={activeFloor as Floor}
                    booths={floorBooths as Booth[]}
                    sponsors={sponsors ?? []}
                    onBoothUpdate={handleBoothUpdate}
                    selectedBoothId={sharedSelectedBoothId}
                    onSelectBooth={id => { setSharedSelectedBoothId(id); }}
                    onDeleteBooth={booth => { if (confirm(`Permanently delete booth ${booth.boothNumber}? This cannot be undone.`)) deleteBooth.mutate({ boothId: booth.id }); }}
                    onUnplaceBooth={booth => { clearBoothCoords.mutate({ boothId: booth.id }); }}
                  />
                </div>
              )}

              {/* No map uploaded yet */}
              {viewMode === "map" && !activeFloor.imageUrl && (
                <div className="bg-card border border-border rounded-xl py-12 text-center">
                  <ImagePlus className="h-8 w-8 mx-auto mb-2 text-muted-foreground/30" />
                  <p className="text-sm text-muted-foreground mb-3">No floor plan uploaded yet.</p>
                  <Button variant="outline" size="sm" onClick={() => { uploadingFloorIdRef.current = activeFloor.id; setUploadingFloorId(activeFloor.id); fileInputRef.current?.click(); }}>
                    <ImagePlus className="h-3.5 w-3.5 mr-1.5" /> Upload Floor Plan
                  </Button>
                </div>
              )}

              {/* Grid view */}
              {viewMode === "grid" && (
                <div className="bg-card border border-border rounded-xl p-4">
                  {multiSelectMode && (
                    <p className="text-xs text-amber-600 font-medium mb-3">Click booths to select them, then click "Assign N Booths" to assign all to one sponsor.</p>
                  )}
                  {floorBooths.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Building2 className="h-8 w-8 mx-auto mb-2 opacity-20" />
                      <p className="text-sm">No booths yet. Use "Add Booth" or "Bulk Add" to create them.</p>
                    </div>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {floorBooths.map(booth => {
                        const sponsor = booth.sponsorCompanyId ? sponsorMap[booth.sponsorCompanyId] : null;
                        const color = sponsor ? getSponsorColor(sponsor.id) : null;
                        const hasCoords = !!(booth as any).coordinates;
                        const isSharedSelected = sharedSelectedBoothId === booth.id;
                        const isMultiSelected = multiSelectedIds.includes(booth.id);
                        return (
                          <div
                            key={booth.id}
                            className={`group relative flex flex-col items-center justify-center p-2 rounded-lg border text-xs font-medium min-w-[72px] cursor-pointer transition-all ${
                              isMultiSelected ? "ring-2 ring-primary ring-offset-1" : isSharedSelected ? "ring-2 ring-amber-400 ring-offset-1" : ""
                            }`}
                            style={color
                              ? { backgroundColor: color + "20", borderColor: color + "60", color }
                              : { backgroundColor: "hsl(var(--muted) / 0.15)", borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }}
                            onClick={() => {
                              if (multiSelectMode) {
                                setMultiSelectedIds(ids => ids.includes(booth.id) ? ids.filter(id => id !== booth.id) : [...ids, booth.id]);
                              } else {
                                setSharedSelectedBoothId(booth.id === sharedSelectedBoothId ? null : booth.id);
                                setEditBooth(booth as Booth); setBoothDialogOpen(true);
                              }
                            }}
                          >
                            {isMultiSelected && <span className="absolute top-0.5 right-0.5 text-[9px] text-primary font-bold">✓</span>}
                            <span className="font-semibold">{booth.boothNumber}</span>
                            {sponsor
                              ? <span className="text-[10px] truncate max-w-[68px] opacity-80">{sponsor.displayName || sponsor.legalName}</span>
                              : <span className="text-[10px] opacity-40">Empty</span>}
                            {hasCoords && <span className="text-[9px] opacity-60 mt-0.5">📍 placed</span>}
                            {!multiSelectMode && (
                              <button
                                className="absolute -top-1.5 -right-1.5 hidden group-hover:flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-destructive-foreground"
                                onClick={e => { e.stopPropagation(); if (confirm(`Remove booth ${booth.boothNumber}?`)) deleteBooth.mutate({ boothId: booth.id }); }}
                              >
                                <X className="h-2.5 w-2.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* List view */}
              {viewMode === "list" && (
                <div className="bg-card border border-border rounded-xl p-4">
                  {multiSelectMode && (
                    <p className="text-xs text-amber-600 font-medium mb-3">Click booths to select them, then click "Assign N Booths" to assign all to one sponsor.</p>
                  )}
                  {floorBooths.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Building2 className="h-8 w-8 mx-auto mb-2 opacity-20" />
                      <p className="text-sm">No booths yet.</p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {floorBooths.map(booth => {
                        const sponsor = booth.sponsorCompanyId ? sponsorMap[booth.sponsorCompanyId] : null;
                        const color = sponsor ? getSponsorColor(sponsor.id) : null;
                        const hasCoords = !!(booth as any).coordinates;
                        const isSharedSelected = sharedSelectedBoothId === booth.id;
                        const isMultiSelected = multiSelectedIds.includes(booth.id);
                        return (
                          <div
                            key={booth.id}
                            className={`flex items-center gap-3 px-3 py-2 rounded-lg cursor-pointer group transition-colors ${
                              isMultiSelected ? "bg-primary/10 border border-primary/30" :
                              isSharedSelected ? "bg-amber-50 border border-amber-200" :
                              "hover:bg-muted/20 border border-transparent"
                            }`}
                            onClick={() => {
                              if (multiSelectMode) {
                                setMultiSelectedIds(ids => ids.includes(booth.id) ? ids.filter(id => id !== booth.id) : [...ids, booth.id]);
                              } else {
                                setSharedSelectedBoothId(booth.id === sharedSelectedBoothId ? null : booth.id);
                                setEditBooth(booth as Booth); setBoothDialogOpen(true);
                              }
                            }}
                          >
                            {multiSelectMode && (
                              <div className={`h-4 w-4 rounded border-2 flex items-center justify-center shrink-0 ${
                                isMultiSelected ? "bg-primary border-primary" : "border-muted-foreground/40"
                              }`}>
                                {isMultiSelected && <span className="text-[9px] text-white font-bold">✓</span>}
                              </div>
                            )}
                            <div className="h-6 w-6 rounded flex items-center justify-center text-xs font-bold text-white shrink-0" style={{ backgroundColor: color ?? "#6b7280" }}>
                              {booth.boothNumber.slice(0, 2)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <span className="text-sm font-medium text-foreground">{booth.boothNumber}</span>
                              {booth.label && <span className="text-xs text-muted-foreground ml-2">{booth.label}</span>}
                              {hasCoords && <span className="text-xs text-emerald-600 ml-2">📍</span>}
                            </div>
                            {sponsor
                              ? <Badge variant="outline" style={{ borderColor: color + "60", color: color ?? undefined, backgroundColor: color + "15" }} className="text-xs shrink-0">{sponsor.displayName || sponsor.legalName}</Badge>
                              : <span className="text-xs text-muted-foreground/40">Unassigned</span>}
                            {!multiSelectMode && (
                              <button
                                className="hidden group-hover:flex text-muted-foreground hover:text-destructive"
                                onClick={e => { e.stopPropagation(); if (confirm(`Remove booth ${booth.boothNumber}?`)) deleteBooth.mutate({ boothId: booth.id }); }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Sponsor legend */}
              {floorBooths.some(b => b.sponsorCompanyId) && (
                <div className="bg-card border border-border rounded-xl p-4">
                  <p className="text-xs font-semibold text-muted-foreground mb-3">Sponsor Legend</p>
                  <div className="flex flex-wrap gap-3">
                    {Array.from(new Set(floorBooths.filter(b => b.sponsorCompanyId).map(b => b.sponsorCompanyId!))).map(sid => {
                      const s = sponsorMap[sid];
                      if (!s) return null;
                      const boothsForSponsor = floorBooths.filter(b => b.sponsorCompanyId === sid);
                      return (
                        <div key={sid} className="flex items-center gap-2 text-xs">
                          <div className="h-3 w-3 rounded-sm" style={{ backgroundColor: getSponsorColor(sid) }} />
                          <span className="text-muted-foreground">{s.displayName || s.legalName}</span>
                          <span className="text-muted-foreground/50">({boothsForSponsor.map(b => b.boothNumber).join(", ")})</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hidden file input */}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />

      {/* Dialogs */}
      <FloorDialog open={floorDialogOpen} onClose={() => { setFloorDialogOpen(false); setEditFloor(null); }} floor={editFloor} />
      {activeFloorId && (
        <>
          <BoothDialog open={boothDialogOpen} onClose={() => { setBoothDialogOpen(false); setEditBooth(null); }} floorId={activeFloorId} booth={editBooth ?? undefined} sponsors={sponsors ?? []} />
          <BulkAddDialog open={bulkAddOpen} onClose={() => setBulkAddOpen(false)} floorId={activeFloorId} />
        </>
      )}

      {/* Bulk Sponsor Assign Dialog */}
      <Dialog open={bulkAssignOpen} onOpenChange={open => { if (!open) { setBulkAssignOpen(false); } }}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign {multiSelectedIds.length} Booth{multiSelectedIds.length > 1 ? "s" : ""} to Sponsor</DialogTitle>
            <DialogDescription>
              Selected: {multiSelectedIds.map(id => (allBooths ?? []).find(b => b.id === id)?.boothNumber).filter(Boolean).join(", ")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Sponsor</Label>
              <Select value={bulkAssignSponsorId} onValueChange={setBulkAssignSponsorId}>
                <SelectTrigger className="bg-input border-border">
                  <SelectValue placeholder="Select sponsor" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassign (clear sponsor)</SelectItem>
                  {(sponsors ?? []).map(s => (
                    <SelectItem key={s.id} value={s.id.toString()}>{s.displayName || s.legalName}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkAssignOpen(false)}>Cancel</Button>
            <Button
              onClick={async () => {
                const sponsorId = bulkAssignSponsorId === "none" ? null : parseInt(bulkAssignSponsorId);
                try {
                  for (const boothId of multiSelectedIds) {
                    await assignBooth.mutateAsync({ boothId, sponsorCompanyId: sponsorId });
                  }
                  toast.success(`Assigned ${multiSelectedIds.length} booth${multiSelectedIds.length > 1 ? "s" : ""} to ${sponsorId ? (sponsors ?? []).find(s => s.id === sponsorId)?.displayName || "sponsor" : "no sponsor"}`);
                  setMultiSelectedIds([]);
                  setMultiSelectMode(false);
                  setBulkAssignOpen(false);
                  setBulkAssignSponsorId("none");
                } catch (err: any) {
                  toast.error(err.message);
                }
              }}
              disabled={assignBooth.isPending}
            >
              {assignBooth.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Assign All
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* YoY Clone Dialog */}
      <Dialog open={cloneOpen} onOpenChange={setCloneOpen}>
        <DialogContent className="bg-card border-border max-w-sm">
          <DialogHeader>
            <DialogTitle>Year-over-Year Clone</DialogTitle>
            <DialogDescription>Copy event settings, venue config, pipeline stages, and preset library to a new event year.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-2 p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg">
              <AlertCircle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-300">Sponsor deliverables and submissions will NOT be carried over unless you check the option below.</p>
            </div>
            <div className="space-y-1.5">
              <Label>New Event Name *</Label>
              <Input value={cloneEventName} onChange={e => setCloneEventName(e.target.value)} placeholder="e.g. VidSummit 2027" className="bg-input border-border" />
            </div>
            <div className="flex items-center gap-3">
              <input type="checkbox" id="cloneSponsors" checked={cloneSponsors} onChange={e => setCloneSponsors(e.target.checked)} className="rounded border-border" />
              <label htmlFor="cloneSponsors" className="text-sm text-foreground cursor-pointer">Also carry over returning sponsors</label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCloneOpen(false)}>Cancel</Button>
            <Button disabled={cloneEvent.isPending} onClick={() => {
              if (!cloneEventName.trim()) { toast.error("Enter a name for the new event"); return; }
              cloneEvent.mutate({ newEventName: cloneEventName.trim(), newPublicStartDate: "", newPublicEndDate: "", includeReturningSponsorIds: cloneSponsors ? (sponsors ?? []).map(s => s.id) : [] });
            }}>
              {cloneEvent.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Clone Event"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
