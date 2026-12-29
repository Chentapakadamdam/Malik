import { useState, type FormEvent } from 'react';
import { Mail, MapPin, MessageCircle, Phone, Clock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ContactMessage } from '../types/store';

export function ContactPage() {
  const { state, submitContactMessage } = useStore();
  const [type, setType] = useState<ContactMessage['type']>('General Inquiry');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@') || !subject.trim() || !message.trim()) return;
    submitContactMessage({ type, name, email, phone: phone || undefined, subject, message });
    setSubmitted(true);
    setName('');
    setEmail('');
    setPhone('');
    setSubject('');
    setMessage('');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-2xl mb-12 pb-8 border-b border-[#E8DAC8]">
        <p className="text-xs text-[#565A54] mb-2">Get in Touch</p>
        <h1 className="font-display text-3xl sm:text-4xl font-medium text-[#292D2A] mb-3">
          Contact Our Studio
        </h1>
        <p className="text-[15px] text-[#565A54]">
          Questions about an order, restock timing, or custom wrapping? Every message goes directly
          to our Brattleboro workshop team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-4 space-y-6 text-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-4 h-4 text-[#245C45] mt-1 shrink-0" />
            <div>
              <p className="font-medium text-[#292D2A]">Studio &amp; Pickup Bench</p>
              <p className="text-[#565A54] mt-0.5">{state.settings.studioAddress}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Mail className="w-4 h-4 text-[#245C45] mt-1 shrink-0" />
            <div>
              <p className="font-medium text-[#292D2A]">Email</p>
              <p className="text-[#565A54] mt-0.5">{state.settings.supportEmail}</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <Phone className="w-4 h-4 text-[#245C45] mt-1 shrink-0" />
            <div>
              <p className="font-medium text-[#292D2A]">Phone</p>
              <p className="text-[#565A54] mt-0.5 tabular-nums">{state.settings.supportPhone}</p>
            </div>
          </div>
          {state.settings.whatsappNumber && (
            <div className="flex items-start gap-3">
              <MessageCircle className="w-4 h-4 text-[#245C45] mt-1 shrink-0" />
              <div>
                <p className="font-medium text-[#292D2A]">WhatsApp</p>
                <p className="text-[#565A54] mt-0.5 tabular-nums">
                  {state.settings.whatsappNumber}
                </p>
              </div>
            </div>
          )}
          <div className="flex items-start gap-3">
            <Clock className="w-4 h-4 text-[#245C45] mt-1 shrink-0" />
            <div>
              <p className="font-medium text-[#292D2A]">Workshop Hours</p>
              <p className="text-[#565A54] mt-0.5">{state.settings.studioHours}</p>
            </div>
          </div>
          {state.settings.supportInfo && (
            <div className="pt-4 border-t border-[#E8DAC8]">
              <p className="font-medium text-[#292D2A] mb-1">Customer Support</p>
              <p className="text-[#565A54] whitespace-pre-line">{state.settings.supportInfo}</p>
            </div>
          )}
          {state.settings.businessInfo && (
            <div className="pt-4 border-t border-[#E8DAC8]">
              <p className="font-medium text-[#292D2A] mb-1">Business Information</p>
              <p className="text-[#565A54] whitespace-pre-line">{state.settings.businessInfo}</p>
            </div>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 bg-white border border-[#E8DAC8] p-6 sm:p-8 space-y-4"
        >
          {submitted && (
            <div className="p-3.5 bg-[#E7F0EB] text-[#245C45] text-xs font-medium">
              Message received — thank you for writing! Our studio team will reply within one
              business day.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-[#565A54] mb-1">Topic</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ContactMessage['type'])}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              >
                <option>General Inquiry</option>
                <option>Order Support</option>
                <option>Custom / Bulk Gifting</option>
              </select>
            </div>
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
            <div>
              <label className="block text-xs text-[#565A54] mb-1">Phone (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs text-[#565A54] mb-1">Subject *</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
            />
          </div>

          <div>
            <label className="block text-xs text-[#565A54] mb-1">Message *</label>
            <textarea
              rows={5}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3 py-2.5 text-sm bg-[#FFF8F0] border border-[#D6C3AC]"
            />
          </div>

          <button
            type="submit"
            className="px-6 py-3 text-sm font-medium bg-[#245C45] text-white hover:bg-[#1B4735]"
          >
            Send Message
          </button>
        </form>
      </div>
    </div>
  );
}
