'use client';

import { useState } from 'react';
import { Wallet, DollarSign, Search } from 'lucide-react';
import * as contract from '@/lib/contract';

interface BalancesPanelProps {
  walletAddress: string;
  setError: (error: string) => void;
}

export default function BalancesPanel({ walletAddress, setError }: BalancesPanelProps) {
  const [productId, setProductId] = useState('');
  const [balance, setBalance] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleCheckBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productId) return;

    try {
      setLoading(true);
      setError('');
      const balanceWei = await contract.getUserBalance(walletAddress, parseInt(productId));
      setBalance(contract.formatEther(balanceWei));
    } catch (err: any) {
      setError(contract.parseContractError(err));
      setBalance(null);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Your Balances</h2>
        <p className="text-gray-600">Check your earned balances from product sales</p>
      </div>

      {/* Wallet Info */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 rounded-lg p-6 text-white">
        <div className="flex items-center space-x-3 mb-2">
          <Wallet className="w-6 h-6" />
          <h3 className="text-lg font-semibold">Your Wallet</h3>
        </div>
        <p className="font-mono text-sm opacity-90">{walletAddress}</p>
      </div>

      {/* Balance Checker */}
      <div className="bg-white border border-gray-200 rounded-lg p-6">
        <h3 className="font-semibold text-gray-900 mb-4 flex items-center">
          <DollarSign className="w-5 h-5 mr-2 text-green-600" />
          Check Balance by Product
        </h3>

        <form onSubmit={handleCheckBalance} className="space-y-4">
          <div className="flex gap-3">
            <input
              type="number"
              placeholder="Enter Product ID"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
            >
              <Search className="w-5 h-5" />
              <span>{loading ? 'Checking...' : 'Check'}</span>
            </button>
          </div>

          {balance !== null && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-sm text-green-700 mb-1">Your Balance for Product #{productId}</p>
              <p className="text-3xl font-bold text-green-900">{balance} ETH</p>
              {parseFloat(balance) > 0 && (
                <p className="text-sm text-green-600 mt-2">
                  You can withdraw this balance from the Actions tab
                </p>
              )}
            </div>
          )}
        </form>
      </div>

      {/* How It Works */}
      <div className="bg-gray-50 rounded-lg p-6">
        <h3 className="font-semibold text-gray-900 mb-4">How Balances Work</h3>
        <div className="space-y-3 text-sm text-gray-600">
          <div className="flex items-start space-x-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 font-semibold">1</span>
            </div>
            <p>
              <strong className="text-gray-900">Manufacturers</strong> earn the product price when retailers pay
            </p>
          </div>
          <div className="flex items-start space-x-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 font-semibold">2</span>
            </div>
            <p>
              <strong className="text-gray-900">Distributors</strong> earn the shipping fee when retailers pay
            </p>
          </div>
          <div className="flex items-start space-x-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 font-semibold">3</span>
            </div>
            <p>
              <strong className="text-gray-900">Retailers</strong> earn total price (price + shipping + margin) when customers pay
            </p>
          </div>
          <div className="flex items-start space-x-3">
            <div className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0 mt-0.5">
              <span className="text-blue-600 font-semibold">4</span>
            </div>
            <p>
              All parties can <strong className="text-gray-900">withdraw</strong> their balances anytime using the withdraw function
            </p>
          </div>
        </div>
      </div>

      {/* Fee Information */}
      <FeeInformation setError={setError} />
    </div>
  );
}

function FeeInformation({ setError }: { setError: (error: string) => void }) {
  const [fees, setFees] = useState<{ shippingFee: string; retailerMargin: string } | null>(null);

  const loadFees = async () => {
    try {
      const { shippingFee, retailerMargin } = await contract.getFees();
      setFees({
        shippingFee: contract.formatEther(shippingFee),
        retailerMargin: contract.formatEther(retailerMargin),
      });
    } catch (err: any) {
      setError(contract.parseContractError(err));
    }
  };

  useState(() => {
    loadFees();
  });

  if (!fees) return null;

  return (
    <div className="bg-white border border-gray-200 rounded-lg p-6">
      <h3 className="font-semibold text-gray-900 mb-4">Current Fees</h3>
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-blue-50 rounded-lg p-4">
          <p className="text-sm text-blue-700 mb-1">Shipping Fee</p>
          <p className="text-2xl font-bold text-blue-900">{fees.shippingFee} ETH</p>
        </div>
        <div className="bg-purple-50 rounded-lg p-4">
          <p className="text-sm text-purple-700 mb-1">Retailer Margin</p>
          <p className="text-2xl font-bold text-purple-900">{fees.retailerMargin} ETH</p>
        </div>
      </div>
    </div>
  );
}

