import { useState, useEffect } from "react";
import { api } from "../App";
import { toast } from "sonner";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle, DrawerDescription, DrawerFooter, DrawerClose } from "../components/ui/drawer";
import { Popover, PopoverContent, PopoverTrigger } from "../components/ui/popover";
import { Calendar } from "../components/ui/calendar";
import { format, parseISO } from "date-fns";
import { DollarSign, Car, Briefcase, User, Download, CalendarIcon, Pencil, Check } from "lucide-react";
import { cn } from "../lib/utils";

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rateDrawerOpen, setRateDrawerOpen] = useState(false);
  const [exportDrawerOpen, setExportDrawerOpen] = useState(false);
  const [newRate, setNewRate] = useState("");
  
  // Export date range
  const [exportStartDate, setExportStartDate] = useState(null);
  const [exportEndDate, setExportEndDate] = useState(null);
  const [startCalendarOpen, setStartCalendarOpen] = useState(false);
  const [endCalendarOpen, setEndCalendarOpen] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [summaryRes, settingsRes] = await Promise.all([
        api.get("/dashboard/summary"),
        api.get("/settings")
      ]);
      setSummary(summaryRes.data);
      setSettings(settingsRes.data);
      setNewRate(settingsRes.data.irs_rate.toString());
    } catch (error) {
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateRate = async () => {
    const rate = parseFloat(newRate);
    if (isNaN(rate) || rate <= 0) {
      toast.error("Please enter a valid rate");
      return;
    }

    try {
      await api.put("/settings/irs-rate", { irs_rate: rate });
      toast.success("IRS rate updated");
      setRateDrawerOpen(false);
      fetchData();
    } catch (error) {
      toast.error("Failed to update rate");
    }
  };

  const handleExport = async () => {
    try {
      const params = new URLSearchParams();
      if (exportStartDate) params.append("start_date", format(exportStartDate, "yyyy-MM-dd"));
      if (exportEndDate) params.append("end_date", format(exportEndDate, "yyyy-MM-dd"));

      const response = await api.get(`/export/csv?${params.toString()}`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `mileage_export_${format(new Date(), 'yyyyMMdd')}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      
      toast.success("Export downloaded");
      setExportDrawerOpen(false);
    } catch (error) {
      toast.error("Failed to export data");
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(value);
  };

  const formatMonth = (monthStr) => {
    const date = parseISO(`${monthStr}-01`);
    return format(date, "MMM yyyy");
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-fade-in" data-testid="dashboard-loading">
        <div className="h-8 bg-muted rounded animate-pulse w-1/3" />
        <div className="grid grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-24 bg-muted rounded-2xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" data-testid="dashboard-page">
      <header>
        <h1 className="text-2xl font-bold text-foreground">{summary?.year} Summary</h1>
        <p className="text-muted-foreground text-sm mt-1">Mileage & tax deduction</p>
      </header>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-4">
        {/* Business Miles */}
        <div className="dashboard-card" data-testid="business-miles-card">
          <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-500 mb-2">
            <Briefcase className="w-5 h-5" />
            <span className="text-sm font-medium">Business</span>
          </div>
          <p className="stat-value text-foreground">{summary?.business_miles.toLocaleString()}</p>
          <p className="stat-label">miles</p>
        </div>

        {/* Personal Miles */}
        <div className="dashboard-card" data-testid="personal-miles-card">
          <div className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400 mb-2">
            <User className="w-5 h-5" />
            <span className="text-sm font-medium">Personal</span>
          </div>
          <p className="stat-value text-foreground">{summary?.personal_miles.toLocaleString()}</p>
          <p className="stat-label">miles</p>
        </div>

        {/* Total Miles */}
        <div className="dashboard-card" data-testid="total-miles-card">
          <div className="flex items-center gap-2 text-muted-foreground mb-2">
            <Car className="w-5 h-5" />
            <span className="text-sm font-medium">Total</span>
          </div>
          <p className="stat-value text-foreground">{summary?.total_miles.toLocaleString()}</p>
          <p className="stat-label">miles</p>
        </div>

        {/* Estimated Deduction */}
        <div className="dashboard-card bg-emerald-50 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800" data-testid="deduction-card">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 mb-2">
            <DollarSign className="w-5 h-5" />
            <span className="text-sm font-medium">Deduction</span>
          </div>
          <p className="stat-value text-emerald-700 dark:text-emerald-400">{formatCurrency(summary?.estimated_deduction || 0)}</p>
          <p className="stat-label text-emerald-600/70 dark:text-emerald-400/70">estimated</p>
        </div>
      </div>

      {/* IRS Rate Card */}
      <div className="dashboard-card" data-testid="irs-rate-section">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-foreground">IRS Mileage Rate</p>
            <p className="text-2xl font-bold font-mono text-foreground mt-1">${summary?.irs_rate}/mile</p>
            {settings?.irs_rate_updated_at && (
              <p className="text-xs text-muted-foreground mt-1">
                Updated {format(parseISO(settings.irs_rate_updated_at), "MMM d, yyyy")}
              </p>
            )}
          </div>
          <Button
            variant="outline"
            size="icon"
            className="h-12 w-12 rounded-xl"
            onClick={() => setRateDrawerOpen(true)}
            data-testid="edit-rate-btn"
          >
            <Pencil className="w-5 h-5" />
          </Button>
        </div>
      </div>

      {/* Monthly Breakdown */}
      {summary?.monthly_breakdown?.length > 0 && (
        <div className="space-y-3" data-testid="monthly-breakdown">
          <h2 className="text-lg font-semibold text-foreground">Monthly Breakdown</h2>
          <div className="dashboard-card p-0 overflow-hidden">
            <table className="data-table">
              <thead>
                <tr className="bg-muted/50 dark:bg-muted">
                  <th className="rounded-tl-xl">Month</th>
                  <th className="text-right">Business</th>
                  <th className="text-right rounded-tr-xl">Personal</th>
                </tr>
              </thead>
              <tbody>
                {summary.monthly_breakdown.map((row, idx) => (
                  <tr key={row.month} data-testid={`month-row-${row.month}`}>
                    <td className={cn(idx === summary.monthly_breakdown.length - 1 && "rounded-bl-xl")}>
                      {formatMonth(row.month)}
                    </td>
                    <td className="text-right text-emerald-600 dark:text-emerald-500">
                      {row.business_miles.toFixed(1)}
                    </td>
                    <td className={cn(
                      "text-right text-zinc-600 dark:text-zinc-400",
                      idx === summary.monthly_breakdown.length - 1 && "rounded-br-xl"
                    )}>
                      {row.personal_miles.toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Export Button */}
      <Button
        variant="outline"
        className="w-full h-14 rounded-2xl"
        onClick={() => setExportDrawerOpen(true)}
        data-testid="export-btn"
      >
        <Download className="w-5 h-5 mr-2" />
        Export to CSV
      </Button>

      {/* Edit Rate Drawer */}
      <Drawer open={rateDrawerOpen} onOpenChange={setRateDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Update IRS Rate</DrawerTitle>
            <DrawerDescription>
              Set the standard mileage rate for tax deduction calculations
            </DrawerDescription>
          </DrawerHeader>
          
          <div className="px-4 pb-4 space-y-4" data-testid="edit-rate-form">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Rate per mile ($)</Label>
              <Input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={newRate}
                onChange={(e) => setNewRate(e.target.value)}
                className="h-14 rounded-xl font-mono text-lg"
                placeholder="0.67"
                data-testid="irs-rate-input"
              />
              <p className="text-xs text-muted-foreground">
                2024 IRS standard rate: $0.67/mile
              </p>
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
              onClick={handleUpdateRate}
              data-testid="save-rate-btn"
            >
              <Check className="w-4 h-4 mr-2" />
              Save
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>

      {/* Export Drawer */}
      <Drawer open={exportDrawerOpen} onOpenChange={setExportDrawerOpen}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Export Trips</DrawerTitle>
            <DrawerDescription>
              Download your trip data as a CSV file
            </DrawerDescription>
          </DrawerHeader>
          
          <div className="px-4 pb-4 space-y-4" data-testid="export-form">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Start Date (optional)</Label>
              <Popover open={startCalendarOpen} onOpenChange={setStartCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full h-12 justify-start text-left font-normal rounded-xl"
                    data-testid="export-start-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                    {exportStartDate ? format(exportStartDate, "MMM d, yyyy") : "All time"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={exportStartDate}
                    onSelect={(d) => {
                      setExportStartDate(d);
                      setStartCalendarOpen(false);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">End Date (optional)</Label>
              <Popover open={endCalendarOpen} onOpenChange={setEndCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full h-12 justify-start text-left font-normal rounded-xl"
                    data-testid="export-end-date"
                  >
                    <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
                    {exportEndDate ? format(exportEndDate, "MMM d, yyyy") : "All time"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={exportEndDate}
                    onSelect={(d) => {
                      setExportEndDate(d);
                      setEndCalendarOpen(false);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <p className="text-sm text-muted-foreground">
              Leave dates empty to export all trips from {summary?.year}
            </p>
          </div>

          <DrawerFooter className="flex-row gap-2">
            <DrawerClose asChild>
              <Button variant="outline" className="flex-1 h-12 rounded-xl">
                Cancel
              </Button>
            </DrawerClose>
            <Button
              className="flex-1 h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600"
              onClick={handleExport}
              data-testid="download-csv-btn"
            >
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
