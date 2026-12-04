import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { Clock3, Inbox, LayoutGrid, Library, List, Network, Plus, RotateCw, Search, Star } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import KnowledgeForm from "@/components/knowledge/KnowledgeForm";
import StatusBadge from "@/components/shared/StatusBadge";
import EmptyState from "@/components/shared/EmptyState";
import { useWorkspace } from "@/lib/WorkspaceContext";

const recordDate = (record) => record.updated_date || record.created_date || "";

const formatDate = (value) => {
  if (!value) return "Recently added";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Recently added";
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
};

export default function Knowledge() {
  const [items, setItems] = useState([]);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [tagFilter, setTagFilter] = useState("all");
  const [view, setView] = useState("grid");
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyFavorite, setBusyFavorite] = useState("");
  const { workspace, isSeeding } = useWorkspace();

  const load = useCallback(async () => {
    if (isSeeding) return;
    setLoading(true);
    setError("");
    try {
      const records = await base44.entities.Knowledge.filter({ workspace }, "-updated_date", 200);
      setItems(Array.isArray(records) ? records : []);
    } catch {
      setError("Your library could not be loaded. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, [workspace, isSeeding]);

  useEffect(() => {
    load();
  }, [load]);

  const allTags = useMemo(() => {
    const tags = new Set();
    items.forEach((item) => (item.tags || []).forEach((tag) => tags.add(tag)));
    return Array.from(tags).sort((a, b) => String(a).localeCompare(String(b)));
  }, [items]);

  const filtered = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    let records = items
      .filter((item) => (tab === "archived" ? item.status === "archived" : item.status !== "archived"))
      .filter((item) => (tab === "favorites" ? item.favorite : true))
      .filter((item) => (tagFilter === "all" ? true : (item.tags || []).includes(tagFilter)))
      .filter((item) => {
        if (!normalizedQuery) return true;
        return `${item.title || ""} ${item.content || ""} ${(item.tags || []).join(" ")}`.toLowerCase().includes(normalizedQuery);
      });

    if (tab === "recent") records = records.slice(0, 10);
    return records;
  }, [items, query, tab, tagFilter]);

  const create = async (data) => {
    try {
      await base44.entities.Knowledge.create({ ...data, workspace });
      setFormOpen(false);
      await load();
    } catch {
      setError("The record could not be saved. Please try again.");
    }
  };

  const toggleFavorite = async (item) => {
    setBusyFavorite(item.id);
    setError("");
    try {
      await base44.entities.Knowledge.update(item.id, { favorite: !item.favorite });
      await load();
    } catch {
      setError("Favorite status could not be updated. Please try again.");
    } finally {
      setBusyFavorite("");
    }
  };

  const tabs = [
    ["all", "All records"],
    ["recent", "Recent"],
    ["favorites", "Favorites"],
    ["archived", "Archived"],
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">Your personal library</p>
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">Knowledge</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Keep the ideas, references, and insights you want to find again.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/knowledge-map"
            className="inline-flex min-h-11 items-center gap-2 rounded-md border border-input bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            <Network className="h-4 w-4" /> Explore connections
          </Link>
          <Button onClick={() => setFormOpen(true)} className="min-h-11 gap-1.5">
            <Plus className="h-4 w-4" /> New record
          </Button>
        </div>
      </header>

      <section className="pk-panel space-y-4 p-4 sm:p-5" aria-label="Browse knowledge">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, notes, and tags…"
            aria-label="Search knowledge records"
            className="h-12 pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={tab} onValueChange={setTab} aria-label="Knowledge views">
            <TabsList className="h-auto flex-wrap justify-start">
              {tabs.map(([value, label]) => (
                <TabsTrigger key={value} value={value} className="min-h-10">
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <div className="flex flex-wrap items-center gap-2">
            {allTags.length > 0 && (
              <Select value={tagFilter} onValueChange={setTagFilter}>
                <SelectTrigger className="h-10 w-40" aria-label="Filter by tag">
                  <SelectValue placeholder="All tags" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All tags</SelectItem>
                  {allTags.map((tag) => (
                    <SelectItem key={tag} value={tag}>#{tag}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <div className="flex rounded-lg border border-border p-1" role="group" aria-label="Layout">
              <Button type="button" size="icon" variant={view === "grid" ? "secondary" : "ghost"} className="h-9 w-9" onClick={() => setView("grid")} aria-label="Grid view" aria-pressed={view === "grid"}>
                <LayoutGrid className="h-4 w-4" />
              </Button>
              <Button type="button" size="icon" variant={view === "list" ? "secondary" : "ghost"} className="h-9 w-9" onClick={() => setView("list")} aria-label="List view" aria-pressed={view === "list"}>
                <List className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 px-4 py-3" role="alert">
          <p className="text-sm text-foreground">{error}</p>
          <Button type="button" variant="outline" size="sm" onClick={load} className="gap-2">
            <RotateCw className="h-4 w-4" /> Try again
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {loading ? "Loading your library…" : `${filtered.length} ${filtered.length === 1 ? "record" : "records"}${tab === "recent" ? " · latest 10" : ""}`}
        </p>
        {tab === "recent" && <Clock3 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading records">
          {[0, 1, 2].map((item) => <div key={item} className="h-40 animate-pulse rounded-2xl border border-border bg-card/60" />)}
        </div>
      ) : items.length === 0 && !error ? (
        <div className="rounded-2xl border border-border bg-card/60 py-12">
          <EmptyState icon={Library} title="Your knowledge library is empty." description="Save a useful idea, reference, or insight to start building your library." />
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            <Button onClick={() => setFormOpen(true)} className="gap-1.5"><Plus className="h-4 w-4" /> Add knowledge</Button>
            <Link to="/capture" className="inline-flex min-h-11 items-center gap-2 rounded-md border border-input bg-background px-4 text-sm font-medium hover:bg-accent">
              <Inbox className="h-4 w-4" /> Go to Capture
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 && !error ? (
        <EmptyState icon={Library} title={query || tagFilter !== "all" ? "No matching records" : `No ${tab} records`} description="Try another view, remove a filter, or change your search." />
      ) : (
        <div className={view === "grid" ? "grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3"}>
          {filtered.map((item) => (
            <article key={item.id} className={`pk-panel group relative min-w-0 ${view === "grid" ? "flex min-h-48 flex-col p-5" : "flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:p-5"}`}>
              <Link to={`/knowledge-detail?id=${encodeURIComponent(item.id)}`} className="min-w-0 flex-1 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge value={item.type || "Knowledge"} />
                  {item.favorite && <span className="text-xs font-medium text-amber-400">Favorite</span>}
                </div>
                <h2 className="mt-3 break-words text-base font-semibold leading-6 text-foreground group-hover:text-primary">{item.title || "Untitled record"}</h2>
                <p className="mt-2 line-clamp-3 break-words text-sm leading-6 text-muted-foreground">{item.content || "No content yet."}</p>
                {(item.tags || []).length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {item.tags.slice(0, 4).map((tag) => <span key={tag} className="rounded-full bg-secondary px-2.5 py-1 text-xs text-secondary-foreground">#{tag}</span>)}
                    {item.tags.length > 4 && <span className="px-1 py-1 text-xs text-muted-foreground">+{item.tags.length - 4}</span>}
                  </div>
                )}
                <p className="mt-4 text-xs text-muted-foreground">Updated {formatDate(recordDate(item))}</p>
              </Link>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-11 w-11 shrink-0 self-end sm:self-start"
                onClick={() => toggleFavorite(item)}
                disabled={busyFavorite === item.id}
                aria-label={item.favorite ? `Remove ${item.title || "record"} from favorites` : `Add ${item.title || "record"} to favorites`}
                aria-pressed={Boolean(item.favorite)}
              >
                <Star className={`h-4 w-4 ${item.favorite ? "fill-amber-400 text-amber-400" : "text-muted-foreground"}`} />
              </Button>
            </article>
          ))}
        </div>
      )}

      <KnowledgeForm open={formOpen} onOpenChange={setFormOpen} onSave={create} />
    </div>
  );
}
