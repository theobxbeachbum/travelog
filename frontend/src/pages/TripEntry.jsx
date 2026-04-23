import { useState, useEffect } from "react";
import { api } from "../App";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Switch } from "../components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { Calendar } from "../components/ui/calendar";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription } from "../components/ui/drawer";
import { format } from "date-fns";
import { CalendarIcon, Check, RotateCcw, PlayCircle, CheckCircle2, Car } from "lucide-react";
import { cn } from "../lib/utils";

const BUSINESS_CATEGORIES = [
  "Photography Session",
  "Supply Run",
  "Office/Admin Errand",
  "Marketing/Delivery",
  "Education/Research",
  "Market Event",
  "Other"
];

export default function TripEntry() {
  const [date, setDate] = useState(new Date());
  const [tripType, setTripType] = useState("business");
  const [category, setCategory] = useState("");
  const [destination, setDestination] = useState("");
  const [otherDestination, setOtherDestination] = useState("");
  const [purpose, setPurpose] = useState("");
  const [mileageMethod, setMileageMethod] = useState("odometer");
  const [miles, setMiles] = useState("");
  const [startOdometer, setStartOdometer] = useState("");
  const [endOdometer, setEndOdometer] = useState("");
  const [roundTrip, setRoundTrip] = useState(false);
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  
  // In-progress trips
  const [inProgressTrips, setInProgressTrips] = useState([]);
  const [completeDrawerOpen, setCompleteDrawerOpen] = useState(false);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [completeEndOdometer, setCompleteEndOdometer] = useState("");

  useEffect(() => {
    fetchPlaces();
    fetchInProgressTrips();
  }, []);

  const fetchPlaces = async () => {
    try {
      const response = await api.get("/places");
      setPlaces(response.data);
    } catch (error) {
      console.error("Failed to fetch places:", error);
    }
  };

  const fetchInProgressTrips = async () => {
    try {
      const response = await api.get("/trips");
      const inProgress = response.data.filter(t => t.status === "in_progress");
      setInProgressTrips(inProgress);
    } catch (error) {
      console.error("Failed to fetch trips:", error);
    }
  };

  const calculateMiles = () => {
    if (mileageMethod === "odometer" && startOdometer && endOdometer) {
      const diff = parseFloat(endOdometer) - parseFloat(startOdometer);
      return diff > 0 ? diff : 0;
    }
    return parseFloat(miles) || 0;
  };

  const displayMiles = () => {
    const baseMiles = calculateMiles();
    return roundTrip ? baseMiles * 2 : baseMiles;
  };

  const resetForm = () => {
    setDate(new Date());
    setTripType("business");
    setCategory("");
    setDestination("");
    setOtherDestination("");
    setPurpose("");
    setMiles("");
    setStartOdometer("");
    setEndOdometer("");
    setRoundTrip(false);
  };

  // Start a trip (save with only start odometer)
  const handleStartTrip = async () => {
    const finalDestination = destination === "custom" ? otherDestination : destination;
    
    if (!finalDestination) {
      toast.error("Please select or enter a destination");
      return;
    }
    if (!startOdometer || parseFloat(startOdometer) <= 0) {
      toast.error("Please enter starting odometer reading");
      return;
    }

    setLoading(true);
    try {
      await api.post("/trips", {
        date: format(date, "yyyy-MM-dd"),
        trip_type: tripType,
        category: tripType === "business" ? category : null,
        destination: finalDestination,
        purpose,
        start_odometer: parseFloat(startOdometer),
        round_trip: roundTrip,
        status: "in_progress"
      });
      
      toast.success("Trip started!", {
        description: `Odometer: ${startOdometer} - Add ending reading when you return`
      });
      resetForm();
      fetchInProgressTrips();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to start trip");
    } finally {
      setLoading(false);
    }
  };

  // Save a complete trip
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const finalDestination = destination === "custom" ? otherDestination : destination;
    
    if (!finalDestination) {
      toast.error("Please select or enter a destination");
      return;
    }

    // Validate based on mileage method
    if (mileageMethod === "odometer") {
      if (!startOdometer || !endOdometer) {
        toast.error("Please enter both start and end odometer readings");
        return;
      }
      if (parseFloat(endOdometer) <= parseFloat(startOdometer)) {
        toast.error("End odometer must be greater than start");
        return;
      }
    } else {
      if (!miles || parseFloat(miles) <= 0) {
        toast.error("Please enter valid mileage");
        return;
      }
    }

    setLoading(true);
    try {
      const tripData = {
        date: format(date, "yyyy-MM-dd"),
        trip_type: tripType,
        category: tripType === "business" ? category : null,
        destination: finalDestination,
        purpose,
        round_trip: roundTrip,
        status: "complete"
      };

      if (mileageMethod === "odometer") {
        tripData.start_odometer = parseFloat(startOdometer);
        tripData.end_odometer = parseFloat(endOdometer);
      } else {
        tripData.miles = parseFloat(miles);
      }

      await api.post("/trips", tripData);
      
      toast.success("Trip saved!", {
        description: `${displayMiles().toFixed(1)} miles to ${finalDestination}`
      });
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to save trip");
    } finally {
      setLoading(false);
    }
  };

  // Complete an in-progress trip
  const openCompleteDrawer = (trip) => {
    setSelectedTrip(trip);
    setCompleteEndOdometer("");
    setCompleteDrawerOpen(true);
  };

  const handleCompleteTrip = async () => {
    if (!selectedTrip) return;
    
    if (!completeEndOdometer || parseFloat(completeEndOdometer) <= selectedTrip.start_odometer) {
      toast.error("End odometer must be greater than start");
      return;
    }

    try {
      await api.put(`/trips/${selectedTrip.trip_id}`, {
        end_odometer: parseFloat(completeEndOdometer),
        status: "complete"
      });
      
      const miles = parseFloat(completeEndOdometer) - selectedTrip.start_odometer;
      const finalMiles = selectedTrip.round_trip ? miles * 2 : miles;
      
      toast.success("Trip completed!", {
        description: `${finalMiles.toFixed(1)} miles to ${selectedTrip.destination}`
      });
      setCompleteDrawerOpen(false);
      fetchInProgressTrips();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to complete trip");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" data-testid="trip-entry-page">
      <header>
        <h1 className="text-2xl font-bold text-foreground">New Trip</h1>
        <p className="text-muted-foreground text-sm mt-1">Log your mileage</p>
      </header>

      {/* In-Progress Trips */}
      {inProgressTrips.length > 0 && (
        <div className="space-y-3" data-testid="in-progress-section">
          <Label className="text-sm font-medium flex items-center gap-2">
            <Car className="w-4 h-4 text-amber-500" />
            Trips in Progress
          </Label>
          <div className="space-y-2">
            {inProgressTrips.map((trip) => (
              <button
                key={trip.trip_id}
                onClick={() => openCompleteDrawer(trip)}
                className="w-full flex items-center justify-between p-4 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-xl text-left hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-colors"
                data-testid={`in-progress-${trip.trip_id}`}
              >
                <div>
                  <p className="font-medium text-foreground">{trip.destination}</p>
                  <p className="text-sm text-muted-foreground">
                    Started: <span className="font-mono">{trip.start_odometer}</span>
                    {trip.round_trip && " · Round trip"}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500">
                  <span className="text-sm font-medium">Complete</span>
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Date Picker */}
        <div className="space-y-2">
          <Label htmlFor="date" className="text-sm font-medium">Date</Label>
          <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full h-14 justify-start text-left font-normal rounded-xl border-border bg-muted/50 dark:bg-muted px-4",
                  !date && "text-muted-foreground"
                )}
                data-testid="date-picker-trigger"
              >
                <CalendarIcon className="mr-3 h-5 w-5 text-muted-foreground" />
                {date ? format(date, "EEEE, MMM d, yyyy") : "Select date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={date}
                onSelect={(d) => {
                  setDate(d || new Date());
                  setCalendarOpen(false);
                }}
                initialFocus
                data-testid="calendar"
              />
            </PopoverContent>
          </Popover>
        </div>

        {/* Trip Type Toggle */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Trip Type</Label>
          <div className="segmented-control" data-testid="trip-type-toggle">
            <button
              type="button"
              data-state={tripType === "business" ? "active" : "inactive"}
              onClick={() => setTripType("business")}
              data-testid="trip-type-business"
            >
              Business
            </button>
            <button
              type="button"
              data-state={tripType === "personal" ? "active" : "inactive"}
              onClick={() => setTripType("personal")}
              data-testid="trip-type-personal"
            >
              Personal
            </button>
          </div>
        </div>

        {/* Business Category (shown only for business trips) */}
        {tripType === "business" && (
          <div className="space-y-2 animate-fade-in">
            <Label htmlFor="category" className="text-sm font-medium">Category</Label>
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted" data-testid="category-select">
                <SelectValue placeholder="Select category" />
              </SelectTrigger>
              <SelectContent>
                {BUSINESS_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat} className="py-3" data-testid={`category-${cat.toLowerCase().replace(/[^a-z]/g, '-')}`}>
                    {cat}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Destination */}
        <div className="space-y-2">
          <Label htmlFor="destination" className="text-sm font-medium">Destination</Label>
          <Select value={destination} onValueChange={setDestination}>
            <SelectTrigger className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted" data-testid="destination-select">
              <SelectValue placeholder="Select destination" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="custom" className="py-3 text-emerald-600 dark:text-emerald-500 font-medium">
                + Custom location...
              </SelectItem>
              {places.map((place) => (
                <SelectItem key={place.place_id} value={place.name} className="py-3">
                  {place.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          {destination === "custom" && (
            <Input
              placeholder="e.g., Hatteras Island, Acadia National Park"
              value={otherDestination}
              onChange={(e) => setOtherDestination(e.target.value)}
              className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted mt-2"
              autoFocus
              data-testid="custom-destination-input"
            />
          )}
        </div>

        {/* Purpose */}
        <div className="space-y-2">
          <Label htmlFor="purpose" className="text-sm font-medium">Purpose / Notes</Label>
          <Input
            id="purpose"
            placeholder="Brief description"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted"
            data-testid="purpose-input"
          />
        </div>

        {/* Mileage Method Toggle */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">Mileage Entry</Label>
          <div className="segmented-control" data-testid="mileage-method-toggle">
            <button
              type="button"
              data-state={mileageMethod === "odometer" ? "active" : "inactive"}
              onClick={() => setMileageMethod("odometer")}
              data-testid="mileage-method-odometer"
            >
              Odometer
            </button>
            <button
              type="button"
              data-state={mileageMethod === "direct" ? "active" : "inactive"}
              onClick={() => setMileageMethod("direct")}
              data-testid="mileage-method-direct"
            >
              Direct
            </button>
          </div>
        </div>

        {/* Miles Input */}
        {mileageMethod === "direct" ? (
          <div className="space-y-2">
            <Label htmlFor="miles" className="text-sm font-medium">Miles</Label>
            <Input
              id="miles"
              type="number"
              inputMode="decimal"
              step="0.1"
              placeholder="0.0"
              value={miles}
              onChange={(e) => setMiles(e.target.value)}
              className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted font-mono text-lg"
              data-testid="miles-input"
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="startOdometer" className="text-sm font-medium">Start</Label>
                <Input
                  id="startOdometer"
                  type="number"
                  inputMode="numeric"
                  placeholder="0"
                  value={startOdometer}
                  onChange={(e) => setStartOdometer(e.target.value)}
                  className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted font-mono text-lg"
                  data-testid="start-odometer-input"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="endOdometer" className="text-sm font-medium">End <span className="text-muted-foreground font-normal">(optional)</span></Label>
                <Input
                  id="endOdometer"
                  type="number"
                  inputMode="numeric"
                  placeholder="Later"
                  value={endOdometer}
                  onChange={(e) => setEndOdometer(e.target.value)}
                  className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted font-mono text-lg"
                  data-testid="end-odometer-input"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Enter just the start reading to save the trip and add the end reading later.
            </p>
          </div>
        )}

        {/* Round Trip Toggle */}
        <div className="flex items-center justify-between py-3 px-4 bg-muted/50 dark:bg-muted rounded-xl">
          <div className="flex items-center gap-3">
            <RotateCcw className="w-5 h-5 text-muted-foreground" />
            <Label htmlFor="roundTrip" className="text-sm font-medium cursor-pointer">Round Trip</Label>
          </div>
          <Switch
            id="roundTrip"
            checked={roundTrip}
            onCheckedChange={setRoundTrip}
            data-testid="round-trip-toggle"
          />
        </div>

        {/* Miles Preview (only show when we have complete info) */}
        {((mileageMethod === "direct" && parseFloat(miles) > 0) || 
          (mileageMethod === "odometer" && startOdometer && endOdometer && parseFloat(endOdometer) > parseFloat(startOdometer))) && (
          <div className="text-center py-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl animate-fade-in">
            <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">Total Miles</p>
            <p className="text-3xl font-bold font-mono text-emerald-600 dark:text-emerald-500" data-testid="miles-preview">
              {displayMiles().toFixed(1)}
            </p>
            {roundTrip && <p className="text-xs text-emerald-600/70 dark:text-emerald-400/70 mt-1">Round trip applied</p>}
          </div>
        )}

        {/* Action Buttons */}
        {mileageMethod === "odometer" && startOdometer && !endOdometer ? (
          // Start Trip button (no end odometer yet)
          <Button
            type="button"
            onClick={handleStartTrip}
            className="w-full h-14 rounded-2xl bg-amber-500 hover:bg-amber-600 text-white font-semibold active:scale-[0.98] transition-all"
            disabled={loading}
            data-testid="start-trip-btn"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <PlayCircle className="w-5 h-5" />
                Start Trip
              </span>
            )}
          </Button>
        ) : (
          // Save Complete Trip button
          <Button
            type="submit"
            className="w-full btn-primary"
            disabled={loading}
            data-testid="save-trip-btn"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Saving...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Check className="w-5 h-5" />
                Save Trip
              </span>
            )}
          </Button>
        )}
      </form>

      {/* Complete Trip Drawer */}
      <Drawer open={completeDrawerOpen} onOpenChange={setCompleteDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Complete Trip</DrawerTitle>
            <DrawerDescription>
              Enter the ending odometer reading for your trip to {selectedTrip?.destination}
            </DrawerDescription>
          </DrawerHeader>
          
          <div className="px-4 space-y-4 pb-8" data-testid="complete-trip-form">
            <div className="flex items-center justify-between p-4 bg-muted/50 dark:bg-muted rounded-xl">
              <span className="text-sm text-muted-foreground">Starting odometer</span>
              <span className="font-mono font-semibold">{selectedTrip?.start_odometer}</span>
            </div>
            
            <div className="space-y-2">
              <Label className="text-sm font-medium">Ending Odometer</Label>
              <Input
                type="number"
                inputMode="numeric"
                value={completeEndOdometer}
                onChange={(e) => setCompleteEndOdometer(e.target.value)}
                placeholder="Enter current odometer"
                className="h-14 rounded-xl font-mono text-lg"
                autoFocus
                data-testid="complete-end-odometer"
              />
            </div>

            {completeEndOdometer && selectedTrip && parseFloat(completeEndOdometer) > selectedTrip.start_odometer && (
              <div className="text-center py-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl animate-fade-in">
                <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">Trip Miles</p>
                <p className="text-3xl font-bold font-mono text-emerald-600 dark:text-emerald-500">
                  {((parseFloat(completeEndOdometer) - selectedTrip.start_odometer) * (selectedTrip.round_trip ? 2 : 1)).toFixed(1)}
                </p>
                {selectedTrip.round_trip && <p className="text-xs text-emerald-600/70 dark:text-emerald-400/70 mt-1">Round trip applied</p>}
              </div>
            )}
            
            <Button
              className="w-full h-14 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 text-white font-semibold"
              onClick={handleCompleteTrip}
              data-testid="complete-trip-btn"
            >
              <CheckCircle2 className="w-5 h-5 mr-2" />
              Complete Trip
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
