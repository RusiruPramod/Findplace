import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Mail, Phone } from 'lucide-react';
import { BRAND } from '../../config/brand';
import { isFirebaseConfigured, isGoogleMapsConfigured } from '../../config/firebase';

export default function Footer() {
  return (
    <footer className="border-t border-slate-100 bg-slate-50/70 pb-24 pt-12 lg:pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-1">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                <MapPin className="h-5 w-5" />
              </div>
              <span className="text-lg font-extrabold text-slate-900">{BRAND.name}</span>
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-slate-500">{BRAND.tagline}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200">
                Firebase: {isFirebaseConfigured ? 'Connected' : 'Demo Mode'}
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 ring-1 ring-slate-200">
                Maps: {isGoogleMapsConfigured ? 'Google Maps' : 'OpenStreetMap (Free)'}
              </span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Explore Colombo</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/explore?gender=female" className="hover:text-brand-600">Female Boardings</Link></li>
              <li><Link to="/explore?gender=male" className="hover:text-brand-600">Male Boardings</Link></li>
              <li><Link to="/explore?gender=both" className="hover:text-brand-600">Mixed / Couples</Link></li>
              <li><Link to="/explore?propertyType=annex" className="hover:text-brand-600">Annexes &amp; Studios</Link></li>
              <li><Link to="/map" className="hover:text-brand-600">Map Explorer</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">For Universities</h4>
            <ul className="mt-3 space-y-2 text-sm text-slate-500">
              <li><Link to="/explore?university=uoc" className="hover:text-brand-600">University of Colombo</Link></li>
              <li><Link to="/explore?university=usj" className="hover:text-brand-600">University of Sri Jayewardenepura</Link></li>
              <li><Link to="/explore?university=uom" className="hover:text-brand-600">University of Moratuwa</Link></li>
              <li><Link to="/explore?university=sliit" className="hover:text-brand-600">SLIIT Malabe</Link></li>
              <li><Link to="/owner" className="hover:text-brand-600">List Your Property</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900">Contact</h4>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-500">
              <li className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-brand-600" />
                {BRAND.supportEmail}
              </li>
              <li className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-brand-600" />
                {BRAND.supportPhone}
              </li>
            </ul>
            <p className="mt-4 text-xs text-slate-400">
              Phase 1 live in Colombo District. Expanding across Western Province and all 25 districts of Sri Lanka.
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-200/70 pt-6 text-xs text-slate-400 sm:flex-row">
          <p>© {new Date().getFullYear()} {BRAND.name} ({BRAND.domain}). All rights reserved.</p>
          <div className="flex items-center gap-4">
            <Link to="/admin" className="hover:text-slate-600">Admin Console</Link>
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
