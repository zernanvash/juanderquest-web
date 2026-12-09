'use client';

import React, { Suspense } from 'react';
import { useRequireAuth } from '@/lib/auth';
import { Navigation } from '@/components/Navigation';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Skeleton } from '@/components/Skeleton';
import { BlockchainHubClient } from '@/components/blockchain/BlockchainHubClient';

export default function TransactionsPage() {
  const { isReady } = useRequireAuth();
  if (!isReady) return null;

  return (
    <Navigation>
      <ErrorBoundary fallbackTitle="Unable to display Wallet & Transactions">
        <Suspense
          fallback={
            <div className="space-y-4 max-w-5xl mx-auto">
              <Skeleton className="w-full h-44 rounded-2xl" />
              <Skeleton className="w-full h-32 rounded-2xl" />
            </div>
          }
        >
          <BlockchainHubClient />
        </Suspense>
      </ErrorBoundary>
    </Navigation>
  );
}
