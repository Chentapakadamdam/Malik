import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { FAQ_ITEMS } from '../data/seed';
import { useStore } from '../context/StoreContext';

export function FaqPage() {
  const { navigate } = useStore();
  const [openKey, setOpenKey] = useState<string>(FAQ_ITEMS[0].q);
  const groups = Array.from(new Set(FAQ_ITEMS.map((i) => i.group)));

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="mb-12 pb-8 border-b border-[#E8DAC8]">
        <p className="text-xs text-[#565A54] mb-2">Customer Care</p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] mb-3">
          Frequently Asked Questions
        </h1>
        <p className="text-[15px] text-[#565A54]">
          Everything you need to know about shipping, linen gift wrapping, personalization, and
          piece care.
        </p>
      </div>

      <div className="space-y-10">
        {groups.map((group) => (
          <section key={group}>
            <h2 className="font-sans text-xs font-semibold text-[#245C45] mb-3">{group}</h2>
            <div className="border-t border-[#E8DAC8]">
              {FAQ_ITEMS.filter((i) => i.group === group).map((item) => {
                const isOpen = openKey === item.q;
                return (
                  <div key={item.q} className="border-b border-[#E8DAC8]">
                    <button
                      type="button"
                      onClick={() => setOpenKey(isOpen ? '' : item.q)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left"
                    >
                      <span className="text-[15px] font-medium text-[#292D2A]">{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 text-[#565A54] shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="pb-5 text-sm text-[#565A54] leading-relaxed max-w-2xl">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      <div className="mt-14 p-7 bg-[#F6ECE0] border border-[#E8DAC8] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="font-display text-xl text-[#292D2A]">Still have a question?</h3>
          <p className="text-sm text-[#565A54] mt-1">
            Our studio answers messages Tuesday through Saturday.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate({ page: 'contact' })}
          className="px-5 py-2.5 text-sm font-medium bg-[#292D2A] text-white hover:bg-[#245C45] whitespace-nowrap self-start sm:self-auto"
        >
          Contact the Studio
        </button>
      </div>
    </div>
  );
}
