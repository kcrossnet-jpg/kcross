import React from 'react';
import { RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { CATEGORIES, PRODUCTS } from '../data/catalog';
import { CategoryId, Product } from '../types/store';
import { filterProducts } from '../utils/storeLogic';
import { ProductCard } from './ProductCard';

interface CatalogViewProps {
  category: CategoryId;
  subCategory: string;
  brand: string;
  searchQuery: string;
  dealOnly: boolean;
  sortBy: 'featured' | 'price-asc' | 'price-desc' | 'discount';
  wishlistIds: string[];
  onChangeCategory: (cat: CategoryId) => void;
  onChangeSubCategory: (sub: string) => void;
  onChangeBrand: (brand: string) => void;
  onChangeSearch: (q: string) => void;
  onToggleDealOnly: (val: boolean) => void;
  onChangeSort: (sort: 'featured' | 'price-asc' | 'price-desc' | 'discount') => void;
  onResetFilters: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  category,
  subCategory,
  brand,
  searchQuery,
  dealOnly,
  sortBy,
  wishlistIds,
  onChangeCategory,
  onChangeSubCategory,
  onChangeBrand,
  onChangeSearch,
  onToggleDealOnly,
  onChangeSort,
  onResetFilters,
  onSelectProduct,
  onQuickAdd,
  onToggleWishlist,
}) => {
  const scopedProducts =
    category === 'all' ? PRODUCTS : PRODUCTS.filter((p) => p.category === category);
  const brandCountMap = new Map<string, number>();
  for (const item of scopedProducts) {
    brandCountMap.set(item.brand, (brandCountMap.get(item.brand) ?? 0) + 1);
  }
  const uniqueBrands = Array.from(brandCountMap.keys()).sort();
  const activeCatInfo = CATEGORIES.find((c) => c.id === category);

  const handleCategorySwitch = (nextCategory: CategoryId) => {
    onChangeCategory(nextCategory);
    onChangeSubCategory('all');
    if (brand !== 'all' && nextCategory !== 'all') {
      const hasBrandInNext = PRODUCTS.some(
        (p) =>
          p.category === nextCategory &&
          p.brand.toLowerCase() === brand.toLowerCase()
      );
      if (!hasBrandInNext) {
        onChangeBrand('all');
      }
    }
  };

  const handleBrandSwitch = (nextBrand: string) => {
    onChangeBrand(nextBrand);
    onChangeSubCategory('all');
    if (nextBrand !== 'all' && category === 'all') {
      const brandDepts = Array.from(
        new Set(
          PRODUCTS.filter(
            (p) => p.brand.toLowerCase() === nextBrand.toLowerCase()
          ).map((p) => p.category)
        )
      );
      if (brandDepts.length === 1) {
        onChangeCategory(brandDepts[0]);
      }
    }
  };

  const activeBrandDeptCounts =
    brand !== 'all'
      ? CATEGORIES.map((c) => ({
          cat: c,
          count: PRODUCTS.filter(
            (p) =>
              p.category === c.id &&
              p.brand.toLowerCase() === brand.toLowerCase()
          ).length,
        })).filter((entry) => entry.count > 0)
      : [];

  const results = filterProducts(PRODUCTS, {
    category,
    subCategory,
    brand,
    query: searchQuery,
    dealOnly,
    sortBy,
  });

  const hasActiveFilter =
    category !== 'all' ||
    subCategory !== 'all' ||
    brand !== 'all' ||
    searchQuery.trim() !== '' ||
    dealOnly;

  return (
    <section className="py-8 sm:py-10 space-y-6 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 border-b border-[#EAE1D8] pb-5 sm:pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C2410C]">
            {brand !== 'all' ? `${brand} Edit` : 'Complete Storefront Catalog'}
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-medium text-[#1C1613]">
            {activeCatInfo ? activeCatInfo.label : 'All Beauty Products'}
          </h1>
          <p className="mt-1.5 text-sm text-[#6E6058]">
            {activeCatInfo
              ? activeCatInfo.tagline
              : `Browse all ${PRODUCTS.length} curated skincare, makeup, haircare, fragrance, bath & appliance essentials.`}
          </p>
        </div>

        <span className="text-sm font-medium text-[#6E6058] tabular-nums">
          Showing {results.length} of {PRODUCTS.length} products
        </span>
      </div>

      {/* Category Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => handleCategorySwitch('all')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            category === 'all'
              ? 'bg-[#1C1613] text-white'
              : 'bg-white border border-[#EAE1D8] text-[#574B44] hover:border-[#1C1613]'
          }`}
        >
          All Departments
        </button>
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => handleCategorySwitch(cat.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              category === cat.id
                ? 'bg-[#C2410C] text-white'
                : 'bg-white border border-[#EAE1D8] text-[#574B44] hover:border-[#1C1613]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Multi-department breakdown when a cross-department brand is active */}
      {!activeCatInfo && activeBrandDeptCounts.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-[#6E6058] font-medium mr-1">
            {brand} in Departments:
          </span>
          <button
            type="button"
            onClick={() => handleCategorySwitch('all')}
            aria-pressed={category === 'all'}
            className="px-2.5 py-1 rounded-md font-medium border border-[#1C1613] bg-[#1C1613] text-white"
          >
            All ({activeBrandDeptCounts.reduce((sum, e) => sum + e.count, 0)})
          </button>
          {activeBrandDeptCounts.map(({ cat, count }) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategorySwitch(cat.id)}
              className="px-2.5 py-1 rounded-md font-medium border border-[#EAE1D8] bg-white text-[#574B44] hover:border-[#C2410C]"
            >
              {cat.label} ({count})
            </button>
          ))}
        </div>
      )}

      {/* Subcategories & Quick Brand Auto-Select if a specific category or brand is active */}
      {activeCatInfo && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-[#6E6058] font-medium mr-1">Focus:</span>
            <button
              type="button"
              onClick={() => onChangeSubCategory('all')}
              className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                subCategory === 'all'
                  ? 'bg-[#F3ECE4] text-[#1C1613]'
                  : 'text-[#6E6058] hover:text-[#1C1613]'
              }`}
            >
              All {activeCatInfo.label}
            </button>
            {activeCatInfo.subCategories.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => onChangeSubCategory(sub)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  subCategory.toLowerCase() === sub.toLowerCase()
                    ? 'bg-[#F3ECE4] text-[#1C1613]'
                    : 'text-[#6E6058] hover:text-[#1C1613]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-[#6E6058] font-medium mr-1">Brands:</span>
            <button
              type="button"
              onClick={() => handleBrandSwitch('all')}
              aria-pressed={brand === 'all'}
              className={`px-2.5 py-1 rounded-md font-medium border transition-colors ${
                brand === 'all'
                  ? 'border-[#1C1613] bg-[#1C1613] text-white'
                  : 'border-[#EAE1D8] bg-white text-[#574B44] hover:border-[#1C1613]'
              }`}
            >
              All ({uniqueBrands.length})
            </button>
            {uniqueBrands.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => handleBrandSwitch(b)}
                aria-pressed={brand.toLowerCase() === b.toLowerCase()}
                className={`px-2.5 py-1 rounded-md font-medium border transition-colors ${
                  brand.toLowerCase() === b.toLowerCase()
                    ? 'border-[#C2410C] bg-[#C2410C] text-white'
                    : 'border-[#EAE1D8] bg-white text-[#574B44] hover:border-[#C2410C]'
                }`}
              >
                {b} ({brandCountMap.get(b) ?? 0})
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search + Brand + Weekly Deal + Sort Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center bg-white border border-[#EAE1D8] rounded-xl p-3 sm:p-3.5">
        <div className="sm:col-span-2 lg:col-span-5 relative">
          <Search
            className="h-4 w-4 text-[#6E6058] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search by product, brand, or ingredient (e.g. CeraVe, Colorbar, Chicco, Chopard)"
            aria-label="Search catalog products"
            className="w-full rounded-lg border border-[#EAE1D8] bg-[#FCF9F5] pl-9 pr-3 py-2 text-sm text-[#1C1613] placeholder:text-[#8A7B72] focus:border-[#C2410C] focus:outline-none"
          />
        </div>

        <div className="lg:col-span-3">
          <label className="sr-only" htmlFor="brand-filter">
            Filter by brand
          </label>
          <select
            id="brand-filter"
            value={brand}
            onChange={(e) => handleBrandSwitch(e.target.value)}
            className="w-full rounded-lg border border-[#EAE1D8] bg-[#FCF9F5] px-3 py-2 text-sm text-[#1C1613] focus:border-[#C2410C] focus:outline-none"
          >
            <option value="all">All Brands ({uniqueBrands.length})</option>
            {uniqueBrands.map((b) => (
              <option key={b} value={b}>
                {b} ({brandCountMap.get(b) ?? 0})
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label className="sr-only" htmlFor="sort-select">
            Sort products
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) =>
              onChangeSort(
                e.target.value as 'featured' | 'price-asc' | 'price-desc' | 'discount'
              )
            }
            className="w-full rounded-lg border border-[#EAE1D8] bg-[#FCF9F5] px-3 py-2 text-sm text-[#1C1613] focus:border-[#C2410C] focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="discount">Highest Discount</option>
          </select>
        </div>

        <div className="sm:col-span-2 lg:col-span-2 flex items-center justify-between lg:justify-end gap-2">
          <button
            type="button"
            onClick={() => onToggleDealOnly(!dealOnly)}
            aria-pressed={dealOnly}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              dealOnly
                ? 'border-[#C2410C] bg-[#C2410C]/10 text-[#C2410C]'
                : 'border-[#EAE1D8] bg-[#FCF9F5] text-[#574B44] hover:text-[#1C1613]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deals Only</span>
          </button>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onResetFilters}
              aria-label="Reset all filters"
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#6E6058] hover:text-[#1C1613] whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Results Grid or Empty State */}
      {results.length === 0 ? (
        <div className="rounded-2xl border border-[#EAE1D8] bg-white p-8 sm:p-12 text-center">
          <h2 className="font-display text-2xl font-medium text-[#1C1613]">
            No matching products found
          </h2>
          <p className="mt-2 text-sm text-[#6E6058]">
            Try clearing a filter or searching for brands like CeraVe, Avene, Carolina Herrera, BBlunt, or OLAPLEX.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 rounded-lg bg-[#1C1613] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#332924]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {results.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onSelect={onSelectProduct}
              onQuickAdd={onQuickAdd}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </section>
  );
};
