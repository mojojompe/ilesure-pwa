import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FavouriteIcon, Location01Icon, Home01Icon } from '@hugeicons/react';
import { clsx } from 'clsx';
import { AppShell } from '../../components/layout/AppShell';
import { MobileHeader } from '../../components/layout/MobileHeader';
import { Skeleton } from '../../components/ui/SkeletonLoader';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { listingService, Listing } from '../../api/listingService';
import { labelFor } from '../../constants/listingVocabulary';
import { isVideoUrl } from '../../utils/listingMedia';
import { compactListingPrice, isShortletListing } from '../../utils/listingPrice';
import { customAlert } from '../../stores/alertStore';

type Filter = 'all' | 'long' | 'shortlet';

const idOf = (l: any): string => l?._id || l?.id;

/** A saved place someone can no longer book, said plainly instead of leaving them to find out. */
function availabilityNote(listing: any): string | null {
  if (!listing?.status || listing.status === 'active' || listing.status === 'needs_roommate') return null;
  if (listing.status === 'fully_booked') return 'Fully booked';
  return 'No longer available';
}

function SavedRow({ listing, onOpen, onRemove }: { listing: any; onOpen: () => void; onRemove: () => void }) {
  const photo = (listing.images || []).find((u: string) => typeof u === 'string' && u && !isVideoUrl(u));
  const note = availabilityNote(listing);
  const price = compactListingPrice(listing);
  const area = listing.areaCluster || listing.city || '';

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -40, transition: { duration: 0.2 } }}
      onClick={onOpen}
      className="relative flex gap-3 p-2.5 bg-surface rounded-2xl border border-borderLight shadow-[0_2px_8px_rgba(0,0,0,0.04)] active:scale-[0.99] transition-transform cursor-pointer"
    >
      <div className="relative w-[104px] h-[104px] shrink-0 rounded-xl overflow-hidden bg-[#F5EDE4]">
        {photo ? (
          <img
            src={photo}
            alt=""
            loading="lazy"
            className={clsx('w-full h-full object-cover', note && 'grayscale opacity-70')}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1 bg-[#F5EDE4] text-[#A07D5E]">
            <Home01Icon size={26} />
            <span className="text-[10px] font-semibold">No photo yet</span>
          </div>
        )}
        {note && (
          <span className="absolute bottom-1.5 left-1.5 right-1.5 text-center rounded-md bg-black/65 px-1 py-0.5 text-[10px] font-bold text-white">
            {note}
          </span>
        )}
      </div>

      <div className="flex-1 min-w-0 flex flex-col py-0.5 pr-9">
        <span className="self-start mb-1 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary">
          {labelFor(listing.propertyType) || 'Listing'}
        </span>
        <p className="text-sm font-bold text-textPrimary leading-snug line-clamp-2">{listing.title}</p>
        {area && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-textSecondary truncate">
            <Location01Icon size={12} className="shrink-0" />
            <span className="truncate">{area}</span>
          </p>
        )}
        {price && (
          <p className={clsx('mt-auto pt-1 text-sm font-black', note ? 'text-textTertiary' : 'text-primary')}>
            {price}
          </p>
        )}
      </div>

      <button
        type="button"
        aria-label={`Remove ${listing.title} from saved`}
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-[#FDECEC] flex items-center justify-center active:scale-90 transition-transform"
      >
        <FavouriteIcon size={16} variant="solid" className="text-[#E5484D]" />
      </button>
    </motion.div>
  );
}

function RowSkeleton() {
  return (
    <div className="flex gap-3 p-2.5 bg-surface rounded-2xl border border-borderLight">
      <Skeleton height={104} className="w-[104px] rounded-xl" />
      <div className="flex-1 space-y-2 py-1">
        <Skeleton height={14} className="w-16 rounded-full" />
        <Skeleton height={16} className="w-4/5" />
        <Skeleton height={12} className="w-1/2" />
        <Skeleton height={16} className="w-1/3 mt-4" />
      </div>
    </div>
  );
}

