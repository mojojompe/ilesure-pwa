import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { AppShell } from '../../components/layout/AppShell';
import { MobileHeader } from '../../components/layout/MobileHeader';
import { Skeleton } from '../../components/ui/SkeletonLoader';
import { CheckmarkBadge01Icon, CallIcon, StarIcon, Alert02Icon, Share01Icon } from '@hugeicons/react';
import { listingService, Listing } from '../../api/listingService';
import { userService } from '../../api/userService';
import { customAlert } from '../../stores/alertStore';
import { ERROR_CODE, getApiError } from '../../api/client';
import { AgentReportModal } from '../../components/common/AgentReportModal';
import { AddRatingModal } from '../../components/common/AddRatingModal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../stores/authStore';
import { apiClient } from '../../api/client';
import { setReturnTo } from '../../utils/returnTo';
import { getListingShortletTiers, formatShortletTier } from '../../utils/shortlet';

/**
 * One short price for a small listing tile. Shortlets have no yearly rent, so reading only
 * rentAnnual left their tiles blank; show their cheapest rate instead.
 */
function cardPrice(listing: any): string {
  if (listing.propertyType?.toLowerCase() === 'shortlet') {
    const tiers = getListingShortletTiers(listing);
    if (!tiers.length) return '';
    const cheapest = tiers.reduce((a, b) => (b.price < a.price ? b : a));
    return `${tiers.length > 1 ? 'from ' : ''}${formatShortletTier(cheapest)}`;
  }
  const annual = Number(listing.rentAnnual || listing.price) || 0;
  return annual > 0 ? `₦${annual.toLocaleString()}/yr` : '';
}

