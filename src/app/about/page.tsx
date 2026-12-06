'use client';

import React from 'react';
import Link from 'next/link';
import {
  Users,
  MapPin,
  HeartHandshake,
  Zap,
  ShieldCheck,
  Navigation as NavigationIcon,
} from 'lucide-react';
import { Navigation } from '@/components/Navigation';

export default function AboutPage() {
  const teamMembers = [
    { name: 'Ana Victoria V. Alentajan', role: 'Research & UX' },
    { name: 'Zernan Vash L. Arive', role: 'Full-Stack Architecture' },
    { name: 'Clarissa Angel A. Gutlay', role: 'Documentation & QA' },
    { name: 'Carl Jacob Lavaro', role: 'Frontend & Mobile' },
    { name: 'Alyana Soriano', role: 'Tourism & Domain' },
  ];

  const pillars = [
    {
      icon: MapPin,
      title: 'Photographed Local Places',
      desc: 'Browse real traveler photos, verified locations, and local tips across the Ilocos Region (Region I).',
    },
    {
      icon: NavigationIcon,
      title: 'Maps & Turn-by-Turn Routes',
      desc: 'Preview routes, discover quieter hidden gems away from peak crowds, and navigate straight to every stop in the app.',
    },
    {
      icon: Zap,
      title: 'Check-In Quests & Quizzes',
      desc: 'Visit landmarks, answer local heritage quizzes, and build your Traveler Passport as you explore.',
    },
    {
      icon: ShieldCheck,
      title: 'Community-First Discovery',
      desc: 'Built to celebrate local culture, highlight lesser-known towns, and support neighborhood spots.',
    },
  ];

  return (
    <Navigation>
      <div className="max-w-4xl mx-auto space-y-10 pb-12">
        {/* Header Hero */}
        <div className="theme-card p-6 sm:p-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/60 text-[var(--color-brand-primary)] text-xs font-semibold">
            <MapPin className="w-3.5 h-3.5 text-[var(--color-brand-accent-dark)]" />
            <span>Ilocos Region (Region I) · Open Beta</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[var(--color-brand-brown)]">
            Explore Northern Luzon, One Stop at a Time
          </h1>

          <p className="text-xs sm:text-sm text-[var(--color-text-secondary)] leading-relaxed">
            JuanDerQuest helps travelers discover photographed destinations, follow curated trails, check in at local landmarks, and share field notes — starting in the Ilocos Region (Region I).
          </p>
        </div>

        {/* What You Can Do */}
        <div className="space-y-4">
          <h2 className="text-sm font-bold text-[var(--color-brand-brown)] uppercase tracking-wider">
            What JuanDerQuest Offers
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {pillars.map((pillar, idx) => {
              const Icon = pillar.icon;
              return (
                <div key={idx} className="theme-card p-5 space-y-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-center">
                    <Icon className="w-4 h-4 text-[var(--color-brand-primary)]" />
                  </div>
                  <h3 className="text-sm font-bold text-[var(--color-text-primary)]">{pillar.title}</h3>
                  <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{pillar.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* How It Connects Communities */}
        <div className="theme-card p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-2">
            <HeartHandshake className="w-5 h-5 text-[var(--color-brand-primary)]" />
            <h2 className="text-base font-bold text-[var(--color-brand-brown)]">Built for Travelers and Local Communities</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-4 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-1.5">
              <span className="text-xs font-bold text-[var(--color-brand-primary)] block">1. Travelers</span>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                Discover photographed spots, follow trails, complete landmark check-ins, and save favorite places.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-1.5">
              <span className="text-xs font-bold text-[var(--color-brand-accent-dark)] block">2. Local Businesses</span>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                Connect with visitors exploring nearby landmarks and highlight neighborhood food, crafts, and stays.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] space-y-1.5">
              <span className="text-xs font-bold text-[var(--color-brand-brown)] block">3. Towns &amp; Heritage</span>
              <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">
                Spot lesser-known destinations and spread foot traffic beyond crowded tourist hubs.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Links */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-xl bg-[var(--color-bg-surface)] border border-[var(--color-border-default)]">
          <span className="text-xs text-[var(--color-text-muted)] font-medium">Ready to discover local places?</span>
          <div className="flex items-center gap-3">
            <Link href="/explore" className="theme-btn-primary">
              Browse Destinations
            </Link>
            <Link href="/map" className="theme-btn-secondary">
              Open Interactive Map
            </Link>
          </div>
        </div>

        {/* Research Project Attribution */}
        <div className="theme-card p-6 sm:p-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] pb-3">
            <div>
              <h2 className="text-base font-bold text-[var(--color-brand-brown)]">Project Team</h2>
              <p className="text-xs text-[var(--color-text-muted)]">
                Built as a research project at Universidad de Dagupan (School of Information Technology Education).
              </p>
            </div>
            <span className="text-xs font-bold text-[var(--color-brand-primary)] bg-emerald-50 border border-emerald-200/60 px-2.5 py-0.5 rounded">
              Dagupan City, Pangasinan
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {teamMembers.map((member, idx) => (
              <div key={idx} className="p-3.5 rounded-lg bg-[var(--color-bg-subtle)] border border-[var(--color-border-default)] flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-[var(--color-text-primary)]">{member.name}</h3>
                  <span className="text-xs text-[var(--color-text-muted)]">{member.role}</span>
                </div>
                <Users className="w-4 h-4 text-[var(--color-text-muted)]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </Navigation>
  );
}
