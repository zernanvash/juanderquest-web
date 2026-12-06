import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppBridgeCard, buildAppBridgeUrl } from './AppBridgeCard';

describe('AppBridgeCard (Plan 129 WP-2)', () => {
  it('builds a canonical deep-link URL and renders QR + Get Android App CTA', () => {
    expect(buildAppBridgeUrl('/quests/q-1/ar')).toMatch(/\/quests\/q-1\/ar$/);

    render(
      <AppBridgeCard
        title="Continue AR step on your phone"
        description="Scan this QR code with your Android phone to open the AR viewfinder."
        targetPath="/quests/q-1/ar"
        capabilityLabel="AR Camera"
      />,
    );

    expect(screen.getByText('Continue AR step on your phone')).toBeTruthy();
    expect(screen.getByText('AR Camera')).toBeTruthy();
    expect(screen.getByRole('link', { name: /get android app/i }).getAttribute('href')).toBe('/download');
    expect(screen.getByRole('button', { name: /copy link/i })).toBeTruthy();
  });
});
