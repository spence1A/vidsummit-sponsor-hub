import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { useState, useRef, useCallback, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { LogOut, MapPin, AlertTriangle, ChevronLeft, Building2, ZoomIn, ZoomOut, Maximize2 } from "lucide-react";
import { useLocation } from "wouter";

// Elevator notice — shown only when Event Settings has a freight elevator configured
// AND the sponsor has a booth on this floor.
function ElevatorNotice({ floorNumber, constraints }: { floorNumber: number; constraints: any }) {
  const hasDimensions = constraints?.elevatorDoorW || constraints?.elevatorCarW;
  return (
    <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl mb-4">
      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
      <div>
        <p className="text-sm font-semibold text-amber-800">Elevator Access Required — Floor {floorNumber}</p>
        <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
          Your booth is on Floor {floorNumber}. Elevator access is required to reach this level.
          Please plan for additional setup time and coordinate with venue staff for freight elevator scheduling.
          All heavy equipment must use the freight elevator.
        </p>
        {hasDimensions && (
          <p className="text-xs text-amber-600 mt-1">
            Freight elevator dimensions:{" "}
            {constraints.elevatorDoorW && `Door: ${constraints.elevatorDoorW} × ${constraints.elevatorDoorH}`}
            {constraints.elevatorCarW && ` · Car: ${constraints.elevatorCarW} × ${constraints.elevatorCarD} × ${constraints.elevatorCarH}`}
          </p>
        )}
      </div>
    </div>
  );
}

function FloorMapView({
  floor,
  booths,
  myBoothIds,
  allSponsors,
}: {
  floor: any;
  booths: any[];
  myBoothIds: Set<number>;
  allSponsors: any[];
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Use actual stored image dimensions — fall back to 1000×600 (same as admin map)
  const iw = floor.imageWidth ?? 1000;
  const ih = floor.imageHeight ?? 600;

  // Sync refs with state for imperative handlers
  useEffect(() => { zoomRef.current = zoom; }, [zoom]);
  useEffect(() => { panRef.current = pan; }, [pan]);

  // Non-passive wheel listener for cursor-centered zoom
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const oldZoom = zoomRef.current;
      const factor = e.deltaY < 0 ? 1.12 : 0.89;
      const newZoom = Math.min(5, Math.max(0.4, oldZoom * factor));
      const newPanX = mouseX - (mouseX - panRef.current.x) * (newZoom / oldZoom);
      const newPanY = mouseY - (mouseY - panRef.current.y) * (newZoom / oldZoom);
      zoomRef.current = newZoom;
      panRef.current = { x: newPanX, y: newPanY };
      setZoom(newZoom);
      setPan({ x: newPanX, y: newPanY });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (e.button !== 0) return;
    setIsPanning(true);
    panStartRef.current = { x: e.clientX, y: e.clientY, panX: panRef.current.x, panY: panRef.current.y };
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning) return;
    const { x, y, panX, panY } = panStartRef.current;
    const newPan = { x: panX + (e.clientX - x), y: panY + (e.clientY - y) };
    panRef.current = newPan;
    setPan(newPan);
  }, [isPanning]);

  const handleMouseUp = useCallback(() => setIsPanning(false), []);

  const placedBooths = booths.filter(b => b.coordinates);

  return (
    <div className="relative">
      {/* Zoom controls */}
      <div className="absolute top-3 right-3 z-10 flex flex-col gap-1">
        <button onClick={() => setZoom(z => Math.min(4, z + 0.25))}
          className="h-8 w-8 flex items-center justify-center bg-white border border-stone-200 rounded-lg shadow-sm hover:bg-stone-50 transition-colors">
          <ZoomIn className="h-4 w-4 text-stone-600" />
        </button>
        <button onClick={() => setZoom(z => Math.max(0.5, z - 0.25))}
          className="h-8 w-8 flex items-center justify-center bg-white border border-stone-200 rounded-lg shadow-sm hover:bg-stone-50 transition-colors">
          <ZoomOut className="h-4 w-4 text-stone-600" />
        </button>
        <button onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
          className="h-8 w-8 flex items-center justify-center bg-white border border-stone-200 rounded-lg shadow-sm hover:bg-stone-50 transition-colors">
          <Maximize2 className="h-4 w-4 text-stone-600" />
        </button>
      </div>
      {/* Map canvas */}
      <div
        ref={containerRef}
        className="relative w-full overflow-hidden rounded-xl border border-stone-200"
        style={{ cursor: isPanning ? "grabbing" : "grab", userSelect: "none", height: "480px" }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: "top left",
            transition: isPanning ? "none" : "transform 0.15s ease-out",
            position: "relative",
            width: "100%",
          }}
        >
          {floor.imageUrl ? (
            <img src={floor.imageUrl} alt={floor.name ?? "Floor plan"} className="w-full h-auto block" draggable={false} />
          ) : (
            <div className="w-full h-64 bg-stone-100 flex items-center justify-center">
              <p className="text-stone-400 text-sm">No floor plan uploaded yet</p>
            </div>
          )}
          {/* Booth overlays */}
          {placedBooths.map(booth => {
            const coords = (() => {
              try { return typeof booth.coordinates === "string" ? JSON.parse(booth.coordinates) : booth.coordinates; }
              catch { return null; }
            })();
            if (!coords) return null;
            const isMine = myBoothIds.has(booth.id);
            const sponsor = allSponsors.find(s => s.id === booth.sponsorCompanyId);
            return (
              <div
                key={booth.id}
                className="absolute"
                style={{
                  left: `${(coords.x / iw) * 100}%`,
                  top: `${(coords.y / ih) * 100}%`,
                  width: `${(coords.w / iw) * 100}%`,
                  height: `${(coords.h / ih) * 100}%`,
                  transform: `rotate(${coords.rotation ?? 0}deg)`,
                  transformOrigin: "center center",
                }}
                title={`Booth ${booth.boothNumber}${sponsor ? ` — ${sponsor.displayName || sponsor.legalName}` : ""}`}
              >
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center rounded text-white font-bold shadow-sm"
                  style={{
                    backgroundColor: isMine ? "#2563eb" : (booth.status === "pending" ? "#d97706" : "#6b7280"),
                    border: isMine ? "3px solid #1d4ed8" : "2px solid rgba(255,255,255,0.3)",
                    boxShadow: isMine ? "0 0 0 3px rgba(37,99,235,0.3)" : undefined,
                    containerType: "size",
                  }}
                >
                  <span className="font-bold text-center leading-tight" style={{ fontSize: "clamp(7px, 2cqw, 13px)", wordBreak: "break-word", overflowWrap: "anywhere", maxWidth: "100%", lineHeight: 1.1 }}>
                    {booth.boothNumber}
                  </span>
                  {isMine && (
                    <span className="text-center leading-tight opacity-90 mt-0.5" style={{ fontSize: "clamp(5px, 1.5cqw, 9px)", lineHeight: 1.1 }}>YOUR BOOTH</span>
                  )}
                  {!isMine && sponsor && (
                    <span className="text-center leading-tight opacity-80 mt-0.5" style={{ fontSize: "clamp(5px, 1.5cqw, 9px)", wordBreak: "break-word", overflowWrap: "anywhere", maxWidth: "100%", lineHeight: 1.1, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
                      {sponsor.displayName || sponsor.legalName}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      {/* Legend */}
      <div className="mt-3 flex flex-wrap gap-3 text-xs text-stone-500">
        <div className="flex items-center gap-1.5"><div className="h-3 w-3 rounded-sm bg-blue-600" /><span>Your Booth</span></div>
        <div className="flex items-center gap-1.5"><div className="h-3 w-3 rounded-sm bg-stone-400" /><span>Other Booth</span></div>
        <div className="flex items-center gap-1.5"><div className="h-3 w-3 rounded-sm bg-amber-600" /><span>Pending Assignment</span></div>
      </div>
    </div>
  );
}

export default function SponsorVenueMap() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();
  const sponsorId = user?.sponsorCompanyId;

  const { data: floors, isLoading: floorsLoading } = trpc.venue.listFloors.useQuery();
  const { data: allBooths } = trpc.venue.getAllBooths.useQuery();
  const { data: sponsorBooths } = trpc.venue.getBoothsBySponsor.useQuery(
    { sponsorId: sponsorId! },
    { enabled: !!sponsorId }
  );
  const { data: sponsors } = trpc.sponsor.list.useQuery({});
  const { data: eventData } = trpc.event.getSettings.useQuery();

  const myBoothIds = new Set((sponsorBooths as any[] | undefined)?.map((b: any) => b.id) ?? []);
  // Floors where this sponsor has at least one booth
  const myFloorIds = new Set(
    (allBooths as any[] ?? [])
      .filter((b: any) => myBoothIds.has(b.id))
      .map((b: any) => b.venueFloorId)
  );

  // Derive elevator-required floors from Event Settings.
  // noFreightElevator=true means NO elevator → no notice needed.
  // If elevator dimensions are present, floors above ground (floorNumber > 1) need elevator access.
  const constraints = (eventData as any)?.venueConstraints ?? {};
  const hasFreightElevator = !constraints.noFreightElevator;

  if (floorsLoading) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center">
        <div className="h-8 w-8 border-2 border-stone-300 border-t-stone-700 rounded-full animate-spin" />
      </div>
    );
  }

  const sortedFloors = [...(floors as any[] ?? [])].sort((a, b) => a.floorNumber - b.floorNumber);

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Header */}
      <header className="sticky top-0 z-20 bg-white border-b border-stone-200 shadow-sm">
        <div className="flex items-center gap-4 px-6 h-14">
          <button
            onClick={() => navigate("/")}
            className="flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-800 transition-colors"
          >
            <ChevronLeft className="h-4 w-4" />
            Back to Dashboard
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-base font-semibold text-stone-900">Venue Map</h1>
            {(eventData as any)?.eventName && (
              <p className="text-xs text-stone-400 truncate">{(eventData as any).eventName}</p>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={logout} className="gap-1.5 text-stone-500 hover:text-stone-800">
            <LogOut className="h-3.5 w-3.5" /> Sign Out
          </Button>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-10">
        {/* Intro */}
        <div>
          <h2 className="text-xl font-bold text-stone-900 mb-1">Event Floor Plans</h2>
          <p className="text-sm text-stone-500">
            Browse each floor of the venue. Your assigned booth(s) are highlighted in blue.
            Scroll to zoom, drag to pan each floor plan.
          </p>
        </div>

        {/* My booths summary — grouped by floor */}
        {(sponsorBooths as any[] | undefined) && (sponsorBooths as any[]).length > 0 && (
          <div className="bg-blue-50 border border-blue-200 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <MapPin className="h-4 w-4 text-blue-600" />
              <p className="text-sm font-semibold text-blue-900">Your Booth Assignment{(sponsorBooths as any[]).length > 1 ? "s" : ""}</p>
            </div>
            <div className="flex flex-wrap gap-3">
              {(sponsorBooths as any[]).map((booth: any) => {
                const floor = (floors as any[] | undefined)?.find((f: any) => f.id === booth.venueFloorId);
                return (
                  <div key={booth.id} className="flex items-center gap-2 px-3 py-2 bg-white border border-blue-200 rounded-xl min-w-0">
                    <div className="h-3 w-3 rounded-sm bg-blue-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-blue-900 truncate">Booth {booth.boothNumber}</p>
                      {floor && <p className="text-xs text-blue-600 truncate">{floor.name ?? `Floor ${floor.floorNumber}`}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Floors */}
        {sortedFloors.length === 0 ? (
          <div className="text-center py-16">
            <Building2 className="h-10 w-10 mx-auto mb-3 text-stone-300" />
            <p className="text-sm text-stone-500">No floor plans have been uploaded yet.</p>
            <p className="text-xs text-stone-400 mt-1">Check back soon — your coordinator will add them shortly.</p>
          </div>
        ) : (
          sortedFloors.map(floor => {
            const floorBooths = (allBooths as any[] ?? []).filter((b: any) => b.venueFloorId === floor.id);
            const hasMyBooth = floorBooths.some((b: any) => myBoothIds.has(b.id));
            // Show elevator notice only when: freight elevator exists AND this sponsor has a booth on this floor
            // AND the floor is above ground level (floorNumber > 1)
            const needsElevator = hasFreightElevator && hasMyBooth && floor.floorNumber > 1;

            return (
              <div key={floor.id} className="bg-white rounded-2xl border border-stone-200 overflow-hidden shadow-sm">
                {/* Floor header */}
                <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100">
                  <div className="flex items-center justify-center h-8 w-8 rounded-xl bg-stone-900 text-white text-sm font-bold shrink-0">
                    {floor.floorNumber}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-sm font-semibold text-stone-900 break-words">
                      {floor.name ?? `Floor ${floor.floorNumber}`}
                    </h3>
                    {floor.description && <p className="text-xs text-stone-400 mt-0.5 break-words">{floor.description}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {hasMyBooth && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-full text-xs font-semibold whitespace-nowrap">
                        <MapPin className="h-3 w-3" /> Your Booth
                      </span>
                    )}
                    {needsElevator && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded-full text-xs font-semibold whitespace-nowrap">
                        <AlertTriangle className="h-3 w-3" /> Elevator Required
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-6">
                  {/* Elevator notice — only when sponsor has booth on this floor and elevator is configured */}
                  {needsElevator && <ElevatorNotice floorNumber={floor.floorNumber} constraints={constraints} />}
                  {/* Floor map */}
                  <FloorMapView
                    floor={floor}
                    booths={floorBooths}
                    myBoothIds={myBoothIds}
                    allSponsors={sponsors as any[] ?? []}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