export function AgentProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuthStore();
  // Opened from an agent's shared link (/a/<id>) without signing in: a read-only page of their
  // listings and reviews. No calling, rating or reporting until they sign in.
  const isPreview = !user;
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [agent, setAgent] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);

  const [showReportModal, setShowReportModal] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);

  useEffect(() => {
    const fetchAgentData = async () => {
      try {
        if (!id) return;
        setLoading(true);
        
        const [listingsRes, userRes, reviewsRes] = await Promise.all([
          listingService.getListings({ agentId: id }).catch(() => ({ listings: [] })),
          // /users/:id needs a session; the public /agents/:id gives a stranger the basics
          // (no phone or email).
          isPreview
            ? apiClient.get<any>(`/agents/${id}`).then((r: any) => r.data as { success: boolean; data: any }).catch(() => ({ success: false, data: null }))
            : userService.getUserById(id).catch(() => ({ success: false, data: null })),
          userService.getAgentReviews(id).catch(() => ({ success: false, data: { reviews: [] } }))
        ]);

        setListings(listingsRes.listings || []);

        if (userRes.success && userRes.data) {
          const loaded: any[] = reviewsRes?.data?.reviews || [];
          setAgent(
            isPreview
              ? {
                  ...userRes.data,
                  verified: userRes.data.verificationStatus === 'verified',
                  totalReviews: reviewsRes?.data?.pagination?.total ?? loaded.length,
                  averageRating: loaded.length
                    ? loaded.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / loaded.length
                    : 0,
                }
              : userRes.data
          );
        }
                
        if (reviewsRes.success && reviewsRes.data?.reviews) {
          setReviews(reviewsRes.data.reviews);
        }
      } catch (error) {
        console.error('Failed to fetch agent data', error);
      } finally {
        setLoading(false);
      }
    };
    fetchAgentData();
  }, [id, isPreview]);

  /** Share this agent's page: one link to all their listings, with a preview card in chat apps. */
  const handleShare = async () => {
    const url = `${window.location.origin}/a/${id}`;
    const name = agent?.fullName || agent?.name || 'this agent';
    try {
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share({ title: `${name} on iléSure`, text: `See ${name}'s listings on iléSure`, url });
          return;
        } catch (err: any) {
          if (err?.name === 'AbortError') return;
        }
      }
      await navigator.clipboard.writeText(url);
      customAlert('Link copied. Paste it anywhere to share these listings.', 'Link copied', 'success');
    } catch {
      customAlert(`Copy this link to share: ${url}`, 'Share', 'info');
    }
  };

  const goBack = () => (location.key !== 'default' ? navigate(-1) : navigate(isPreview ? '/' : '/discover'));

  const handleCall = () => {
    if (agent?.phone) {
      window.open(`tel:${agent.phone}`);
    } else {
      customAlert('Phone number not provided', 'Info', 'info');
    }
  };

  if (loading || !agent) {
    return (
      <AppShell hideTabBar>
        <MobileHeader title="Loading..." onBack={goBack} />
        <div className="p-4 space-y-4">
          <Skeleton height={200} className="w-full" />
          <Skeleton height={24} className="w-3/4 mx-auto" />
          <Skeleton height={60} className="w-full rounded-xl" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell hideTabBar>
      <div className="flex flex-col h-full bg-background relative pb-safe-bottom">
        
        {/* Header Image / Background */}
        <div className="absolute top-0 left-0 right-0 h-[280px] bg-primary z-0 flex items-center justify-center">
          {agent.avatar || agent.logo ? (
            <img src={agent.avatar || agent.logo} alt="Agent" className="w-full h-full object-cover" />
          ) : (
            <span className="text-6xl font-black text-white">
              {(agent.fullName || agent.name || '?')[0].toUpperCase()}
            </span>
          )}
        </div>

        {/* Floating Back Button */}
        <div className="absolute top-0 left-0 right-0 z-20 p-4 pt-6 flex justify-between items-center pointer-events-none">
          <button
            onClick={goBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-md flex items-center justify-center text-white active:scale-95 transition-transform pointer-events-auto"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <button
            onClick={handleShare}
            aria-label="Share this agent's listings"
            className="w-10 h-10 rounded-full bg-black/30 backdrop-blur-md flex items-center justify-center text-white active:scale-95 transition-transform pointer-events-auto"
          >
            <Share01Icon size={20} />
          </button>
        </div>

        {/* Main Scrollable Content */}
        <div className="relative z-10 flex-1 h-full overflow-y-auto">
          {/* Spacer to push content down */}
          <div className="h-[240px]" />
          
          <div className="bg-background rounded-t-[32px] pt-8 pb-10 shadow-[0_-4px_16px_rgba(0,0,0,0.1)]">
            
            {/* Verified Badge */}
            {agent.verified && (
              <div className="flex justify-center -mt-12 mb-4">
                <div className="bg-accent px-4 py-1.5 rounded-full flex items-center gap-1.5 border-4 border-background shadow-sm">
                  <CheckmarkBadge01Icon size={16} className="text-white" variant="solid" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">Verified</span>
                </div>
              </div>
            )}

            <div className="flex flex-col items-center px-6">
              <h1 className="text-2xl font-black text-textPrimary mb-1 text-center">
                {agent.fullName || agent.name || 'Agent'}
              </h1>
              
              <div className="flex items-center gap-1 mb-2">
                <StarIcon size={16} className="text-[#F59E0B]" variant="solid" />
                <span className="text-sm font-bold text-textPrimary">
                  {agent.averageRating ? agent.averageRating.toFixed(1) : 'No rating'}
                </span>
                <span className="text-sm text-textSecondary ml-1">
                  ({agent.totalReviews || 0} reviews)
                </span>
              </div>
              
              <p className="text-sm text-textSecondary mb-6 text-center">
                {agent.role === 'company' ? 'Real Estate Company' : 'Property Manager'}
              </p>

              {/* Stats & Call */}
              <div className="flex w-full gap-4 mb-6">
                <div className="flex-1 bg-surface border border-borderLight rounded-xl py-3 px-4 flex flex-col items-center justify-center shadow-[0_2px_8px_rgba(0,0,0,0.05)]">
                  <span className="text-2xl font-black text-textPrimary mb-1">{listings.length}</span>
                  <span className="text-xs text-textSecondary">Active Listings</span>
                </div>
                
                {!isPreview && (
                <button
                  onClick={handleCall}
                  className="flex-1 bg-primary rounded-xl flex items-center justify-center gap-2 shadow-[0_4px_12px_rgba(107,79,58,0.25)] active:scale-95 transition-transform"
                >
                  <CallIcon size={20} className="text-white" variant="solid" />
                  <span className="text-sm font-bold text-white">Call Now</span>
                </button>
                )}
              </div>

              {/* Actions */}
              {!isPreview && (
              <div className="flex w-full gap-4 mb-6">
                <button 
                  onClick={() => setShowRatingModal(true)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border border-borderLight active:bg-surfaceLight transition-colors"
                >
                  <StarIcon size={18} className="text-textPrimary" />
                  <span className="text-sm font-bold text-textPrimary">Add a rating</span>
                </button>
                <button 
                  onClick={() => setShowReportModal(true)}
                  className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border border-error/30 active:bg-error/10 transition-colors"
                >
                  <Alert02Icon size={18} className="text-error" />
                  <span className="text-sm font-bold text-error">Report Agent</span>
                </button>
              </div>
              )}

              <div className="w-full h-px bg-borderLight mb-6" />

              {/* Company Website */}
              {agent.companyWebsite && (
                <a
                  href={agent.companyWebsite.startsWith('http') ? agent.companyWebsite : `https://${agent.companyWebsite}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-3 w-full mb-6 p-3 rounded-xl bg-surface border border-borderLight hover:bg-surfaceLight transition-colors"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary shrink-0"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>
                  <span className="text-sm font-semibold text-primary truncate">{agent.companyWebsite}</span>
                </a>
              )}

              {/* Listings */}
              <div className="w-full mb-8">
                <h3 className="text-lg font-bold text-textPrimary mb-4">Listings by {agent.fullName?.split(' ')[0] || 'Agent'}</h3>
                
                {listings.length === 0 ? (
                  <EmptyState compact illustration="listings" title="No active listings" description="This agent has nothing listed right now. Check back later." />
                ) : (
                  <div className="grid grid-cols-2 gap-4">
                    {listings.map(listing => (
                      <div 
                        key={listing._id}
                        className="bg-surface rounded-2xl overflow-hidden border border-borderLight active:scale-[0.98] transition-transform shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
                        onClick={() => navigate(`/listing/${listing._id}`)}
                      >
                        <div className="w-full h-32 bg-surfaceLight relative">
                          <img 
                            src={listing.images[0] || 'https://via.placeholder.com/300?text=No+Image'} 
                            alt={listing.title}
                            className="w-full h-full object-cover"
                          />
                          {listing.propertyType === 'shortlet' && (
                            <div className="absolute top-2 left-2 bg-primary px-2 py-1 rounded text-[10px] font-bold text-white">
                              Shortlet
                            </div>
                          )}
                        </div>
                        <div className="p-3">
                          <p className="font-bold text-textPrimary text-xs truncate mb-1">{listing.title}</p>
                          <p className="text-primary font-black text-sm">
                            {cardPrice(listing)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="w-full h-px bg-borderLight mb-6" />

              {/* Reviews */}
              <div className={`w-full ${isPreview ? 'pb-36' : 'pb-8'}`}>
                <h3 className="text-lg font-bold text-textPrimary mb-4">Reviews</h3>
                
                {reviews.length === 0 ? (
                  <EmptyState compact illustration="reviews" title="No reviews yet" description="Renters who have dealt with this agent can leave the first review." />
                ) : (
                  <div className="space-y-4">
                    {reviews.map((review, i) => (
                      <div key={i} className="bg-surface p-4 rounded-2xl shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-borderLight">
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-textPrimary">{review.reviewerId?.fullName || 'User'}</span>
                            {review.hasBooked && (
                              <div className="flex items-center gap-1 bg-primary/10 px-2 py-0.5 rounded-full">
                                <CheckmarkBadge01Icon size={12} className="text-primary" variant="solid" />
                                <span className="text-[10px] font-bold text-primary uppercase">Booked</span>
                              </div>
                            )}
                          </div>
                          <div className="flex gap-0.5">
                            {[...Array(5)].map((_, idx) => (
                              <StarIcon key={idx} size={14} className={idx < review.rating ? "text-[#F59E0B]" : "text-border"} variant={idx < review.rating ? "solid" : "stroke"} />
                            ))}
                          </div>
                        </div>
                        <p className="text-sm text-textSecondary leading-relaxed">{review.comment}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      </div>

      {/* Signed-out visitor: invite them to sign in or sign up, then bring them back here. */}
      {isPreview && (
        <div className="fixed bottom-0 left-0 right-0 max-w-md mx-auto p-4 bg-white border-t border-borderLight z-30 pb-safe-bottom">
          <p className="text-xs text-textSecondary text-center mb-3">
            Sign in or create an account to call, book or chat with {agent.fullName?.split(' ')[0] || 'this agent'}.
          </p>
          <div className="flex gap-3">
            <Button
              fullWidth
              variant="outline"
              onClick={() => { setReturnTo(`/agent/${id}`); navigate('/login'); }}
            >
              Sign in
            </Button>
            <Button
              fullWidth
              onClick={() => { setReturnTo(`/agent/${id}`); navigate('/auth/role'); }}
              className="bg-[#3E1F0A] text-[#FFF8E1] hover:bg-[#3E1F0A]/90"
            >
              Sign up
            </Button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AgentReportModal
        visible={showReportModal}
        onClose={() => setShowReportModal(false)}
        agentName={agent.fullName || agent.name || 'Agent'}
        targetId={id as string}
      />

      <AddRatingModal
        visible={showRatingModal}
        onClose={() => setShowRatingModal(false)}
        agentName={agent.fullName || agent.name || 'Agent'}
        onSubmit={async (rating, comment) => {
          try {
            await userService.submitAgentReview(id as string, rating, comment);
            customAlert('Review submitted successfully!', 'Success', 'success');
            // Refresh reviews
            const reviewsRes = await userService.getAgentReviews(id as string);
            if (reviewsRes.success && reviewsRes.data?.reviews) {
              setReviews(reviewsRes.data.reviews);
            }
          } catch (error: any) {
            const apiError = getApiError(error, 'Failed to submit review');
            if (apiError.code === ERROR_CODE.FORBIDDEN) {
              customAlert(apiError.message || 'You can only review agents you have successfully booked with.', 'Error', 'error');
            } else {
              customAlert(apiError.message, 'Error', 'error');
            }
          }
        }}
      />
    </AppShell>
  );
}