export function SavedListings() {
  const navigate = useNavigate();
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Filter>('all');
  // The last removal, so it can be undone for a few seconds.
  const [removed, setRemoved] = useState<{ listing: Listing; index: number } | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const response = await listingService.getSavedListings();
        if (response.success) setListings(response.data?.listings || response.data || []);
      } catch (error) {
        console.error('Failed to fetch saved listings', error);
      } finally {
        setLoading(false);
      }
    })();
    return () => { if (undoTimer.current) clearTimeout(undoTimer.current); };
  }, []);

  const counts = useMemo(() => {
    const shortlet = listings.filter(isShortletListing).length;
    return { all: listings.length, shortlet, long: listings.length - shortlet };
  }, [listings]);

  // Only offer the filter when it would actually split the list.
  const showFilters = counts.shortlet > 0 && counts.long > 0;
  const activeFilter: Filter = showFilters ? filter : 'all';
  const visible = listings.filter((l) =>
    activeFilter === 'all' ? true : activeFilter === 'shortlet' ? isShortletListing(l) : !isShortletListing(l)
  );

  const handleRemove = async (listing: Listing) => {
    const id = idOf(listing);
    const index = listings.findIndex((l) => idOf(l) === id);
    setListings((prev) => prev.filter((l) => idOf(l) !== id));
    setRemoved({ listing, index });
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setRemoved(null), 5000);
    try {
      await listingService.unsaveListing(id);
    } catch {
      // Put it back where it was: the server still has it saved.
      setListings((prev) => {
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, listing);
        return next;
      });
      setRemoved(null);
      customAlert('Could not remove this place. Check your connection and try again.', 'Not removed', 'error');
    }
  };

  const handleUndo = async () => {
    if (!removed) return;
    const { listing, index } = removed;
    setRemoved(null);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setListings((prev) => {
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, listing);
      return next;
    });
    try {
      await listingService.saveListing(idOf(listing));
    } catch {
      setListings((prev) => prev.filter((l) => idOf(l) !== idOf(listing)));
      customAlert('Could not save this place again. Try from the listing itself.', 'Not saved', 'error');
    }
  };

  const chips: { id: Filter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'long', label: 'Long stay', count: counts.long },
    { id: 'shortlet', label: 'Shortlet', count: counts.shortlet },
  ];

  return (
    <AppShell hideTabBar>
      <MobileHeader title="Saved" onBack={() => navigate(-1)} />

      <div className="flex-1 flex flex-col overflow-y-auto px-4 pt-4 pb-24">
        {loading ? (
          <div className="space-y-3">
            <Skeleton height={14} className="w-28 mb-2" />
            <RowSkeleton />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ) : listings.length === 0 && !removed ? (
          <div className="flex-1 flex items-center justify-center">
            <EmptyState
              illustration="saved"
              title="Nothing saved yet"
              description="Tap the heart on any listing to keep it here, so you can compare places and come back to them later."
              action={
                <Button onClick={() => navigate('/discover')} className="bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90">
                  Browse apartments
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <p className="text-sm text-textSecondary mb-3">
              {counts.all === 1 ? '1 place saved' : `${counts.all} places saved`}
            </p>

            {showFilters && (
              <div className="flex gap-2 mb-4 overflow-x-auto no-scrollbar">
                {chips.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setFilter(c.id)}
                    aria-pressed={activeFilter === c.id}
                    className={clsx(
                      'shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors',
                      activeFilter === c.id
                        ? 'bg-[#3E1F0A] text-[#FFF8E1]'
                        : 'bg-surface border border-borderLight text-textSecondary'
                    )}
                  >
                    {c.label} <span className="opacity-70">{c.count}</span>
                  </button>
                ))}
              </div>
            )}

            <div className="space-y-3">
              <AnimatePresence initial={false}>
                {visible.map((listing) => (
                  <SavedRow
                    key={idOf(listing)}
                    listing={listing}
                    onOpen={() => navigate(`/listing/${idOf(listing)}`, { state: { listing } })}
                    onRemove={() => handleRemove(listing)}
                  />
                ))}
              </AnimatePresence>
            </div>
          </>
        )}
      </div>

      {/* Undo bar for the last removal */}
      <AnimatePresence>
        {removed && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            className="fixed bottom-4 left-0 right-0 max-w-md mx-auto px-4 z-40 pb-safe-bottom"
            role="status"
          >
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#2B1607] px-4 py-3 shadow-lg">
              <p className="text-sm text-white truncate">Removed from saved</p>
              <button type="button" onClick={handleUndo} className="shrink-0 text-sm font-bold text-[#F5C451]">
                Undo
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </AppShell>
  );
}
