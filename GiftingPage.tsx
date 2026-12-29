import { useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { GiftOccasion } from '../types/store';
import { MEDIA } from '../data/media';
import { SmartImage } from '../components/ui/SmartImage';

const OCCASION_GUIDES: { occasion: GiftOccasion; desc: string }[] = [
  { occasion: 'Housewarming', desc: 'Wheel-thrown vessels, neutral throws, and welcoming cedar scent.' },
  { occasion: 'Wedding', desc: 'Heirloom mug pairs and matched European linen table sets.' },
  { occasion: 'Birthday', desc: 'Personalizable cotton journals, wax seals, and botanical care.' },
  { occasion: 'Thank You', desc: 'Under-PKR 15,000 studio favorites paired with handwritten note cards.' },
  { occasion: 'Anniversary', desc: 'Long-lasting handmade pairings stamped with custom initials.' },
  { occasion: 'Self-Care', desc: 'Mineral bath soaks, cold-process oat soaps, and clean soy candles.' },
];

export function GiftingPage() {
  const { navigate, submitContactMessage, state } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [quantity, setQuantity] = useState('15 – 30 gift boxes');
  const [eventDate, setEventDate] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState(false);

  const handleBulkSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || !message.trim()) return;
    submitContactMessage({
      type: 'Custom / Bulk Gifting',
      name,
      email,
      subject: `Custom gifting inquiry (${quantity})`,
      message,
      quantityEstimate: quantity,
      eventDate: eventDate || undefined,
    });
    setSent(true);
    setName('');
    setEmail('');
    setEventDate('');
    setMessage('');
  };

  return (
    <div className="bg-[#FFF8F0]">
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs text-[#565A54] mb-3">Gifting Services</p>
            <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] leading-tight mb-4">
              Effortless, plastic-free gifting for milestones &amp; gatherings.
            </h1>
            <p className="text-[15px] text-[#565A54] leading-relaxed mb-6">
              Every order leaves our studio dressed in unbleached tissue, cotton twill ribbon, and
              a handwritten letterpress card — with zero pricing slips inside. Upgrade any cart to
              our rigid ivory keepsake box for PKR{' '}
              {state.settings.keepsakeBoxPrice.toLocaleString('en-US')}.
            </p>
            <ul className="space-y-2.5 text-sm text-[#292D2A] mb-8">
              {[
                'Complimentary linen wrap & deckle-edge enclosure card',
                'Custom blind-debossed initials or woven monograms on select pieces',
                'Direct-to-recipient shipping with tracking updates',
                'Custom-curated event and client boxes (minimum 10 sets)',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#245C45] mt-0.5 shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div>
              <button
                type="button"
                onClick={() => navigate({ page: 'shop', category: 'curated-gift-boxes' })}
                className="px-6 py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
              >
                Shop Curated Gift Boxes
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 aspect-[4/3] lg:aspect-auto bg-[#F0E4D5] overflow-hidden">
            <SmartImage
              src={MEDIA.giftBox}
              alt="Rigid ivory keepsake gift box tied in deep pine cotton ribbon"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Shop by Occasion */}
      <section className="border-t border-[#E8DAC8] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-8">
            Find a Gift by Occasion
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {OCCASION_GUIDES.map((g) => (
              <button
                key={g.occasion}
                type="button"
                onClick={() => navigate({ page: 'shop', occasion: g.occasion })}
                className="p-6 text-left border border-[#E8DAC8] bg-[#FFF8F0] hover:border-[#245C45] transition-colors"
              >
                <h3 className="font-display text-xl font-medium text-[#292D2A] mb-1.5">
                  {g.occasion}
                </h3>
                <p className="text-sm text-[#565A54] leading-relaxed mb-3">{g.desc}</p>
                <span className="text-xs font-medium text-[#245C45]">Browse gifts →</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Custom / Event Bulk Inquiry Form */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-[#292D2A] mb-3">
              Custom Studio &amp; Event Orders
            </h2>
            <p className="text-sm text-[#565A54] leading-relaxed">
              Planning wedding welcome gifts, team appreciation parcels, or client thank-you boxes?
              Share your headcount and date below — our studio prepares custom letterpress cards
              and tailored groupings for orders of 10 or more.
            </p>
          </div>
          <form
            onSubmit={handleBulkSubmit}
            className="lg:col-span-7 bg-white border border-[#E8DAC8] p-6 sm:p-8 space-y-4"
          >
            {sent && (
              <div className="p-3 bg-[#E7F0EB] text-[#245C45] text-xs font-medium">
                Thank you — your inquiry has been logged in our studio inbox. We reply within one
                business day.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Your name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Email address *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Estimated quantity</label>
                <select
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                >
                  <option>10 – 15 gift boxes</option>
                  <option>15 – 30 gift boxes</option>
                  <option>30 – 75 gift boxes</option>
                  <option>75+ gift boxes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#565A54] mb-1">Target delivery date</label>
                <input
                  type="date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#565A54] mb-1">
                Tell us about the occasion &amp; preferred pieces *
              </label>
              <textarea
                rows={4}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Share budget per box, ribbon color preference, or note card text..."
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
            >
              Send Gifting Inquiry
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
