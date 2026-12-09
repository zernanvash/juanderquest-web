import { redirect } from 'next/navigation';

export default function BlockchainAliasPage() {
  redirect('/transactions?tab=blockchain');
}
