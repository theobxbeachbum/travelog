import { useState, useEffect } from "react";
import { api, useAuth } from "../App";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter, DrawerClose } from "../components/ui/drawer";
import { MapPin, Plus, Pencil, Trash2, User, Mail } from "lucide-react";

export default function SettingsPage() {
  const { user } = useAuth();
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addDrawerOpen, setAddDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [newPlaceName, setNewPlaceName] = useState("");
  const [editPlaceName, setEditPlaceName] = useState("");

  useEffect(() => {
    fetchPlaces();
  }, []);

  const fetchPlaces = async () => {
    setLoading(true);
    try {
      const response = await api.get("/places");
      setPlaces(response.data);
    } catch (error) {
      toast.error("Failed to fetch places");
    } finally {
      setLoading(false);
    }
  };

  const handleAddPlace = async () => {
    if (!newPlaceName.trim()) {
      toast.error("Please enter a place name");
      return;
    }

    try {
      await api.post("/places", { name: newPlaceName.trim() });
      toast.success("Place added");
      setNewPlaceName("");
      setAddDrawerOpen(false);
      fetchPlaces();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to add place");
    }
  };

  const openEditDrawer = (place) => {
    setSelectedPlace(place);
    setEditPlaceName(place.name);
    setEditDrawerOpen(true);
  };

  const handleUpdatePlace = async () => {
    if (!selectedPlace || !editPlaceName.trim()) {
      toast.error("Please enter a place name");
      return;
    }

    try {
      await api.put(`/places/${selectedPlace.place_id}`, { name: editPlaceName.trim() });
      toast.success("Place updated");
      setEditDrawerOpen(false);
      fetchPlaces();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to update place");
    }
  };

  const handleDeletePlace = async () => {
    if (!selectedPlace) return;

    try {
      await api.delete(`/places/${selectedPlace.place_id}`);
      toast.success("Place deleted");
      setDeleteConfirmOpen(false);
      setEditDrawerOpen(false);
      fetchPlaces();
    } catch (error) {
      toast.error(error.response?.data?.detail || "Failed to delete place");
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" data-testid="settings-page">
      <header>
        <h1 className="text-2xl font-bold text-foreground">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">Manage your account and places</p>
      </header>

      {/* User Info */}
      <div className="dashboard-card space-y-4" data-testid="user-info-section">
        <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
          <User className="w-5 h-5" />
          Account
        </h2>
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            {user?.picture ? (
              <img 
                src={user.picture} 
                alt={user.name} 
                className="w-12 h-12 rounded-full"
              />
            ) : (
              <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
                <User className="w-6 h-6 text-muted-foreground" />
              </div>
            )}
            <div>
              <p className="font-medium text-foreground">{user?.name}</p>
              <p className="text-sm text-muted-foreground flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {user?.email}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Saved Places */}
      <div className="space-y-4" data-testid="places-section">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <MapPin className="w-5 h-5" />
            Saved Places
          </h2>
          <Button
            size="sm"
            className="h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
            onClick={() => setAddDrawerOpen(true)}
            data-testid="add-place-btn"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add
          </Button>
        </div>

        <div className="dashboard-card p-0 divide-y divide-border/50" data-testid="places-list">
          {loading ? (
            <div className="py-8 text-center text-muted-foreground">
              Loading places...
            </div>
          ) : places.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground" data-testid="no-places-message">
              No saved places yet
            </div>
          ) : (
            places.map((place) => (
              <button
                key={place.place_id}
                className="w-full flex items-center justify-between px-4 py-4 text-left hover:bg-muted/30 transition-colors duration-200"
                onClick={() => openEditDrawer(place)}
                data-testid={`place-item-${place.place_id}`}
              >
                <span className="font-medium text-foreground">{place.name}</span>
                <Pencil className="w-4 h-4 text-muted-foreground" />
              </button>
            ))
          )}
        </div>
      </div>

      {/* Add Place Drawer */}
      <Drawer open={addDrawerOpen} onOpenChange={setAddDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Add Place</DrawerTitle>
            <DrawerDescription>
              Add a new destination to your saved places list
            </DrawerDescription>
          </DrawerHeader>
          
          <div className="px-4 pb-4 space-y-4" data-testid="add-place-form">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Place Name</Label>
              <Input
                value={newPlaceName}
                onChange={(e) => setNewPlaceName(e.target.value)}
                placeholder="e.g., Client Office, Studio"
                className="h-14 rounded-xl"
                data-testid="new-place-input"
              />
            </div>
          </div>

          <DrawerFooter className="flex-row gap-2">
            <DrawerClose asChild>
              <Button variant="outline" className="flex-1 h-12 rounded-xl">
                Cancel
              </Button>
            </DrawerClose>
            <Button
              className="flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
              onClick={handleAddPlace}
              data-testid="save-place-btn"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Place
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Edit Place Drawer */}
      <Drawer open={editDrawerOpen} onOpenChange={setEditDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Edit Place</DrawerTitle>
            <DrawerDescription>
              Update or remove this destination
            </DrawerDescription>
          </DrawerHeader>
          
          <div className="px-4 pb-4 space-y-4" data-testid="edit-place-form">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Place Name</Label>
              <Input
                value={editPlaceName}
                onChange={(e) => setEditPlaceName(e.target.value)}
                className="h-14 rounded-xl"
                data-testid="edit-place-input"
              />
            </div>
          </div>

          <DrawerFooter className="flex-row gap-2">
            <Button
              variant="destructive"
              className="flex-1 h-12 rounded-xl"
              onClick={() => setDeleteConfirmOpen(true)}
              data-testid="delete-place-btn"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </Button>
            <Button
              className="flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
              onClick={handleUpdatePlace}
              data-testid="update-place-btn"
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
            <DrawerTitle>Delete Place?</DrawerTitle>
            <DrawerDescription>
              This will remove "{selectedPlace?.name}" from your saved places. This action cannot be undone.
            </DrawerDescription>
          </DrawerHeader>
          <DrawerFooter className="flex-row gap-2">
            <DrawerClose asChild>
              <Button variant="outline" className="flex-1 h-12 rounded-xl" data-testid="cancel-delete-place-btn">
                Cancel
              </Button>
            </DrawerClose>
            <Button
              variant="destructive"
              className="flex-1 h-12 rounded-xl"
              onClick={handleDeletePlace}
              data-testid="confirm-delete-place-btn"
            >
              Delete
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
