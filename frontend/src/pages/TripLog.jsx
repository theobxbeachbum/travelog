import { useState, useEffect, useCallback } from "react";
import { api } from "../App";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter, DrawerClose } from "../components/ui/drawer";
import { Switch } from "../components/ui/switch";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { Calendar } from "../components/ui/calendar";
import { format, parseISO } from "date-fns";
import { CalendarIcon, Pencil, Trash2, Filter, X, RotateCcw } from "lucide-react";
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

const MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" }
];

export default function TripLog() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [places, setPlaces] = useState([]);
  
  // Filters
  const [filterMonth, setFilterMonth] = useState("");
  const [filterType, setFilterType] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  // Edit form state
  const [editDate, setEditDate] = useState(new Date());
  const [editTripType, setEditTripType] = useState("business");
  const [editCategory, setEditCategory] = useState("");
  const [editDestination, setEditDestination] = useState("");
  const [editPurpose, setEditPurpose] = useState("");
  const [editMiles, setEditMiles] = useState("");
  const [editRoundTrip, setEditRoundTrip] = useState(false);
  const [editCalendarOpen, setEditCalendarOpen] = useState(false);

  const fetchTrips = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filterMonth) {
        const year = new Date().getFullYear();
        params.append("month", `${year}-${filterMonth}`);
      }
      if (filterType) params.append("trip_type", filterType);
      if (filterCategory) params.append("category", filterCategory);
      
      const response = await api.get(`/trips?${params.toString()}`);
      setTrips(response.data);
    } catch (error) {
      toast.error("Failed to fetch trips");
    } finally {
      setLoading(false);
    }
  }, [filterMonth, filterType, filterCategory]);

  useEffect(() => {
    fetchTrips();
    fetchPlaces();
  }, [fetchTrips]);

  const fetchPlaces = async () => {
    try {
      const response = await api.get("/places");
      setPlaces(response.data);
    } catch (error) {
      console.error("Failed to fetch places:", error);
    }
  };

  const clearFilters = () => {
    setFilterMonth("");
    setFilterType("");
    setFilterCategory("");
  };

  const hasActiveFilters = filterMonth || filterType || filterCategory;

  const openEditDrawer = (trip) => {
    setSelectedTrip(trip);
    setEditDate(parseISO(trip.date));
    setEditTripType(trip.trip_type);
    setEditCategory(trip.category || "");
    setEditDestination(trip.destination);
    setEditPurpose(trip.purpose);
    // If it was a round trip, we need to divide by 2 to get base miles
    setEditMiles(trip.round_trip ? (trip.miles / 2).toString() : trip.miles.toString());
    setEditRoundTrip(trip.round_trip);
    setEditDrawerOpen(true);
  };

  const handleUpdate = async () => {
    if (!selectedTrip) return;
    
    try {
      await api.put(`/trips/${selectedTrip.trip_id}`, {
        date: format(editDate, "yyyy-MM-dd"),
        trip_type: editTripType,
        category: editTripType === "business" ? editCategory : null,
        destination: editDestination,
        purpose: editPurpose,
        miles: parseFloat(editMiles),
        round_trip: editRoundTrip
      });
      
      toast.success("Trip updated");
      setEditDrawerOpen(false);
      fetchTrips();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to update trip");
    }
  };

  const handleDelete = async () => {
    if (!selectedTrip) return;
    
    try {
      await api.delete(`/trips/${selectedTrip.trip_id}`);
      toast.success("Trip deleted");
      setDeleteConfirmOpen(false);
      setEditDrawerOpen(false);
      fetchTrips();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to delete trip");
    }
  };

  const formatDate = (dateStr) => {
    const date = parseISO(dateStr);
    return format(date, "MMM d, yyyy");
  };

  return (
    <div className="space-y-4 animate-fade-in" data-testid="trip-log-page">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Trip Log</h1>
          <p className="text-muted-foreground text-sm mt-1">{trips.length} trips</p>
        </div>
        <Button
          variant="outline"
          size="icon"
          className={cn(
            "h-12 w-12 rounded-xl",
            hasActiveFilters && "bg-emerald-50 dark:bg-emerald-900/30 border-emerald-300 dark:border-emerald-700"
          )}
          onClick={() => setShowFilters(!showFilters)}
          data-testid="filter-toggle-btn"
        >
          <Filter className={cn("w-5 h-5", hasActiveFilters && "text-emerald-600 dark:text-emerald-500")} />
        </Button>
      </header>

      {/* Filters */}
      {showFilters && (
        <div className="space-y-3 p-4 bg-muted/50 dark:bg-muted rounded-xl animate-fade-in" data-testid="filters-section">
          <div className="flex items-center justify-between">
            <Label className="text-sm font-medium">Filters</Label>
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs h-8" data-testid="clear-filters-btn">
                <X className="w-3 h-3 mr-1" /> Clear
              </Button>
            )}
          </div>
          
          <div className="grid grid-cols-3 gap-2">
            <Select value={filterMonth} onValueChange={setFilterMonth}>
              <SelectTrigger className="h-11 rounded-lg text-sm" data-testid="filter-month-select">
                <SelectValue placeholder="Month" />
              </SelectTrigger>
              <SelectContent>
                {MONTHS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            
            <Select value={filterType} onValueChange={setFilterType}>
              <SelectTrigger className="h-11 rounded-lg text-sm" data-testid="filter-type-select">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="business">Business</SelectItem>
                <SelectItem value="personal">Personal</SelectItem>
              </SelectContent>
            </Select>
            
            <Select value={filterCategory} onValueChange={setFilterCategory}>
              <SelectTrigger className="h-11 rounded-lg text-sm" data-testid="filter-category-select">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                {BUSINESS_CATEGORIES.map((cat) => (
                  <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Trip List */}
      <div className="space-y-0 stagger-children" data-testid="trips-list">
        {loading ? (
          <div className="py-12 text-center text-muted-foreground">
            Loading trips...
          </div>
        ) : trips.length === 0 ? (
          <div className="py-12 text-center text-muted-foreground" data-testid="no-trips-message">
            {hasActiveFilters ? "No trips match your filters" : "No trips logged yet"}
          </div>
        ) : (
          trips.map((trip) => (
            <button
              key={trip.trip_id}
              className="trip-item w-full text-left px-1"
              onClick={() => openEditDrawer(trip)}
              data-testid={`trip-item-${trip.trip_id}`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-foreground truncate">{trip.destination}</span>
                    <span className={trip.trip_type === "business" ? "badge-business" : "badge-personal"}>
                      {trip.trip_type}
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground truncate">{trip.purpose || "No notes"}</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {formatDate(trip.date)}
                    {trip.category && ` · ${trip.category}`}
                  </p>
                </div>
                <div className="flex flex-col items-end ml-4">
                  <span className="font-mono font-semibold text-lg text-foreground">{trip.miles.toFixed(1)}</span>
                  <span className="text-xs text-muted-foreground">miles</span>
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      {/* Edit Drawer */}
      <Drawer open={editDrawerOpen} onOpenChange={setEditDrawerOpen}>
        <DrawerContent className="max-h-[90vh]">
          <DrawerHeader>
            <DrawerTitle>Edit Trip</DrawerTitle>
            <DrawerDescription>Update trip details or delete this entry</DrawerDescription>
          </DrawerHeader>
          
          <div className="px-4 pb-4 space-y-4 overflow-y-auto" data-testid="edit-trip-form">
            {/* Date */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Date</Label>
              <Popover open={editCalendarOpen} onOpenChange={setEditCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full h-12 justify-start text-left font-normal rounded-xl"
                    data-testid="edit-date-picker"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                    {format(editDate, "EEEE, MMM d, yyyy")}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={editDate}
                    onSelect={(d) => {
                      setEditDate(d || new Date());
                      setEditCalendarOpen(false);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* Trip Type */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Trip Type</Label>
              <div className="segmented-control">
                <button
                  type="button"
                  data-state={editTripType === "business" ? "active" : "inactive"}
                  onClick={() => setEditTripType("business")}
                  data-testid="edit-trip-type-business"
                >
                  Business
                </button>
                <button
                  type="button"
                  data-state={editTripType === "personal" ? "active" : "inactive"}
                  onClick={() => setEditTripType("personal")}
                  data-testid="edit-trip-type-personal"
                >
                  Personal
                </button>
              </div>
            </div>

            {/* Category (business only) */}
            {editTripType === "business" && (
              <div className="space-y-2">
                <Label className="text-sm font-medium">Category</Label>
                <Select value={editCategory} onValueChange={setEditCategory}>
                  <SelectTrigger className="h-12 rounded-xl" data-testid="edit-category-select">
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {BUSINESS_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Destination */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Destination</Label>
              <Input
                value={editDestination}
                onChange={(e) => setEditDestination(e.target.value)}
                className="h-12 rounded-xl"
                data-testid="edit-destination-input"
              />
            </div>

            {/* Purpose */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Purpose / Notes</Label>
              <Input
                value={editPurpose}
                onChange={(e) => setEditPurpose(e.target.value)}
                className="h-12 rounded-xl"
                data-testid="edit-purpose-input"
              />
            </div>

            {/* Miles */}
            <div className="space-y-2">
              <Label className="text-sm font-medium">Miles (one way)</Label>
              <Input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={editMiles}
                onChange={(e) => setEditMiles(e.target.value)}
                className="h-12 rounded-xl font-mono"
                data-testid="edit-miles-input"
              />
            </div>

            {/* Round Trip */}
            <div className="flex items-center justify-between py-3 px-4 bg-muted/50 dark:bg-muted rounded-xl">
              <div className="flex items-center gap-3">
                <RotateCcw className="w-5 h-5 text-muted-foreground" />
                <Label htmlFor="editRoundTrip" className="text-sm font-medium cursor-pointer">Round Trip</Label>
              </div>
              <Switch
                id="editRoundTrip"
                checked={editRoundTrip}
                onCheckedChange={setEditRoundTrip}
                data-testid="edit-round-trip-toggle"
              />
            </div>
          </div>

          <DrawerFooter className="flex-row gap-2">
            <Button
              variant="destructive"
              className="flex-1 h-12 rounded-xl"
              onClick={() => setDeleteConfirmOpen(true)}
              data-testid="delete-trip-btn"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
            <Button
              className="flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
              onClick={handleUpdate}
              data-testid="update-trip-btn"
            >
              <Pencil className="w-4 h-4 mr-2" />
              Update
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Delete Confirmation Drawer */}
      <Drawer open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Delete Trip?</DrawerTitle>
            <DrawerDescription>
              This will permanently delete this trip entry. This action cannot be undone.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2">
            <DrawerClose asChild>
              <Button variant="outline" className="flex-1 h-12 rounded-xl" data-testid="cancel-delete-btn">
                Cancel
              </Button>
            </DrawerClose>
            <Button
              variant="destructive"
              className="flex-1 h-12 rounded-xl"
              onClick={handleDelete}
              data-testid="confirm-delete-btn"
            >
              Delete
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
