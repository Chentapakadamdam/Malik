import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { INITIAL_JOURNAL } from '../data/seed';
import { SmartImage } from '../components/ui/SmartImage';

export function JournalPage({ slug }: { slug?: string }) {
  const { navigate } = useStore();

  if (slug) {
    const article = INITIAL_JOURNAL.find((a) => a.slug === slug);
    if (article) {
      return (
        <article className="max-w-3xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <button
            type="button"
            onClick={() => navigate({ page: 'journal' })}
            className="inline-flex items-center gap-1.5 text-xs text-[#565A54] hover:text-[#292D2A] mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Studio Journal</span>
          </button>

          <p className="text-xs text-[#6F726C] mb-3">
            {article.category} · {article.publishedAt} · {article.readTime}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] leading-tight mb-6">
            {article.title}
          </h1>

          <div className="aspect-[16/10] bg-[#F0E4D5] overflow-hidden mb-8">
            <SmartImage src={article.image} alt={article.title} className="w-full h-full object-cover" />
          </div>

          <div className="space-y-5 text-[15px] text-[#3A3F3B] leading-[1.75]">
            {article.body.map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>

          <div className="mt-12 pt-8 border-t border-[#E8DAC8] flex items-center justify-between">
            <button
              type="button"
              onClick={() => navigate({ page: 'journal' })}
              className="text-sm font-medium text-[#292D2A] hover:text-[#245C45]"
            >
              ← All Journal Stories
            </button>
            <button
              type="button"
              onClick={() => navigate({ page: 'shop' })}
              className="px-5 py-2.5 text-xs font-medium bg-[#245C45] text-white"
            >
              Shop the Collection
            </button>
          </div>
        </article>
      );
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-2xl mb-12 pb-8 border-b border-[#E8DAC8]">
        <p className="text-xs text-[#565A54] mb-2">Studio Notes</p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] mb-3">
          The Alder &amp; Moss Journal
        </h1>
        <p className="text-[15px] text-[#565A54] leading-relaxed">
          Short dispatches from our clay studio, sewing tables, and wrapping bench in southern
          Vermont.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {INITIAL_JOURNAL.map((article) => (
          <article key={article.id} className="group flex flex-col">
            <button
              type="button"
              onClick={() => navigate({ page: 'journal', slug: article.slug })}
              className="aspect-[4/3] bg-[#F0E4D5] overflow-hidden mb-4 text-left"
            >
              <SmartImage
                src={article.image}
                alt={article.title}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </button>
            <p className="text-xs text-[#6F726C] mb-1.5">
              {article.category} · {article.readTime}
            </p>
            <button
              type="button"
              onClick={() => navigate({ page: 'journal', slug: article.slug })}
              className="text-left font-display text-xl font-medium text-[#292D2A] group-hover:text-[#245C45] leading-snug mb-2"
            >
              {article.title}
            </button>
            <p className="text-sm text-[#565A54] leading-relaxed flex-1 mb-4">{article.excerpt}</p>
            <button
              type="button"
              onClick={() => navigate({ page: 'journal', slug: article.slug })}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#245C45] self-start"
            >
              <span>Read article</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
