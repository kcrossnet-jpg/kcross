import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { BRANDS, CATEGORIES, PRODUCTS } from '../data/catalog';
import { BrandInfo, CategoryId } from '../types/store';
import { BrandLogo } from './BrandLogo';

interface BrandsViewProps {
  onSelectBrand: (brandName: string, preferredCategory?: CategoryId) => void;
}

export const BrandsView: React.FC<BrandsViewProps> = ({ onSelectBrand }) => {
  const [tier, setTier] = useState<'All' | BrandInfo['tier']>('All');
  const [department, setDepartment] = useState<CategoryId>('all');

  const tiers: Array<'All' | BrandInfo['tier']> = [
    'All',
    'Luxury',
    'Derm Skincare',
    'Salon Pro',
    'Everyday Beauty',
  ];

  const filtered = BRANDS.filter((b) => {
    if (tier !== 'All' && b.tier !== tier) return false;
    if (department !== 'all') {
      return PRODUCTS.some(
        (p) => p.category === department && p.brand.toLowerCase() === b.name.toLowerCase()
      );
    }
    return true;
  });

  return (
    <section className="py-10 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#EAE1D8] pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C2410C]">
            Authorized Retail Partners · {BRANDS.length} Brands
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-medium text-[#1C1613]">
            Curated Global &amp; Indian Brands
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6058] max-w-[60ch]">
            Every fragrance, bond-building hair formula, and dermatologist staple is sourced
            directly from authorized brand houses with batch traceability.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="sr-only" htmlFor="brands-dept-filter">
            Filter brands by department
          </label>
          <select
            id="brands-dept-filter"
            value={department}
            onChange={(e) => setDepartment(e.target.value as CategoryId)}
            className="rounded-lg border border-[#EAE1D8] bg-white px-3 py-2 text-xs font-semibold text-[#1C1613] focus:border-[#C2410C] focus:outline-none"
          >
            <option value="all">All Departments</option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap gap-1.5 bg-[#F3ECE4] p-1 rounded-lg">
            {tiers.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTier(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  tier === t
                    ? 'bg-white text-[#1C1613] shadow-xs'
                    : 'text-[#6E6058] hover:text-[#1C1613]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filtered.map((brand) => {
          const brandProducts = PRODUCTS.filter(
            (p) => p.brand.toLowerCase() === brand.name.toLowerCase()
          );
          const count = brandProducts.length;
          const depts = Array.from(
            new Set(
              brandProducts.map(
                (p) => CATEGORIES.find((c) => c.id === p.category)?.label ?? p.category
              )
            )
          );
          const preferredDept = department !== 'all' ? department : undefined;

          return (
            <article
              key={brand.id}
              className="flex flex-col justify-between rounded-xl border border-[#EAE1D8] bg-white p-5 transition-colors hover:border-[#C2410C]"
            >
              <div>
                <button
                  type="button"
                  onClick={() => onSelectBrand(brand.name, preferredDept)}
                  aria-label={`Browse ${brand.name} in Catalog`}
                  className="block w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] rounded-lg"
                >
                  <BrandLogo brandId={brand.id} brandName={brand.name} />
                </button>

                <div className="mt-4 flex items-center justify-between gap-2 text-xs text-[#6E6058]">
                  <span className="font-semibold text-[#C2410C]">{brand.tier}</span>
                  <span>{depts.length > 0 ? depts.join(' · ') : brand.origin}</span>
                </div>
                <h2 className="mt-1.5 font-display text-lg font-semibold text-[#1C1613]">
                  <button
                    type="button"
                    onClick={() => onSelectBrand(brand.name, preferredDept)}
                    className="text-left hover:text-[#C2410C] transition-colors focus-visible:outline-none focus-visible:underline"
                  >
                    {brand.name}
                  </button>
                </h2>
                <p className="mt-1.5 text-sm text-[#574B44] leading-relaxed">
                  {brand.specialty}
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#F5EFE8] flex items-center justify-between gap-3">
                <span className="text-xs text-[#6E6058] truncate">
                  Signature: <strong className="text-[#1C1613]">{brand.highlight}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => onSelectBrand(brand.name, preferredDept)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#C2410C] hover:underline whitespace-nowrap shrink-0"
                >
                  <span>{count > 0 ? `Shop (${count})` : 'Browse'}</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
