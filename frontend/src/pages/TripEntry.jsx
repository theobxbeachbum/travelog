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
import { format, parseISO } from "date-fns";
import { CalendarIcon, Check, RotateCcw } from "lucide-react";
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
  const [mileageMethod, setMileageMethod] = useState("direct"); // "direct" or "odometer"
  const [miles, setMiles] = useState("");
  const [startOdometer, setStartOdometer] = useState("");
  const [endOdometer, setEndOdometer] = useState("");
  const [roundTrip, setRoundTrip] = useState(false);
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);

  useEffect(() => {
    fetchPlaces();
  }, []);

  const fetchPlaces = async () => {
    try {
      const response = await api.get("/places");
      setPlaces(response.data);
    } catch (error) {
      console.error("Failed to fetch places:", error);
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const finalDestination = destination === "custom" ? otherDestination : destination;
    const calculatedMiles = calculateMiles();
    
    if (!finalDestination) {
      toast.error("Please select or enter a destination");
      return;
    }
    if (calculatedMiles <= 0) {
      toast.error("Please enter valid mileage");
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
        miles: calculatedMiles,
        round_trip: roundTrip
      });
      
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

  return (
    <div className="space-y-6 animate-fade-in" data-testid="trip-entry-page">
      <header>
        <h1 className="text-2xl font-bold text-foreground">New Trip</h1>
        <p className="text-muted-foreground text-sm mt-1">Log your mileage</p>
      </header>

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
              data-state={mileageMethod === "direct" ? "active" : "inactive"}
              onClick={() => setMileageMethod("direct")}
              data-testid="mileage-method-direct"
            >
              Direct
            </button>
            <button
              type="button"
              data-state={mileageMethod === "odometer" ? "active" : "inactive"}
              onClick={() => setMileageMethod("odometer")}
              data-testid="mileage-method-odometer"
            >
              Odometer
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
              <Label htmlFor="endOdometer" className="text-sm font-medium">End</Label>
              <Input
                id="endOdometer"
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={endOdometer}
                onChange={(e) => setEndOdometer(e.target.value)}
                className="h-14 rounded-xl border-border bg-muted/50 dark:bg-muted font-mono text-lg"
                data-testid="end-odometer-input"
              />
            </div>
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

        {/* Miles Preview */}
        {calculateMiles() > 0 && (
          <div className="text-center py-4 bg-emerald-50 dark:bg-emerald-900/20 rounded-xl animate-fade-in">
            <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">Total Miles</p>
            <p className="text-3xl font-bold font-mono text-emerald-600 dark:text-emerald-500" data-testid="miles-preview">
              {displayMiles().toFixed(1)}
            </p>
            {roundTrip && <p className="text-xs text-emerald-600/70 dark:text-emerald-400/70 mt-1">Round trip applied</p>}
          </div>
        )}

        {/* Save Button */}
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
      </form>
    </div>
  );
}
