import React from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { IMAGES } from '../../data/catalog';
import { useStore } from '../../context/StoreContext';
import { ResilientImage } from '../ui/ResilientImage';

export const AboutPageView: React.FC = () => {
  const { navigateToHome, navigateToCategory, navigateToContact } = useStore();

  return (
    <section className="py-12 sm:py-16 lg:py-20 bg-[#FAF7F2]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 space-y-14">
        <div className="pb-6 border-b border-[#E5DACB]">
          <button
            type="button"
            onClick={navigateToHome}
            className="inline-flex items-center gap-2 text-xs font-medium text-[#5A1424] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs tracking-[0.18em] uppercase text-[#5A1424] font-medium">
              Our Heritage & Atelier
            </p>
            <h1 className="font-serif text-4xl sm:text-5xl font-semibold text-[#1F1718] leading-tight [text-wrap:balance]">
              Elegance Woven Between Tradition and Today
            </h1>
            <p className="text-[15px] text-[#3B2E30] leading-relaxed">
              Founded with a reverence for India’s living textile heritage, SWARGRANI bridges
              multi-generational weaving clusters in Chanderi, Varanasi, and Jaipur with modern
              Indo-Western tailoring.
            </p>
            <p className="text-[15px] text-[#3B2E30] leading-relaxed">
              Whether you choose a ready-to-wear stitched cape suit or an heirloom unstitched
              Banarasi dress material, every thread is inspected for lustre, drape, and enduring
              comfort.
            </p>
            <div className="pt-3 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigateToCategory('stitched-suits')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#5A1424] text-[#FAF7F2] text-xs font-semibold tracking-[0.12em] uppercase rounded-md hover:bg-[#440D19] transition-colors"
              >
                <span>Explore Collections</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={navigateToContact}
                className="inline-flex items-center gap-2 px-6 py-3 border border-[#5A1424]/45 text-[#5A1424] text-xs font-semibold tracking-[0.12em] uppercase rounded-md hover:bg-[#EBD2D4]/40 transition-colors"
              >
                <span>Visit Our Atelier</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-4">
            <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#E5DACB]">
              <ResilientImage
                src={IMAGES.designerIvoryJacket}
                alt="SWARGRANI ivory couture jacket craftsmanship"
                className="w-full h-full object-cover object-top"
              />
            </div>
            <div className="aspect-[3/4] rounded-lg overflow-hidden border border-[#E5DACB] translate-y-6">
              <ResilientImage
                src={IMAGES.festiveChampagneAnarkali}
                alt="SWARGRANI festive champagne gold anarkali"
                className="w-full h-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
