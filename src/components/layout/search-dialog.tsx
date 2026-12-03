"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { formatPrice } from "@/lib/format";

type SearchResult = { id: string; slug: string; name: string; brand: string; price: number; image: string };

export function SearchDialog({ trigger }: { trigger: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const router = useRouter();

  const term = q.trim().toLowerCase();
  const [found, setFound] = useState<{ term: string; results: SearchResult[] }>({ term: "", results: [] });
  const results = term.length >= 2 && found.term === term ? found.results : [];
  const searching = term.length >= 2 && found.term !== term;

  // Debounced server search (SQL ILIKE over name, brand, category, description).
  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json() as Promise<{ results: SearchResult[] }>)
        .then((d) => setFound({ term, results: d.results }))
        .catch(() => {});
    }, 200);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [term]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!q.trim()) return;
    setOpen(false);
    router.push(`/shop?q=${encodeURIComponent(q.trim())}`);
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="top-[18%] translate-y-0 gap-0 rounded-3xl p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Search the store</DialogTitle>
        <DialogDescription className="sr-only">Search shoes by name, brand or category.</DialogDescription>
        <form onSubmit={submit} className="flex items-center gap-3 border-b px-5 py-4">
          <Search className="size-5 text-muted-foreground" aria-hidden />
          <label htmlFor="site-search" className="sr-only">
            Search
          </label>
          <input
            id="site-search"
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search sneakers, heels, loafers…"
            className="h-10 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground focus-visible:outline-none"
          />
        </form>
        <div className="max-h-[50vh] overflow-y-auto p-2">
          {searching && <p className="px-4 py-6 text-center text-sm text-muted-foreground">Searching…</p>}
          {!searching && term.length >= 2 && results.length === 0 && (
            <p className="px-4 py-6 text-center text-sm text-muted-foreground">No shoes match “{q}”.</p>
          )}
          {results.map((p) => (
            <Link
              key={p.id}
              href={`/product/${p.slug}`}
              onClick={() => setOpen(false)}
              className="flex items-center gap-4 rounded-2xl p-2 transition-colors hover:bg-muted"
            >
              <Image src={p.image} alt="" width={56} height={56} className="size-14 rounded-xl" />
              <span className="flex-1">
                <span className="block text-sm font-medium">{p.name}</span>
                <span className="text-xs text-muted-foreground">{p.brand}</span>
              </span>
              <span className="text-sm font-medium">{formatPrice(p.price)}</span>
            </Link>
          ))}
          {results.length > 0 && (
            <button
              type="button"
              onClick={submit}
              className="eyebrow flex w-full items-center justify-center gap-2 rounded-2xl p-3 text-gold-text hover:bg-muted"
            >
              See all results <ArrowRight className="size-4" />
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
