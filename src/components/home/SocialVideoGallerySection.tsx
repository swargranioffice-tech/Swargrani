import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, Film, Instagram, Play, Sparkles } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { socialVideoService } from '../../services/socialVideoService';
import { SocialVideoItem, SocialVideoPlatform } from '../../types/store';
import { parseOfficialMetaVideoUrl } from '../../utils/socialVideoEmbed';

const FacebookMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.91h2.54V9.84c0-2.52 1.49-3.91 3.78-3.91 1.09 0 2.24.2 2.24.2v2.47h-1.26c-1.24 0-1.63.78-1.63 1.57v1.89h2.78l-.44 2.91h-2.34V22c4.78-.76 8.43-4.92 8.43-9.94z" />
  </svg>
);

interface LazyMetaEmbedProps {
  video: SocialVideoItem;
  featured?: boolean;
}

const LazyMetaVideoEmbed: React.FC<LazyMetaEmbedProps> = ({ video, featured = false }) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [shouldMountIframe, setShouldMountIframe] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const parsed = useMemo(
    () => parseOfficialMetaVideoUrl(video.videoUrl, video.platform),
    [video.videoUrl, video.platform]
  );

  useEffect(() => {
    const node = containerRef.current;
    if (!node || shouldMountIframe) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      setShouldMountIframe(true);
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldMountIframe(true);
          observer.disconnect();
        }
      },
      { rootMargin: '220px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [shouldMountIframe]);

  const isPortrait = parsed.aspectRatio !== 'landscape';
  const frameSizeClass = featured
    ? isPortrait
      ? 'aspect-[9/14] sm:aspect-[9/13] max-h-[560px]'
      : 'aspect-video min-h-[280px] sm:min-h-[360px]'
    : isPortrait
      ? 'aspect-[9/14] max-h-[500px]'
      : 'aspect-video';

  if (!parsed.ok || !parsed.embedSrc) {
    return (
      <div className="w-full aspect-[4/5] bg-[#F3EDE2] flex flex-col items-center justify-center p-6 text-center">
        <Film className="w-8 h-8 text-[#5A1424]/50 mb-2" />
        <p className="text-xs text-[#6B5D5F]">
          Preview unavailable for this link. Open directly on{' '}
          {video.platform === 'instagram' ? 'Instagram' : 'Facebook'}.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${frameSizeClass} bg-[#1A090E] overflow-hidden`}
    >
      {!shouldMountIframe || !iframeLoaded ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-[#2A0D15] to-[#1A090E] text-[#FAF7F2]/85 p-5 text-center">
          <div className="w-12 h-12 rounded-full border border-[#C8A464]/50 bg-[#5A1424]/70 flex items-center justify-center mb-3">
            <Play className="w-5 h-5 text-[#E2CCA2] ml-0.5" />
          </div>
          <p className="font-serif text-base text-[#FAF7F2] line-clamp-1">
            {video.title}
          </p>
          <p className="text-[11px] text-[#E2CCA2]/80 mt-1">
            {shouldMountIframe
              ? `Loading official ${video.platform === 'instagram' ? 'Instagram' : 'Facebook'} player...`
              : 'Scroll to load video'}
          </p>
          {!shouldMountIframe && (
            <button
              type="button"
              onClick={() => setShouldMountIframe(true)}
              className="mt-3 px-3 py-1.5 rounded-md border border-[#C8A464]/60 text-[11px] font-medium text-[#E2CCA2] hover:bg-[#C8A464] hover:text-[#230B12] transition-colors"
            >
              Load Video Now
            </button>
          )}
        </div>
      ) : null}

      {shouldMountIframe && (
        <iframe
          src={parsed.embedSrc}
          title={video.title}
          loading="lazy"
          allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          onLoad={() => setIframeLoaded(true)}
          className={`relative z-10 w-full h-full border-0 transition-opacity duration-300 ${
            iframeLoaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};

export const SocialVideoGallerySection: React.FC = () => {
  const { storeSettings, userProfile, navigateToAdmin } = useStore();
  const [videos, setVideos] = useState<SocialVideoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [platformFilter, setPlatformFilter] = useState<'all' | SocialVideoPlatform>('all');

  useEffect(() => {
    const unsub = socialVideoService.subscribePublishedVideos((items) => {
      setVideos(items);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const hasInstagram = useMemo(
    () => videos.some((v) => v.platform === 'instagram'),
    [videos]
  );
  const hasFacebook = useMemo(
    () => videos.some((v) => v.platform === 'facebook'),
    [videos]
  );

  const filteredVideos = useMemo(() => {
    if (platformFilter === 'all') return videos;
    return videos.filter((v) => v.platform === platformFilter);
  }, [videos, platformFilter]);

  const featuredVideo = useMemo(
    () => filteredVideos.find((v) => v.featured) ?? null,
    [filteredVideos]
  );

  const galleryVideos = useMemo(
    () =>
      featuredVideo
        ? filteredVideos.filter((v) => v.id !== featuredVideo.id)
        : filteredVideos,
    [filteredVideos, featuredVideo]
  );

  const instagramProfileUrl = storeSettings.instagramUrl || 'https://instagram.com/swargrani';
  const facebookProfileUrl = storeSettings.facebookUrl || 'https://facebook.com/swargrani';

  return (
    <section
      id="watch-our-latest-videos"
      aria-labelledby="watch-our-latest-videos-heading"
      className="py-16 lg:py-24 bg-[#F3EDE2]/65 border-t border-[#E5DACB]"
    >
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10 lg:mb-12">
          <div className="space-y-2.5 max-w-2xl">
            <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#8B6B32]">
              SWARGRANI Atelier Lookbook
            </p>
            <h2
              id="watch-our-latest-videos-heading"
              className="font-serif text-3xl sm:text-4xl lg:text-[42px] font-semibold text-[#1F1718] leading-tight text-balance"
            >
              Watch Our Latest Videos
            </h2>
            <p className="text-sm sm:text-[15px] text-[#6B5D5F] leading-relaxed">
              Experience fabric drape, hand-embroidered zardozi detail, and festive styling reels
              straight from our official Instagram and Facebook showcases.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {hasInstagram && hasFacebook && (
              <div
                role="tablist"
                aria-label="Filter videos by platform"
                className="inline-flex items-center p-1 rounded-lg bg-[#FAF7F2] border border-[#E5DACB]"
              >
                {(
                  [
                    { id: 'all', label: 'All Videos' },
                    { id: 'instagram', label: 'Instagram' },
                    { id: 'facebook', label: 'Facebook' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={platformFilter === tab.id}
                    onClick={() => setPlatformFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                      platformFilter === tab.id
                        ? 'bg-[#5A1424] text-[#FAF7F2]'
                        : 'text-[#6B5D5F] hover:text-[#1F1718]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {userProfile.isAdmin && (
              <button
                type="button"
                onClick={() => navigateToAdmin('videos')}
                className="px-3.5 py-2 rounded-lg border border-[#C8A464] text-xs font-semibold text-[#5A1424] hover:bg-[#5A1424] hover:text-[#FAF7F2] transition-colors whitespace-nowrap"
              >
                Manage Videos
              </button>
            )}
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-xl bg-[#FAF7F2] border border-[#E5DACB] overflow-hidden animate-pulse"
              >
                <div className="aspect-[9/13] bg-[#E9DFD0]" />
                <div className="p-5 space-y-2.5">
                  <div className="h-3 w-24 bg-[#E9DFD0] rounded" />
                  <div className="h-5 w-3/4 bg-[#E9DFD0] rounded" />
                  <div className="h-3 w-full bg-[#E9DFD0] rounded" />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State (No videos published in Firestore yet) */}
        {!loading && videos.length === 0 && (
          <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DACB] p-8 sm:p-12 text-center max-w-3xl mx-auto">
            <div className="w-14 h-14 rounded-full bg-[#F3EDE2] border border-[#C8A464]/50 flex items-center justify-center mx-auto mb-4 text-[#5A1424]">
              <Film className="w-6 h-6" />
            </div>
            <h3 className="font-serif text-2xl font-semibold text-[#1F1718]">
              New Atelier Reels Coming Soon
            </h3>
            <p className="text-sm text-[#6B5D5F] mt-2 max-w-lg mx-auto leading-relaxed">
              Follow SWARGRANI on Instagram and Facebook for behind-the-scenes draping, bridal
              trousseau showcases, and new stitched &amp; unstitched suit launches.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <a
                href={instagramProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-[0.04em] transition-colors"
              >
                <Instagram className="w-4 h-4 text-[#E2CCA2]" />
                <span>Watch on Instagram</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
              <a
                href={facebookProfileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#5A1424]/30 hover:border-[#5A1424] bg-white text-[#5A1424] text-xs font-semibold tracking-[0.04em] transition-colors"
              >
                <FacebookMark className="w-4 h-4" />
                <span>Watch on Facebook</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" />
              </a>
              {userProfile.isAdmin && (
                <button
                  type="button"
                  onClick={() => navigateToAdmin('videos')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#C8A464] text-[#5A1424] hover:bg-[#F3EDE2] text-xs font-semibold transition-colors"
                >
                  <span>Add First Video in Admin</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Featured Video Spotlight */}
        {!loading && featuredVideo && (
          <div className="mb-10 rounded-2xl bg-[#FAF7F2] border border-[#C8A464]/55 overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch shadow-xs">
            <div className="lg:col-span-5 bg-[#1A090E] flex items-center justify-center">
              <LazyMetaVideoEmbed video={featuredVideo} featured />
            </div>

            <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B5D5F]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#8B6B32]">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Featured Showcase</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#5A1424]">
                    {featuredVideo.platform === 'instagram' ? (
                      <>
                        <Instagram className="w-3.5 h-3.5" />
                        <span>Instagram Reel</span>
                      </>
                    ) : (
                      <>
                        <FacebookMark className="w-3.5 h-3.5" />
                        <span>Facebook Video</span>
                      </>
                    )}
                  </span>
                </div>

                <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-[#1F1718] leading-snug">
                  {featuredVideo.title}
                </h3>

                {featuredVideo.description && (
                  <p className="text-sm sm:text-[15px] text-[#6B5D5F] leading-relaxed max-w-2xl">
                    {featuredVideo.description}
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-[#E5DACB] flex flex-wrap items-center justify-between gap-4">
                <a
                  href={featuredVideo.videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#5A1424] hover:bg-[#440D19] text-[#FAF7F2] text-xs font-semibold tracking-[0.04em] transition-colors"
                >
                  {featuredVideo.platform === 'instagram' ? (
                    <Instagram className="w-4 h-4 text-[#E2CCA2]" />
                  ) : (
                    <FacebookMark className="w-4 h-4 text-[#E2CCA2]" />
                  )}
                  <span>
                    {featuredVideo.platform === 'instagram'
                      ? 'Watch on Instagram'
                      : 'Watch on Facebook'}
                  </span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                </a>

                <span className="text-xs text-[#6B5D5F]">
                  Official {featuredVideo.platform === 'instagram' ? 'Instagram' : 'Facebook'} Embed
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Responsive Video Cards Grid */}
        {!loading && galleryVideos.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {galleryVideos.map((video) => {
              const isInstagram = video.platform === 'instagram';
              return (
                <article
                  key={video.id}
                  className="rounded-xl bg-[#FAF7F2] border border-[#E5DACB] overflow-hidden flex flex-col hover:border-[#C8A464]/80 transition-colors"
                >
                  <LazyMetaVideoEmbed video={video} />

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-xs text-[#6B5D5F]">
                        <span className="inline-flex items-center gap-1.5 font-medium text-[#5A1424]">
                          {isInstagram ? (
                            <>
                              <Instagram className="w-3.5 h-3.5" />
                              <span>Instagram Reel</span>
                            </>
                          ) : (
                            <>
                              <FacebookMark className="w-3.5 h-3.5" />
                              <span>Facebook Video</span>
                            </>
                          )}
                        </span>
                      </div>

                      <h3 className="font-serif text-xl font-semibold text-[#1F1718] leading-snug">
                        {video.title}
                      </h3>

                      {video.description && (
                        <p className="text-xs sm:text-sm text-[#6B5D5F] leading-relaxed line-clamp-3">
                          {video.description}
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E9DFD0]">
                      <a
                        href={video.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5A1424] hover:text-[#440D19] transition-colors"
                      >
                        {isInstagram ? (
                          <Instagram className="w-3.5 h-3.5 text-[#8B6B32]" />
                        ) : (
                          <FacebookMark className="w-3.5 h-3.5 text-[#8B6B32]" />
                        )}
                        <span>
                          {isInstagram ? 'Watch on Instagram' : 'Watch on Facebook'}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
