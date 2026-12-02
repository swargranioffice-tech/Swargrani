import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Calendar, Clock, Sparkles, Tag } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ResilientImage } from '../ui/ResilientImage';

export const BlogView: React.FC<{ slug?: string }> = ({ slug }) => {
  const {
    publishedBlogs,
    navigateToBlogs,
    navigateToBlogPost,
    navigateToCategory,
  } = useStore();

  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(publishedBlogs.map((b) => b.category)))],
    [publishedBlogs]
  );

  const activePost = useMemo(
    () => (slug ? publishedBlogs.find((b) => b.slug === slug) : undefined),
    [publishedBlogs, slug]
  );

  const filteredPosts = useMemo(() => {
    if (selectedCategory === 'All') return publishedBlogs;
    return publishedBlogs.filter((b) => b.category === selectedCategory);
  }, [publishedBlogs, selectedCategory]);

  if (slug && activePost) {
    const relatedPosts = publishedBlogs.filter((b) => b.slug !== activePost.slug).slice(0, 2);
    const updatedDate = new Date(activePost.updatedAtMs || activePost.createdAtMs || Date.now()).toLocaleDateString(
      'en-IN',
      { day: 'numeric', month: 'long', year: 'numeric' }
    );

    return (
      <article className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
        <button
          type="button"
          onClick={navigateToBlogs}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#5A1424] hover:text-[#8B1E2B]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to SWARGRANI Journal</span>
        </button>

        <header className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B5D5F]">
            <span className="px-2.5 py-1 rounded-sm bg-[#F3EDE2] text-[#5A1424] font-semibold uppercase tracking-wider">
              {activePost.category}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#C8A464]" />
              <span>{updatedDate}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#C8A464]" />
              <span>{activePost.readTimeMinutes} min read</span>
            </span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl font-semibold text-[#1F1718] leading-tight">
            {activePost.title}
          </h1>
          <p className="text-base sm:text-lg text-[#4A3B3D] leading-relaxed">{activePost.excerpt}</p>
          <p className="text-xs uppercase tracking-[0.12em] text-[#6B5D5F]">
            By <span className="text-[#1F1718] font-semibold">{activePost.author}</span>
          </p>
        </header>

        <div className="rounded-2xl overflow-hidden border border-[#E5DACB] aspect-[16/9] bg-[#F3EDE2]">
          <ResilientImage
            src={activePost.coverImage}
            alt={activePost.title}
            className="w-full h-full object-cover object-center"
          />
        </div>

        <div className="prose prose-stone max-w-none space-y-5 text-[15px] sm:text-base text-[#2D2224] leading-[1.85]">
          {activePost.content.split(/\n\s*\n/).map((para, idx) => (
            <p key={idx}>{para.trim()}</p>
          ))}
        </div>

        {activePost.tags.length > 0 && (
          <div className="pt-6 border-t border-[#E5DACB] flex flex-wrap items-center gap-2">
            <Tag className="w-4 h-4 text-[#C8A464]" />
            {activePost.tags.map((tag) => (
              <span
                key={tag}
                className="px-3 py-1 rounded-sm bg-[#F3EDE2] border border-[#E5DACB] text-xs font-medium text-[#5A1424]"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="rounded-2xl bg-[#230B12] text-[#FAF7F2] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs uppercase tracking-[0.18em] text-[#E2CCA2]">Shop the Story</p>
            <h2 className="font-serif text-2xl font-semibold">Explore SWARGRANI Ensembles</h2>
            <p className="text-sm text-[#E9DFD0]/80">
              Discover hand-finished stitched suits, unstitched weaves, and sculpted Indo-Western capes.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              type="button"
              onClick={() => navigateToCategory('indo-western')}
              className="px-5 py-2.5 rounded-md bg-[#C8A464] text-[#1F1718] text-xs font-semibold uppercase tracking-wider hover:bg-[#E2CCA2] transition-colors"
            >
              Indo-Western
            </button>
            <button
              type="button"
              onClick={() => navigateToCategory('stitched-suits')}
              className="px-5 py-2.5 rounded-md border border-[#C8A464]/50 text-[#FAF7F2] text-xs font-semibold uppercase tracking-wider hover:bg-white/10 transition-colors"
            >
              Stitched Suits
            </button>
          </div>
        </div>

        {relatedPosts.length > 0 && (
          <section className="pt-6 space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-[#1F1718]">More from the Journal</h2>
            <div className="grid sm:grid-cols-2 gap-6">
              {relatedPosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => navigateToBlogPost(post.slug)}
                  className="text-left group rounded-xl border border-[#E5DACB] bg-white overflow-hidden hover:border-[#C8A464] transition-all"
                >
                  <div className="aspect-[16/10] overflow-hidden bg-[#F3EDE2]">
                    <ResilientImage
                      src={post.coverImage}
                      alt={post.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <span className="text-[11px] uppercase tracking-wider font-semibold text-[#5A1424]">
                      {post.category}
                    </span>
                    <h3 className="font-serif text-xl font-semibold text-[#1F1718] group-hover:text-[#5A1424]">
                      {post.title}
                    </h3>
                    <p className="text-xs text-[#6B5D5F] line-clamp-2">{post.excerpt}</p>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </article>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-10 sm:py-14 space-y-10">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <p className="text-xs uppercase tracking-[0.22em] text-[#8B5E1A] font-semibold inline-flex items-center gap-2">
          <BookOpen className="w-3.5 h-3.5" />
          <span>The SWARGRANI Journal</span>
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1F1718]">
          Craftsmanship, Textiles &amp; Styling Notes
        </h1>
        <p className="text-sm sm:text-base text-[#5E5052]">
          Inside stories from our Kolkata &amp; Jaipur ateliers celebrating handloom silks, zardozi artistry,
          and contemporary Indo-Western silhouettes.
        </p>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-4 py-2 rounded-md text-xs font-semibold tracking-wider uppercase transition-colors ${
              selectedCategory === cat
                ? 'bg-[#5A1424] text-[#FAF7F2]'
                : 'bg-white border border-[#E5DACB] text-[#3B2E30] hover:border-[#5A1424]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-[#E5DACB] bg-white p-12 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-[#C8A464] mx-auto" />
          <p className="font-serif text-2xl text-[#1F1718]">No journal stories in this category yet.</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-8">
          {filteredPosts.map((post) => (
            <article
              key={post.id}
              className="group bg-white rounded-2xl border border-[#E5DACB] overflow-hidden shadow-xs hover:shadow-md hover:border-[#C8A464] transition-all flex flex-col"
            >
              <button
                type="button"
                onClick={() => navigateToBlogPost(post.slug)}
                className="aspect-[16/10] w-full overflow-hidden bg-[#F3EDE2] text-left"
              >
                <ResilientImage
                  src={post.coverImage}
                  alt={post.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </button>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-[#6B5D5F]">
                    <span className="font-semibold text-[#5A1424]">{post.category}</span>
                    <span>{post.readTimeMinutes} min read</span>
                  </div>
                  <h2 className="font-serif text-2xl font-semibold text-[#1F1718] leading-snug">
                    <button
                      type="button"
                      onClick={() => navigateToBlogPost(post.slug)}
                      className="text-left hover:text-[#5A1424] transition-colors"
                    >
                      {post.title}
                    </button>
                  </h2>
                  <p className="text-sm text-[#5E5052] leading-relaxed">{post.excerpt}</p>
                </div>

                <div className="pt-3 border-t border-[#F0E7D8] flex items-center justify-between text-xs">
                  <span className="text-[#6B5D5F]">{post.author}</span>
                  <button
                    type="button"
                    onClick={() => navigateToBlogPost(post.slug)}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#5A1424] hover:text-[#8B1E2B]"
                  >
                    <span>Read Story</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
