import { useStore } from '../context/StoreContext';

export function PolicyPage({ section }: { section: 'privacy' | 'terms' | 'shipping' }) {
  const { state, navigate } = useStore();

  const content = {
    shipping: {
      title: 'Shipping & Returns',
      updated: 'Updated December 2026',
      sections: [
        {
          h: 'Processing & Dispatch',
          p: 'In-stock handmade items dispatch from Brattleboro, Vermont within 1–2 business days. Monogrammed or custom-stamped pieces require one additional workshop day.',
        },
        {
          h: 'US Shipping Rates',
          p: `Standard ground shipping is PKR ${state.settings.standardShippingRate.toLocaleString('en-US')} and free on orders over PKR ${state.settings.freeShippingThreshold.toLocaleString('en-US')}. Express 2-day delivery is PKR ${state.settings.expressShippingRate.toLocaleString('en-US')}.`,
        },
        {
          h: '30-Day Returns & Transit Breakage',
          p: 'Unopened, non-personalized items may be returned within 30 days of delivery. Should ceramics or glass ever arrive damaged, email a photo to our studio within 7 days for an immediate free replacement.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      updated: 'Updated December 2026',
      sections: [
        {
          h: 'Information We Collect',
          p: 'We collect only the contact details, shipping addresses, gift card notes, and order preferences you choose to share during checkout or account creation.',
        },
        {
          h: 'How Your Data Is Used',
          p: 'Information is used solely to fulfill orders, write enclosure cards, provide customer support, and send seasonal studio notes if you explicitly opt in.',
        },
        {
          h: 'Third-Party Sharing',
          p: 'We never sell, rent, or trade customer email addresses or purchase histories with advertisers or outside marketplaces.',
        },
      ],
    },
    terms: {
      title: 'Terms of Service',
      updated: 'Updated December 2026',
      sections: [
        {
          h: 'Handmade Variation',
          p: 'Because our ceramics, soaps, linens, and cotton paper are produced in small studio batches, slight variations in mineral speckle, glaze tone, and weave are expected hallmarks of authentic craft.',
        },
        {
          h: 'Personalized Items',
          p: 'Monogrammed textiles, debossed journals, and custom-stamped stoneware are made to order and are final sale unless damaged in shipping.',
        },
        {
          h: 'Pricing & Promotions',
          p: 'Promotional codes may be applied one per order and cannot be combined with prior purchases. Taxes are calculated on the discounted subtotal.',
        },
      ],
    },
  }[section];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="flex flex-wrap gap-5 text-xs font-medium text-[#565A54] border-b border-[#E8DAC8] pb-4 mb-10">
        {(['shipping', 'privacy', 'terms'] as const).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => navigate({ page: 'policy', section: key })}
            className={
              section === key
                ? 'text-[#245C45] underline underline-offset-4'
                : 'hover:text-[#292D2A]'
            }
          >
            {key === 'shipping' ? 'Shipping & Returns' : key === 'privacy' ? 'Privacy Policy' : 'Terms of Service'}
          </button>
        ))}
      </div>

      <p className="text-xs text-[#6F726C] mb-2">{content.updated}</p>
      <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] mb-10">
        {content.title}
      </h1>

      <div className="space-y-8">
        {content.sections.map((s) => (
          <section key={s.h}>
            <h2 className="font-sans text-base font-semibold text-[#292D2A] mb-2">{s.h}</h2>
            <p className="text-sm text-[#565A54] leading-relaxed">{s.p}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
